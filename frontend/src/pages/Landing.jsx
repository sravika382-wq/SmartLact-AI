import React, { useState, useContext } from 'react';
import AuthModal from '../components/AuthModal';
import { ThemeContext } from '../App';
import { Sun, Moon } from 'lucide-react';

const Landing = ({ setIsAuthenticated }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('login');
  const { isDarkMode, toggleTheme } = useContext(ThemeContext);

  const openModal = (mode) => {
    setModalMode(mode);
    setIsModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-transparent flex flex-col items-center relative overflow-hidden">
      {/* Decorative background blobs - scaled down */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-pink-500/10 rounded-full blur-[100px] -z-10 animate-pulse"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-violet-500/10 rounded-full blur-[120px] -z-10"></div>

      {/* Navbar overlay for Landing - scaled down */}
      <header className="w-full max-w-6xl px-6 py-6 flex justify-between items-center z-20">
        <div className="flex items-center gap-2 group cursor-pointer" onClick={() => window.location.reload()}>
          <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-violet-600 dark:from-rose-500 dark:to-orange-500 rounded-xl shadow-lg flex items-center justify-center transform group-hover:rotate-6 transition-all duration-500">
            <span className="text-white font-black text-xl">S</span>
          </div>
          <h1 className="text-2xl font-black tracking-tighter text-[var(--text-main)] transition-colors duration-300">
            SMARTLACT AI
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 text-[var(--text-muted)] hover:text-[var(--text-main)] border border-[var(--border-color)] hover:border-violet-500/30 transition-all group mr-2"
            title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {isDarkMode ? (
              <Sun className="w-4 h-4 group-hover:rotate-45 transition-transform duration-500" />
            ) : (
              <Moon className="w-4 h-4 group-hover:-rotate-12 transition-transform duration-500" />
            )}
          </button>

          <button
            onClick={() => openModal('login')}
            className="px-6 py-2 rounded-xl font-bold text-sm text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-black/5 dark:hover:bg-white/5 transition-all"
          >
            Login
          </button>
          <button
            onClick={() => openModal('signup')}
            className="px-6 py-2 rounded-xl font-bold text-sm text-white bg-primary hover:bg-secondary shadow-lg shadow-indigo-200 transition-all hover:-translate-y-0.5"
          >
            Sign Up
          </button>
        </div>
      </header>

      <main className="max-w-6xl w-full px-6 flex flex-col z-10">
        {/* Hero Section - Scaled down */}
        <section className="flex flex-col lg:flex-row items-center justify-between gap-12 py-12 lg:py-20">
          <div className="w-full lg:w-1/2 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-black text-[10px] mb-6 uppercase tracking-widest shadow-sm">
              <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]"></span>
              Clinical Grade
            </div>
            <h2 className="text-4xl md:text-5xl font-black text-[var(--text-main)] tracking-tight leading-[1.1] mb-6 flex items-center gap-6">
              <img src="/Cow Logo Design.jpg" className="w-16 h-16 rounded-2xl shadow-xl mt-2 border border-[var(--border-color)]" alt="Logo" />
              <div>
                AI powered <br />
                <span className="bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-600 bg-clip-text text-transparent animate-gradient">Lactation stage predictor.</span> <br />
              </div>
            </h2>
            <p className="text-lg text-[var(--text-muted)] mb-8 leading-relaxed max-w-lg font-medium">
              The professional sonogram analysis platform. Featuring clinical user portals for rapid inference and a dedicated Admin Command Center for live system oversight.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
              <button
                onClick={() => openModal('signup')}
                className="bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-lg font-bold py-4 px-10 rounded-2xl shadow-[0_0_40px_-10px_rgba(192,38,211,0.5)] hover:shadow-[0_0_60px_-15px_rgba(192,38,211,0.7)] transition-all flex items-center justify-center gap-3 hover:-translate-y-1 hover:scale-105 active:scale-95"
              >
                Analyze Now
                <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
              </button>
            </div>
          </div>

          <div className="w-full lg:w-1/2 relative group max-w-xl">
            <div className="absolute -inset-4 bg-gradient-to-r from-cyan-400/20 to-blue-500/20 rounded-[40px] blur-3xl opacity-0 group-hover:opacity-100 transition duration-1000"></div>
            <div className="relative bg-[var(--nav-bg)] overflow-hidden rounded-[32px] shadow-[0_40px_90px_-20px_rgba(0,0,0,0.1)] border border-[var(--border-color)] backdrop-blur-xl">
              <img
                src="/gggdownload.jpg"
                alt="Clinical Sonogram Analysis"
                className="w-full block h-auto object-cover opacity-90 grayscale-[0.2] hover:grayscale-0 transition-all duration-700"
              />

            </div>
          </div>
        </section>

        {/* Feature Grid - Scaled down */}
        <section className="py-20 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center border-t border-[var(--border-color)]">
          <div className="order-2 lg:order-1 max-w-lg group hover:-translate-y-2 transition-transform duration-500">
            <div className="relative bg-[var(--nav-bg)] overflow-hidden rounded-[32px] shadow-2xl border border-[var(--border-color)] transition-all duration-500">
              <img
                src="/jjjdownload.jpg"
                alt="Feature Analysis"
                className="w-full h-[400px] object-cover opacity-90"
              />
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <h2 className="text-4xl font-black text-[var(--text-main)] mb-6 leading-tight">
              Clinical <br />
              <span className="bg-gradient-to-r from-cyan-600 to-blue-600 dark:from-cyan-400 dark:to-blue-400 bg-clip-text text-transparent italic">Architecture</span>
            </h2>
            <div className="space-y-6">
              {[
                { title: 'Rapid Prediction', desc: 'Secure classification via our optimized diagnostic network.' },
                { title: 'Secure Protocol', desc: 'Medical-grade encryption for all historical sonogram data.' },
                { title: 'Trend Analysis', desc: 'Monitor lactation cycles with integrated analytical tools.' },
                { title: 'Live Diagnostics', desc: 'Admins monitor system health and user feedback in real-time.' }
              ].map((f, i) => (
                <div key={i} className="flex gap-5 group cursor-default">
                  <div className="w-12 h-12 bg-[var(--nav-bg)] border border-[var(--border-strong)] rounded-xl shadow-md flex items-center justify-center flex-shrink-0 group-hover:bg-gradient-to-br group-hover:from-amber-400 group-hover:to-orange-500 group-hover:text-white transition-all group-hover:scale-110 group-hover:rotate-3 duration-300">
                    <span className="text-lg font-black group-hover:text-white text-[var(--text-main)]">{i + 1}</span>
                  </div>
                  <div>
                    <h4 className="text-xl font-bold text-[var(--text-main)] mb-1">{f.title}</h4>
                    <p className="text-sm text-[var(--text-muted)] font-medium leading-relaxed">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section - Scaled down */}
        <section className="py-20 mb-12">
          <div className="bg-gradient-to-r from-violet-600 to-fuchsia-600 rounded-[48px] p-12 md:p-16 text-center relative overflow-hidden shadow-2xl border border-white/10">
            <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-white/10 rounded-full blur-3xl -mr-32 -mt-32"></div>

            <h2 className="text-4xl md:text-5xl font-black text-white mb-6 relative z-10 leading-tight tracking-tight">
              Optimize your herd management.
            </h2>
            <p className="text-lg text-fuchsia-100 mb-10 max-w-2xl mx-auto relative z-10 leading-relaxed font-medium">
              Join leading professionals using SMARTLACT AI for advanced,
              reliable diagnostic predictions.
            </p>
            <button
              onClick={() => openModal('signup')}
              className="bg-white text-secondary hover:bg-indigo-50 text-xl font-black py-5 px-12 rounded-2xl shadow-xl transition-all relative z-10 hover:scale-105 active:scale-95"
            >
              Start Free Analysis
            </button>
          </div>
        </section>
      </main>

      <footer className="w-full bg-[var(--nav-bg)] py-16 text-center border-t border-[var(--border-color)]">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-[var(--text-main)] opacity-70 font-black text-[10px] uppercase tracking-widest mb-6 flex items-center justify-center gap-3">
            <div className="w-7 h-7 bg-gradient-to-br from-rose-500 to-orange-500 rounded-lg flex items-center justify-center text-white text-xs shadow-sm">S</div>
            SMARTLACT AI © 2026
          </div>
          <p className="text-sm text-[var(--text-muted)] max-w-sm mx-auto font-medium">
            Professional diagnostic solutions for the modern agricultural industry.
          </p>
        </div>
      </footer>

      <AuthModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} setIsAuthenticated={setIsAuthenticated} initialMode={modalMode} />
    </div>
  );
};

export default Landing;
