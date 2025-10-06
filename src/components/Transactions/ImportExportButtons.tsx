import { useState, useRef } from 'react';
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
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDownloadTemplate = () => {
    const templateData = [
      {
        date: '2025-01-15',
        ledger: 'Personal Checking',
        amount: '1500.00',
        type: 'Income',
        description: 'Monthly Salary',
        reference: 'SAL-2025-01',
        notes: 'January salary payment'
      },
      {
        date: '2025-01-16',
        ledger: 'Personal Checking',
        amount: '-45.50',
        type: 'Expense',
        description: 'Groceries',
        reference: 'GRC-001',
        notes: 'Weekly grocery shopping'
      },
      {
        date: '2025-01-20',
        ledger: 'Business Account',
        amount: '2500.00',
        type: 'Income',
        description: 'Client Payment',
        reference: 'INV-1234',
        notes: 'Payment for Project Alpha'
      },
      {
        date: '2025-01-22',
        ledger: 'Personal Checking',
        amount: '-120.00',
        type: 'Expense',
        description: 'Utilities',
        reference: 'UTIL-JAN',
        notes: 'Electric and water bill'
      },
      {
        date: '2025-01-25',
        ledger: 'Business Account',
        amount: '-300.00',
        type: 'Expense',
        description: 'Office Supplies',
        reference: 'OFF-456',
        notes: 'Printer and paper'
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

      Papa.parse<Transaction>(file, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          try {
            const errors: string[] = [];
            const transactions: any[] = [];

            for (let i = 0; i < results.data.length; i++) {
              const row = results.data[i];
              const rowNum = i + 2;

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
                reference_number: row.reference || null,
                notes: row.notes || null,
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
            if (fileInputRef.current) {
              fileInputRef.current.value = '';
            }
          }
        },
        error: (error) => {
          console.error('Parse error:', error);
          toast.error('Failed to parse CSV file');
          setImporting(false);
        },
      });
    } catch (error) {
      console.error('Import error:', error);
      toast.error('Failed to import transactions');
      setImporting(false);
    }
  };

  return (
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
  );
}
