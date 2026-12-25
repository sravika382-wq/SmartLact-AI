import React, { useEffect, useState } from 'react';
import api from '../utils/api';
import toast from 'react-hot-toast';
import {
  Users, Activity, Database, Shield, Server, Cpu, Brain, Trash2,
  ChevronUp, ChevronDown, Loader2, RefreshCcw, AlertTriangle,
  CheckCircle2, XCircle, TrendingUp, Droplets, BarChart3,
  Network, Layers, GitMerge, FileCode, PlayCircle, User, MessageSquare, Send,
  Upload, History, FileText
} from 'lucide-react';
import Switch from '../components/Switch';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell, RadarChart, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, Radar, PieChart, Pie, Legend
} from 'recharts';

// --- Constants & Static Data ---
const STAGE_COLORS = {
  'Peak Lactation': '#10b981',
  'Late Lactation': '#06b6d4',
  'Peri-partum': '#f59e0b',
  'Fresh Cow': '#3b82f6',
  'Dry Period': '#f43f5e',
};

const MILK_YIELD = {
  'Dry Period': '0 L/day',
  'Fresh Cow': '5–15 L/day',
  'Peri-partum': '15–25 L/day',
  'Late Lactation': '25–40 L/day',
  'Peak Lactation': '40–60+ L/day',
};



const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[var(--card-bg)] border border-[var(--border-color)] rounded-xl p-3 text-xs text-[var(--text-main)] shadow-2xl backdrop-blur-md">
      <p className="font-black text-[var(--text-muted)] mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }} className="font-bold">
          {p.name}: {typeof p.value === 'number' ? p.value.toFixed?.(1) ?? p.value : p.value}
        </p>
      ))}
    </div>
  );
};

