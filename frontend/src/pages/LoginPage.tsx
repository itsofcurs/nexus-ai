import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import {
  Diamond, Sparkles, Brain, Zap, MessageSquare,
  CheckCircle, Loader2
} from 'lucide-react';

// ─── Google G Logo (official 4-color mark) ─────────────────────
const GoogleLogo: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>
);

// ─── Gemini dot grid (Google-style 4 colors) ───────────────────
const GeminiDots: React.FC = () => (
  <span className="inline-grid grid-cols-2 gap-[3px] mr-1" aria-hidden="true">
    <span className="w-[5px] h-[5px] rounded-full bg-[#4285F4]" />
    <span className="w-[5px] h-[5px] rounded-full bg-[#EA4335]" />
    <span className="w-[5px] h-[5px] rounded-full bg-[#34A853]" />
    <span className="w-[5px] h-[5px] rounded-full bg-[#FBBC05]" />
  </span>
);

const TRUST_CHIPS = [
  '10 Autonomous AI Agents',
  'Real-time Prioritization',
  'Proactive Risk Detection',
];

const FEATURES = [
  { icon: Brain,        color: 'text-indigo-400', bg: 'bg-indigo-500/15', text: 'AI analyzes and prioritizes every task' },
  { icon: Zap,          color: 'text-purple-400', bg: 'bg-purple-500/15', text: 'Proactive coaching before deadlines slip' },
  { icon: MessageSquare,color: 'text-pink-400',   bg: 'bg-pink-500/15',   text: 'Talk to your assistant anytime, anywhere' },
];

const STATS = [
  { value: '10',         label: 'AI Agents' },
  { value: '100%',       label: 'Free Tier' },
  { value: 'Gemini 2.5', label: 'Flash AI' },
];

