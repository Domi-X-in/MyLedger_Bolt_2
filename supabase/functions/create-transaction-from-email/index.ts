import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { timingSafeEqual } from "https://deno.land/std@0.224.0/crypto/timing_safe_equal.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const CURRENCY_DEFAULTS: Record<string, { name: string; symbol: string }> = {
  INR: { name: "Indian Rupee", symbol: "₹" },
  USD: { name: "US Dollar", symbol: "$" },
  EUR: { name: "Euro", symbol: "€" },
  GBP: { name: "British Pound", symbol: "£" },
  JPY: { name: "Japanese Yen", symbol: "¥" },
  AUD: { name: "Australian Dollar", symbol: "A$" },
  CAD: { name: "Canadian Dollar", symbol: "C$" },
  CHF: { name: "Swiss Franc", symbol: "CHF" },
  CNY: { name: "Chinese Yuan", symbol: "¥" },
  SAR: { name: "Saudi Riyal", symbol: "﷼" },
  AED: { name: "UAE Dirham", symbol: "د.إ" },
};

const FALLBACK_RATES: Record<string, number> = {
  INR: 83.5,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 149.5,
  AUD: 1.52,
  CAD: 1.36,
  CHF: 0.88,
  CNY: 7.24,
  SAR: 3.75,
  AED: 3.67,
};

const INCOME_KEYWORDS = ["refund", "credit", "return", "reversal", "cashback", "payment received"];

const textEncoder = new TextEncoder();

