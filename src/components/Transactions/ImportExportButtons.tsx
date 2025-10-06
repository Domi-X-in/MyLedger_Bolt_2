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
  type: string;
  description: string;
  reference?: string;
  notes?: string;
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
        date: '2025-01-15',
        ledger: 'Personal Checking',
        amount: '1500.00',
        type: 'Income',
        description: 'Monthly Salary'
      },
      {
        date: '2025-01-16',
        ledger: 'Personal Checking',
        amount: '-45.50',
        type: 'Expense',
        description: 'Groceries'
      },
      {
        date: '2025-01-20',
        ledger: 'Business Account',
        amount: '2500.00',
        type: 'Income',
        description: 'Client Payment'
      },
      {
        date: '2025-01-22',
        ledger: 'Personal Checking',
        amount: '-120.00',
        type: 'Expense',
        description: 'Utilities'
      },
      {
        date: '2025-01-25',
        ledger: 'Business Account',
        amount: '-300.00',
        type: 'Expense',
        description: 'Office Supplies'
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
          type:type_id(name)
        `)
        .order('transaction_date', { ascending: false });

      if (selectedLedgerId && selectedLedgerId !== 'all') {
        query = query.eq('ledger_id', selectedLedgerId);
      }

      const { data, error } = await query;

      if (error) throw error;

      const csvData = data.map((t: any) => ({
        date: t.transaction_date,
        ledger: t.ledger?.name || '',
        amount: t.amount,
        type: t.type?.name || '',
        description: t.description || '',
        reference: t.reference_number || '',
        notes: t.notes || '',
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

      Papa.parse<Transaction>(file, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          try {
            const errors: string[] = [];
            const transactions: any[] = [];
            setImportProgress({ current: 0, total: results.data.length, message: funnyMessages[0] });

            for (let i = 0; i < results.data.length; i++) {
              const row = results.data[i];
              const rowNum = i + 2;
              setImportProgress(prev => ({ ...prev, current: i + 1 }));

              if (!row.date || !row.ledger || !row.amount) {
                errors.push(`Row ${rowNum}: Missing required fields (date, ledger, amount)`);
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

              let typeId = null;
              if (row.type) {
                const { data: type } = await supabase
                  .from('transaction_types')
                  .select('id')
                  .eq('name', row.type)
                  .maybeSingle();

                typeId = type?.id || null;
              }

              const amount = parseFloat(row.amount);
              if (isNaN(amount)) {
                errors.push(`Row ${rowNum}: Invalid amount "${row.amount}"`);
                continue;
              }

              transactions.push({
                ledger_id: ledger.id,
                amount: amount,
                transaction_date: row.date,
                type_id: typeId,
                description: row.description || null,
                created_by: user?.id,
              });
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

            if (transactions.length > 0) {
              const { error: insertError } = await supabase
                .from('transactions')
                .insert(transactions);

              if (insertError) throw insertError;

              for (const transaction of transactions) {
                const transactionId = (await supabase
                  .from('transactions')
                  .select('id')
                  .eq('ledger_id', transaction.ledger_id)
                  .eq('amount', transaction.amount)
                  .eq('transaction_date', transaction.transaction_date)
                  .order('created_at', { ascending: false })
                  .limit(1)
                  .maybeSingle())?.data?.id;

                if (transactionId) {
                  await supabase.from('transaction_entries').insert([
                    {
                      transaction_id: transactionId,
                      ledger_id: transaction.ledger_id,
                      entry_type: transaction.amount >= 0 ? 'debit' : 'credit',
                      amount: Math.abs(transaction.amount),
                      description: transaction.description || 'Transaction entry',
                    },
                    {
                      transaction_id: transactionId,
                      ledger_id: transaction.ledger_id,
                      entry_type: transaction.amount >= 0 ? 'credit' : 'debit',
                      amount: Math.abs(transaction.amount),
                      description: 'Offsetting entry',
                    },
                  ]);

                  await supabase.rpc('update_ledger_balance', {
                    p_ledger_id: transaction.ledger_id,
                    p_amount: transaction.amount,
                  });
                }
              }

              toast.success(`Successfully imported ${transactions.length} transactions`);
              onImportSuccess();
            } else if (errors.length === 0) {
              toast.error('No valid transactions found in CSV');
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
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button
          onClick={handleDownloadTemplate}
          className="inline-flex items-center px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-lg transition text-sm"
        >
          <FileText className="h-4 w-4 mr-2" />
          Download Template
        </button>

        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          className="inline-flex items-center px-3 py-2 bg-income-600 hover:bg-income-700 text-white font-medium rounded-lg transition disabled:opacity-50 text-sm"
        >
          <Upload className="h-4 w-4 mr-2" />
          {importing ? 'Importing...' : 'Import CSV'}
        </button>

        <button
          onClick={handleExport}
          disabled={exporting}
          className="inline-flex items-center px-3 py-2 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg transition disabled:opacity-50 text-sm"
        >
          <Download className="h-4 w-4 mr-2" />
          {exporting ? 'Exporting...' : 'Export CSV'}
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
        <div className="bg-gradient-to-r from-income-50 to-primary-50 border-2 border-income-300 rounded-lg p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-gray-800">
              {importProgress.message}
            </p>
            <p className="text-sm font-medium text-gray-700">
              {importProgress.current} / {importProgress.total}
            </p>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden shadow-inner">
            <div
              className="bg-gradient-to-r from-income-500 to-income-600 h-3 rounded-full transition-all duration-300 ease-out shadow-sm"
              style={{ width: `${(importProgress.current / importProgress.total) * 100}%` }}
            />
          </div>
          <p className="text-xs text-gray-600 mt-2 text-center italic">
            Please don't close this window or refresh the page
          </p>
        </div>
      )}
    </div>
  );
}
