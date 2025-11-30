import { useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { LogOut, Mail, Moon, SunMedium } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../hooks/useAuth';

interface HeaderControlsProps {
  className?: string;
}

export default function HeaderControls({ className = '' }: HeaderControlsProps) {
  const { theme, toggleTheme } = useTheme();
  const { profile, user, signOut } = useAuth();
  const [openProfile, setOpenProfile] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpenProfile(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const avatarUrl = useMemo(() => {
    const name = profile?.full_name || user?.email || 'User';
    const encoded = encodeURIComponent(name);
    return (
      profile?.avatar_url ||
      `https://ui-avatars.com/api/?name=${encoded}&background=FF5722&color=ffffff&size=128`
    );
  }, [profile?.avatar_url, profile?.full_name, user?.email]);

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <button
        onClick={toggleTheme}
        className="flex h-12 w-12 items-center justify-center rounded-2xl border border-black/5 bg-slate-100 text-slate-900 shadow-inner shadow-black/10 transition hover:bg-slate-200 dark:border-white/10 dark:bg-[#1F1F23] dark:text-white dark:hover:bg-black/70"
        aria-label="Toggle theme"
      >
        {theme === 'dark' ? <SunMedium size={22} /> : <Moon size={22} />}
      </button>

      <div className="relative" ref={menuRef}>
        <button
          onClick={() => setOpenProfile((prev) => !prev)}
          className="flex h-12 w-12 items-center justify-center rounded-2xl border border-black/5 bg-slate-100 text-left shadow-inner shadow-black/5 transition hover:bg-slate-200 dark:border-white/10 dark:bg-white/10 dark:hover:bg-white/20"
          aria-label="Open profile menu"
        >
          <img src={avatarUrl} alt={profile?.full_name || 'User avatar'} className="h-10 w-10 rounded-2xl object-cover" />
        </button>

        {openProfile && (
          <div className="absolute right-0 mt-3 w-64 rounded-3xl border border-black/5 bg-white p-4 shadow-xl shadow-black/10 dark:border-white/10 dark:bg-[#1F1F23]">
            <div className="flex items-center gap-3 border-b border-black/5 pb-3 dark:border-white/10">
              <img src={avatarUrl} alt="Profile" className="h-12 w-12 rounded-2xl object-cover" />
              <div>
                <p className="text-sm font-semibold">{profile?.full_name || 'Guest User'}</p>
                <p className="flex items-center gap-1 text-xs text-slate-500 dark:text-white/60">
                  <Mail size={14} /> {user?.email || 'guest@example.com'}
                </p>
              </div>
            </div>
            <div className="mt-3 text-xs text-slate-500 dark:text-white/50">
              <p>Plan: Premium Trial</p>
              <p>Member since: {profile?.created_at ? format(new Date(profile.created_at), 'MMM yyyy') : '2024'}</p>
            </div>
            <button
              onClick={async () => {
                await signOut();
                setOpenProfile(false);
              }}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-ledger-accent px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
            >
              <LogOut size={16} /> Logout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