function isAuthorizedRequest(authHeader: string | null, expectedSecret: string | undefined) {
  if (!expectedSecret) {
    console.error("[ERROR] WEBHOOK_SECRET not configured");
    return { ok: false, reason: "MISSING_SECRET" as const };
  }

  if (!authHeader) {
    return { ok: false, reason: "MISSING_HEADER" as const };
  }

  const [scheme, token] = authHeader.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) {
    return { ok: false, reason: "INVALID_HEADER" as const };
  }

  const providedBytes = textEncoder.encode(token.trim());
  const expectedBytes = textEncoder.encode(expectedSecret);

  if (providedBytes.length !== expectedBytes.length) {
    return { ok: false, reason: "INVALID_TOKEN_LENGTH" as const };
  }

  const matches = timingSafeEqual(providedBytes, expectedBytes);
  return { ok: matches, reason: matches ? null : ("INVALID_TOKEN" as const) };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  const webhookSecret = Deno.env.get("WEBHOOK_SECRET");
  const authResult = isAuthorizedRequest(req.headers.get("authorization"), webhookSecret);
  if (!authResult.ok) {
    const requesterIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    console.warn("[WARN] Unauthorized request blocked", {
      reason: authResult.reason,
      ip: requesterIp,
    });

    const statusCode = authResult.reason === "MISSING_SECRET" ? 500 : 401;

    return new Response(
      JSON.stringify({
        success: false,
        error: authResult.reason === "MISSING_SECRET" ? "Server misconfiguration" : "Unauthorized",
        error_code: authResult.reason === "MISSING_SECRET" ? "SERVER_CONFIG_ERROR" : "UNAUTHORIZED",
      }),
      {
        status: statusCode,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }

  const startTime = Date.now();

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    let body;
    try {
      body = await req.json();
    } catch (e) {
      console.error("[ERROR] Failed to parse JSON body:", e);
      return new Response(
        JSON.stringify({
          success: false,
          error: "Invalid JSON payload",
          error_code: "INVALID_JSON",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const payload = Array.isArray(body) ? body[0] : body;

    console.log("[INFO] Processing email transaction", {
      source: payload.source,
      email_id: payload.email_data?.email_id,
      ledger: payload.email_data?.ledger_name,
      amount: payload.email_data?.transaction_amount,
    });

    if (!payload.email_data) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Missing email_data in payload",
          error_code: "VALIDATION_ERROR",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const emailData = payload.email_data;

    const requiredFields = [
      "email_id",
      "ledger_name",
      "transaction_date",
      "transaction_amount",
      "transaction_currency",
      "transaction_description",
    ];

    for (const field of requiredFields) {
      if (!emailData[field]) {
        return new Response(
          JSON.stringify({
            success: false,
            error: `Missing required field: ${field}`,
            error_code: "VALIDATION_ERROR",
            field,
          }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
    }

    const amount = parseFloat(emailData.transaction_amount);
    if (isNaN(amount) || amount === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: `Invalid amount: '${emailData.transaction_amount}' cannot be parsed or is zero`,
          error_code: "INVALID_AMOUNT",
          field: "transaction_amount",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const currency = emailData.transaction_currency.toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: `Invalid currency code: '${emailData.transaction_currency}'`,
          error_code: "INVALID_CURRENCY",
          field: "transaction_currency",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    let transactionDate: Date;
    try {
      transactionDate = new Date(emailData.transaction_date);
      if (isNaN(transactionDate.getTime())) {
        throw new Error("Invalid date");
      }
    } catch (e) {
      console.warn("[WARN] Failed to parse date, using today:", emailData.transaction_date);
      transactionDate = new Date();
    }

    const timestampString = transactionDate.toISOString();
    const dateOnlyString = timestampString.split("T")[0];

    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("id, email, full_name")
      .eq("email", emailData.email_id)
      .maybeSingle();

    if (userError) {
      console.error("[ERROR] Database error finding user:", userError);
      return new Response(
        JSON.stringify({
          success: false,
          error: "Database error",
          error_code: "DATABASE_ERROR",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (!userData) {
      return new Response(
        JSON.stringify({
          success: false,
          error: `User with email '${emailData.email_id}' not registered`,
          error_code: "USER_NOT_FOUND",
        }),
        {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const userId = userData.id;
    console.log("[INFO] Found user:", userData.email);

    const { data: ledgerData, error: ledgerError } = await supabase
      .from("ledgers")
      .select("id, name, currency_code, owner_id")
      .eq("owner_id", userId)
      .ilike("name", emailData.ledger_name)
      .maybeSingle();

    if (ledgerError) {
      console.error("[ERROR] Database error finding ledger:", ledgerError);
      return new Response(
        JSON.stringify({
          success: false,
          error: "Database error",
          error_code: "DATABASE_ERROR",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (!ledgerData) {
      const { data: similarLedgers } = await supabase
        .from("ledgers")
        .select("name")
        .eq("owner_id", userId)
        .limit(5);

      const suggestions = similarLedgers?.map((l) => l.name) || [];

      return new Response(
        JSON.stringify({
          success: false,
          error: `Ledger '${emailData.ledger_name}' not found for user ${emailData.email_id}`,
          error_code: "LEDGER_NOT_FOUND",
          suggestions,
          help: "Create ledger first or check spelling",
        }),
        {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const ledgerId = ledgerData.id;
    console.log("[INFO] Found ledger:", ledgerData.name);

    const { data: currencyData, error: currencyCheckError } = await supabase
      .from("currencies")
      .select("code, name, symbol")
      .eq("code", currency)
      .maybeSingle();

    if (currencyCheckError) {
      console.error("[ERROR] Database error checking currency:", currencyCheckError);
    }

    if (!currencyData) {
      console.log("[INFO] Currency not found, creating:", currency);
      const currencyInfo = CURRENCY_DEFAULTS[currency] || {
        name: currency,
        symbol: currency,
      };

      const { error: currencyInsertError } = await supabase.from("currencies").insert({
        code: currency,
        name: currencyInfo.name,
        symbol: currencyInfo.symbol,
      });

      if (currencyInsertError) {
        console.error("[ERROR] Failed to create currency:", currencyInsertError);
      } else {
        console.log("[SUCCESS] Created currency:", currency);
      }
    }

    let amountUsd = amount;
    let exchangeRate = 1.0;

    if (currency !== "USD") {
      const { data: rateData } = await supabase
        .from("exchange_rates")
        .select("rate")
        .eq("from_currency", currency)
        .eq("to_currency", "USD")
        .lte("date", dateOnlyString)
        .order("date", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (rateData) {
        exchangeRate = rateData.rate;
        amountUsd = amount * exchangeRate;
        console.log("[INFO] Using exchange rate:", exchangeRate);
      } else {
        const fallbackRate = FALLBACK_RATES[currency];
        if (fallbackRate) {
          exchangeRate = 1 / fallbackRate;
          amountUsd = amount / fallbackRate;
          console.log("[WARN] Using fallback exchange rate:", exchangeRate);
        } else {
          console.log("[WARN] No exchange rate found, using 1:1");
        }
      }
    }

    const description = emailData.transaction_description.toLowerCase();
    const isIncome = INCOME_KEYWORDS.some((keyword) => description.includes(keyword));
    const typeName = isIncome ? "Income" : "Expense";

    const { data: typeData } = await supabase
      .from("transaction_types")
      .select("id, name")
      .eq("user_id", userId)
      .ilike("name", typeName)
      .limit(1)
      .maybeSingle();

    let typeId = typeData?.id;

    if (!typeId) {
      const { data: anyType } = await supabase
        .from("transaction_types")
        .select("id")
        .eq("user_id", userId)
        .limit(1)
        .maybeSingle();

      typeId = anyType?.id || null;
    }

    console.log("[INFO] Transaction type:", typeName, typeId);

    let categoryId = null;

    if (emailData.category) {
      const { data: categoryData } = await supabase
        .from("transaction_categories")
        .select("id, name")
        .ilike("name", emailData.category)
        .eq("is_active", true)
        .maybeSingle();

      if (categoryData) {
        categoryId = categoryData.id;
        console.log("[INFO] Category found:", categoryData.name, categoryId);
      } else {
        const { data: otherCategory } = await supabase
          .from("transaction_categories")
          .select("id, name")
          .ilike("name", "Other")
          .eq("is_active", true)
          .maybeSingle();

        categoryId = otherCategory?.id || null;
        console.log("[INFO] Category not found, using 'Other':", categoryId);
      }
    } else {
      const { data: otherCategory } = await supabase
        .from("transaction_categories")
        .select("id, name")
        .ilike("name", "Other")
        .eq("is_active", true)
        .maybeSingle();

      categoryId = otherCategory?.id || null;
      console.log("[INFO] No category provided, using 'Other':", categoryId);
    }

    const { data: duplicateCheck } = await supabase
      .from("transactions")
      .select("id, created_at, transaction_date")
      .eq("ledger_id", ledgerId)
      .eq("amount", amount)
      .eq("transaction_date", timestampString)
      .ilike("description", `%${emailData.transaction_description}%`)
      .gte("created_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
      .maybeSingle();

    if (duplicateCheck) {
      console.log("[INFO] Duplicate transaction detected:", duplicateCheck.id);

      await supabase.from("email_transaction_imports").insert({
        user_id: userId,
        transaction_id: duplicateCheck.id,
        source: payload.source || "make",
        email_id: emailData.email_id,
        raw_payload: payload,
        success: true,
        error_code: "DUPLICATE",
      });

      return new Response(
        JSON.stringify({
          success: true,
          duplicate: true,
          transaction_id: duplicateCheck.id,
          message: `Transaction already exists (created ${new Date(duplicateCheck.created_at).toLocaleString()})`,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const entryType = amount >= 0 ? "debit" : "credit";
    const offsetEntryType = entryType === "debit" ? "credit" : "debit";
    const entryAmount = Math.abs(amount);

    const { data: newTransaction, error: transactionError } = await supabase.rpc(
      "create_transaction_with_entries",
      {
        transaction_input: {
          ledger_id: ledgerId,
          type_id: typeId,
          category_id: categoryId,
          amount,
          amount_usd: amountUsd,
          currency_code: currency,
          description: emailData.transaction_description,
          transaction_date: timestampString,
          created_by: userId,
        },
        entry_inputs: [
          {
            ledger_id: ledgerId,
            entry_type: entryType,
            amount: entryAmount,
            description: emailData.transaction_description,
          },
          {
            ledger_id: ledgerId,
            entry_type: offsetEntryType,
            amount: entryAmount,
            description: `${emailData.transaction_description} offset`,
          },
        ],
      }
    );

    if (transactionError) {
      console.error("[ERROR] Failed to create transaction:", transactionError);

      await supabase.from("email_transaction_imports").insert({
        user_id: userId,
        transaction_id: null,
        source: payload.source || "make",
        email_id: emailData.email_id,
        raw_payload: payload,
        success: false,
        error_message: transactionError.message,
        error_code: "TRANSACTION_CREATE_ERROR",
      });

      return new Response(
        JSON.stringify({
          success: false,
          error: "Failed to create transaction",
          error_code: "TRANSACTION_CREATE_ERROR",
          details: transactionError.message,
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (!newTransaction) {
      console.error("[ERROR] RPC returned no transaction data");

      await supabase.from("email_transaction_imports").insert({
        user_id: userId,
        transaction_id: null,
        source: payload.source || "make",
        email_id: emailData.email_id,
        raw_payload: payload,
        success: false,
        error_code: "TRANSACTION_CREATE_ERROR",
        error_message: "RPC returned no transaction data",
      });

      return new Response(
        JSON.stringify({
          success: false,
          error: "Failed to create transaction",
          error_code: "TRANSACTION_CREATE_ERROR",
          details: "RPC returned no transaction data",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const { data: transactionDetails, error: fetchError } = await supabase
      .from("transactions")
      .select(
        `
        id,
        ledger_id,
        amount,
        amount_usd,
        currency_code,
        description,
        transaction_date,
        created_at,
        ledgers!inner(name, currency_code),
        transaction_types(name),
        transaction_categories(name)
      `
      )
      .eq("id", newTransaction.id)
      .maybeSingle();

    if (fetchError) {
      console.warn("[WARN] Failed to fetch transaction details:", fetchError.message);
    }

    const responseTransaction = transactionDetails || newTransaction;

    console.log("[SUCCESS] Transaction created:", newTransaction.id);

    await supabase.from("email_transaction_imports").insert({
      user_id: userId,
      transaction_id: newTransaction.id,
      source: payload.source || "make",
      email_id: emailData.email_id,
      raw_payload: payload,
      success: true,
    });

    const processingTime = Date.now() - startTime;
    console.log("[SUCCESS] Processing completed in", processingTime, "ms");

    return new Response(
      JSON.stringify({
        success: true,
        transaction_id: newTransaction.id,
        transaction: {
          id: newTransaction.id,
          ledger_id: responseTransaction.ledger_id,
          ledger_name:
            "ledgers" in responseTransaction && responseTransaction.ledgers
              ? responseTransaction.ledgers.name
              : ledgerData.name,
          amount: responseTransaction.amount,
          currency: responseTransaction.currency_code,
          amount_usd: responseTransaction.amount_usd,
          description: responseTransaction.description,
          date: responseTransaction.transaction_date,
          type_name:
            "transaction_types" in responseTransaction &&
            responseTransaction.transaction_types
              ? responseTransaction.transaction_types.name
              : typeName,
          category_name:
            "transaction_categories" in responseTransaction &&
            responseTransaction.transaction_categories
              ? responseTransaction.transaction_categories.name
              : null,
          created_at: responseTransaction.created_at,
        },
        processing_time_ms: processingTime,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("[ERROR] Unexpected error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Internal server error",
        error_code: "INTERNAL_ERROR",
        details: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
