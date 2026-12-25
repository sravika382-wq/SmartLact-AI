import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { LogOut, Upload, History, Info, Menu, Shield, Sun, Moon, MessageSquare } from 'lucide-react';
import { ThemeContext } from '../App';

const Navbar = ({ user }) => {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = React.useState(false);
  const { isDarkMode, toggleTheme } = React.useContext(ThemeContext);

  const handleLogout = async () => {
    try {
      await axios.post('/auth/logout');
      navigate('/');
      window.location.reload();
    } catch (err) {
      console.error('Logout failed', err);
    }
  };

  const navLinks = [
    { 
      to: user?.role === 'admin' ? '/admin' : '/home',
      icon: (
        <span className="font-extrabold text-xl tracking-tighter flex items-center gap-2 group">
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-primary to-secondary rounded-full blur opacity-25 group-hover:opacity-100 transition duration-300"></div>
            <img 
              src="/Cow Logo Design.jpg" 
              alt="Logo" 
              className="relative w-8 h-8 object-contain rounded-full border-2 border-indigo-500/20 dark:border-white/50 shadow-sm bg-white" 
            />
          </div>
          <span className="font-black tracking-tighter text-[var(--text-main)] transition-colors duration-300">
            SMARTLACT AI
          </span>
        </span>
      ), 
      exact: true, 
      className: "mr-6" 
    },
    { to: '/upload', icon: <Upload className="w-4 h-4" />, label: 'Upload', userOnly: true },
    { to: '/history', icon: <History className="w-4 h-4" />, label: 'History', userOnly: true },
    { to: '/about', icon: <Info className="w-4 h-4" />, label: 'About', userOnly: true },
    { to: '/support', icon: <MessageSquare className="w-4 h-4" />, label: 'Support', userOnly: true },
  ].filter(link => !link.userOnly || user?.role !== 'admin');

  // Add admin link if user is admin
  if (user?.role === 'admin') {
    navLinks.push({
      to: '/admin',
      icon: <Shield className="w-4 h-4" />,
      label: 'Admin',
      isAdmin: true
    });
  }

  return (
    <nav className="sticky top-0 z-50 border-b border-[var(--border-color)] bg-[var(--nav-bg)] backdrop-blur-md shadow-xl transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center">
            {navLinks.slice(0, 1).map((link, idx) => (
              <NavLink key={idx} to={link.to} className={`flex items-center gap-2 hover:scale-105 transition-all duration-300 ${link.className || ''}`}>
                {link.icon}
              </NavLink>
            ))}
            <div className="hidden md:flex items-center gap-1 ml-4">
              {navLinks.slice(1).map((link, idx) => (
                <NavLink 
                  key={idx} 
                  to={link.to} 
                  className={({ isActive }) => `
                    flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-bold transition-all duration-300
                    ${link.isAdmin
                      ? (isActive 
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-300 shadow-inner translate-y-[-1px] border border-amber-400/30' 
                          : 'text-amber-600/80 dark:text-amber-300/80 hover:bg-amber-500/5 dark:hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-300 hover:translate-y-[-1px] border border-transparent hover:border-amber-400/20')
                      : (isActive 
                          ? 'bg-black/10 dark:bg-white/10 text-[var(--text-main)] shadow-inner translate-y-[-1px]' 
                          : 'text-[var(--text-muted)] hover:bg-black/5 dark:hover:bg-white/5 hover:text-[var(--text-main)] hover:translate-y-[-1px]')
                    }
                  `}
                >
                  {link.icon}
                  {link.label}
                </NavLink>
              ))}
            </div>
          </div>
          <div className="hidden md:flex items-center gap-4">
            {user?.role === 'admin' && (
              <span className="text-[8px] font-black uppercase tracking-widest text-amber-400/70 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-400/20">
                Admin
              </span>
            )}
            
            {/* Premium Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="relative w-12 h-6 rounded-full bg-black/5 dark:bg-white/10 border border-[var(--border-color)] transition-all duration-500 overflow-hidden group shadow-inner"
              title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              <div className={`absolute top-0.5 w-5 h-5 rounded-full transition-all duration-500 flex items-center justify-center ${
                isDarkMode ? 'left-6 bg-slate-800' : 'left-0.5 bg-white shadow-sm'
              }`}>
                {isDarkMode ? (
                  <Moon className="w-3 h-3 text-violet-400" />
                ) : (
                  <Sun className="w-3 h-3 text-amber-500" />
                )}
              </div>
            </button>

            <button 
              onClick={handleLogout} 
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-bold text-rose-500 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all duration-300"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
          <div className="-mr-2 flex md:hidden">
            <button 
              onClick={() => setIsOpen(!isOpen)} 
              className="inline-flex items-center justify-center p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-black/5 dark:hover:bg-white/10 focus:outline-none transition-all"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {isOpen && (
        <div className="md:hidden border-t border-[var(--border-color)] animate-in fade-in slide-in-from-top-2">
          <div className="px-3 pt-4 pb-6 space-y-1.5 bg-[var(--nav-bg)]">
            {navLinks.slice(1).map((link, idx) => (
              <NavLink 
                key={idx} 
                to={link.to} 
                onClick={() => setIsOpen(false)} 
                className={({ isActive }) => `
                  flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-bold transition-all
                  ${link.isAdmin
                    ? (isActive ? 'bg-amber-500/10 text-amber-600 dark:text-amber-300 shadow-lg border border-amber-400/30' : 'text-amber-600/80 dark:text-amber-300/80 hover:bg-amber-500/5 dark:hover:bg-amber-500/10')
                    : (isActive ? 'bg-black/5 dark:bg-white/10 text-[var(--text-main)] shadow-lg' : 'text-[var(--text-muted)] hover:bg-black/5 dark:hover:bg-white/5')
                  }
                `}
              >
                {link.icon}
                {link.label}
              </NavLink>
            ))}
            <div className="pt-3 border-t border-[var(--border-color)] flex items-center justify-between px-4 py-3">
              <span className="text-sm font-bold text-[var(--text-muted)]">Theme Mode</span>
              <button
                onClick={toggleTheme}
                className="relative w-12 h-6 rounded-full bg-black/5 dark:bg-white/10 border border-[var(--border-color)] transition-all duration-500 overflow-hidden group shadow-inner"
              >
                <div className={`absolute top-0.5 w-5 h-5 rounded-full transition-all duration-500 flex items-center justify-center ${
                  isDarkMode ? 'left-6 bg-slate-800' : 'left-0.5 bg-white shadow-sm'
                }`}>
                  {isDarkMode ? (
                    <Moon className="w-3 h-3 text-violet-400" />
                  ) : (
                    <Sun className="w-3 h-3 text-amber-500" />
                  )}
                </div>
              </button>
            </div>
            <div className="pt-3 border-t border-[var(--border-color)]">
              <button 
                onClick={handleLogout} 
                className="flex w-full items-center gap-3 px-4 py-3 rounded-lg text-sm font-bold text-rose-500 hover:bg-rose-500/10 transition-all"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
