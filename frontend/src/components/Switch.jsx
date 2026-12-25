import React from 'react';

const Switch = ({ checked, onChange, label, iconOff, iconOn }) => {
  return (
    <div className="flex items-center gap-3">
      {label && <span className="text-xs font-black text-[var(--text-muted)] uppercase tracking-widest">{label}</span>}
      <button
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-300 focus:outline-none shadow-inner ${
          checked ? 'bg-violet-600' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-all duration-300 flex items-center justify-center shadow-md ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        >
          {checked ? iconOn : iconOff}
        </span>
      </button>
    </div>
  );
};

export default Switch;
