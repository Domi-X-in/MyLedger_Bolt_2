import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { Users, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

type User = Database['public']['Tables']['users']['Row'];

export default function UserManagement() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) setUsers(data);
    } catch (error: any) {
      toast.error('Failed to load users');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const toggleRole = async (userId: string, isCurrentlyAdmin: boolean) => {
    try {
      const { error } = await supabase
        .from('users')
        .update({ is_admin: !isCurrentlyAdmin })
        .eq('id', userId);

      if (error) throw error;

      toast.success(`User role updated to ${!isCurrentlyAdmin ? 'admin' : 'user'}`);
      fetchUsers();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update user role');
      console.error(error);
    }
  };


  if (loading) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/80 px-6 py-10 text-center text-slate-500 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/80 dark:text-white/70">
        Loading users...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-white/10 bg-white/95 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/70">
        <div className="overflow-x-auto rounded-3xl">
          <table className="min-w-full text-left text-sm text-slate-600 dark:text-white/70">
            <thead className="bg-white/70 text-xs uppercase tracking-wide text-slate-500 dark:bg-white/5 dark:text-white/50">
              <tr>
                <th className="px-6 py-3 font-semibold">
                Email
              </th>
                <th className="px-6 py-3 font-semibold">
                Role
              </th>
                <th className="px-6 py-3 font-semibold">
                Created
              </th>
                <th className="px-6 py-3 font-semibold">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/40 dark:divide-white/10">
            {users.map((user) => (
              <tr key={user.id} className="transition hover:bg-ledger-purple/5 dark:hover:bg-white/5">
                <td className="px-6 py-4">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{user.email}</div>
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                      user.is_admin
                        ? 'bg-ledger-purple/20 text-ledger-purple'
                        : 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-white/70'
                    }`}
                  >
                    {user.is_admin ? 'Admin' : 'User'}
                  </span>
                </td>
                <td className="px-6 py-4 text-sm text-slate-500 dark:text-white/60">
                  {format(new Date(user.created_at), 'MMM dd, yyyy')}
                </td>
                <td className="px-6 py-4 text-sm">
                  <button
                    onClick={() => toggleRole(user.id, user.is_admin)}
                    className="inline-flex items-center gap-2 rounded-2xl border border-ledger-purple/30 px-4 py-2 font-semibold text-ledger-purple transition hover:bg-ledger-purple/10 dark:border-white/10 dark:text-white dark:hover:bg-white/10"
                  >
                    <Shield className="h-4 w-4" />
                    Change to {user.is_admin ? 'User' : 'Admin'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {users.length === 0 && (
        <div className="rounded-2xl border border-dashed border-white/20 px-6 py-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-white/60">
          No users found
        </div>
      )}
    </div>
  </div>
);
}