const AdminDashboard = ({ user }) => {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [history, setHistory] = useState([]);
  const [system, setSystem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [feedbacks, setFeedbacks] = useState([]);
  const [replyText, setReplyText] = useState({}); // { feedbackId: text }
  const [submittingReply, setSubmittingReply] = useState(null);
  const [featureHealth, setFeatureHealth] = useState({}); // { featureId: status }
  const [checkingFeature, setCheckingFeature] = useState(null);

  const fetchAll = async () => {
    setIsRefreshing(true);
    try {
      const [statsRes, usersRes, historyRes, systemRes, feedbackRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/users'),
        api.get('/admin/history?limit=50'),
        api.get('/admin/system'),
        api.get('/feedback/admin')
      ]);
      setStats(statsRes.data);
      setUsers(usersRes.data);
      setHistory(historyRes.data);
      setSystem(systemRes.data);
      setFeedbacks(feedbackRes.data);
    } catch (err) {
      console.error('Admin fetch error:', err);
      toast.error(err.response?.data?.message || 'Failed to load admin data');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const handleRoleToggle = async (userId, currentRole) => {
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    if (!window.confirm(`Change this user's role to "${newRole}"?`)) return;
    try {
      await api.patch(`/admin/users/${userId}/role`, { role: newRole });
      toast.success(`Role updated to ${newRole}`);
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update role');
    }
  };

  const handleDeleteUser = async (userId, name) => {
    if (!window.confirm(`Delete user "${name}" and ALL their data? This cannot be undone.`)) return;
    try {
      await api.delete(`/admin/users/${userId}`);
      toast.success('User deleted');
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete user');
    }
  };

  const handleReply = async (feedbackId) => {
    if (!replyText[feedbackId]?.trim()) {
      toast.error('Please enter a reply');
      return;
    }

    setSubmittingReply(feedbackId);
    try {
      await api.post('/feedback/reply', {
        feedbackId,
        message: replyText[feedbackId]
      });
      toast.success('Reply sent successfully');
      setReplyText({ ...replyText, [feedbackId]: '' });
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send reply');
    } finally {
      setSubmittingReply(null);
    }
  };

  const verifyFeature = async (featureId, endpoint) => {
    const startTime = performance.now();
    setCheckingFeature(featureId);
    try {
      // Add timestamp to prevent browser caching of old "Healthy" results
      const cacheBuster = `${endpoint.includes('?') ? '&' : '?'}t=${Date.now()}`;
      const res = await api.get(`${endpoint}${cacheBuster}`);
      const latency = Math.round(performance.now() - startTime);
      
      // Deep Validation Logic
      let isDataValid = true;
      let errorDetail = '';

      if (featureId === 'User Database') {
        if (!Array.isArray(res.data)) {
          isDataValid = false;
          errorDetail = 'Invalid data format (Expected Array)';
        } else if (res.data.length > 0 && !res.data[0].email) {
          isDataValid = false;
          errorDetail = 'Schema Corrupted: User email field missing';
        }
      }

      if (featureId === 'Feedback Module') {
        if (!Array.isArray(res.data)) {
          isDataValid = false;
          errorDetail = 'Invalid data format';
        } else if (res.data.length > 0) {
          const item = res.data[0];
          // STRICT CHECK: If these aren't in the schema, Mongoose won't return them as defined types
          if (typeof item.status !== 'string' || !Array.isArray(item.replies)) {
            isDataValid = false;
            errorDetail = `CRITICAL: Model Schema Mismatch! (Status: ${typeof item.status}, Replies: ${Array.isArray(item.replies) ? 'Array' : typeof item.replies})`;
          } else if (!item.message) {
            isDataValid = false;
            errorDetail = 'Schema Corrupted: Feedback message field missing';
          }
        }
      }

      if (featureId === 'History Ledger') {
        if (!Array.isArray(res.data)) {
          isDataValid = false;
          errorDetail = 'Invalid data format';
        } else if (res.data.length > 0 && !res.data[0].prediction) {
          isDataValid = false;
          errorDetail = 'Schema Corrupted: History prediction field missing';
        }
      }

      if (!isDataValid) throw new Error(errorDetail);

      // Performance Check: If > 300ms, mark as Warning (Inconvenience)
      const status = latency > 300 ? 'Warning' : 'Healthy';
      const msg = status === 'Warning' ? `Slow Response: ${latency}ms` : `Healthy: ${latency}ms`;

      setFeatureHealth(prev => ({ 
        ...prev, 
        [featureId]: { status, latency, error: null } 
      }));
      
      if (status === 'Warning') toast(msg, { icon: '⚠️' });
      else toast.success(msg);

    } catch (err) {
      setFeatureHealth(prev => ({ 
        ...prev, 
        [featureId]: { status: 'Error', error: err.message } 
      }));
      toast.error(`${featureId}: ${err.message}`);
    } finally {
      setCheckingFeature(null);
    }
  };

  const formatUptime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${h}h ${m}m`;
  };

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center h-[60vh] gap-3">
        <Loader2 className="w-10 h-10 text-violet-400 animate-spin" />
        <span className="text-[10px] text-slate-500 font-black tracking-widest animate-pulse uppercase">Loading Command Center...</span>
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'users', label: 'Directory', icon: Users },
    { id: 'scans', label: 'Ledger', icon: Database },
    { id: 'feedback', label: 'Feedback', icon: MessageSquare },
    { id: 'diagnostics', label: 'Diagnostics', icon: Activity },
  ];

  return (
    <div className="flex flex-col lg:flex-row gap-8 py-6 animate-in fade-in slide-in-from-bottom-4 duration-700 relative max-w-7xl mx-auto min-h-[85vh]">
      {/* Background blobs */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-violet-500/5 rounded-full blur-[120px] -z-10 animate-pulse pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-amber-500/5 rounded-full blur-[120px] -z-10 pointer-events-none" />

      {/* ── Sidebar Navigation ── */}
      <div className="lg:w-64 flex-shrink-0">
        <div className="bg-[var(--card-bg)] backdrop-blur-md rounded-3xl border border-[var(--border-color)] shadow-sm p-4 sticky top-24">
          <div className="flex items-center gap-3 mb-8 px-2 pt-2">
            <div className="w-10 h-10 bg-[var(--nav-bg)] rounded-xl flex items-center justify-center shadow-lg border border-[var(--border-color)]">
              <Shield className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <h1 className="text-lg font-black text-[var(--text-main)] tracking-tight leading-tight">Admin</h1>
              <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest">Command Center</p>
            </div>
          </div>

          <div className="space-y-1">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-black text-xs transition-all ${
                  activeTab === id 
                    ? 'bg-[var(--nav-bg)] text-[var(--text-main)] shadow-md border border-[var(--border-color)]' 
                    : 'text-[var(--text-muted)] hover:bg-black/5 dark:hover:bg-white/5 hover:text-[var(--text-main)]'
                }`}
              >
                <Icon className={`w-4 h-4 ${activeTab === id ? 'text-amber-500' : ''}`} />
                {label}
              </button>
            ))}
          </div>

          <div className="mt-8 pt-6 border-t border-[var(--border-color)]">
            <button 
              onClick={fetchAll} 
              disabled={isRefreshing}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--btn-secondary)] hover:opacity-80 text-[var(--text-muted)] rounded-xl font-black text-[10px] uppercase tracking-widest transition-all border border-[var(--border-color)]"
            >
              <RefreshCcw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} /> 
              {isRefreshing ? 'Refreshing...' : 'Refresh Data'}
            </button>
          </div>
        </div>
      </div>

      {/* ── Main Content Area ── */}
      <div className="flex-1 w-full overflow-hidden">
        
        {/* ═══════════ OVERVIEW TAB ═══════════ */}
        {activeTab === 'overview' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
            <div>
              <h2 className="text-2xl font-black text-[var(--text-main)]">Platform Overview</h2>
              <p className="text-sm text-[var(--text-muted)] font-medium">High-level metrics and global activity.</p>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total Users', value: stats?.totalUsers || 0, icon: Users, gradient: 'from-violet-500 to-purple-600' },
                { label: 'Total Scans', value: stats?.totalScans || 0, icon: Database, gradient: 'from-cyan-500 to-blue-600' },
                { label: 'Avg Confidence', value: `${stats?.avgConfidence || 0}%`, icon: TrendingUp, gradient: 'from-emerald-500 to-teal-500' },
                { label: 'Scans Today', value: stats?.scansToday || 0, icon: Activity, gradient: 'from-amber-500 to-orange-600' },
              ].map(({ label, value, icon: Icon, gradient }) => (
                <div key={label} className="bg-[var(--card-bg)] backdrop-blur-md rounded-3xl border border-[var(--border-color)] shadow-sm p-6 hover:-translate-y-1 hover:shadow-2xl transition-all duration-300 relative overflow-hidden group">
                  <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${gradient} opacity-5 rounded-bl-[80px] group-hover:opacity-10 transition-opacity`} />
                  <Icon className={`w-6 h-6 mb-3 bg-gradient-to-br ${gradient} text-white rounded-xl p-1.5 shadow-sm`} />
                  <div className={`text-3xl font-black bg-gradient-to-r ${gradient} bg-clip-text text-transparent`}>{value}</div>
                  <div className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mt-1">{label}</div>
                </div>
              ))}
            </div>

            {/* Real-Time Live Monitoring */}
            <div className="bg-[var(--card-bg)] backdrop-blur-md rounded-3xl border border-[var(--border-color)] shadow-sm p-6 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-[80px] -z-10 pointer-events-none" />
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-black text-[var(--text-main)] flex items-center gap-2">
                    <Activity className="w-5 h-5 text-emerald-500" /> Live System Health
                  </h3>
                  <p className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-widest mt-1">Real-time api & database diagnostics</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                  </span>
                  <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">Live</span>
                </div>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { id: 'Auth System', endpoint: '/auth/check', icon: Shield, desc: 'Session validation' },
                  { id: 'User Database', endpoint: '/admin/users', icon: Users, desc: 'Cluster integrity' },
                  { id: 'Inference Engine', endpoint: '/admin/system', icon: Brain, desc: 'Model endpoints' },
                  { id: 'Upload API', endpoint: '/history', icon: Upload, desc: 'Storage access' },
                  { id: 'Download Service', endpoint: '/history', icon: FileText, desc: 'File retrieval' },
                  { id: 'Feedback Module', endpoint: '/feedback/admin', icon: MessageSquare, desc: 'Data persistence' },
                  { id: 'History Ledger', endpoint: '/admin/history', icon: History, desc: 'Record schema' },
                ].map((feature) => (
                  <button
                    key={feature.id}
                    onClick={() => verifyFeature(feature.id, feature.endpoint)}
                    disabled={checkingFeature === feature.id}
                    className={`flex flex-col items-start p-4 rounded-2xl border transition-all hover:scale-[1.02] active:scale-95 relative group ${
                      featureHealth[feature.id]?.status === 'Healthy' 
                        ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-600 dark:text-emerald-400 shadow-sm' 
                        : featureHealth[feature.id]?.status === 'Warning'
                        ? 'bg-amber-500/5 border-amber-500/20 text-amber-600 shadow-sm'
                        : featureHealth[feature.id]?.status === 'Error'
                        ? 'bg-rose-500/5 border-rose-500/20 text-rose-500 shadow-sm'
                        : 'bg-black/5 dark:bg-white/5 border-[var(--border-color)] text-[var(--text-main)] hover:bg-black/10 dark:hover:bg-white/10'
                    }`}
                  >
                    {featureHealth[feature.id]?.error && (
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 bg-rose-600 text-white text-[10px] font-bold rounded-xl shadow-2xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 text-left">
                        <div className="font-black text-rose-200 mb-1 uppercase tracking-widest text-[8px]">Critical Error</div>
                        {featureHealth[feature.id].error}
                        <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-rose-600" />
                      </div>
                    )}

                    <div className="flex items-center justify-between w-full mb-3">
                      <div className={`p-2 rounded-xl ${
                        featureHealth[feature.id]?.status === 'Healthy' ? 'bg-emerald-500/10' :
                        featureHealth[feature.id]?.status === 'Warning' ? 'bg-amber-500/10' :
                        featureHealth[feature.id]?.status === 'Error' ? 'bg-rose-500/10' :
                        'bg-[var(--nav-bg)] shadow-sm border border-[var(--border-color)]'
                      }`}>
                        <feature.icon className={`w-4 h-4 ${checkingFeature === feature.id ? 'animate-bounce' : ''}`} />
                      </div>
                      <div className="text-[10px] font-black tracking-tighter flex items-center gap-1">
                        {checkingFeature === feature.id && <Loader2 className="w-3 h-3 animate-spin" />}
                        {checkingFeature === feature.id 
                          ? 'PINGING...' 
                          : featureHealth[feature.id] 
                            ? <span className="flex items-center gap-1">
                                {featureHealth[feature.id].status === 'Healthy' && <CheckCircle2 className="w-3 h-3" />}
                                {featureHealth[feature.id].status === 'Warning' && <AlertTriangle className="w-3 h-3" />}
                                {featureHealth[feature.id].status === 'Error' && <XCircle className="w-3 h-3" />}
                                {featureHealth[feature.id].latency}ms
                              </span>
                            : 'STANDBY'}
                      </div>
                    </div>
                    <span className="text-xs font-black tracking-tight">{feature.id}</span>
                    <span className="text-[9px] font-bold text-[var(--text-muted)] mt-0.5">{feature.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {/* Daily Scan Volume */}
              <div className="bg-[var(--card-bg)] rounded-3xl border border-[var(--border-color)] shadow-sm p-6">
                <h3 className="text-sm font-black text-[var(--text-main)] uppercase tracking-widest mb-1">Scan Volume (30 Days)</h3>
                <p className="text-[10px] text-[var(--text-muted)] font-bold mb-6">Daily diagnostic submissions</p>
                {stats?.dailyScans?.length > 0 ? (
                  <ResponsiveContainer width="100%" height={240}>
                    <LineChart data={stats.dailyScans}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} tickFormatter={d => d.slice(5)} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 9, fill: 'var(--text-muted)' }} allowDecimals={false} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Line type="monotone" dataKey="count" name="Scans" stroke="#8b5cf6" strokeWidth={3} dot={{ r: 4, fill: '#8b5cf6', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-[240px] text-[var(--text-muted)]"><Activity className="w-10 h-10" /></div>
                )}
              </div>

              {/* Class Distribution */}
              <div className="bg-[var(--card-bg)] rounded-3xl border border-[var(--border-color)] shadow-sm p-6">
                <h3 className="text-sm font-black text-[var(--text-main)] uppercase tracking-widest mb-1">Global Classification</h3>
                <p className="text-[10px] text-[var(--text-muted)] font-bold mb-6">All historical predictions</p>
                {stats?.classDistribution && Object.keys(stats.classDistribution).length > 0 ? (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={Object.entries(stats.classDistribution).map(([name, count]) => ({ name, count }))} barCategoryGap="25%">
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 9, fill: 'var(--text-muted)', fontWeight: 700 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 9, fill: 'var(--text-muted)' }} allowDecimals={false} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--border-color)' }} opacity={0.5} />
                      <Bar dataKey="count" name="Scans" radius={[6, 6, 0, 0]}>
                        {Object.keys(stats.classDistribution).map((cls, i) => (
                          <Cell key={i} fill={STAGE_COLORS[cls] || '#cbd5e1'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-[240px] text-slate-700"><BarChart3 className="w-10 h-10" /></div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ═══════════ USERS TAB ═══════════ */}
        {activeTab === 'users' && (
          <div className="bg-[var(--card-bg)] backdrop-blur-md rounded-3xl border border-[var(--border-color)] shadow-sm overflow-hidden animate-in fade-in slide-in-from-right-4 duration-500">
            <div className="p-6 border-b border-[var(--border-color)] bg-[var(--nav-bg)]">
              <h3 className="text-lg font-black text-[var(--text-main)]">User Directory</h3>
              <p className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-widest mt-1">{users.length} total registered accounts</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[var(--nav-bg)] text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest border-b border-[var(--border-color)]">
                    <th className="text-left px-6 py-4">User Details</th>
                    <th className="text-left px-4 py-4">Role</th>
                    <th className="text-center px-4 py-4">Scans</th>
                    <th className="text-left px-4 py-4">Last Active</th>
                    <th className="text-left px-4 py-4">Joined</th>
                    <th className="text-center px-6 py-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {users.map(u => (
                    <tr key={u._id} className="hover:bg-black/5 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-black text-[var(--text-main)]">{u.name}</div>
                        <div className="text-[10px] text-[var(--text-muted)] font-medium">{u.email}</div>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${
                          u.role === 'admin' ? 'bg-amber-500/10 text-amber-500' : 'bg-black/10 dark:bg-slate-800 text-[var(--text-muted)]'
                        }`}>
                          {u.role === 'admin' ? <Shield className="w-3 h-3" /> : <User className="w-3 h-3" />}
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <div className="font-black text-[var(--text-main)]">{u.totalScans}</div>
                        <div className="text-[9px] text-emerald-600 dark:text-emerald-500 font-bold">{u.completedScans} done</div>
                      </td>
                      <td className="px-4 py-4 text-[10px] font-bold text-[var(--text-muted)]">{u.lastScan ? new Date(u.lastScan).toLocaleDateString() : '—'}</td>
                      <td className="px-4 py-4 text-[10px] font-bold text-[var(--text-muted)]">{new Date(u.createdAt).toLocaleDateString()}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => handleRoleToggle(u._id, u.role)} title={u.role === 'admin' ? 'Demote to User' : 'Promote to Admin'}
                            className={`p-2 rounded-xl transition-all ${
                              u.role === 'admin' ? 'bg-amber-500/10 text-amber-500 hover:bg-amber-500/20' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                            }`}>
                            {u.role === 'admin' ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                          </button>
                          {u._id !== user?.id && (
                            <button onClick={() => handleDeleteUser(u._id, u.name)} title="Delete User"
                              className="p-2 rounded-xl bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 transition-all">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ═══════════ SCANS TAB ═══════════ */}
        {activeTab === 'scans' && (
          <div className="bg-[var(--card-bg)] backdrop-blur-md rounded-3xl border border-[var(--border-color)] shadow-sm overflow-hidden animate-in fade-in slide-in-from-right-4 duration-500">
            <div className="p-6 border-b border-[var(--border-color)] bg-[var(--nav-bg)]">
              <h3 className="text-lg font-black text-[var(--text-main)]">Global Diagnostic Ledger</h3>
              <p className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-widest mt-1">Last 50 system-wide scans</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[var(--nav-bg)] text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest border-b border-[var(--border-color)]">
                    <th className="text-left px-6 py-4">Image</th>
                    <th className="text-left px-4 py-4">User</th>
                    <th className="text-left px-4 py-4">Classification</th>
                    <th className="text-left px-4 py-4">Yield</th>
                    <th className="text-center px-4 py-4">Confidence</th>
                    <th className="text-center px-4 py-4">Status</th>
                    <th className="text-left px-6 py-4">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {history.map(h => (
                    <tr key={h._id} className="hover:bg-black/5 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-3">
                        <img src={h.imageUrl} alt="" className="w-12 h-12 rounded-xl object-cover border border-[var(--border-color)] shadow-sm" />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-black text-[var(--text-main)] text-xs">{h.user?.name || 'Unknown'}</div>
                        <div className="text-[9px] text-[var(--text-muted)]">{h.user?.email || '—'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-black" style={{ color: STAGE_COLORS[h.prediction] || 'var(--text-muted)' }}>
                          {h.prediction || 'Pending'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[10px] font-bold text-[var(--text-muted)] flex items-center gap-1.5">
                          <Droplets className="w-3.5 h-3.5" style={{ color: STAGE_COLORS[h.prediction] || 'var(--text-muted)' }} />
                          {MILK_YIELD[h.prediction] || '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-xs font-black bg-gradient-to-r from-emerald-600 to-cyan-600 dark:from-emerald-500 dark:to-cyan-500 bg-clip-text text-transparent">
                          {h.confidence > 0 ? `${h.confidence}%` : '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-block text-[9px] font-black uppercase px-2.5 py-1 rounded-lg tracking-widest ${
                          h.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
                          h.status === 'Failed' ? 'bg-rose-500/10 text-rose-500' : 'bg-amber-500/10 text-amber-500'
                        }`}>{h.status}</span>
                      </td>
                      <td className="px-6 py-3 text-[10px] font-bold text-[var(--text-muted)]">
                        <div>{new Date(h.createdAt).toLocaleDateString()}</div>
                        <div>{new Date(h.createdAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}


        {/* ═══════════ DIAGNOSTICS TAB ═══════════ */}
        {activeTab === 'diagnostics' && system && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
            <div>
              <h2 className="text-2xl font-black text-[var(--text-main)]">Pipeline Diagnostics</h2>
              <p className="text-sm text-[var(--text-muted)] font-medium">Verify system health and inference pipeline processes.</p>
            </div>

            {/* Service Status */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { label: 'Database (MongoDB)', status: system.mongodb, icon: Database, desc: 'Persistent Storage' },
                { label: 'Inference Worker (Redis)', status: system.redis, icon: Server, desc: 'Background Processing' },
                { label: 'Environment', status: system.environment?.toUpperCase(), icon: Network, desc: 'Node.js Execution' },
              ].map(({ label, status, icon: Icon, desc }) => {
                const isUp = status === 'Connected' || status === 'PRODUCTION' || status === 'DEVELOPMENT';
                return (
                  <div key={label} className={`rounded-3xl border p-6 relative overflow-hidden backdrop-blur-md ${isUp ? 'bg-[var(--card-bg)] border-[var(--border-color)]' : 'bg-rose-500/10 border-rose-500/20'}`}>
                    <div className="flex items-start gap-4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${isUp ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500 text-white'}`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">{label}</div>
                        <div className={`text-xl font-black mt-1 mb-0.5 flex items-center gap-2 ${isUp ? 'text-[var(--text-main)]' : 'text-rose-500 dark:text-rose-400'}`}>
                          {status} {isUp && <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                        </div>
                        <div className="text-xs font-bold text-[var(--text-muted)]">{desc}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>



            {/* Pipeline Visualization */}
            <div className="bg-indigo-700 dark:bg-slate-900 rounded-3xl p-8 text-white relative overflow-hidden shadow-xl">
              <div className="absolute top-0 right-0 w-80 h-80 bg-white/10 dark:bg-violet-500/10 rounded-full blur-[80px]" />
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <h3 className="text-lg font-black tracking-tight flex items-center gap-2"><GitMerge className="w-5 h-5 text-white dark:text-violet-400"/> Inference Pipeline Steps</h3>
                    <p className="text-xs text-white/70 dark:text-slate-400 font-bold mt-1">Verified process flow for uploaded sonograms.</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <Switch 
                      checked={!system.isSystemDeactivated}
                      onChange={async () => {
                        try {
                          const res = await api.post('/admin/system/toggle');
                          toast.success(res.data.message);
                          fetchAll();
                        } catch (err) {
                          toast.error('Failed to toggle system state');
                        }
                      }}
                      label="System Pipeline"
                      iconOn={<PlayCircle className="w-3 h-3 text-emerald-500" />}
                      iconOff={<AlertTriangle className="w-3 h-3 text-rose-500" />}
                    />
                    <span className={`text-[10px] font-black uppercase tracking-widest ${system.isSystemDeactivated ? 'text-rose-500' : 'text-emerald-500'}`}>
                      {system.isSystemDeactivated ? 'Deactivated' : 'Active'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {[
                    { step: '1', label: 'Image Upload', desc: 'JPEG/PNG input' },
                    { step: '2', label: 'Resize 224×224', desc: 'Normalization' },
                    { step: '3', label: 'TTA (Flip)', desc: 'Augmentation' },
                    { step: '4', label: 'ResNet-50', desc: 'CNN backbone' },
                    { step: '5', label: 'Tabular Input', desc: 'DMY + TimePoint' },
                    { step: '6', label: 'Fusion Layer', desc: '2048 + 32 → 256' },
                    { step: '7', label: 'Multi-Task', desc: 'Cls + Mast + DMY' },
                    { step: '8', label: 'Classification', desc: 'Final Softmax' },
                  ].map(({ step, label, desc }, i) => (
                    <React.Fragment key={step}>
                      <div className="bg-white/5 border border-white/10 rounded-2xl p-4 min-w-[130px] hover:bg-white/10 transition-colors">
                        <div className="text-[10px] font-black text-white dark:text-violet-400 uppercase tracking-widest mb-1">Step {step}</div>
                        <div className="text-sm font-black text-white">{label}</div>
                        <div className="text-[10px] text-white/60 dark:text-slate-400 font-bold mt-1">{desc}</div>
                      </div>
                      {i < 7 && <span className="text-white/40 dark:text-slate-600 font-black hidden lg:block">→</span>}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>

            {/* Server & Model Configs */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-[var(--card-bg)] backdrop-blur-md rounded-3xl border border-[var(--border-color)] shadow-sm p-6">
                <h3 className="text-sm font-black text-[var(--text-main)] uppercase tracking-widest mb-4 flex items-center gap-2"><Server className="w-4 h-4 text-blue-500" /> Server Resources</h3>
                <div className="space-y-1">
                  {[
                    { key: 'Node Version', val: system.nodeVersion },
                    { key: 'Uptime', val: formatUptime(system.uptime) },
                    { key: 'Heap Used', val: `${system.memoryUsage?.heapUsed} MB` },
                    { key: 'Heap Total', val: `${system.memoryUsage?.heapTotal} MB` },
                    { key: 'RSS Memory', val: `${system.memoryUsage?.rss} MB` },
                  ].map(({ key, val }) => (
                    <div key={key} className="flex justify-between items-center py-2.5 border-b border-[var(--border-color)] last:border-0">
                      <span className="text-xs font-black uppercase tracking-widest text-[var(--text-muted)]">{key}</span>
                      <span className="text-sm font-black text-[var(--text-main)] bg-[var(--nav-bg)] px-3 py-1 rounded-lg border border-[var(--border-color)]">{val}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[var(--card-bg)] backdrop-blur-md rounded-3xl border border-[var(--border-color)] shadow-sm p-6">
                <h3 className="text-sm font-black text-[var(--text-main)] uppercase tracking-widest mb-4 flex items-center gap-2"><FileCode className="w-4 h-4 text-violet-600 dark:text-violet-400" /> Model Configuration</h3>
                <div className="space-y-1">
                  {system.model && Object.entries(system.model).map(([key, val]) => {
                    // Hide classes from here since we show them everywhere else
                    if(key === 'classes') return null;
                    return (
                      <div key={key} className="flex justify-between items-center py-2.5 border-b border-[var(--border-color)] last:border-0">
                        <span className="text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">{key.replace(/([A-Z])/g, ' $1').trim()}</span>
                        <span className="text-xs font-bold text-[var(--text-muted)] max-w-[60%] text-right truncate" title={Array.isArray(val) ? val.join(', ') : val}>
                          {Array.isArray(val) ? val.join(', ') : val}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

          </div>
        )}

        {/* ═══════════ FEEDBACK TAB ═══════════ */}
        {activeTab === 'feedback' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
            <div>
              <h2 className="text-2xl font-black text-[var(--text-main)]">User Feedback</h2>
              <p className="text-sm text-[var(--text-muted)] font-medium">Manage user reports, suggestions, and clinical feedback.</p>
            </div>

            <div className="grid grid-cols-1 gap-6">
              {feedbacks.length === 0 ? (
                <div className="text-center py-20 bg-[var(--card-bg)] rounded-3xl border border-[var(--border-color)]">
                  <MessageSquare className="w-12 h-12 text-[var(--text-muted)] mx-auto mb-4 opacity-20" />
                  <h3 className="text-lg font-black text-[var(--text-main)]">No feedback yet</h3>
                  <p className="text-sm text-[var(--text-muted)] font-medium">When users submit feedback, it will appear here.</p>
                </div>
              ) : (
                feedbacks.map((fb) => (
                  <div key={fb._id} className="bg-[var(--card-bg)] backdrop-blur-md rounded-3xl border border-[var(--border-color)] shadow-sm overflow-hidden flex flex-col lg:flex-row">
                    {/* User & Info Sidebar */}
                    <div className="lg:w-72 bg-[var(--nav-bg)] p-6 border-b lg:border-b-0 lg:border-r border-[var(--border-color)]">
                      <div className="flex items-center gap-3 mb-6">
                         <div className="w-10 h-10 bg-violet-600 rounded-xl flex items-center justify-center text-white font-black text-lg">
                           {fb.user?.name?.charAt(0) || 'U'}
                         </div>
                         <div>
                           <div className="font-black text-[var(--text-main)] text-sm truncate max-w-[150px]">{fb.user?.name || 'Unknown User'}</div>
                           <div className="text-[10px] text-[var(--text-muted)] font-bold truncate max-w-[150px]">{fb.user?.email || '—'}</div>
                         </div>
                      </div>

                      <div className="space-y-4">
                        <div>
                          <div className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1">Status</div>
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tighter ${fb.status === 'Replied' ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-white'}`}>
                            {fb.status}
                          </span>
                        </div>
                        <div>
                          <div className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1">Submitted</div>
                          <div className="text-[10px] font-bold text-[var(--text-main)]">{new Date(fb.createdAt).toLocaleString()}</div>
                        </div>
                        {fb.historyItem && (
                          <div className="p-3 bg-[var(--card-bg)] rounded-2xl border border-[var(--border-color)]">
                             <div className="text-[9px] font-black text-violet-500 uppercase tracking-widest mb-2">Linked Prediction</div>
                             <div className="flex items-center gap-2">
                               <img src={fb.historyItem.imageUrl} className="w-8 h-8 rounded-lg object-cover" />
                               <div className="text-[10px] font-black text-[var(--text-main)]">{fb.historyItem.prediction}</div>
                             </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Content & Replies */}
                    <div className="flex-1 p-6 flex flex-col justify-between">
                      <div>
                        <div className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-2">User Message</div>
                        <div className="text-sm font-medium text-[var(--text-main)] leading-relaxed bg-[var(--nav-bg)] p-4 rounded-2xl border border-[var(--border-color)] mb-4">
                          {fb.message}
                        </div>

                        {fb.attachments?.length > 0 && (
                          <div className="mb-6">
                            <div className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-2">Attachments</div>
                            <div className="flex flex-wrap gap-2">
                              {fb.attachments.map((url, i) => (
                                <a key={i} href={url} target="_blank" rel="noreferrer" className="block group">
                                  <div className="w-20 h-20 rounded-xl overflow-hidden border border-[var(--border-color)] relative">
                                    <img src={url} className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                       <Network className="w-4 h-4 text-white" />
                                    </div>
                                  </div>
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {fb.replies?.length > 0 && (
                          <div className="space-y-3 mb-6">
                            <div className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1">Admin Replies</div>
                            {fb.replies.map((reply, i) => (
                              <div key={i} className="bg-violet-600/5 border border-violet-600/10 p-4 rounded-2xl relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-2 h-full bg-violet-600/20" />
                                <div className="flex justify-between items-start mb-2">
                                  <div className="text-[10px] font-black text-violet-500 uppercase">{reply.admin?.name || 'Admin'}</div>
                                  <div className="text-[9px] text-[var(--text-muted)] font-bold">{new Date(reply.createdAt).toLocaleString()}</div>
                                </div>
                                <div className="text-sm font-medium text-[var(--text-main)]">{reply.message}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Reply Input */}
                      <div className="mt-4 pt-4 border-t border-[var(--border-color)]">
                        <div className="relative">
                          <textarea
                            value={replyText[fb._id] || ''}
                            onChange={(e) => setReplyText({ ...replyText, [fb._id]: e.target.value })}
                            placeholder="Type your reply here..."
                            className="w-full px-4 py-3 bg-[var(--nav-bg)] border border-[var(--border-color)] rounded-2xl focus:ring-2 focus:ring-violet-500/20 text-sm font-medium text-[var(--text-main)] resize-none outline-none transition-all pr-32"
                            rows={2}
                          />
                          <button
                            onClick={() => handleReply(fb._id)}
                            disabled={submittingReply === fb._id || !replyText[fb._id]?.trim()}
                            className="absolute right-2 bottom-2 px-4 py-2 bg-violet-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-violet-500/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:scale-100 flex items-center gap-2"
                          >
                            {submittingReply === fb._id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                            Send Reply
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
