import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { X, UserPlus, Trash2, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import UserSearch from './UserSearch';

type Ledger = Database['public']['Tables']['ledgers']['Row'];
type LedgerPermission = Database['public']['Tables']['ledger_permissions']['Row'];
type User = Database['public']['Tables']['users']['Row'];

interface LedgerPermissionWithUser extends LedgerPermission {
  user?: User;
}

interface ShareLedgerModalProps {
  ledger: Ledger;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ShareLedgerModal({ ledger, onClose, onSuccess }: ShareLedgerModalProps) {
  const [permissions, setPermissions] = useState<LedgerPermissionWithUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [selectedRole, setSelectedRole] = useState<'viewer' | 'editor' | 'owner'>('viewer');

  useEffect(() => {
    fetchPermissions();
    getCurrentUser();
  }, [ledger.id]);

  const getCurrentUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      setCurrentUserId(user.id);
    }
  };

  const fetchPermissions = async () => {
    try {
      const { data, error } = await supabase
        .from('ledger_permissions')
        .select(`
          *,
          user:users!ledger_permissions_user_id_fkey(*)
        `)
        .eq('ledger_id', ledger.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setPermissions(data || []);
    } catch (error: any) {
      toast.error('Failed to load permissions');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectUser = (user: User) => {
    setSelectedUser(user);
    setSelectedRole('viewer');
  };

  const handleCancelSelection = () => {
    setSelectedUser(null);
    setSelectedRole('viewer');
  };

  const handleConfirmShare = async () => {
    if (!selectedUser) return;

    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();

      if (!currentUser) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('ledger_permissions')
        .insert({
          ledger_id: ledger.id,
          user_id: selectedUser.id,
          role: selectedRole,
          granted_by: currentUser.id,
        });

      if (error) throw error;

      await supabase
        .from('ledgers')
        .update({ is_shared: true })
        .eq('id', ledger.id);

      toast.success(`Shared with ${selectedUser.email}`);
      setSelectedUser(null);
      setSelectedRole('viewer');
      fetchPermissions();
      onSuccess();
    } catch (error: any) {
      if (error.code === '23505') {
        toast.error('User already has access to this ledger');
      } else {
        toast.error('Failed to share ledger');
      }
      console.error(error);
    }
  };

  const handleRemoveUser = async (permissionId: string) => {
    if (!confirm('Remove this user\'s access?')) return;

    try {
      const { error } = await supabase
        .from('ledger_permissions')
        .delete()
        .eq('id', permissionId);

      if (error) throw error;

      const remainingPermissions = permissions.filter(p => p.id !== permissionId);

      if (remainingPermissions.length === 0) {
        await supabase
          .from('ledgers')
          .update({ is_shared: false })
          .eq('id', ledger.id);
      }

      toast.success('Access removed');
      fetchPermissions();
      onSuccess();
    } catch (error: any) {
      toast.error('Failed to remove access');
      console.error(error);
    }
  };

  const handleUpdateRole = async (permissionId: string, newRole: 'editor' | 'viewer') => {
    try {
      const { error } = await supabase
        .from('ledger_permissions')
        .update({ role: newRole })
        .eq('id', permissionId);

      if (error) throw error;

      toast.success('Permission updated');
      fetchPermissions();
      onSuccess();
    } catch (error: any) {
      toast.error('Failed to update permission');
      console.error(error);
    }
  };

  const excludedUserIds = permissions.map(p => p.user_id);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Share Ledger</h2>
            <p className="text-sm text-gray-600 mt-1">{ledger.name}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Add People
            </label>
            {!selectedUser ? (
              <>
                <UserSearch
                  onSelect={handleSelectUser}
                  excludeUserIds={excludedUserIds}
                />
                <p className="text-xs text-gray-500 mt-2">
                  Search for users by email to share this ledger
                </p>
              </>
            ) : (
              <div className="border-2 border-primary-500 rounded-lg p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-gray-900">{selectedUser.email}</div>
                    {selectedUser.full_name && (
                      <div className="text-sm text-gray-500">{selectedUser.full_name}</div>
                    )}
                  </div>
                  <button
                    onClick={handleCancelSelection}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Permission Level
                  </label>
                  <div className="space-y-2">
                    <label className="flex items-start gap-3 p-3 border-2 rounded-lg cursor-pointer hover:bg-gray-50 transition">
                      <input
                        type="radio"
                        name="role"
                        value="viewer"
                        checked={selectedRole === 'viewer'}
                        onChange={(e) => setSelectedRole(e.target.value as 'viewer' | 'editor' | 'owner')}
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <div className="font-medium text-gray-900">Viewer</div>
                        <div className="text-sm text-gray-600">Can view transactions and balances</div>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-3 border-2 rounded-lg cursor-pointer hover:bg-gray-50 transition">
                      <input
                        type="radio"
                        name="role"
                        value="editor"
                        checked={selectedRole === 'editor'}
                        onChange={(e) => setSelectedRole(e.target.value as 'viewer' | 'editor' | 'owner')}
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <div className="font-medium text-gray-900">Editor</div>
                        <div className="text-sm text-gray-600">Can add, edit, and delete transactions</div>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-3 border-2 rounded-lg cursor-pointer hover:bg-gray-50 transition">
                      <input
                        type="radio"
                        name="role"
                        value="owner"
                        checked={selectedRole === 'owner'}
                        onChange={(e) => setSelectedRole(e.target.value as 'viewer' | 'editor' | 'owner')}
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <div className="font-medium text-gray-900">Owner</div>
                        <div className="text-sm text-gray-600">Full control including sharing and deletion</div>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleCancelSelection}
                    className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmShare}
                    className="flex-1 px-4 py-2 text-white bg-primary-600 hover:bg-primary-700 rounded-lg font-medium transition"
                  >
                    Share Ledger
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold text-gray-900">
                People with access
              </h3>
              <span className="text-sm text-gray-500">
                {permissions.length} {permissions.length === 1 ? 'person' : 'people'}
              </span>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
              </div>
            ) : permissions.length === 0 ? (
              <div className="text-center py-8 bg-gray-50 rounded-lg">
                <UserPlus className="h-12 w-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-600">No one else has access yet</p>
                <p className="text-sm text-gray-500 mt-1">
                  Use the search above to share this ledger
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {permissions.map((permission) => (
                  <div
                    key={permission.id}
                    className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition"
                  >
                    <div className="flex-1">
                      <div className="font-medium text-gray-900">
                        {permission.user?.email}
                      </div>
                      {permission.user?.full_name && (
                        <div className="text-sm text-gray-500">
                          {permission.user.full_name}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={permission.role}
                        onChange={(e) => handleUpdateRole(permission.id, e.target.value as 'editor' | 'viewer')}
                        className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      >
                        <option value="viewer">Viewer</option>
                        <option value="editor">Editor</option>
                        <option value="owner">Owner</option>
                      </select>

                      <button
                        onClick={() => handleRemoveUser(permission.id)}
                        className="p-2 text-gray-400 hover:text-expense-600 hover:bg-expense-50 rounded-lg transition"
                        title="Remove access"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Shield className="h-5 w-5 text-blue-600 mt-0.5" />
              <div className="text-sm">
                <div className="font-medium text-blue-900 mb-1">Permission levels</div>
                <ul className="text-blue-800 space-y-1">
                  <li><strong>Viewer:</strong> Can view transactions and balances</li>
                  <li><strong>Editor:</strong> Can add, edit, and delete transactions</li>
                  <li><strong>Owner:</strong> Full control including sharing and deletion</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 p-6 border-t border-gray-200">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
