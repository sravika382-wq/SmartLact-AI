import React, { useState, useEffect, useContext } from 'react';
import api from '../utils/api';
import { User, X, BarChart3, Mail, Database, Sun, Moon } from 'lucide-react';
import { ThemeContext } from '../App';
import Switch from './Switch';

const UserProfile = ({ user }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [stats, setStats] = useState({ totalScans: 0 });
  const [loading, setLoading] = useState(false);
  const { isDarkMode, toggleTheme } = useContext(ThemeContext);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/history/stats');
      setStats(data);
    } catch (err) {
      console.error('Failed to fetch stats', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStats();
    }
  }, [isOpen]);

  if (!user) return null;

  return (
    <>
      {/* Floating Button */}
      <div className="fixed bottom-6 right-6 z-40">
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-3 bg-[var(--nav-bg)] hover:scale-105 text-[var(--text-main)] font-semibold py-3 px-5 rounded-full shadow-2xl backdrop-blur-md border border-[var(--border-color)] transition-all group"
        >
          <div className="w-8 h-8 bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white rounded-full flex items-center justify-center shadow-lg">
            <User className="w-5 h-5" />
          </div>
          <span className="hidden md:block">Profile ({user.name})</span>
        </button>
      </div>

      {/* Profile Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:justify-end p-4 bg-black/60 backdrop-blur-md transition-all animate-in fade-in duration-200">
          <div className="bg-[var(--input-bg)] border border-[var(--border-color)] w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden animate-in slide-in-from-right-8 duration-300 md:mr-10">
            <div className="relative p-8 bg-[var(--nav-bg)] text-[var(--text-main)] border-b border-[var(--border-color)]">
              <button 
                onClick={() => setIsOpen(false)}
                className="absolute top-4 right-4 p-2 hover:bg-black/5 dark:hover:bg-white/5 text-[var(--text-muted)] hover:text-[var(--text-main)] rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="flex flex-col items-center">
                <div className="w-20 h-20 bg-violet-500/10 rounded-full flex items-center justify-center border-2 border-violet-500/30 mb-4 shadow-inner">
                  <User className="w-10 h-10 text-violet-500" />
                </div>
                <h3 className="text-2xl font-black tracking-tight">{user.name}</h3>
                <p className="text-[var(--text-muted)] flex items-center gap-2 text-sm mt-1 font-medium">
                  <Mail className="w-4 h-4" /> {user.email}
                </p>
              </div>
            </div>

            <div className="p-8 space-y-6 bg-[var(--input-bg)]">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-[var(--text-muted)] text-[10px] font-black uppercase tracking-widest">Platform Settings</h4>
                </div>
                
                <div className="w-full p-4 bg-[var(--nav-bg)] rounded-2xl border border-[var(--border-color)] flex items-center justify-between group transition-all hover:border-violet-500/50">
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-xl transition-colors ${isDarkMode ? 'bg-amber-500/10 text-amber-500' : 'bg-blue-500/10 text-blue-500'}`}>
                      {isDarkMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                    </div>
                    <div className="text-left">
                      <p className="text-[var(--text-main)] font-black text-sm">Theme Mode</p>
                      <p className="text-[var(--text-muted)] text-xs font-medium">{isDarkMode ? 'Dark' : 'Bright'} Mode Active</p>
                    </div>
                  </div>
                  <Switch 
                    checked={isDarkMode} 
                    onChange={toggleTheme} 
                    iconOn={<Moon className="w-3 h-3 text-violet-400" />}
                    iconOff={<Sun className="w-3 h-3 text-amber-500" />}
                  />
                </div>
              </div>

              <div>
                <h4 className="text-[var(--text-muted)] text-[10px] font-black uppercase tracking-widest mb-4">Activity Stats</h4>
                <div className="grid grid-cols-1 gap-4">
                  <div className="p-4 bg-[var(--nav-bg)] rounded-2xl border border-[var(--border-color)] flex items-center gap-4">
                    <div className="p-3 bg-violet-500/10 text-violet-500 rounded-xl">
                      <Database className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-[var(--text-main)] font-black text-2xl tracking-tight">
                        {loading ? '...' : stats.totalScans}
                      </p>
                      <p className="text-[var(--text-muted)] text-xs font-bold uppercase tracking-wider">Sonograms Analyzed</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--border-color)]">
                <div className="flex items-center gap-3 text-emerald-500 text-[10px] font-black uppercase tracking-widest">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                  <span>AI Engine Operational</span>
                </div>
              </div>
              
              <button
                onClick={() => setIsOpen(false)}
                className="w-full py-3.5 bg-[var(--btn-secondary)] hover:bg-black/5 dark:hover:bg-white/5 text-[var(--text-main)] font-black rounded-xl transition-all text-xs uppercase tracking-widest border border-[var(--border-color)] mt-2"
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default UserProfile;
