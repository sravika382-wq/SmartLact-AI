import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import api from '../utils/api';
import {
  Upload, History, Zap, BarChart3, ShieldCheck, Activity, Brain,
  TrendingUp, Clock, FileText, ArrowRight, Loader2, Cpu, Target,
  CircleDot
} from 'lucide-react';

const STAGE_COLORS = {
  'Peak Lactation': { bg: 'bg-emerald-500', text: 'text-emerald-600', light: 'bg-emerald-50', bar: '#10b981' },
  'Late Lactation': { bg: 'bg-cyan-500', text: 'text-cyan-600', light: 'bg-cyan-50', bar: '#06b6d4' },
  'Peri-partum':    { bg: 'bg-amber-500', text: 'text-amber-600', light: 'bg-amber-50', bar: '#f59e0b' },
  'Fresh Cow':      { bg: 'bg-blue-500', text: 'text-blue-600', light: 'bg-blue-50', bar: '#3b82f6' },
  'Dry Period':     { bg: 'bg-rose-500', text: 'text-rose-600', light: 'bg-rose-50', bar: '#f43f5e' },
};

const Home = ({ user }) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        // Use the same /history endpoint that the History page uses (guaranteed to work)
        const res = await api.get('/history?');
        const records = res.data || [];
        const completed = records.filter(r => r.status === 'Completed');
        
        // Class distribution
        const distribution = {};
        completed.forEach(r => {
          if (r.prediction) distribution[r.prediction] = (distribution[r.prediction] || 0) + 1;
        });
        
        // Average confidence
        const confidences = completed.map(r => r.confidence).filter(c => c != null && c > 0);
        const avgConf = confidences.length > 0
          ? Math.round(confidences.reduce((a, b) => a + b, 0) / confidences.length * 10) / 10
          : 0;
        
        // Weekly count
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        const weekly = records.filter(r => new Date(r.createdAt) >= weekAgo).length;

        setStats({
          totalScans: records.length,
          completedScans: completed.length,
          avgConfidence: avgConf,
          distribution,
          recent: records.slice(0, 5).map(r => ({
            _id: r._id,
            prediction: r.prediction,
            confidence: r.confidence,
            status: r.status,
            createdAt: r.createdAt
          })),
          weeklyScans: weekly
        });
      } catch (err) {
        console.warn('Dashboard stats fetch failed:', err.message);
        setStats({ totalScans: 0, completedScans: 0, avgConfidence: 0, distribution: {}, recent: [], weeklyScans: 0 });
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  const maxDistVal = stats?.distribution
    ? Math.max(...Object.values(stats.distribution), 1)
    : 1;

  return (
    <div className="flex flex-col py-8 animate-in fade-in slide-in-from-bottom-6 duration-700 relative max-w-6xl mx-auto px-4">
      {/* Decorative blobs */}
      <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-pink-400/15 rounded-full blur-[100px] -z-10 animate-pulse" />
      <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-violet-400/15 rounded-full blur-[80px] -z-10" />
      <div className="absolute top-1/3 left-1/4 w-[200px] h-[200px] bg-cyan-400/10 rounded-full blur-[60px] -z-10" />

      {/* ── HEADER ── */}
      <div className="mb-8 relative z-10">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-black text-[10px] mb-3 border border-emerald-500/20 uppercase tracking-widest shadow-sm">
          <ShieldCheck className="w-3.5 h-3.5" />
          SYSTEM ONLINE &bull; CLOUD-READY
        </div>
        <h1 className="text-3xl md:text-4xl font-black text-[var(--text-main)] mb-2 tracking-tight flex items-center gap-3">
          <img src="/Cow Logo Design.jpg" className="w-10 h-10 rounded-full border border-[var(--border-color)] shadow-lg" alt="Logo" />
          <span>Welcome, <span className="gradient-text">{user?.name || 'Partner'}</span>! 👋</span>
        </h1>
        <p className="text-sm text-[var(--text-muted)] font-medium">
          Your clinical intelligence portal — upload sonograms and track diagnostic history.
        </p>
      </div>

      {/* ── KPI CARDS ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 relative z-10">
        {[
          { label: 'Total Scans', value: loading ? '—' : (stats?.totalScans || 0), icon: FileText, gradient: 'from-violet-500 to-purple-600' },
          { label: 'Avg Confidence', value: loading ? '—' : `${stats?.avgConfidence || 0}%`, icon: TrendingUp, gradient: 'from-cyan-500 to-blue-600' },
          { label: 'This Week', value: loading ? '—' : (stats?.weeklyScans || 0), icon: Clock, gradient: 'from-rose-500 to-pink-600' },
        ].map(({ label, value, icon: Icon, gradient }) => (
          <div key={label} className="bg-[var(--card-bg)] rounded-3xl border border-[var(--border-color)] shadow-sm p-5 hover:-translate-y-1 hover:shadow-2xl hover:shadow-indigo-500/10 transition-all duration-300 relative overflow-hidden group backdrop-blur-md">
            <div className={`absolute top-0 right-0 w-20 h-20 bg-gradient-to-br ${gradient} opacity-5 group-hover:opacity-10 transition-opacity rounded-bl-[60px]`} />
            <Icon className={`w-5 h-5 mb-2 bg-gradient-to-br ${gradient} text-white rounded-lg p-1`} />
            <div className={`text-2xl font-black bg-gradient-to-r ${gradient} bg-clip-text text-transparent`}>{value}</div>
            <div className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mt-1">{label}</div>
          </div>
        ))}
      </div>

      {/* ── ROW: Quick Actions + Class Distribution ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">

        {/* Quick Actions */}
        <div className="flex flex-col gap-4">
          {user?.role === 'admin' ? (
            <NavLink to="/admin" className="group relative overflow-hidden p-8 bg-gradient-to-br from-amber-500 to-orange-600 rounded-[32px] shadow-2xl flex flex-col items-center justify-center text-center hover:scale-[1.02] transition-all duration-500 h-full border border-amber-400/20">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl" />
              <ShieldCheck className="w-16 h-16 text-white mb-4 animate-pulse" />
              <h2 className="text-xl font-black text-white uppercase tracking-tighter mb-2">Admin Command Center</h2>
              <p className="text-xs text-white/80 font-bold max-w-[200px]">Manage users, analyze system health, and respond to feedback.</p>
              <div className="mt-6 px-6 py-2 bg-white text-orange-600 rounded-full font-black text-[10px] uppercase tracking-widest flex items-center gap-2 group-hover:gap-4 transition-all">
                Enter Console <ArrowRight className="w-3 h-3" />
              </div>
            </NavLink>
          ) : (
            <>
              <NavLink to="/upload" className="group relative overflow-hidden p-5 bg-[var(--card-bg)] backdrop-blur-md rounded-3xl shadow-sm border border-[var(--border-color)] hover:shadow-2xl hover:shadow-violet-500/10 hover:border-violet-500/30 transition-all duration-500 flex items-center gap-4 hover:-translate-y-1">
                <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-violet-500/10 to-fuchsia-500/10 rounded-bl-[80px] -mr-4 -mt-4 group-hover:scale-150 transition-transform duration-700" />
                <div className="w-12 h-12 bg-violet-500/10 text-violet-600 dark:text-violet-400 rounded-2xl flex items-center justify-center group-hover:bg-violet-600 group-hover:text-white transition-all duration-500 border border-violet-500/20 flex-shrink-0 shadow-sm">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-base font-black text-[var(--text-main)] group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors">Start Analysis</h2>
                  <p className="text-[11px] text-[var(--text-muted)] font-medium">Upload sonograms for AI-powered classification</p>
                </div>
                <Zap className="w-4 h-4 text-violet-500 group-hover:text-violet-400 fill-violet-500 group-hover:fill-violet-400 transition-colors flex-shrink-0" />
              </NavLink>
    
              <NavLink to="/history" className="group relative overflow-hidden p-5 bg-[var(--card-bg)] backdrop-blur-md rounded-3xl shadow-sm border border-[var(--border-color)] hover:shadow-2xl hover:shadow-cyan-500/10 hover:border-cyan-500/30 transition-all duration-500 flex items-center gap-4 hover:-translate-y-1">
                <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-cyan-500/10 to-blue-500/10 rounded-bl-[80px] -mr-4 -mt-4 group-hover:scale-150 transition-transform duration-700" />
                <div className="w-12 h-12 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 rounded-2xl flex items-center justify-center group-hover:bg-cyan-600 group-hover:text-white transition-all duration-500 border border-cyan-500/20 flex-shrink-0 shadow-sm">
                  <History className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-base font-black text-[var(--text-main)] group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition-colors">View Records</h2>
                  <p className="text-[11px] text-[var(--text-muted)] font-medium">Access archive & download PDF reports</p>
                </div>
                <BarChart3 className="w-4 h-4 text-cyan-500 group-hover:text-cyan-400 transition-colors flex-shrink-0" />
              </NavLink>
    
              <NavLink to="/about" className="group relative overflow-hidden p-5 bg-[var(--card-bg)] backdrop-blur-md rounded-3xl shadow-sm border border-[var(--border-color)] hover:shadow-2xl hover:shadow-emerald-500/10 hover:border-emerald-500/30 transition-all duration-500 flex items-center gap-4 hover:-translate-y-1">
                <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-emerald-500/10 to-teal-500/10 rounded-bl-[80px] -mr-4 -mt-4 group-hover:scale-150 transition-transform duration-700" />
                <div className="w-12 h-12 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-all duration-500 border border-emerald-500/20 flex-shrink-0 shadow-sm">
                  <Brain className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-base font-black text-[var(--text-main)] group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">Model Analytics</h2>
                  <p className="text-[11px] text-[var(--text-muted)] font-medium">Training metrics, charts & architecture details</p>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-500 group-hover:text-emerald-400 transition-colors flex-shrink-0" />
              </NavLink>
            </>
          )}
        </div>

        {/* Class Distribution */}
        <div className="bg-[var(--card-bg)] backdrop-blur-md rounded-3xl border border-[var(--border-color)] shadow-sm p-6 relative overflow-hidden">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-black text-[var(--text-main)] uppercase tracking-widest">Classification Breakdown</h3>
              <p className="text-[10px] text-[var(--text-muted)] font-bold mt-1">Distribution of your diagnostic results</p>
            </div>
            <div className="w-9 h-9 bg-violet-500/10 text-violet-600 dark:text-violet-400 rounded-xl flex items-center justify-center border border-violet-500/20">
              <BarChart3 className="w-4 h-4" />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-40"><Loader2 className="w-6 h-6 text-violet-400 animate-spin" /></div>
          ) : stats?.distribution && Object.keys(stats.distribution).length > 0 ? (
            <div className="space-y-4">
              {Object.entries(stats.distribution).map(([cls, count]) => {
                const colors = STAGE_COLORS[cls] || { bg: 'bg-slate-400', text: 'text-slate-600', bar: '#94a3b8' };
                const pct = Math.round((count / (stats.completedScans || 1)) * 100);
                return (
                  <div key={cls}>
                    <div className="flex justify-between items-center mb-1.5">
                      <div className="flex items-center gap-2">
                        <div className={`w-2.5 h-2.5 rounded-full ${colors.bg}`} />
                        <span className="text-xs font-black text-[var(--text-main)]">{cls}</span>
                      </div>
                      <span className="text-[10px] font-black text-[var(--text-muted)]">{count} scans &middot; {pct}%</span>
                    </div>
                    <div className="w-full bg-black/5 dark:bg-white/5 rounded-full h-3 overflow-hidden shadow-inner">
                      <div className="h-3 rounded-full transition-all duration-1000 ease-out shadow-sm" style={{ width: `${(count / maxDistVal) * 100}%`, backgroundColor: colors.bar }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-40 text-slate-300">
              <Activity className="w-8 h-8 mb-2" />
              <p className="text-xs font-bold text-slate-400">No data yet — run your first scan!</p>
            </div>
          )}
        </div>
      </div>

      {/* ── ROW: Recent Activity + Model Info ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Recent Activity */}
        <div className="bg-[var(--card-bg)] backdrop-blur-md rounded-3xl border border-[var(--border-color)] shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-black text-[var(--text-main)] uppercase tracking-widest">Recent Activity</h3>
              <p className="text-[10px] text-[var(--text-muted)] font-bold mt-1">Latest diagnostic sessions</p>
            </div>
            <NavLink to="/history" className="text-[10px] font-black text-violet-600 dark:text-violet-400 hover:opacity-80 uppercase tracking-widest flex items-center gap-1 hover:gap-2 transition-all">
              View All <ArrowRight className="w-3 h-3" />
            </NavLink>
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-32"><Loader2 className="w-6 h-6 text-violet-400 animate-spin" /></div>
          ) : stats?.recent && stats.recent.length > 0 ? (
            <div className="space-y-1">
              {stats.recent.map((item) => {
                const colors = STAGE_COLORS[item.prediction] || { bg: 'bg-slate-400', text: 'text-slate-600' };
                return (
                  <div key={item._id} className="flex items-center justify-between p-3 rounded-2xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors border border-transparent hover:border-[var(--border-color)]">
                    <div className="flex items-center gap-3">
                      <div className={`w-2.5 h-2.5 rounded-full ${colors.bg}`} />
                      <div>
                        <span className="text-xs font-black text-[var(--text-main)]">{item.prediction || 'Processing'}</span>
                        <p className="text-[9px] text-[var(--text-muted)] font-bold">
                          {new Date(item.createdAt).toLocaleDateString()} &middot; {new Date(item.createdAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.confidence != null && (
                        <span className="text-[11px] font-black bg-gradient-to-r from-emerald-500 to-cyan-500 bg-clip-text text-transparent">{item.confidence}%</span>
                      )}
                      <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full border ${
                        item.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                        item.status === 'Failed' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' :
                        'bg-amber-500/10 text-amber-400 border-amber-500/20'
                      }`}>{item.status === 'Completed' ? 'Done' : item.status}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-32 text-slate-300">
              <Clock className="w-8 h-8 mb-2" />
              <p className="text-xs font-bold text-slate-400">No recent activity</p>
            </div>
          )}
        </div>

        {/* Model Info Card */}
        <div className="bg-gradient-to-br from-violet-600 to-indigo-700 dark:from-slate-900 dark:to-slate-800 rounded-3xl shadow-lg p-6 text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 w-40 h-40 bg-white/20 rounded-full blur-[60px]" />
          <div className="absolute bottom-0 left-0 w-32 h-32 bg-cyan-500/10 rounded-full blur-[40px]" />
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center">
                <Brain className="w-5 h-5 text-white dark:text-violet-400" />
              </div>
              <div>
                <h3 className="text-sm font-black uppercase tracking-widest text-white">AI Overview</h3>
                <p className="text-[10px] text-white/70 dark:text-slate-400 font-bold">Diagnostic Capabilities</p>
              </div>
            </div>
            <div className="space-y-2.5">
              {[
                { label: 'Classes', val: '5 Lactation Stages', icon: CircleDot },
                { label: 'Engine', val: 'EfficientNet-B4', icon: Cpu },
                { label: 'Inference', val: 'Real-Time', icon: Activity },
              ].map(({ label, val, icon: Icon }) => (
                <div key={label} className="flex items-center justify-between py-1.5 border-b border-white/10 last:border-0">
                  <div className="flex items-center gap-2">
                    <Icon className="w-3.5 h-3.5 text-white/60 dark:text-slate-500" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-white/60 dark:text-slate-500">{label}</span>
                  </div>
                  <span className="text-xs font-black text-white">{val}</span>
                </div>
              ))}
            </div>
            <NavLink to="/about" className="mt-4 flex items-center gap-2 text-[10px] font-black text-white dark:text-violet-400 uppercase tracking-widest hover:gap-3 transition-all">
              Learn More <ArrowRight className="w-3 h-3" />
            </NavLink>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
