import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import api from '../utils/api';
import { useNavigate, NavLink } from 'react-router-dom';
import toast from 'react-hot-toast';
import { UploadCloud, Image as ImageIcon, Loader2, X, Sparkles, Plus, HelpCircle } from 'lucide-react';

const Upload = () => {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [zoomImage, setZoomImage] = useState(null);
  const navigate = useNavigate();

  const onDrop = useCallback((acceptedFiles) => {
    if (files.length + acceptedFiles.length > 5) {
      toast.error('Limit: 5 images per batch.');
      return;
    }

    const newFiles = acceptedFiles.map(file => ({
      file,
      preview: URL.createObjectURL(file),
      id: Math.random().toString(36).substring(7)
    }));

    setFiles(prev => [...prev, ...newFiles]);
  }, [files]);

  const removeFile = (id) => {
    setFiles(prev => {
      const filtered = prev.filter(f => f.id !== id);
      const removed = prev.find(f => f.id === id);
      if (removed) URL.revokeObjectURL(removed.preview);
      return filtered;
    });
  };

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: {
      'image/jpeg': ['.jpeg', '.jpg'],
      'image/png': ['.png'],
    },
    multiple: true,
    noClick: true
  });

  const handleSubmit = async () => {
    if (files.length === 0) return toast.error('Please select at least one image');

    setLoading(true);
    const formData = new FormData();
    files.forEach(f => {
      formData.append('images', f.file);
    });

    try {
      console.log('Attempting upload to /upload with', files.length, 'images');
      const res = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      console.log('Upload response:', res.data);
      toast.success(res.data.message || 'Batch analysis started');
      
      // Cleanup previews
      files.forEach(f => URL.revokeObjectURL(f.preview));
      setFiles([]);
      
      navigate('/history');
    } catch (err) {
      console.error('UPLOAD COMPONENT ERROR:', err);
      const errMsg = err.response?.data?.message || err.message || 'Batch upload failed.';
      toast.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-10 animate-in fade-in zoom-in-95 duration-700 relative">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-emerald-400/20 rounded-full blur-[80px] -z-10 animate-pulse"></div>
      
      <div className="text-center mb-10">
        <div className="flex justify-center gap-4 mb-4">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-600 dark:text-violet-400 font-black text-[10px] uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5 fill-violet-500 dark:fill-violet-400" />
            AI Diagnostic Hub
          </div>
          <NavLink to="/about#user-guide" className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--btn-secondary)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-all font-black text-[10px] uppercase tracking-widest">
            <HelpCircle className="w-3.5 h-3.5" />
            Help Guide
          </NavLink>
        </div>
        <h1 className="text-4xl font-black text-[var(--text-main)] mb-4 tracking-tight">Analyze <span className="gradient-text">Sonograms</span></h1>
        <p className="text-base text-[var(--text-muted)] font-medium max-w-lg mx-auto">Upload clinical sonograms for deep neural analysis of lactation stages.</p>
      </div>

      <div className="bg-[var(--card-bg)] backdrop-blur-md rounded-[40px] shadow-2xl p-6 md:p-10 border border-[var(--border-color)] relative group overflow-hidden">
        <input {...getInputProps()} />

        {files.length === 0 && (
          <div 
            {...getRootProps({
              onClick: (e) => { e.stopPropagation(); open(); }
            })} 
            className={`group relative border-2 border-dashed rounded-3xl p-12 text-center cursor-pointer transition-all duration-500 flex flex-col items-center justify-center min-h-[350px]
              ${isDragActive ? 'border-violet-500 bg-violet-500/10' : 'border-[var(--border-color)] hover:border-violet-500/40 hover:bg-black/5 dark:hover:bg-white/5'}`}
          >
            <div className="relative w-20 h-20 bg-[var(--nav-bg)] rounded-2xl shadow-lg flex items-center justify-center mb-6 text-violet-500 dark:text-violet-400 group-hover:scale-110 transition-all duration-500 border border-[var(--border-color)]">
              <UploadCloud className={`w-10 h-10 ${isDragActive ? 'animate-bounce' : ''}`} />
            </div>
            <div className="relative z-10 space-y-4">
              <p className="text-xl font-black text-[var(--text-main)] tracking-tight">Drop clinical images here</p>
              <p className="text-sm text-[var(--text-muted)] font-bold max-w-xs mx-auto text-center">JPG or PNG supported. Max 5 images per batch.</p>
            </div>
          </div>
        )}

        {files.length > 0 && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-cyan-500/10 rounded-xl flex items-center justify-center text-cyan-600 dark:text-cyan-400">
                  <ImageIcon className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-[var(--text-main)] leading-tight">Selection Pool</h2>
                  <p className="text-[9px] text-[var(--text-muted)] font-black uppercase tracking-widest">{files.length} OF 5 SLOTS</p>
                </div>
              </div>
              <button 
                onClick={() => setFiles([])}
                className="text-[10px] font-black text-rose-500 hover:opacity-80 uppercase tracking-widest bg-rose-500/10 border border-rose-500/20 px-4 py-2 rounded-xl"
              >
                Reset
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              {files.map((f) => (
                <div key={f.id} className="group relative aspect-square rounded-2xl overflow-hidden shadow-md border-2 border-transparent hover:border-cyan-500 transition-all duration-300">
                  <img 
                    src={f.preview} 
                    alt="preview" 
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 cursor-zoom-in"
                    onClick={() => setZoomImage(f.preview)}
                  />
                  <button 
                    onClick={(e) => { e.stopPropagation(); removeFile(f.id); }}
                    className="absolute top-2 right-2 bg-white/90 text-rose-500 p-1.5 rounded-lg shadow-xl opacity-0 group-hover:opacity-100 transition-all hover:bg-rose-500 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
              
              {files.length < 5 && (
                <button 
                  onClick={open}
                  className="aspect-square border-2 border-dashed border-[var(--border-color)] rounded-2xl flex flex-col items-center justify-center cursor-pointer hover:border-cyan-500/40 hover:bg-black/5 dark:hover:bg-white/5 transition-all group"
                >
                  <Plus className="w-6 h-6 text-[var(--text-muted)] group-hover:text-cyan-500 transition-all" />
                </button>
              )}
            </div>
            
            <div className="flex justify-center pt-4">
              <button 
                onClick={handleSubmit} 
                className="w-full max-w-sm bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 text-white text-lg font-black py-4 px-8 rounded-2xl shadow-xl shadow-fuchsia-500/20 transition-all flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
                disabled={loading}
              >
                {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <><Sparkles className="w-5 h-5 fill-white" /> Start Analysis</>}
              </button>
            </div>
          </div>
        )}
      </div>

      {zoomImage && (
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-slate-900/90 backdrop-blur-md transition-all animate-in fade-in duration-500"
          onClick={() => setZoomImage(null)}
        >
          <div className="relative max-w-4xl w-full flex flex-col items-center justify-center animate-in zoom-in-95 duration-500">
            <button 
              className="absolute -top-10 right-0 p-3 text-white bg-white/10 hover:bg-white/20 rounded-full transition-all"
              onClick={() => setZoomImage(null)}
            >
              <X className="w-6 h-6" />
            </button>
            <img 
              src={zoomImage} 
              alt="Zoom view" 
              className="max-h-[80vh] w-auto rounded-2xl shadow-2xl border-4 border-white/10"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default Upload;
