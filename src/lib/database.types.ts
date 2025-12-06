export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          email: string
          full_name: string | null
          is_admin: boolean
          avatar_url: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          is_admin?: boolean
          avatar_url?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          is_admin?: boolean
          avatar_url?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      user_preferences: {
        Row: {
          id: string
          user_id: string
          view_mode: 'simple' | 'accounting'
          default_time_range: string
          theme: 'light' | 'dark'
          dashboard_config: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          view_mode?: 'simple' | 'accounting'
          default_time_range?: string
          theme?: 'light' | 'dark'
          dashboard_config?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          view_mode?: 'simple' | 'accounting'
          default_time_range?: string
          theme?: 'light' | 'dark'
          dashboard_config?: Json
          created_at?: string
          updated_at?: string
        }
      }
      ledgers: {
        Row: {
          id: string
          name: string
          description: string | null
          owner_id: string
          currency_code: string
          initial_balance: number
          is_archived: boolean
          ledger_type: string
          is_shared: boolean
          is_crypto: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          owner_id: string
          currency_code?: string
          initial_balance?: number
          is_archived?: boolean
          ledger_type: string
          is_shared?: boolean
          is_crypto?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          owner_id?: string
          currency_code?: string
          initial_balance?: number
          is_archived?: boolean
          ledger_type?: string
          is_shared?: boolean
          is_crypto?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      currencies: {
        Row: {
          code: string
          name: string
          symbol: string
          created_at: string
        }
        Insert: {
          code: string
          name: string
          symbol: string
          created_at?: string
        }
        Update: {
          code?: string
          name?: string
          symbol?: string
          created_at?: string
        }
      }
      exchange_rates: {
        Row: {
          id: string
          from_currency: string
          to_currency: string
          rate: number
          effective_date: string
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          from_currency: string
          to_currency: string
          rate: number
          effective_date?: string
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          from_currency?: string
          to_currency?: string
          rate?: number
          effective_date?: string
          created_by?: string | null
          created_at?: string
        }
      }
      ledger_permissions: {
        Row: {
          id: string
          ledger_id: string
          user_id: string
          role: 'owner' | 'editor' | 'viewer'
          granted_by: string
          created_at: string
        }
        Insert: {
          id?: string
          ledger_id: string
          user_id: string
          role: 'owner' | 'editor' | 'viewer'
          granted_by: string
          created_at?: string
        }
        Update: {
          id?: string
          ledger_id?: string
          user_id?: string
          role?: 'owner' | 'editor' | 'viewer'
          granted_by?: string
          created_at?: string
        }
      }
      transaction_types: {
        Row: {
          id: string
          name: string
          description: string | null
          balance_effect: 'add' | 'subtract' | 'neutral'
          is_active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          balance_effect: 'add' | 'subtract' | 'neutral'
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          balance_effect?: 'add' | 'subtract' | 'neutral'
          is_active?: boolean
          created_at?: string
        }
      }
      transaction_categories: {
        Row: {
          id: string
          name: string
          description: string | null
          color: string
          icon: string | null
          is_active: boolean
          created_by: string | null
          created_at: string
          updated_at: string
          cost_type: 'fixed' | 'non_fixed'
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          color?: string
          icon?: string | null
          is_active?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
          cost_type?: 'fixed' | 'non_fixed'
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          color?: string
          icon?: string | null
          is_active?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
          cost_type?: 'fixed' | 'non_fixed'
        }
      }
      transactions: {
        Row: {
          id: string
          ledger_id: string
          amount: number
          amount_usd: number | null
          currency_code: string
          description: string
          transaction_date: string
          category_id: string | null
          type_id: string
          created_by: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          ledger_id: string
          amount: number
          amount_usd?: number | null
          currency_code: string
          description: string
          transaction_date?: string
          category_id?: string | null
          type_id: string
          created_by: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          ledger_id?: string
          amount?: number
          amount_usd?: number | null
          currency_code?: string
          description?: string
          transaction_date?: string
          category_id?: string | null
          type_id?: string
          created_by?: string
          created_at?: string
          updated_at?: string
        }
      }
      transaction_entries: {
        Row: {
          id: string
          transaction_id: string
          ledger_id: string
          entry_type: 'debit' | 'credit'
          amount: number
          description: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          transaction_id: string
          ledger_id: string
          entry_type: 'debit' | 'credit'
          amount: number
          description?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          transaction_id?: string
          ledger_id?: string
          entry_type?: 'debit' | 'credit'
          amount?: number
          description?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      ledger_balances: {
        Row: {
          id: string
          ledger_id: string
          balance: number
          last_transaction_date: string | null
          last_updated: string
        }
        Insert: {
          id?: string
          ledger_id: string
          balance?: number
          last_transaction_date?: string | null
          last_updated?: string
        }
        Update: {
          id?: string
          ledger_id?: string
          balance?: number
          last_transaction_date?: string | null
          last_updated?: string
        }
      }
      transaction_history: {
        Row: {
          id: string
          transaction_id: string
          changed_by: string
          change_type: 'created' | 'updated' | 'deleted'
          old_values: Json | null
          new_values: Json | null
          changed_at: string
        }
        Insert: {
          id?: string
          transaction_id: string
          changed_by: string
          change_type: 'created' | 'updated' | 'deleted'
          old_values?: Json | null
          new_values?: Json | null
          changed_at?: string
        }
        Update: {
          id?: string
          transaction_id?: string
          changed_by?: string
          change_type?: 'created' | 'updated' | 'deleted'
          old_values?: Json | null
          new_values?: Json | null
          changed_at?: string
        }
      }
      loan_requests: {
        Row: {
          id: string
          from_ledger_id: string
          to_ledger_id: string
          amount: number
          loan_type: 'simple' | 'installment'
          interest_rate: number
          compound_frequency: 'daily' | 'monthly' | 'yearly'
          due_date: string | null
          description: string | null
          terms: string | null
          status: 'pending' | 'approved' | 'rejected' | 'active' | 'completed' | 'defaulted'
          requested_by: string
          approved_by: string | null
          requested_at: string
          approved_at: string | null
          completed_at: string | null
        }
        Insert: {
          id?: string
          from_ledger_id: string
          to_ledger_id: string
          amount: number
          loan_type?: 'simple' | 'installment'
          interest_rate?: number
          compound_frequency?: 'daily' | 'monthly' | 'yearly'
          due_date?: string | null
          description?: string | null
          terms?: string | null
          status?: 'pending' | 'approved' | 'rejected' | 'active' | 'completed' | 'defaulted'
          requested_by: string
          approved_by?: string | null
          requested_at?: string
          approved_at?: string | null
          completed_at?: string | null
        }
        Update: {
          id?: string
          from_ledger_id?: string
          to_ledger_id?: string
          amount?: number
          loan_type?: 'simple' | 'installment'
          interest_rate?: number
          compound_frequency?: 'daily' | 'monthly' | 'yearly'
          due_date?: string | null
          description?: string | null
          terms?: string | null
          status?: 'pending' | 'approved' | 'rejected' | 'active' | 'completed' | 'defaulted'
          requested_by?: string
          approved_by?: string | null
          requested_at?: string
          approved_at?: string | null
          completed_at?: string | null
        }
      }
      loan_repayments: {
        Row: {
          id: string
          loan_request_id: string
          payment_date: string
          payment_amount: number
          principal_amount: number
          interest_amount: number
          remaining_balance: number
          payment_number: number | null
          paid_by: string
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          loan_request_id: string
          payment_date?: string
          payment_amount: number
          principal_amount?: number
          interest_amount?: number
          remaining_balance?: number
          payment_number?: number | null
          paid_by: string
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          loan_request_id?: string
          payment_date?: string
          payment_amount?: number
          principal_amount?: number
          interest_amount?: number
          remaining_balance?: number
          payment_number?: number | null
          paid_by?: string
          notes?: string | null
          created_at?: string
        }
      }
      loan_installments: {
        Row: {
          id: string
          loan_request_id: string
          installment_number: number
          due_date: string
          amount: number
          principal_amount: number
          interest_amount: number
          status: 'pending' | 'paid' | 'overdue' | 'partial'
          paid_amount: number
          created_at: string
        }
        Insert: {
          id?: string
          loan_request_id: string
          installment_number: number
          due_date: string
          amount: number
          principal_amount?: number
          interest_amount?: number
          status?: 'pending' | 'paid' | 'overdue' | 'partial'
          paid_amount?: number
          created_at?: string
        }
        Update: {
          id?: string
          loan_request_id?: string
          installment_number?: number
          due_date?: string
          amount?: number
          principal_amount?: number
          interest_amount?: number
          status?: 'pending' | 'paid' | 'overdue' | 'partial'
          paid_amount?: number
          created_at?: string
        }
      }
      loan_transactions: {
        Row: {
          id: string
          loan_request_id: string
          transaction_id: string
          ledger_id: string
          transaction_type: 'loan_disbursement' | 'loan_receipt' | 'loan_repayment' | 'loan_payment' | 'interest_payment' | 'interest_receipt'
          created_at: string
        }
        Insert: {
          id?: string
          loan_request_id: string
          transaction_id: string
          ledger_id: string
          transaction_type: 'loan_disbursement' | 'loan_receipt' | 'loan_repayment' | 'loan_payment' | 'interest_payment' | 'interest_receipt'
          created_at?: string
        }
        Update: {
          id?: string
          loan_request_id?: string
          transaction_id?: string
          ledger_id?: string
          transaction_type?: 'loan_disbursement' | 'loan_receipt' | 'loan_repayment' | 'loan_payment' | 'interest_payment' | 'interest_receipt'
          created_at?: string
        }
      }
    }
    Functions: {
      create_transaction_with_entries: {
        Args: {
          transaction_input: Json
          entry_inputs: Json
        }
        Returns: Database['public']['Tables']['transactions']['Row']
      }
      update_transaction_with_entries: {
        Args: {
          p_transaction_id: string
          transaction_input: Json
          entry_inputs: Json
        }
        Returns: Database['public']['Tables']['transactions']['Row']
      }
    }
  }
}
