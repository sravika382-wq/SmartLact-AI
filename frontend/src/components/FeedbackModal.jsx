import React, { useState, useRef } from 'react';
import { X, MessageSquare, Paperclip, Send, Loader2, Image as ImageIcon } from 'lucide-react';
import api from '../utils/api';
import toast from 'react-hot-toast';

const FeedbackModal = ({ isOpen, onClose, historyItemId, prediction }) => {
  const [message, setMessage] = useState('');
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files);
    if (files.length + selectedFiles.length > 5) {
      toast.error('Maximum 5 attachments allowed');
      return;
    }
    setFiles([...files, ...selectedFiles]);
  };

  const removeFile = (index) => {
    setFiles(files.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim()) {
      toast.error('Please enter a message');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('message', message);
      if (historyItemId) {
        formData.append('historyItemId', historyItemId);
      }
      
      files.forEach((file) => {
        formData.append('attachments', file);
      });

      await api.post('/feedback', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      toast.success('Feedback submitted successfully!');
      setMessage('');
      setFiles([]);
      onClose();
    } catch (err) {
      console.error('Feedback error:', err);
      toast.error(err.response?.data?.message || 'Failed to submit feedback');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-[var(--card-bg)] w-full max-w-lg rounded-[32px] border border-[var(--border-color)] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
        <div className="flex items-center justify-between p-6 border-b border-[var(--border-color)] bg-gradient-to-r from-violet-600/10 to-fuchsia-600/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-violet-600/20 rounded-xl flex items-center justify-center text-violet-500">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-[var(--text-main)]">Submit Feedback</h2>
              <p className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-widest">
                {historyItemId ? `Regarding Prediction: ${prediction}` : 'General Feedback'}
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--nav-bg)] rounded-xl transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          <div className="mb-4">
            <label className="block text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-2">Message</label>
            <textarea 
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us what you think or report an issue..."
              className="w-full h-32 px-4 py-3 bg-[var(--nav-bg)] border border-[var(--border-color)] rounded-2xl focus:ring-2 focus:ring-violet-500/20 text-[var(--text-main)] text-sm resize-none transition-all outline-none"
              required
            ></textarea>
          </div>

          <div className="mb-6">
            <label className="block text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-2">Attachments ({files.length}/5)</label>
            <div className="flex flex-wrap gap-2 mb-3">
              {files.map((file, index) => (
                <div key={index} className="relative group w-16 h-16 rounded-xl overflow-hidden border border-[var(--border-color)] bg-[var(--nav-bg)]">
                  <img 
                    src={URL.createObjectURL(file)} 
                    alt="attachment preview" 
                    className="w-full h-full object-cover"
                  />
                  <button 
                    type="button"
                    onClick={() => removeFile(index)}
                    className="absolute inset-0 bg-rose-500/80 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>
                </div>
              ))}
              {files.length < 5 && (
                <button 
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-16 h-16 rounded-xl border-2 border-dashed border-[var(--border-color)] hover:border-violet-500/50 flex flex-col items-center justify-center text-[var(--text-muted)] hover:text-violet-500 transition-all bg-[var(--nav-bg)]"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
              )}
            </div>
            <input 
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              multiple
              accept="image/*"
              className="hidden"
            />
            <p className="text-[9px] text-[var(--text-muted)] font-medium">Supported: Screenshots, Photos (JPG, PNG)</p>
          </div>

          <div className="flex items-center gap-3">
            <button 
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-6 bg-[var(--nav-bg)] border border-[var(--border-color)] text-[var(--text-main)] rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-black/5 dark:hover:bg-white/5 transition-all"
            >
              Cancel
            </button>
            <button 
              type="submit"
              disabled={loading}
              className="flex-[2] py-3 px-6 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-violet-500/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:scale-100 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Submit Feedback
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default FeedbackModal;
