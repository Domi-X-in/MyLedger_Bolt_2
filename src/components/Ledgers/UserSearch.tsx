import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { Search, X } from 'lucide-react';
import toast from 'react-hot-toast';

type User = Database['public']['Tables']['users']['Row'];

interface UserSearchProps {
  onSelect: (user: User) => void;
  excludeUserIds?: string[];
}

export default function UserSearch({ onSelect, excludeUserIds = [] }: UserSearchProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const handleSearch = async (term: string) => {
    setSearchTerm(term);

    if (term.length < 3) {
      setSearchResults([]);
      setShowResults(false);
      return;
    }

    setIsSearching(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();

      let query = supabase
        .from('users')
        .select('*')
        .ilike('email', `%${term}%`)
        .neq('id', user?.id || '');

      if (excludeUserIds.length > 0) {
        query = query.not('id', 'in', `(${excludeUserIds.join(',')})`);
      }

      const { data, error } = await query.limit(5);

      if (error) throw error;

      setSearchResults(data || []);
      setShowResults(true);
    } catch (error: any) {
      toast.error('Failed to search users');
      console.error(error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelect = (user: User) => {
    onSelect(user);
    setSearchTerm('');
    setSearchResults([]);
    setShowResults(false);
  };

  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400 dark:text-white/50 pointer-events-none" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="Search by email..."
          className="w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent dark:border-white/20 dark:bg-ledger-charcoal dark:text-white"
        />
        {searchTerm && (
          <button
            onClick={() => {
              setSearchTerm('');
              setSearchResults([]);
              setShowResults(false);
            }}
            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:text-white/60 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {showResults && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto dark:bg-ledger-charcoal dark:border-white/10">
          {isSearching ? (
            <div className="p-4 text-center text-gray-500 dark:text-white/70">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-600 mx-auto"></div>
            </div>
          ) : searchResults.length > 0 ? (
            searchResults.map((user) => (
              <button
                key={user.id}
                onClick={() => handleSelect(user)}
                className="w-full px-4 py-3 text-left hover:bg-gray-50 border-b border-gray-100 last:border-b-0 transition dark:hover:bg-white/10 dark:border-white/5"
              >
                <div className="font-medium text-gray-900 dark:text-white">{user.email}</div>
                {user.full_name && (
                  <div className="text-sm text-gray-500 dark:text-white/70">{user.full_name}</div>
                )}
              </button>
            ))
          ) : (
            <div className="p-4 text-center text-gray-500 dark:text-white/70">
              No users found
            </div>
          )}
        </div>
      )}
    </div>
  );
}
