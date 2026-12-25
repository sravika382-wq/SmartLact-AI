import React, { useEffect, useState } from 'react';
import api from '../utils/api';
import { MessageSquare, Loader2, Send, Clock, CheckCircle2, ChevronRight, Paperclip, Activity } from 'lucide-react';
import toast from 'react-hot-toast';
import FeedbackModal from '../components/FeedbackModal';

const SupportPage = () => {
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fetchFeedbacks = async () => {
    try {
      const res = await api.get('/feedback/user');
      setFeedbacks(res.data);
    } catch (err) {
      console.error('Failed to fetch feedbacks', err);
      toast.error('Failed to load your feedback history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeedbacks();
  }, []);

  return (
    <div className="py-8 animate-in fade-in slide-in-from-bottom-4 duration-700 relative">
      <div className="absolute top-0 right-0 w-64 h-64 bg-violet-400/20 rounded-full blur-[80px] -z-10 animate-pulse"></div>
      <div className="absolute bottom-40 left-0 w-80 h-80 bg-fuchsia-400/20 rounded-full blur-[100px] -z-10"></div>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-10 gap-6">
        <div>
          <div className="flex items-center gap-4 mb-2">
            <div className="w-10 h-10 bg-[var(--nav-bg)] rounded-xl shadow-lg flex items-center justify-center text-violet-600 dark:text-violet-400 border border-[var(--border-color)]">
               <MessageSquare className="w-6 h-6" />
            </div>
            <h1 className="text-3xl font-black text-[var(--text-main)] tracking-tight">Support <span className="bg-gradient-to-r from-violet-600 to-fuchsia-600 dark:from-violet-400 dark:to-fuchsia-400 bg-clip-text text-transparent">&</span> Feedback</h1>
          </div>
          <p className="text-sm text-[var(--text-muted)] font-medium">Submit system reports or clinical feedback directly to the SmartLact Admin team. Track official resolutions here.</p>
        </div>

        <button 
          onClick={() => setIsModalOpen(true)}
          className="px-6 py-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-violet-500/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2"
        >
          <MessageSquare className="w-4 h-4" />
          Give Feedback
        </button>
      </div>

      {loading ? (
        <div className="flex flex-col justify-center items-center h-64 gap-3">
          <Loader2 className="w-10 h-10 text-violet-600 animate-spin" />
          <span className="text-[10px] text-slate-400 font-black tracking-widest animate-pulse uppercase">Fetching History...</span>
        </div>
      ) : feedbacks.length === 0 ? (
        <div className="text-center py-20 bg-[var(--card-bg)] backdrop-blur-md rounded-3xl border border-[var(--border-color)] shadow-sm">
          <MessageSquare className="w-16 h-16 text-[var(--text-muted)] mx-auto mb-6 opacity-20" />
          <h3 className="text-xl font-black text-[var(--text-main)] mb-2">No feedback yet</h3>
          <p className="text-sm text-[var(--text-muted)] font-medium max-w-sm mx-auto tracking-tight">You haven't submitted any feedback yet. Your clinical input helps us improve the SmartLact engine.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {feedbacks.map((fb) => (
            <div key={fb._id} className="bg-[var(--card-bg)] backdrop-blur-md rounded-[32px] border border-[var(--border-color)] shadow-sm overflow-hidden flex flex-col lg:flex-row animate-in fade-in slide-in-from-bottom-2 duration-500">
              {/* Sidebar Info */}
              <div className="lg:w-64 bg-[var(--nav-bg)] p-6 border-b lg:border-b-0 lg:border-r border-[var(--border-color)] flex flex-col justify-between">
                <div>
                  <div className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1">Feedback ID</div>
                  <div className="text-[10px] font-bold text-[var(--text-main)] mb-4 font-mono">{fb._id.substring(0, 12).toUpperCase()}</div>

                  <div className="space-y-4">
                    <div>
                      <div className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1">Status</div>
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tighter ${fb.status === 'Replied' ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-white'}`}>
                        {fb.status}
                      </span>
                    </div>
                    <div>
                      <div className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1">Submitted</div>
                      <div className="text-[10px] font-bold text-[var(--text-main)] flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-violet-500" />
                        {new Date(fb.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                </div>

                {fb.historyItem && (
                  <div className="mt-6 p-3 bg-[var(--card-bg)] rounded-2xl border border-[var(--border-color)]">
                    <div className="text-[9px] font-black text-violet-500 uppercase tracking-widest mb-2">Related Analysis</div>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg overflow-hidden border border-[var(--border-color)]">
                        <img src={fb.historyItem.imageUrl} className="w-full h-full object-cover" alt="Scan" />
                      </div>
                      <div className="text-[10px] font-black text-[var(--text-main)] truncate">{fb.historyItem.prediction}</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Main Content */}
              <div className="flex-1 p-6 lg:p-8">
                <div className="mb-8">
                  <div className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-3">Your Message</div>
                  <div className="text-sm font-medium text-[var(--text-main)] leading-relaxed bg-[var(--nav-bg)]/50 p-5 rounded-2xl border border-[var(--border-color)] shadow-inner">
                    {fb.message}
                  </div>
                </div>

                {fb.attachments?.length > 0 && (
                  <div className="mb-8">
                    <div className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-3">Attachments</div>
                    <div className="flex flex-wrap gap-2">
                      {fb.attachments.map((url, i) => (
                        <a key={i} href={url} target="_blank" rel="noreferrer" className="block group">
                          <div className="w-16 h-16 rounded-xl overflow-hidden border border-[var(--border-color)] relative shadow-sm">
                            <img src={url} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                            <div className="absolute inset-0 bg-violet-600/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                               <Paperclip className="w-4 h-4 text-white" />
                            </div>
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {fb.replies?.length > 0 && (
                  <div className="space-y-4">
                    <div className="text-[9px] font-black text-violet-600 dark:text-violet-400 uppercase tracking-widest flex items-center gap-2">
                      <ChevronRight className="w-3 h-3" />
                      Official Responses
                    </div>
                    {fb.replies.map((reply, i) => (
                      <div key={i} className="bg-violet-600/5 dark:bg-violet-500/5 border border-violet-600/10 dark:border-violet-500/10 p-5 rounded-[24px] relative overflow-hidden animate-in slide-in-from-left-2 duration-500">
                        <div className="absolute left-0 top-0 w-1.5 h-full bg-violet-600" />
                        <div className="flex justify-between items-center mb-3">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 bg-violet-600 rounded-lg flex items-center justify-center">
                              <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                            </div>
                            <span className="text-[10px] font-black text-violet-600 dark:text-violet-400 uppercase tracking-widest">
                              {reply.admin?.name || 'SmartLact Admin'}
                            </span>
                          </div>
                          <span className="text-[9px] text-[var(--text-muted)] font-bold">
                            {new Date(reply.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-[var(--text-main)] leading-relaxed">
                          {reply.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <FeedbackModal 
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          fetchFeedbacks(); // Refresh after submission
        }}
      />
    </div>
  );
};

export default SupportPage;
