import React, { useEffect, useState } from 'react';
import api from '../utils/api';
import { Calendar, RefreshCcw, Loader2, Activity, X, Trash2, Filter, ChevronRight, Download, HelpCircle, FileText, CheckCircle2, Droplets, MessageSquare, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { NavLink } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import FeedbackModal from '../components/FeedbackModal';

const PREDICTION_CLASSES = ['Dry Period', 'Fresh Cow', 'Peri-partum', 'Late Lactation', 'Peak Lactation'];

// Milk yield ranges derived from model classification (pinkymodel.py)
const MILK_YIELD_RANGES = {
  'Dry Period': { range: '0 L/day', desc: 'No milk production', stages: 'DMY ≤ 22' },
  'Fresh Cow': { range: '5–15 L/day', desc: 'Early lactation', stages: 'DMY ≤ 32' },
  'Peri-partum': { range: '15–25 L/day', desc: 'Transitional period', stages: 'DMY ≤ 45' },
  'Late Lactation': { range: '25–40 L/day', desc: 'Moderate production', stages: 'DMY ≤ 58' },
  'Peak Lactation': { range: '40–60+ L/day', desc: 'Maximum production', stages: 'DMY > 58' },
};

const HistoryPage = ({ user }) => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('');
  const [classFilter, setClassFilter] = useState('All');
  const [downloadingId, setDownloadingId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [feedbackItem, setFeedbackItem] = useState(null); // { id, prediction }

  const fetchHistory = async () => {
    setLoading(true);
    try {
      let url = `/history?`;
      if (dateFilter) url += `date=${dateFilter}&`;
      if (classFilter !== 'All') url += `prediction=${classFilter}`;

      const res = await api.get(url);
      setHistory(res.data);
      setSelectedIds([]); // Reset selection on fetch/filter
    } catch (err) {
      console.error('Failed to fetch history', err);
      toast.error('Failed to fetch history');
    } finally {
      setLoading(false);
    }
  };

  const getBase64ImageFromURL = (url) => {
    return new Promise((resolve, reject) => {
      // Handle the case where the stored URL might be on localhost:5000 but accessed differently
      // This ensures we always try to hit the same backend origin we are talking to for API
      let targetUrl = url;
      try {
        const urlObj = new URL(url);
        if (urlObj.port === '5000' && urlObj.hostname === 'localhost') {
          const apiOrigin = new URL(api.defaults.baseURL).origin;
          targetUrl = url.replace('http://localhost:5000', apiOrigin);
        }
      } catch (e) {
        console.warn("Invalid URL for image conversion:", url);
      }

      const img = new Image();
      img.setAttribute("crossOrigin", "anonymous");
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const dataURL = canvas.toDataURL("image/png");
        resolve(dataURL);
      };
      img.onerror = (error) => {
        console.warn(`Failed to load image from ${targetUrl}:`, error);
        reject(error);
      };
      img.src = targetUrl;
    });
  };

  const generatePDF = async (items) => {
    const isBatch = Array.isArray(items);
    const downloadItems = isBatch ? items : [items];

    if (downloadItems.length === 0) {
      toast.error('No items selected for download');
      return;
    }

    if (!isBatch) setDownloadingId(items._id);

    try {
      const doc = new jsPDF();

      for (let i = 0; i < downloadItems.length; i++) {
        const item = downloadItems[i];
        if (i > 0) doc.addPage();

        // ====== PREMIUM DARK-MODE PDF ======

        // Full page background
        doc.setFillColor(15, 23, 42); // Slate-900
        doc.rect(0, 0, 210, 297, 'F');

        // Top accent bar (Cyan)
        doc.setFillColor(34, 211, 238);
        doc.rect(0, 0, 210, 3, 'F');

        // Left accent strip (Violet)
        doc.setFillColor(139, 92, 246);
        doc.rect(0, 3, 4, 294, 'F');

        // Header
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(22);
        doc.setFont("helvetica", "bold");
        doc.text('SMARTLACT AI', 20, 22);

        doc.setTextColor(34, 211, 238);
        doc.setFontSize(9);
        doc.text('CLINICAL DIAGNOSTIC REPORT', 20, 30);

        doc.setTextColor(148, 163, 184);
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        doc.text(`DATE: ${new Date().toLocaleDateString()}`, 155, 22);
        doc.text(`TIME: ${new Date().toLocaleTimeString()}`, 155, 28);

        // Divider line
        doc.setDrawColor(51, 65, 85);
        doc.setLineWidth(0.3);
        doc.line(20, 36, 190, 36);

        // Color logic
        const getColors = (pred) => {
          switch (pred) {
            case 'Peak Lactation': return [16, 185, 129];
            case 'Late Lactation': return [6, 182, 212];
            case 'Peri-partum': return [245, 158, 11];
            case 'Fresh Cow': return [59, 130, 246];
            case 'Dry Period': return [244, 63, 94];
            default: return [100, 116, 139];
          }
        };
        const stageColor = getColors(item.prediction);

        // === DIAGNOSTIC CARD ===
        doc.setFillColor(30, 41, 59);
        doc.roundedRect(15, 42, 180, 95, 3, 3, 'F');
        doc.setDrawColor(...stageColor);
        doc.setLineWidth(0.8);
        doc.roundedRect(15, 42, 180, 95, 3, 3, 'D');

        // Section Title
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(13);
        doc.setFont("helvetica", "bold");
        doc.text('DIAGNOSTIC OVERVIEW', 25, 54);

        // Image
        try {
          if (item.imageUrl) {
            const base64Img = await getBase64ImageFromURL(item.imageUrl);
            doc.setDrawColor(...stageColor);
            doc.setLineWidth(0.8);
            doc.rect(24, 60, 62, 62);
            doc.addImage(base64Img, 'PNG', 25, 61, 60, 60, undefined, 'FAST');
          }
        } catch (imgErr) {
          doc.setTextColor(100, 116, 139);
          doc.setFontSize(8);
          doc.text("[Image Unavailable]", 35, 92);
        }

        // Details (right side of card)
        const detailX = 95;
        doc.setFontSize(9);

        doc.setTextColor(148, 163, 184);
        doc.text('CLASSIFICATION', detailX, 67);
        doc.setFillColor(...stageColor);
        doc.roundedRect(detailX + 42, 62, 52, 7, 1, 1, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(8);
        doc.setFont("helvetica", "bold");
        doc.text((item.prediction || 'UNKNOWN').toUpperCase(), detailX + 44, 67);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(148, 163, 184);
        doc.text('CONFIDENCE', detailX, 80);
        doc.setTextColor(34, 211, 238);
        doc.setFontSize(14);
        doc.setFont("helvetica", "bold");
        doc.text(`${item.confidence}%`, detailX + 42, 81);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(148, 163, 184);
        doc.text('AI BACKBONE', detailX, 93);
        doc.setTextColor(139, 92, 246);
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        doc.text('EFFICIENTNET-B4', detailX + 42, 93);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(148, 163, 184);
        doc.text('STATUS', detailX, 106);
        doc.setTextColor(16, 185, 129);
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.text('VERIFIED', detailX + 42, 106);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(148, 163, 184);
        doc.text('SESSION ID', detailX, 118);
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(7);
        doc.text(item._id.substring(0, 20).toUpperCase(), detailX + 42, 118);

        // Divider
        doc.setDrawColor(51, 65, 85);
        doc.setLineWidth(0.3);
        doc.line(20, 143, 190, 143);

        // === TABLE ===
        const yieldInfo = MILK_YIELD_RANGES[item.prediction];
        const tableData = [
          ['CLINICAL PARAMETER', 'ANALYSIS DETAIL'],
          ['Record ID', item._id],
          ['Classification', item.prediction || 'Unknown'],
          ['Expected Milk Yield', yieldInfo ? `${yieldInfo.range} (${yieldInfo.desc})` : 'N/A'],
          ['Lactation Stage Range', yieldInfo ? yieldInfo.stages : 'N/A'],
          ['Prediction Confidence', `${item.confidence}%`],
          ['AI Backbone', 'EfficientNet-B4'],
          ['AI Engine', 'SmartLact Bovine Classifier'],
          ['Analysis Date', new Date(item.createdAt).toLocaleDateString()],
          ['Analysis Time', new Date(item.createdAt).toLocaleTimeString()]
        ];

        const autoTableFn = typeof autoTable === 'function' ? autoTable : autoTable?.default;

        (autoTableFn || doc.autoTable)(doc, {
          startY: 148,
          head: [tableData[0]],
          body: tableData.slice(1),
          theme: 'grid',
          headStyles: {
            fillColor: [139, 92, 246],
            textColor: [255, 255, 255],
            fontSize: 11,
            fontStyle: 'bold',
            cellPadding: 5
          },
          bodyStyles: {
            fontSize: 9,
            fillColor: [30, 41, 59],
            textColor: [226, 232, 240],
            lineColor: [51, 65, 85],
            cellPadding: 5
          },
          alternateRowStyles: {
            fillColor: [15, 23, 42]
          },
          columnStyles: {
            0: { fontStyle: 'bold', textColor: [148, 163, 184] }
          },
          margin: { left: 15, right: 15 }
        });

        // === FOOTER ===
        const pageHeight = doc.internal.pageSize.getHeight();

        // Bottom accent bar (Cyan)
        doc.setFillColor(34, 211, 238);
        doc.rect(0, pageHeight - 3, 210, 3, 'F');

        // Footer background
        doc.setFillColor(2, 6, 23);
        doc.rect(0, pageHeight - 18, 210, 15, 'F');

        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text('SMARTLACT AI  |  CLINICAL INTELLIGENCE PLATFORM  |  EFFICIENTNET-B4 ENGINE', 20, pageHeight - 8);
        doc.text(`PAGE ${i + 1}`, 190, pageHeight - 8, { align: 'right' });
      }

      const filename = isBatch
        ? `SMARTLACT_Batch_Report_${new Date().getTime()}.pdf`
        : `SMARTLACT_Diagnostic_${downloadItems[0]._id.substring(0, 8)}.pdf`;

      doc.save(filename);
      toast.success(isBatch ? 'Batch report generated' : 'Report downloaded successfully');
    } catch (err) {
      console.error('PDF Generation Error:', err);
      toast.error('Failed to generate report download');
    } finally {
      setDownloadingId(null);
    }
  };

  useEffect(() => {
    fetchHistory();

    const interval = setInterval(() => {
      if (history.some(item => ['Pending', 'Processing'].includes(item.status))) {
        fetchHistory();
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [dateFilter, classFilter, history.length]);

  const handleSelectAll = () => {
    if (selectedIds.length === history.length && history.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(history.map(item => item._id));
    }
  };

  const handleBatchDelete = async () => {
    if (!window.confirm(`Are you sure you want to delete ${selectedIds.length} records?`)) return;

    try {
      await Promise.all(selectedIds.map(id => api.delete(`/history/${id}`)));
      setHistory(prev => prev.filter(item => !selectedIds.includes(item._id)));
      setSelectedIds([]);
      toast.success(`${selectedIds.length} records deleted`);
    } catch (err) {
      toast.error('Batch deletion failed');
      console.error(err);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Completed': return <span className="bg-emerald-500 text-white text-[9px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm uppercase tracking-tighter">DONE</span>;
      case 'Failed': return <span className="bg-rose-500 text-white text-[9px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm uppercase tracking-tighter">ERROR</span>;
      default: return <span className="bg-amber-500 text-white text-[9px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm uppercase tracking-tighter"><Loader2 className="w-2 h-2 animate-spin" />WAIT</span>;
    }
  };

  const getPredictionColor = (pred) => {
    switch (pred) {
      case 'Peak Lactation': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20 shadow-sm';
      case 'Late Lactation': return 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20 shadow-sm';
      case 'Peri-partum': return 'text-amber-400 bg-amber-500/10 border-amber-500/20 shadow-sm';
      case 'Fresh Cow': return 'text-blue-400 bg-blue-500/10 border-blue-500/20 shadow-sm';
      case 'Dry Period': return 'text-rose-400 bg-rose-500/10 border-rose-500/20 shadow-sm';
      default: return 'text-slate-400 bg-slate-800 border-slate-700';
    }
  };

  const [selectedImage, setSelectedImage] = useState(null);

  return (
    <div className="py-8 animate-in fade-in slide-in-from-bottom-4 duration-700 relative">
      <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-400/20 rounded-full blur-[80px] -z-10 animate-pulse"></div>
      <div className="absolute bottom-40 left-0 w-80 h-80 bg-violet-400/20 rounded-full blur-[100px] -z-10"></div>
      <div className="absolute top-1/2 right-1/4 w-48 h-48 bg-rose-400/15 rounded-full blur-[80px] -z-10 animate-pulse"></div>

      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-end mb-10 gap-6">
        <div>
          <div className="flex items-center gap-4 mb-2">
            <div className="w-10 h-10 bg-[var(--nav-bg)] rounded-xl shadow-lg flex items-center justify-center text-violet-600 dark:text-violet-400 border border-[var(--border-color)]">
              <Activity className="w-6 h-6" />
            </div>
            <h1 className="text-3xl font-black text-[var(--text-main)] tracking-tight">Records <span className="bg-gradient-to-r from-violet-600 to-fuchsia-600 dark:from-violet-400 dark:to-fuchsia-400 bg-clip-text text-transparent">&</span> Insights</h1>
            <NavLink to="/about#user-guide" className="ml-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--btn-secondary)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-all font-black text-[10px] uppercase tracking-widest">
              <HelpCircle className="w-3.5 h-3.5" />
              Help Guide
            </NavLink>
          </div>
          <p className="text-sm text-[var(--text-muted)] font-medium">Historical archive of diagnostic sessions.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto bg-[var(--card-bg)] p-2 rounded-2xl border border-[var(--border-color)] shadow-sm backdrop-blur-md">
          <div className="relative flex-1 sm:flex-none sm:min-w-[150px]">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="w-full pl-3 pr-8 py-2 bg-[var(--nav-bg)] border-transparent rounded-xl focus:ring-2 focus:ring-violet-500/20 text-[var(--text-main)] font-bold text-xs appearance-none cursor-pointer transition-all"
            >
              <option value="All">All Classes</option>
              {PREDICTION_CLASSES.map(cls => (
                <option key={cls} value={cls}>{cls}</option>
              ))}
            </select>
          </div>

          <div className="relative flex-1 sm:flex-none sm:min-w-[160px]">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--nav-bg)] border-transparent rounded-xl focus:ring-2 focus:ring-violet-500/20 text-[var(--text-main)] font-bold text-xs transition-all"
            />
          </div>

          <button
            onClick={fetchHistory}
            className="p-2.5 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 text-white rounded-xl transition-all shadow-md active:scale-95"
            title="Refresh"
          >
            <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleSelectAll}
            className={`px-4 py-2.5 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shadow-sm flex items-center gap-2 ${selectedIds.length === history.length && history.length > 0
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white border-transparent'
                : 'bg-[var(--nav-bg)] text-[var(--text-muted)] border border-[var(--border-color)] hover:text-[var(--text-main)] hover:bg-black/5 dark:hover:bg-white/5'
              }`}
          >
            <div className={`w-3 h-3 rounded border flex items-center justify-center transition-colors ${selectedIds.length === history.length && history.length > 0 ? 'bg-white border-white' : 'bg-transparent border-slate-400'
              }`}>
              {selectedIds.length === history.length && history.length > 0 && <CheckCircle2 className="w-2.5 h-2.5 text-violet-600" />}
            </div>
            {selectedIds.length === history.length && history.length > 0 ? 'Deselect All' : 'Select All'}
          </button>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[100] bg-[var(--input-bg)] text-[var(--text-main)] px-8 py-4 rounded-3xl shadow-2xl border border-[var(--border-color)] flex items-center gap-8 animate-in slide-in-from-bottom-8 duration-500 backdrop-blur-xl">
          <div className="flex items-center gap-3 border-r border-[var(--border-color)] pr-6">
            <span className="bg-violet-600 text-white w-8 h-8 rounded-full flex items-center justify-center font-black text-sm">{selectedIds.length}</span>
            <span className="text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">Records Selected</span>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => generatePDF(history.filter(h => selectedIds.includes(h._id)))}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--nav-bg)] hover:bg-black/5 dark:hover:bg-white/10 rounded-xl transition-all font-black text-[10px] uppercase tracking-widest border border-[var(--border-color)]"
            >
              <Download className="w-3.5 h-3.5" /> Consolidated Report
            </button>

            <button
              onClick={handleBatchDelete}
              className="flex items-center gap-2 px-4 py-2 bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white rounded-xl transition-all font-black text-[10px] uppercase tracking-widest border border-rose-500/20"
            >
              <Trash2 className="w-3.5 h-3.5" /> Remove {selectedIds.length}
            </button>

            <button
              onClick={() => setSelectedIds([])}
              className="p-2 text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
              title="Cancel Selection"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {loading && history.length === 0 ? (
        <div className="flex flex-col justify-center items-center h-64 gap-3">
          <Loader2 className="w-10 h-10 text-violet-600 animate-spin" />
          <span className="text-[10px] text-slate-400 font-black tracking-widest animate-pulse uppercase">Synchronizing...</span>
        </div>
      ) : history.length === 0 ? (
        <div className="text-center py-20 bg-[var(--card-bg)] backdrop-blur-md rounded-3xl border border-[var(--border-color)] shadow-sm relative overflow-hidden group">
          <div className="w-16 h-16 bg-[var(--nav-bg)] rounded-2xl shadow-xl flex items-center justify-center mx-auto mb-6 transform group-hover:rotate-12 transition-all border border-[var(--border-color)]">
            <Activity className="w-8 h-8 text-[var(--text-muted)]" />
          </div>
          <h3 className="text-xl font-black text-[var(--text-main)] mb-2">No Records</h3>
          <p className="text-sm text-[var(--text-muted)] font-medium max-w-sm mx-auto tracking-tight">Your historical archive is currently empty.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {history.map((item) => (
            <div key={item._id} className="bg-[var(--card-bg)] backdrop-blur-md rounded-[32px] shadow-sm border border-[var(--border-color)] overflow-hidden hover:shadow-2xl hover:shadow-violet-500/10 hover:border-violet-500/30 transition-all duration-500 group flex flex-col h-full hover:-translate-y-1.5 relative">
              <div
                className="relative h-48 bg-black/5 dark:bg-slate-950 overflow-hidden cursor-pointer border-b border-[var(--border-color)]"
                onClick={() => setSelectedImage(item.imageUrl)}
              >
                <img
                  src={item.imageUrl}
                  alt="Sonogram"
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 opacity-90 group-hover:opacity-100"
                />
                <div className="absolute inset-0 bg-black/20 dark:bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex items-end p-4">
                  <div className="text-white flex items-center gap-2 font-black text-[10px] uppercase tracking-widest">
                    Expand Analysis <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSelect(item._id);
                  }}
                  className={`absolute top-3 left-3 p-2 rounded-xl shadow-xl transition-all z-10 flex items-center justify-center ${selectedIds.includes(item._id)
                      ? 'bg-violet-600 text-white scale-110 shadow-violet-500/20'
                      : 'bg-[var(--nav-bg)] text-[var(--text-muted)] opacity-0 group-hover:opacity-100 hover:scale-105 border border-[var(--border-color)]'
                    }`}
                >
                  <div className={`w-4 h-4 rounded border-2 flex items-center justify-center ${selectedIds.includes(item._id) ? 'bg-white border-white' : 'bg-transparent border-slate-500'
                    }`}>
                    {selectedIds.includes(item._id) && <CheckCircle2 className="w-3 h-3 text-violet-600" />}
                  </div>
                </button>

                <div className="absolute top-3 right-3 z-10">
                  {getStatusBadge(item.status)}
                </div>
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <div className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        generatePDF(item);
                      }}
                      disabled={downloadingId === item._id}
                      className={`p-2 bg-[var(--nav-bg)] text-[var(--text-muted)] hover:bg-violet-600 hover:text-white rounded-xl transition-all shadow-sm border border-[var(--border-color)] ${downloadingId === item._id ? 'animate-pulse translate-y-1' : ''}`}
                      title="Download PDF Report"
                    >
                      {downloadingId === item._id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <div className="mb-3">
                    <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-2">Classification</p>
                    <div className={`inline-flex items-center px-4 py-2 rounded-2xl text-xs font-black border ${getPredictionColor(item.prediction)}`}>
                      {item.prediction}
                    </div>
                  </div>

                  {/* Milk Yield Range */}
                  {item.prediction && MILK_YIELD_RANGES[item.prediction] && (
                    <div className="mb-1 flex items-center gap-2 px-3 py-2 bg-blue-500/10 rounded-xl border border-blue-500/20">
                      <Droplets className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                      <div>
                        <span className="text-[10px] font-black text-blue-400">{MILK_YIELD_RANGES[item.prediction].range}</span>
                        <span className="text-[9px] text-blue-500/80 font-bold ml-1.5">· {MILK_YIELD_RANGES[item.prediction].desc}</span>
                      </div>
                    </div>
                  )}

                  {/* Mastitis Risk Badge */}
                  {item.status === 'Completed' && item.mastitisRisk && (
                    <NavLink to="/about#mastitis-guide" className="block mt-2 px-3 py-2 bg-rose-500/10 rounded-xl border border-rose-500/20 hover:bg-rose-500/20 transition-all group">
                      <div className="flex items-center gap-2">
                        <div className="relative">
                          <AlertTriangle className="w-4 h-4 text-rose-500" />
                          <span className="absolute -top-1 -right-1 w-2 h-2 bg-rose-500 rounded-full animate-ping" />
                        </div>
                        <div>
                          <span className="text-[10px] font-black text-rose-500 uppercase tracking-wider">Mastitis Risk Detected</span>
                          <span className="text-[9px] text-rose-400/80 font-bold ml-1.5">· {item.mastitisConfidence || 0}% confidence</span>
                        </div>
                        <ChevronRight className="w-3 h-3 text-rose-400 ml-auto group-hover:translate-x-1 transition-transform" />
                      </div>
                    </NavLink>
                  )}
                </div>

                {item.status === 'Completed' && (
                  <>
                    <div className="mt-2 pt-4 border-t border-[var(--border-color)] flex justify-between items-center">
                      <span className="text-[9px] font-black bg-gradient-to-r from-violet-600 to-fuchsia-600 dark:from-violet-400 dark:to-fuchsia-400 bg-clip-text text-transparent uppercase tracking-widest">Confidence</span>
                      <span className="text-lg font-black bg-gradient-to-r from-emerald-600 to-cyan-600 dark:from-emerald-400 dark:to-cyan-400 bg-clip-text text-transparent">{item.confidence}%</span>
                    </div>
                    {user?.role !== 'admin' && (
                      <button
                        onClick={() => setFeedbackItem({ id: item._id, prediction: item.prediction })}
                        className="mt-4 w-full py-2 bg-violet-600/10 hover:bg-violet-600 text-violet-600 hover:text-white rounded-xl transition-all font-black text-[10px] uppercase tracking-widest border border-violet-600/20 flex items-center justify-center gap-2"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Feedback
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedImage && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/95 backdrop-blur-xl transition-all animate-in fade-in duration-500"
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative max-w-5xl w-full flex flex-col items-center justify-center animate-in zoom-in-95 duration-500">
            <button
              className="absolute -top-12 right-0 p-3 text-white bg-white/10 hover:bg-white/20 rounded-full transition-all"
              onClick={() => setSelectedImage(null)}
            >
              <X className="w-6 h-6" />
            </button>
            <div className="relative p-1.5 bg-white/10 rounded-3xl shadow-2xl">
              <img
                src={selectedImage}
                alt="Sonogram Full View"
                className="max-h-[80vh] w-auto rounded-3xl"
              />
            </div>
          </div>
        </div>
      )}

      <FeedbackModal
        isOpen={!!feedbackItem}
        onClose={() => setFeedbackItem(null)}
        historyItemId={feedbackItem?.id}
        prediction={feedbackItem?.prediction}
      />
    </div>
  );
};

export default HistoryPage;
