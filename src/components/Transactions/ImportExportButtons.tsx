import { useState, useRef, useEffect } from 'react';
import { Download, Upload, FileText } from 'lucide-react';
import Papa from 'papaparse';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

interface Transaction {
  date: string;
  ledger: string;
  amount: string;
  currency: string;
  type?: string;
  category?: string;
  description: string;
}

interface ImportExportButtonsProps {
  onImportSuccess: () => void;
  selectedLedgerId?: string;
}

export default function ImportExportButtons({ onImportSuccess, selectedLedgerId }: ImportExportButtonsProps) {
  const { user } = useAuth();
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0, message: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const funnyMessages = [
    "Counting your beans...",
    "Interrogating the numbers...",
    "Teaching transactions to behave...",
    "Herding cats into ledgers...",
    "Convincing the database...",
    "Summoning the spreadsheet spirits...",
    "Performing financial wizardry...",
    "Negotiating with the CSV...",
    "Translating money-speak...",
    "Organizing the chaos...",
    "Making numbers dance...",
    "Caffeinating the transactions...",
    "Convincing zeros to be heroes...",
    "Wrangling wild transactions...",
    "Teaching ledgers new tricks..."
  ];

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (importing && importProgress.total > 0) {
      let messageIndex = 0;
      interval = setInterval(() => {
        messageIndex = (messageIndex + 1) % funnyMessages.length;
        setImportProgress(prev => ({ ...prev, message: funnyMessages[messageIndex] }));
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [importing, importProgress.total]);

  const handleDownloadTemplate = () => {
    const templateData = [
      {
        date: '2025-01-15 09:30:00',
        ledger: 'Personal Checking',
        amount: '1500.00',
        currency: 'USD',
        category: 'Salary',
        description: 'Monthly Salary'
      },
      {
        date: '2025-01-16 14:25:00',
        ledger: 'Personal Checking',
        amount: '-45.50',
        currency: 'USD',
        category: 'Groceries',
        description: 'Weekly Groceries'
      },
      {
        date: '2025-01-20 16:00:00',
        ledger: 'Business Account',
        amount: '2500.00',
        currency: 'USD',
        category: 'Client Payment',
        description: 'Invoice #1234'
      },
      {
        date: '2025-01-22 11:45:00',
        ledger: 'Personal Checking',
        amount: '-120.00',
        currency: 'USD',
        category: 'Utilities',
        description: 'Electric Bill'
      },
      {
        date: '2025-01-25 10:15:00',
        ledger: 'Business Account',
        amount: '-300.00',
        currency: 'USD',
        category: 'Office Supplies',
        description: 'Printer Paper and Ink'
      }
    ];

    const csv = Papa.unparse(templateData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'transaction-template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    toast.success('Template downloaded');
  };

  const handleExport = async () => {
    try {
      setExporting(true);

      let query = supabase
        .from('transactions')
        .select(`
          *,
          ledger:ledger_id(name),
          type:type_id(name),
          category:category_id(name)
        `)
        .order('transaction_date', { ascending: false });

      if (selectedLedgerId && selectedLedgerId !== 'all') {
        query = query.eq('ledger_id', selectedLedgerId);
      }

      const { data, error } = await query;

      if (error) throw error;

      const csvData = data.map((t: any) => ({
        date: format(new Date(t.transaction_date), 'yyyy-MM-dd HH:mm:ss'),
        ledger: t.ledger?.name || '',
        amount: t.amount,
        currency: t.currency_code || 'USD',
        type: t.type?.name || '',
        category: t.category?.name || '',
        description: t.description || '',
      }));

      const csv = Papa.unparse(csvData);
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `transactions-${format(new Date(), 'yyyy-MM-dd')}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success(`Exported ${data.length} transactions`);
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export transactions');
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setImporting(true);
      setImportProgress({ current: 0, total: 0, message: funnyMessages[0] });

      if (!user) {
        toast.error('You must be signed in to import transactions.');
        setImporting(false);
        setImportProgress({ current: 0, total: 0, message: '' });
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        return;
      }

      const currentUserId = user.id;

      Papa.parse<Transaction>(file, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          try {
            const errors: string[] = [];
            const transactions: Array<{
              ledger_id: string;
              amount: number;
              transaction_date: string;
              currency_code: string;
              type_id: string | null;
              category_id: string | null;
              description: string;
              created_by: string;
            }> = [];
            setImportProgress({ current: 0, total: results.data.length, message: funnyMessages[0] });

            for (let i = 0; i < results.data.length; i++) {
              const row = results.data[i];
              const rowNum = i + 2;
              setImportProgress(prev => ({ ...prev, current: i + 1 }));

              if (!row.date || !row.ledger || !row.amount || !row.currency) {
                errors.push(`Row ${rowNum}: Missing required fields (date, ledger, amount, currency)`);
                continue;
              }

              const { data: ledger } = await supabase
                .from('ledgers')
                .select('id')
                .eq('name', row.ledger)
                .maybeSingle();

              if (!ledger) {
                errors.push(`Row ${rowNum}: Ledger "${row.ledger}" not found`);
                continue;
              }

              const { data: currency } = await supabase
                .from('currencies')
                .select('code')
                .eq('code', row.currency.toUpperCase())
                .maybeSingle();

              if (!currency) {
                errors.push(`Row ${rowNum}: Currency "${row.currency}" not found`);
                continue;
              }

              let typeId = null;
              if (row.type) {
                const { data: type } = await supabase
                  .from('transaction_types')
                  .select('id')
                  .eq('name', row.type)
                  .maybeSingle();

                if (!type) {
                  errors.push(`Row ${rowNum}: Transaction type "${row.type}" not found`);
                  continue;
                }
                typeId = type.id;
              }

              if (!typeId) {
                const amount = parseFloat(row.amount);
                const { data: defaultType } = await supabase
                  .from('transaction_types')
                  .select('id')
                  .eq('name', amount >= 0 ? 'Income' : 'Expense')
                  .maybeSingle();

                typeId = defaultType?.id || null;
              }

              let categoryId = null;
              if (row.category) {
                const { data: category } = await supabase
                  .from('transaction_categories')
                  .select('id')
                  .ilike('name', row.category)
                  .maybeSingle();

                categoryId = category?.id || null;
              }

              const amount = parseFloat(row.amount);
              if (isNaN(amount)) {
                errors.push(`Row ${rowNum}: Invalid amount "${row.amount}"`);
                continue;
              }

              // Parse the date string and convert to ISO format
              const dateStr = row.date.trim();
              let transactionDate: string;

              // Check if date includes time (YYYY-MM-DD HH:mm:ss or similar)
              if (dateStr.includes(':')) {
                // Has time component - parse as local time and convert to UTC
                const parsedDate = new Date(dateStr);
                transactionDate = parsedDate.toISOString();
              } else {
                // Date only - append time as midnight
                transactionDate = `${dateStr}T00:00:00.000Z`;
              }

              const description = row.description?.trim() || 'Imported transaction';

              transactions.push({
                ledger_id: ledger.id,
                amount: amount,
                transaction_date: transactionDate,
                currency_code: currency.code,
                type_id: typeId,
                category_id: categoryId,
                description,
                created_by: currentUserId,
              });
            }

            if (transactions.length > 0) {
              let successCount = 0;

              for (let index = 0; index < transactions.length; index++) {
                const prepared = transactions[index];
                const amountValue = Number(prepared.amount);
                const entryType = amountValue >= 0 ? 'debit' : 'credit';
                const offsetEntryType = entryType === 'debit' ? 'credit' : 'debit';

                const { error: rpcError } = await supabase.rpc('create_transaction_with_entries', {
                  transaction_input: {
                    ...prepared,
                  },
                  entry_inputs: [
                    {
                      ledger_id: prepared.ledger_id,
                      entry_type: entryType,
                      amount: Math.abs(amountValue),
                      description: prepared.description,
                    },
                    {
                      ledger_id: prepared.ledger_id,
                      entry_type: offsetEntryType,
                      amount: Math.abs(amountValue),
                      description: `${prepared.description} offset`,
                    },
                  ],
                });

                if (rpcError) {
                  console.error('Failed to import transaction', rpcError);
                  errors.push(`Row ${index + 2}: ${rpcError.message || 'Failed to create transaction'}`);
                  continue;
                }

                successCount += 1;
                setImportProgress({
                  current: index + 1,
                  total: transactions.length,
                  message: `Imported ${index + 1} of ${transactions.length}`,
                });
              }

              if (successCount > 0) {
                toast.success(
                  `Successfully imported ${successCount} transaction${successCount === 1 ? '' : 's'}`
                );
                onImportSuccess();
              }

            } else if (errors.length === 0) {
              toast.error('No valid transactions found in CSV');
            }

            if (errors.length > 0) {
              toast.error(
                <div>
                  <p className="font-bold">Import completed with errors:</p>
                  <ul className="list-disc pl-5 mt-2 text-sm max-h-48 overflow-y-auto">
                    {errors.slice(0, 5).map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                    {errors.length > 5 && <li>...and {errors.length - 5} more errors</li>}
                  </ul>
                </div>,
                { duration: 8000 }
              );
            }
          } catch (error) {
            console.error('Import error:', error);
            toast.error('Failed to import transactions');
          } finally {
            setImporting(false);
            setImportProgress({ current: 0, total: 0, message: '' });
            if (fileInputRef.current) {
              fileInputRef.current.value = '';
            }
          }
        },
        error: (error) => {
          console.error('Parse error:', error);
          toast.error('Failed to parse CSV file');
          setImporting(false);
          setImportProgress({ current: 0, total: 0, message: '' });
        },
      });
    } catch (error) {
      console.error('Import error:', error);
      toast.error('Failed to import transactions');
      setImporting(false);
      setImportProgress({ current: 0, total: 0, message: '' });
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button
          onClick={handleDownloadTemplate}
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-ledger-accent to-ledger-purple px-4 py-2 text-xs font-semibold text-white shadow-glow transition hover:opacity-90"
          title="Download CSV Template"
        >
          <FileText className="h-4 w-4" />
          <span>CSV Template</span>
        </button>

        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-ledger-accent to-ledger-purple px-4 py-2 text-xs font-semibold text-white shadow-glow transition hover:opacity-90 disabled:opacity-50"
          title={importing ? 'Importing...' : 'Import CSV'} 
        >
          <Upload className="h-4 w-4" />
          <span>{importing ? 'Importing...' : 'CSV'}</span>
        </button>

        <button
          onClick={handleExport}
          disabled={exporting}
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-ledger-accent to-ledger-purple px-4 py-2 text-xs font-semibold text-white shadow-glow transition hover:opacity-90 disabled:opacity-50"
          title={exporting ? 'Exporting...' : 'Export CSV'}
        >
          <Download className="h-4 w-4" />
          <span>{exporting ? 'Exporting...' : 'CSV'}</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          onChange={handleImport}
          className="hidden"
        />
      </div>

      {importing && importProgress.total > 0 && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 transform animate-in fade-in zoom-in duration-300">
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-income-100 to-primary-100 rounded-full mb-4">
                <Upload className="h-8 w-8 text-income-600 animate-bounce" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-2">
                Importing Transactions
              </h3>
              <p className="text-lg font-medium text-income-600 animate-pulse">
                {importProgress.message}
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between text-sm font-medium text-gray-700">
                <span>Progress</span>
                <span className="text-income-600">
                  {importProgress.current} / {importProgress.total}
                </span>
              </div>

              <div className="relative">
                <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden shadow-inner">
                  <div
                    className="bg-gradient-to-r from-income-500 via-income-600 to-primary-500 h-4 rounded-full transition-all duration-500 ease-out shadow-lg relative overflow-hidden"
                    style={{ width: `${(importProgress.current / importProgress.total) * 100}%` }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-30 animate-shimmer"></div>
                  </div>
                </div>
                <div className="text-center mt-2 text-xl font-bold text-gray-800">
                  {Math.round((importProgress.current / importProgress.total) * 100)}%
                </div>
              </div>

              <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-r">
                <p className="text-sm text-yellow-800 font-medium text-center">
                  Please don't close this window or refresh the page
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
