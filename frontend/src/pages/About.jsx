import React, { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  HelpCircle,
  CheckCircle2,
  ArrowRight,
  Stethoscope,
  Activity,
  History,
  UploadCloud,
  Shield,
  Search,
  FileText,
  MessageSquare,
  AlertTriangle,
  Heart,
  Thermometer,
  Droplets,
  Syringe,
} from 'lucide-react';

const About = () => {
  const location = useLocation();
  const [showMastitis, setShowMastitis] = useState(false);

  useEffect(() => {
    if (location.hash === '#mastitis-guide') {
      setShowMastitis(true);
      setTimeout(() => {
        const element = document.getElementById('mastitis-guide');
        if (element) element.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      setShowMastitis(false);
    }

    if (location.hash === '#user-guide') {
      setTimeout(() => {
        const element = document.getElementById('user-guide');
        if (element) element.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  }, [location.hash]);

  return (
    <div className="max-w-6xl mx-auto py-12 px-4 animate-in fade-in slide-in-from-bottom-8 duration-700">

      {/* ── Hero ── */}
      <div className="flex flex-col md:flex-row items-center gap-12 mb-24">
        <div className="flex-1">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--nav-bg)] border border-[var(--border-color)] text-[var(--text-muted)] font-black text-[10px] uppercase tracking-widest mb-6">
            <Stethoscope className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            Clinical Diagnostic Assistant
          </div>
          <h1 className="text-5xl font-black text-[var(--text-main)] mb-6 tracking-tight italic flex items-center gap-4">
            <img src="/Cow Logo Design.jpg" className="w-12 h-12 rounded-full border border-[var(--border-color)] shadow-lg" alt="Logo" />
            <span>SmartLact <span className="gradient-text">AI Analysis</span></span>
          </h1>
          <p className="text-lg text-[var(--text-muted)] font-medium leading-relaxed italic">
            The SmartLact diagnostic platform is an AI-powered assistant designed for dairy professionals.
            It automates the classification of bovine lactation stages using sonographic imagery,
            improving response time and herd health management.
          </p>
        </div>
        <div className="flex-1 relative group">
          <div className="absolute -inset-6 bg-emerald-400/10 rounded-[48px] blur-3xl group-hover:bg-emerald-400/20 transition-all duration-1000" />
          <div className="relative bg-[var(--card-bg)] overflow-hidden rounded-[40px] shadow-[0_40px_90px_-20px_rgba(0,0,0,0.4)] border border-[var(--border-color)]">
            <img src="/kkkdownload.jpg" alt="AI Diagnostic Process" className="w-full aspect-[4/3] object-cover block opacity-90" />
          </div>
        </div>
      </div>

      {/* ── AI Capabilities Overview (non-sensitive) ── */}
      <div className="mb-24">
        <div className="mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-600 dark:text-violet-400 font-black text-[10px] uppercase tracking-widest mb-4">
            <Activity className="w-4 h-4" />
            Diagnostic Engine
          </div>
          <h2 className="text-3xl font-black text-[var(--text-main)] tracking-tight">
            How <span className="gradient-text">SmartLact AI Works</span>
          </h2>
          <p className="text-sm text-[var(--text-muted)] font-medium mt-2">
            Our multi-task deep learning classifier identifies 5 distinct lactation stages from bovine mammary sonograms, with built-in mastitis risk detection.
          </p>
        </div>

        {/* Classification Overview Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          {[
            { stage: 'Dry Period', yield: '0 L/day', desc: 'Non-lactating phase', color: 'from-rose-500 to-pink-600', darkBg: 'bg-rose-500/10', darkText: 'text-rose-400', border: 'border-rose-500/20' },
            { stage: 'Fresh Cow', yield: '5–15 L/day', desc: 'Early lactation', color: 'from-blue-500 to-indigo-600', darkBg: 'bg-blue-500/10', darkText: 'text-blue-400', border: 'border-blue-500/20' },
            { stage: 'Peri-partum', yield: '15–25 L/day', desc: 'Transition period', color: 'from-amber-500 to-orange-600', darkBg: 'bg-amber-500/10', darkText: 'text-amber-400', border: 'border-amber-500/20' },
            { stage: 'Late Lactation', yield: '25–40 L/day', desc: 'Moderate production', color: 'from-cyan-500 to-blue-600', darkBg: 'bg-cyan-500/10', darkText: 'text-cyan-400', border: 'border-cyan-500/20' },
            { stage: 'Peak Lactation', yield: '40–60+ L/day', desc: 'Maximum output', color: 'from-emerald-500 to-teal-600', darkBg: 'bg-emerald-500/10', darkText: 'text-emerald-400', border: 'border-emerald-500/20' },
          ].map(({ stage, yield: yld, desc, color, darkBg, darkText, border }) => (
            <div key={stage} className={`rounded-3xl border ${border} ${darkBg} p-6 hover:-translate-y-1 hover:shadow-2xl transition-all duration-300 relative overflow-hidden backdrop-blur-sm`}>
              <div className={`absolute top-0 right-0 w-16 h-16 bg-gradient-to-br ${color} opacity-5 dark:opacity-10 rounded-bl-[40px]`} />
              <div className={`text-sm font-black ${darkText} mb-1`}>{stage}</div>
              <div className={`text-2xl font-black bg-gradient-to-r ${color} bg-clip-text text-transparent`}>{yld}</div>
              <div className="text-[10px] font-bold text-[var(--text-muted)] mt-1">{desc}</div>
            </div>
          ))}
        </div>

        {/* General AI Info (non-sensitive) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: 'Classes', value: '5 Stages', color: 'from-violet-500 to-purple-600' },
            { label: 'AI Type', value: 'EfficientNet-B4', color: 'from-cyan-500 to-blue-600' },
            { label: 'Features', value: 'Mammary Scan', color: 'from-rose-500 to-pink-600' },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-[var(--card-bg)] backdrop-blur-md rounded-3xl border border-[var(--border-color)] shadow-sm p-5 text-center hover:-translate-y-1 hover:shadow-2xl transition-all duration-300">
              <div className={`text-xl font-black bg-gradient-to-r ${color} bg-clip-text text-transparent`}>{value}</div>
              <div className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mt-1">{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── User Guide ── */}
      <div className="mb-12" id="user-guide">
        <h2 className="text-3xl font-black text-[var(--text-main)] mb-2 flex items-center gap-4">
          <HelpCircle className="w-8 h-8 text-violet-600 dark:text-violet-400" />
          User Guide <span className="text-[var(--border-color)]">/</span> How to Use
        </h2>
        <div className="w-20 h-1.5 bg-gradient-to-r from-violet-600 to-fuchsia-600 dark:from-violet-400 dark:to-fuchsia-400 rounded-full" />
      </div>

      <div className="grid md:grid-cols-2 gap-8 mb-24">
        <div className="bg-[var(--card-bg)] backdrop-blur-md p-10 rounded-[48px] border border-[var(--border-color)] shadow-sm relative overflow-hidden group hover:border-violet-500/50 transition-all duration-500">
          <div className="absolute -right-8 -top-8 text-8xl font-black text-[var(--text-main)] opacity-[0.03] group-hover:opacity-[0.05] transition-opacity">01</div>
          <div className="relative z-10">
            <div className="w-16 h-16 bg-[var(--nav-bg)] text-[var(--text-main)] border border-[var(--border-color)] rounded-[24px] flex items-center justify-center mb-8 shadow-xl">
              <UploadCloud className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-black text-[var(--text-main)] mb-6 italic tracking-tight">Performing Analysis (Upload)</h3>
            <ul className="space-y-4">
              {[
                "Navigate to the 'Upload' tab from the navigation bar.",
                "Select or drag up to 5 bovine sonogram images (JPEG/PNG).",
                "Review your images in the preview grid for accuracy.",
                "Click 'Analyze Session' to initiate the AI diagnostic process.",
                "Wait for the analysis to complete (usually < 5 seconds)."
              ].map((step, i) => (
                <li key={i} className="flex gap-4 items-start text-sm font-bold text-[var(--text-muted)]">
                  <div className="mt-1 w-5 h-5 rounded-full bg-violet-500/10 border border-violet-500/20 flex items-center justify-center flex-shrink-0 text-[10px] text-violet-600 dark:text-violet-400 font-black">{i + 1}</div>
                  {step}
                </li>
              ))}
            </ul>
            <NavLink to="/upload" className="mt-10 inline-flex items-center gap-2 text-violet-600 dark:text-violet-400 font-black uppercase text-xs tracking-widest hover:gap-4 transition-all">
              Go to Upload <ArrowRight className="w-4 h-4" />
            </NavLink>
          </div>
        </div>

        <div className="bg-[var(--card-bg)] backdrop-blur-md p-10 rounded-[48px] border border-[var(--border-color)] shadow-sm relative overflow-hidden group hover:border-cyan-500/50 transition-all duration-500">
          <div className="absolute -right-8 -top-8 text-8xl font-black text-[var(--text-main)] opacity-[0.03] group-hover:opacity-[0.05] transition-opacity">02</div>
          <div className="relative z-10">
            <div className="w-16 h-16 bg-cyan-600 dark:bg-cyan-500 text-white rounded-[24px] flex items-center justify-center mb-8 shadow-xl">
              <History className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-black text-[var(--text-main)] mb-6 italic tracking-tight">Clinical Records (History)</h3>
            <ul className="space-y-4">
              {[
                "Open the 'History' portal from the navigation menu.",
                "View the diagnostic ledger containing all previously processed scans.",
                "Use the 'Stage' or 'Date' filters to find specific sessions.",
                "Click the 'Download Report' icon for a single record clinical PDF.",
                "Select multiple cards using the checkbox to generate consolidated PDF reports."
              ].map((step, i) => (
                <li key={i} className="flex gap-4 items-start text-sm font-bold text-[var(--text-muted)]">
                  <div className="mt-1 w-5 h-5 rounded-full bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center flex-shrink-0 text-[10px] text-cyan-600 dark:text-cyan-400 font-black">{i + 1}</div>
                  {step}
                </li>
              ))}
            </ul>
            <NavLink to="/history" className="mt-10 inline-flex items-center gap-2 text-cyan-600 dark:text-cyan-400 font-black uppercase text-xs tracking-widest hover:gap-4 transition-all">
              Go to History <ArrowRight className="w-4 h-4" />
            </NavLink>
          </div>
        </div>
      </div>
      
      {/* ── Support Help Guide ── */}
      <div className="mb-12" id="support-guide">
        <h2 className="text-3xl font-black text-[var(--text-main)] mb-2 flex items-center gap-4">
          <MessageSquare className="w-8 h-8 text-fuchsia-600 dark:text-fuchsia-400" />
          Support Guide <span className="text-[var(--border-color)]">/</span> Feedback & Reporting
        </h2>
        <div className="w-20 h-1.5 bg-gradient-to-r from-fuchsia-600 to-rose-600 dark:from-fuchsia-400 dark:to-rose-400 rounded-full" />
      </div>

      <div className="bg-[var(--card-bg)] backdrop-blur-md p-10 rounded-[48px] border border-[var(--border-color)] shadow-sm mb-24 hover:border-fuchsia-500/50 transition-all duration-500">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div>
            <div className="w-16 h-16 bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400 rounded-[24px] flex items-center justify-center mb-8 border border-fuchsia-500/20 shadow-sm">
              <Shield className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-black text-[var(--text-main)] mb-6 italic tracking-tight">System Oversight & User Feedback</h3>
            <p className="text-sm font-medium text-[var(--text-muted)] leading-relaxed mb-6">
              Our platform features a built-in direct line between clinical users and the <strong className="text-[var(--text-main)]">SmartLact Admin Command Center</strong>. Whether you encounter a diagnostic error, need assistance with a scan, or have feature requests, you can submit feedback instantly.
            </p>
            <ul className="space-y-4">
              {[
                "Navigate to the 'Support' portal to open a direct ticket.",
                "Admins actively monitor live system health and incoming feedback.",
                "Attach diagnostic screenshots to your reports for faster resolution.",
                "View official responses and status updates directly in your portal."
              ].map((step, i) => (
                <li key={i} className="flex gap-4 items-start text-sm font-bold text-[var(--text-muted)]">
                  <div className="mt-1 w-5 h-5 rounded-full bg-fuchsia-500/10 border border-fuchsia-500/20 flex items-center justify-center flex-shrink-0 text-[10px] text-fuchsia-600 dark:text-fuchsia-400 font-black"><CheckCircle2 className="w-3 h-3" /></div>
                  {step}
                </li>
              ))}
            </ul>
            <NavLink to="/support" className="mt-10 inline-flex items-center gap-2 text-fuchsia-600 dark:text-fuchsia-400 font-black uppercase text-xs tracking-widest hover:gap-4 transition-all">
              Go to Support Portal <ArrowRight className="w-4 h-4" />
            </NavLink>
          </div>
          <div className="relative group hidden md:block">
            <div className="absolute -inset-4 bg-gradient-to-r from-fuchsia-400/20 to-rose-500/20 rounded-[32px] blur-2xl opacity-0 group-hover:opacity-100 transition duration-1000"></div>
            <div className="relative bg-[var(--nav-bg)] rounded-[24px] p-6 shadow-xl border border-[var(--border-color)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 bg-violet-600 rounded-lg flex items-center justify-center"><CheckCircle2 className="w-4 h-4 text-white" /></div>
                <div>
                  <div className="text-[10px] font-black uppercase tracking-widest text-violet-600 dark:text-violet-400">Admin Response</div>
                  <div className="text-xs font-medium text-[var(--text-muted)]">Live monitoring active</div>
                </div>
              </div>
              <div className="space-y-2">
                <div className="h-2 bg-black/5 dark:bg-white/5 rounded-full w-3/4"></div>
                <div className="h-2 bg-black/5 dark:bg-white/5 rounded-full w-1/2"></div>
                <div className="h-2 bg-black/5 dark:bg-white/5 rounded-full w-5/6"></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── About Tech (non-sensitive) ── */}
      <div className="bg-indigo-700 dark:bg-slate-900 rounded-[64px] p-12 md:p-16 text-white relative overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 dark:bg-fuchsia-500/20 rounded-full blur-[120px] animate-pulse" />
        <div className="relative z-10 grid lg:grid-cols-2 gap-16 items-center">
          <div>
            <h3 className="text-4xl font-black mb-8 italic tracking-tight">Platform Architecture</h3>
            <p className="text-white/80 dark:text-slate-400 font-bold text-lg leading-relaxed mb-10 italic">
              Our platform operates on a secure, bifurcated architecture. Clinical users receive rapid, reliable inferences from our deep learning diagnostic engine, while system administrators monitor live infrastructure health, database integrity, and user feedback through a dedicated Command Center.
            </p>
            <div className="grid grid-cols-2 gap-4">
              {[
                { icon: Shield,   label: "Secure Data"       },
                { icon: Search,   label: "Pattern Detection" },
                { icon: FileText, label: "Clinical PDF"      },
                { icon: Activity, label: "Multi-Task AI"     }
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-3 p-4 bg-white/5 border border-white/10 rounded-2xl">
                  <item.icon className="w-5 h-5 text-fuchsia-400" />
                  <span className="text-[10px] font-black uppercase tracking-widest">{item.label}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="p-8 bg-white/10 border border-white/10 rounded-[48px] backdrop-blur-xl">
            <div className="flex items-center gap-4 mb-6">
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
              <span className="text-sm font-black uppercase tracking-widest">Valid Diagnostic Ledger</span>
            </div>
            <p className="text-slate-300 text-sm font-medium leading-relaxed">
              All records are stored securely with time-stamped clinical outputs. The platform ensures that
              diagnostic data is accessible and exportable for veterinary review at any time.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              {[
                { label: 'Engine',    val: 'EfficientNet-B4'     },
                { label: 'Classes',   val: '5 Stages'            },
                { label: 'Features',  val: 'Mammary Sonography'  },
              ].map(({ label, val }) => (
                <div key={label} className="bg-white/5 rounded-2xl p-3 border border-white/10">
                  <div className="text-[9px] font-black uppercase tracking-widest text-white/40 dark:text-slate-500 mb-1">{label}</div>
                  <div className="text-sm font-black text-white">{val}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Mastitis Prevention & Cure Guide ── */}
      {showMastitis && (
        <div className="animate-in fade-in slide-in-from-bottom-8 duration-700">
          <div className="mb-12 mt-24" id="mastitis-guide">
        <h2 className="text-3xl font-black text-[var(--text-main)] mb-2 flex items-center gap-4">
          <AlertTriangle className="w-8 h-8 text-rose-500" />
          Mastitis Guide <span className="text-[var(--border-color)]">/</span> Prevention & Treatment
        </h2>
        <div className="w-20 h-1.5 bg-gradient-to-r from-rose-500 to-red-600 dark:from-rose-400 dark:to-red-400 rounded-full" />
      </div>

      <div className="grid md:grid-cols-2 gap-8 mb-12">
        {/* What is Mastitis */}
        <div className="bg-[var(--card-bg)] backdrop-blur-md p-10 rounded-[48px] border border-[var(--border-color)] shadow-sm relative overflow-hidden group hover:border-rose-500/50 transition-all duration-500">
          <div className="absolute -right-8 -top-8 text-8xl font-black text-[var(--text-main)] opacity-[0.03] group-hover:opacity-[0.05] transition-opacity">!</div>
          <div className="relative z-10">
            <div className="w-16 h-16 bg-rose-500/10 text-rose-500 border border-rose-500/20 rounded-[24px] flex items-center justify-center mb-8 shadow-xl">
              <Heart className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-black text-[var(--text-main)] mb-6 italic tracking-tight">What is Mastitis?</h3>
            <p className="text-sm font-medium text-[var(--text-muted)] leading-relaxed mb-4">
              Mastitis is an inflammatory condition of the udder tissue in dairy cattle, most commonly caused by bacterial infection. It is the <strong className="text-[var(--text-main)]">most costly disease</strong> in the dairy industry worldwide.
            </p>
            <ul className="space-y-3">
              {[
                'Affects milk quality and reduces production by 10–40%',
                'Caused by bacteria (Staph. aureus, E. coli, Streptococcus)',
                'Can be clinical (visible) or subclinical (hidden)',
                'Subclinical mastitis is 15–40x more common than clinical',
                'Detected by elevated Somatic Cell Count (SCC) and sonography'
              ].map((item, i) => (
                <li key={i} className="flex gap-3 items-start text-sm font-bold text-[var(--text-muted)]">
                  <div className="mt-1 w-5 h-5 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center flex-shrink-0 text-[10px] text-rose-500 font-black">{i + 1}</div>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Symptoms & Detection */}
        <div className="bg-[var(--card-bg)] backdrop-blur-md p-10 rounded-[48px] border border-[var(--border-color)] shadow-sm relative overflow-hidden group hover:border-amber-500/50 transition-all duration-500">
          <div className="absolute -right-8 -top-8 text-8xl font-black text-[var(--text-main)] opacity-[0.03] group-hover:opacity-[0.05] transition-opacity">⚠</div>
          <div className="relative z-10">
            <div className="w-16 h-16 bg-amber-500/10 text-amber-500 border border-amber-500/20 rounded-[24px] flex items-center justify-center mb-8 shadow-xl">
              <Thermometer className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-black text-[var(--text-main)] mb-6 italic tracking-tight">Symptoms & Signs</h3>
            <div className="space-y-4">
              <div>
                <div className="text-[10px] font-black text-amber-500 uppercase tracking-widest mb-2">Clinical Mastitis</div>
                <ul className="space-y-2">
                  {[
                    'Swollen, hot, or painful udder quarters',
                    'Abnormal milk (clots, flakes, watery, blood-tinged)',
                    'Reduced milk yield or sudden production drop',
                    'Fever, loss of appetite, lethargy'
                  ].map((s, i) => (
                    <li key={i} className="flex gap-2 items-start text-sm font-bold text-[var(--text-muted)]">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500 mt-0.5 flex-shrink-0" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-[10px] font-black text-rose-500 uppercase tracking-widest mb-2">Subclinical (Hidden)</div>
                <ul className="space-y-2">
                  {[
                    'No visible signs — only detected through SCC testing or AI sonography',
                    'Gradual decline in milk quality and yield',
                    'Can persist for weeks undetected'
                  ].map((s, i) => (
                    <li key={i} className="flex gap-2 items-start text-sm font-bold text-[var(--text-muted)]">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-500 mt-0.5 flex-shrink-0" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Prevention & Treatment Cards */}
      <div className="grid md:grid-cols-2 gap-8 mb-24">
        {/* Prevention */}
        <div className="bg-[var(--card-bg)] backdrop-blur-md p-10 rounded-[48px] border border-[var(--border-color)] shadow-sm relative overflow-hidden group hover:border-emerald-500/50 transition-all duration-500">
          <div className="absolute -right-8 -top-8 text-8xl font-black text-[var(--text-main)] opacity-[0.03] group-hover:opacity-[0.05] transition-opacity">✔</div>
          <div className="relative z-10">
            <div className="w-16 h-16 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-[24px] flex items-center justify-center mb-8 shadow-xl">
              <Shield className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-black text-[var(--text-main)] mb-6 italic tracking-tight">Prevention Strategies</h3>
            <ul className="space-y-4">
              {[
                { title: 'Hygiene Protocol', desc: 'Clean and disinfect teats before and after each milking. Use pre- and post-dip teat sanitizers.' },
                { title: 'Proper Milking Technique', desc: 'Ensure milking machines are properly calibrated. Avoid over-milking and ensure complete milk-out.' },
                { title: 'Dry Cow Therapy', desc: 'Administer long-acting intramammary antibiotics at dry-off to prevent new infections during the dry period.' },
                { title: 'Environment Management', desc: 'Keep bedding clean, dry, and well-ventilated. Use inorganic bedding materials where possible.' },
                { title: 'Nutrition & Immunity', desc: 'Provide balanced nutrition with adequate Vitamin E and Selenium to boost the immune system.' },
                { title: 'Regular Screening', desc: 'Conduct periodic SCC tests and use AI-based sonogram analysis (like SmartLact) for early subclinical detection.' },
              ].map((item, i) => (
                <li key={i} className="flex gap-4 items-start">
                  <div className="mt-1 w-6 h-6 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center flex-shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  </div>
                  <div>
                    <div className="text-sm font-black text-[var(--text-main)]">{item.title}</div>
                    <div className="text-[11px] font-medium text-[var(--text-muted)] mt-0.5">{item.desc}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Treatment */}
        <div className="bg-[var(--card-bg)] backdrop-blur-md p-10 rounded-[48px] border border-[var(--border-color)] shadow-sm relative overflow-hidden group hover:border-violet-500/50 transition-all duration-500">
          <div className="absolute -right-8 -top-8 text-8xl font-black text-[var(--text-main)] opacity-[0.03] group-hover:opacity-[0.05] transition-opacity">💊</div>
          <div className="relative z-10">
            <div className="w-16 h-16 bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20 rounded-[24px] flex items-center justify-center mb-8 shadow-xl">
              <Syringe className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-black text-[var(--text-main)] mb-6 italic tracking-tight">Treatment Protocols</h3>
            <ul className="space-y-4">
              {[
                { title: 'Intramammary Antibiotics', desc: 'First-line treatment for clinical mastitis. Administer directly into the affected quarter after milking. Common: Cephalosporins, Penicillin-based.' },
                { title: 'Systemic Antibiotics', desc: 'For severe or systemic infections (fever, toxic mastitis). Administered via injection. Requires veterinary prescription.' },
                { title: 'Anti-inflammatory Therapy', desc: 'NSAIDs (e.g., Meloxicam, Flunixin) reduce pain, inflammation, and fever. Improves recovery rate and cow welfare.' },
                { title: 'Frequent Milking', desc: 'Strip out the affected quarter 3–4 times daily to remove bacteria and toxins from the udder.' },
                { title: 'Supportive Care', desc: 'Provide fluids and electrolytes for severely ill cows. Ensure comfortable, clean resting area during recovery.' },
                { title: 'Culturing & Sensitivity', desc: 'Send milk samples for bacterial culture before starting treatment. Helps select the most effective antibiotic.' },
              ].map((item, i) => (
                <li key={i} className="flex gap-4 items-start">
                  <div className="mt-1 w-6 h-6 rounded-full bg-violet-500/10 border border-violet-500/20 flex items-center justify-center flex-shrink-0">
                    <Droplets className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                  </div>
                  <div>
                    <div className="text-sm font-black text-[var(--text-main)]">{item.title}</div>
                    <div className="text-[11px] font-medium text-[var(--text-muted)] mt-0.5">{item.desc}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Mastitis Emergency Banner */}
      <div className="bg-gradient-to-r from-rose-600 to-red-700 dark:from-rose-800 dark:to-red-900 rounded-[40px] p-8 text-white relative overflow-hidden shadow-xl mb-24">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-[80px]" />
        <div className="relative z-10 flex flex-col md:flex-row items-center gap-8">
          <div className="w-20 h-20 bg-white/10 rounded-3xl flex items-center justify-center flex-shrink-0 border border-white/20">
            <AlertTriangle className="w-10 h-10 text-white" />
          </div>
          <div className="flex-1">
            <h3 className="text-xl font-black mb-2 tracking-tight">⚠️ When to Call a Veterinarian</h3>
            <p className="text-white/80 font-bold text-sm leading-relaxed">
              Seek immediate veterinary attention if: the cow shows signs of <strong className="text-white">toxic mastitis</strong> (severe swelling, high fever, refusal to eat),
              multiple quarters are affected, treatment shows no improvement within <strong className="text-white">48–72 hours</strong>,
              or if you detect blood in the milk. Early professional intervention significantly improves recovery outcomes.
            </p>
          </div>
        </div>
      </div>
        </div>
      )}

    </div>
  );
};

export default About;