const LoginPage: React.FC = () => {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);

  // Redirect if already signed in
  React.useEffect(() => {
    if (user) navigate('/dashboard');
  }, [user, navigate]);

  const handleLogin = async () => {
    setIsLoading(true);
    try {
      await login();
      navigate('/dashboard');
    } catch (err) {
      console.error('Login failed', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden" style={{ background: '#0A0A14' }}>

      {/* ── Background Layer ─────────────────────────── */}
      <div className="absolute inset-0 overflow-hidden">
        {/* Animated mesh blobs */}
        <div className="mesh-blob-1" />
        <div className="mesh-blob-2" />
        <div className="mesh-blob-3" />
        {/* Subtle grid texture */}
        <div className="grid-overlay" />
        {/* Dark gradient overlay — darkest at bottom where the card sits */}
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, rgba(10,10,20,0.4) 0%, rgba(10,10,20,0.75) 60%, rgba(10,10,20,0.97) 100%)',
          }}
        />
      </div>

      {/* ── Top Navigation Bar ───────────────────────── */}
      <nav className="relative z-10 flex items-center justify-between px-6 md:px-10 py-6">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <Diamond className="w-5 h-5 text-indigo-400 flex-shrink-0" />
          <span className="text-xl font-bold bg-gradient-to-r from-white to-indigo-200 bg-clip-text text-transparent tracking-tight">
            NEXUS
          </span>
        </div>
        {/* Powered by Gemini badge */}
        <div className="flex items-center gap-1.5 text-xs text-gray-400 border border-white/10 rounded-full px-3 py-1.5 bg-white/5 backdrop-blur-sm">
          <GeminiDots />
          Powered by Gemini AI
        </div>
      </nav>

      {/* ── Main Content Grid ─────────────────────────── */}
      <div className="relative z-10 grid lg:grid-cols-2 gap-10 lg:gap-16 items-center max-w-7xl mx-auto px-6 md:px-10 pb-28"
           style={{ minHeight: 'calc(100vh - 80px)' }}>

        {/* ── LEFT: Hero Copy ────────────────────────── */}
        <div className="py-12 lg:py-0">
          {/* Pre-headline badge */}
          <div className="hero-badge inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium mb-6">
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
            AI Executive Assistant — Live Demo
          </div>

          {/* Main headline — 3-line white / gradient / white */}
          <h1 className="hero-headline text-5xl md:text-6xl lg:text-7xl font-bold leading-[1.05] tracking-tight mb-6">
            <span className="text-white">Stop managing</span>
            <br />
            <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              tasks. Start
            </span>
            <br />
            <span className="text-white">getting things done.</span>
          </h1>

          {/* Subheadline */}
          <p className="hero-subheadline text-lg text-gray-400 leading-relaxed mb-8 max-w-xl">
            NEXUS is an AI executive assistant that thinks, plans, and acts — so you
            never miss a deadline again. Powered by Google Gemini.
          </p>

          {/* Trust chips */}
          <div className="hero-trust-chips flex flex-wrap gap-5 mb-10">
            {TRUST_CHIPS.map(chip => (
              <div key={chip} className="flex items-center gap-2 text-sm text-gray-300">
                <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>{chip}</span>
              </div>
            ))}
          </div>

          {/* Social proof line */}
          <p className="text-xs text-gray-600 tracking-wide uppercase">
            Built for professionals who ship — not those who just plan to
          </p>
        </div>

        {/* ── RIGHT: Sign-In Card ────────────────────── */}
        <div className="flex justify-center lg:justify-end">
          <div
            className="hero-card w-full max-w-md rounded-3xl p-8 relative overflow-hidden"
            style={{
              background: 'rgba(21,21,42,0.92)',
              backdropFilter: 'blur(24px)',
              border: '1px solid rgba(255,255,255,0.09)',
              boxShadow: '0 20px 60px rgba(0,0,0,0.55), 0 0 0 1px rgba(99,102,241,0.1)',
            }}
          >
            {/* Top accent gradient line */}
            <div
              className="absolute top-0 left-0 right-0 h-[2px]"
              style={{ background: 'linear-gradient(90deg, transparent, rgba(99,102,241,0.8), rgba(168,85,247,0.6), transparent)' }}
            />

            {/* Card header */}
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-5 shadow-lg"
              style={{
                background: 'linear-gradient(135deg, #6366f1, #9333ea)',
                boxShadow: '0 8px 20px rgba(99,102,241,0.35)',
              }}>
              <Sparkles className="w-7 h-7 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-1">Welcome to NEXUS</h2>
            <p className="text-sm text-gray-400 mb-6">Your AI executive assistant is ready.</p>

            {/* Feature mini-list */}
            <div className="space-y-3 mb-6 pb-6" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
              {FEATURES.map(({ icon: Icon, color, bg, text }) => (
                <div key={text} className="flex items-center gap-3 text-sm text-gray-300">
                  <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center flex-shrink-0`}>
                    <Icon className={`w-4 h-4 ${color}`} />
                  </div>
                  <span>{text}</span>
                </div>
              ))}
            </div>

            {/* Google Sign-In CTA */}
            <button
              onClick={handleLogin}
              disabled={isLoading}
              className="w-full bg-white hover:bg-gray-50 text-gray-800 font-semibold rounded-2xl py-4 px-6 flex items-center justify-center gap-3 transition-all active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
              style={{
                boxShadow: isLoading ? 'none' : '0 4px 20px rgba(255,255,255,0.08)',
              }}
              onMouseEnter={e => { if (!isLoading) (e.currentTarget as HTMLElement).style.boxShadow = '0 8px 30px rgba(255,255,255,0.15)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = '0 4px 20px rgba(255,255,255,0.08)'; }}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 text-gray-500 animate-spin" />
                  <span>Signing you in...</span>
                </>
              ) : (
                <>
                  <GoogleLogo />
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            {/* Footer microcopy */}
            <p className="text-xs text-gray-600 text-center mt-4">
              Free forever. No credit card required.
            </p>
          </div>
        </div>
      </div>

      {/* ── Bottom Stats Bar ──────────────────────────── */}
      <div
        className="fixed bottom-0 left-0 right-0 z-10 py-5"
        style={{
          borderTop: '1px solid rgba(255,255,255,0.05)',
          background: 'rgba(0,0,0,0.25)',
          backdropFilter: 'blur(12px)',
        }}
      >
        <div className="flex justify-center items-center gap-8 md:gap-14 text-center">
          {STATS.map((s, i) => (
            <React.Fragment key={s.label}>
              {i > 0 && (
                <div className="w-px h-8 flex-shrink-0" style={{ background: 'rgba(255,255,255,0.08)' }} />
              )}
              <div>
                <p className="text-xl md:text-2xl font-bold text-white leading-none mb-1">{s.value}</p>
                <p className="text-xs text-gray-500">{s.label}</p>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
