import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  CheckCircle, Clock, Zap, Flame, Sparkles, Loader2, AlertTriangle,
  Tag, Brain, Keyboard, Target
} from 'lucide-react';
import { useTaskStore } from '../store/taskStore';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/ToastProvider';
import { db } from '../services/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import type { Task } from '../types';

// ─── Daily Brief Types ───────────────────────────────────────
interface FocusTask { taskId: string; title: string; reason: string; estimatedHours: number; }
interface RiskAlert { taskTitle: string; message: string; }
interface DailyBrief {
  greeting: string;
  focusTasks: FocusTask[];
  oneThingMessage: string;
  riskAlerts: RiskAlert[];
  energyNote: string;
  generatedAt?: string;
}

// ─── Priority Helpers ────────────────────────────────────────
const getPriorityLabel = (urgency: number, importance: number) => {
  const score = urgency + importance;
  if (score >= 16) return { label: 'P1', color: 'text-red-400', bg: 'bg-red-500/10', border: '#EF4444' };
  if (score >= 12) return { label: 'P2', color: 'text-amber-400', bg: 'bg-amber-500/10', border: '#F59E0B' };
  if (score >= 8) return { label: 'P3', color: 'text-blue-400', bg: 'bg-blue-500/10', border: '#3B82F6' };
  return { label: 'P4', color: 'text-gray-400', bg: 'bg-gray-500/10', border: '#6B7280' };
};

const COMPLIMENTS = ['Excellent!', 'Crushed it!', 'Progress!', 'Nailed it!', 'Superb!'];

// ─── Main Dashboard ──────────────────────────────────────────
const DashboardPage: React.FC = () => {
  const { tasks, subscribeToTasks, addTask, updateTask, loading } = useTaskStore();
  const { user } = useAuth();
  const { showToast } = useToast();
  const taskInputRef = useRef<HTMLInputElement>(null);

  const [input, setInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [brief, setBrief] = useState<DailyBrief | null>(null);
  const [isBriefLoading, setIsBriefLoading] = useState(true);
  const [briefError, setBriefError] = useState(false);

  // ─── Subscribe to real-time tasks ───────────────────────────
  useEffect(() => {
    if (!user) return;
    const unsubscribe = subscribeToTasks(user.uid);
    return () => unsubscribe();
  }, [user, subscribeToTasks]);

  // ─── Keyboard shortcut / to focus input ─────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        taskInputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  // ─── Helper ─────────────────────────────────────────────────
  const getTimeOfDay = () => {
    const h = new Date().getHours();
    if (h < 12) return 'morning';
    if (h < 17) return 'afternoon';
    return 'evening';
  };

  const buildFallbackBrief = (): DailyBrief => ({
    greeting: `Good ${getTimeOfDay()}, ${user?.displayName?.split(' ')[0] || 'there'}!`,
    focusTasks: tasks.filter(t => t.status !== 'done').slice(0, 3).map(t => ({
      taskId: t.id,
      title: t.title,
      reason: 'High priority based on your task analysis',
      estimatedHours: t.estimatedHours,
    })),
    oneThingMessage: tasks.filter(t => t.status !== 'done').length === 0
      ? "Add your first task below and I'll help you plan your day."
      : `Start with "${tasks.filter(t => t.status !== 'done').sort((a, b) => (b.urgency + b.importance) - (a.urgency + a.importance))[0]?.title}" first — it's your highest priority.`,
    riskAlerts: [],
    energyNote: 'Have a focused, productive day!',
  });

  // ─── Load Daily Brief (cache in Firestore) ───────────────────
  const loadBrief = useCallback(async () => {
    if (!user) return;
    setIsBriefLoading(true);
    setBriefError(false);
    const today = new Date().toISOString().split('T')[0];
    const briefRef = doc(db, 'users', user.uid, 'briefs', today);
    const firstName = user.displayName?.split(' ')[0] || 'there';

    try {
      // Check Firestore cache first
      const briefSnap = await getDoc(briefRef);
      if (briefSnap.exists()) {
        setBrief(briefSnap.data() as DailyBrief);
        return;
      }

      // Zero-tasks short circuit — don't call Gemini with nothing to analyse
      const activeTasks = tasks.filter(t => t.status !== 'done');
      if (activeTasks.length === 0) {
        setBrief({
          greeting: `Good ${getTimeOfDay()}, ${firstName}! Ready to make today count?`,
          focusTasks: [],
          oneThingMessage: "Add your first task below and I'll help you prioritize your day.",
          riskAlerts: [],
          energyNote: null as any,
        });
        return;
      }

      // Call backend to generate brief
      const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/ai/generate-daily-brief`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.uid,
          userName: firstName,
          tasks: activeTasks,
          date: new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
        })
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Brief generation failed: ${res.status} ${errText}`);
      }
      const data = await res.json();
      if (!data || typeof data !== 'object') throw new Error('Invalid brief response shape');

      const briefData: DailyBrief = {
        ...data,
        generatedAt: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      };
      await setDoc(briefRef, briefData);
      setBrief(briefData);
      showToast('✨ Your daily brief is ready!', 'ai');
    } catch (err) {
      console.error('Brief error:', err);
      setBriefError(true);
      // Show a useful fallback — never leave the UI stuck
      setBrief(buildFallbackBrief());
    } finally {
      setIsBriefLoading(false);
    }
  }, [user, tasks, showToast]);

  // ─── 15-second timeout guard — brief can NEVER be stuck forever
  useEffect(() => {
    if (!isBriefLoading) return;
    const timeout = setTimeout(() => {
      setIsBriefLoading(false);
      setBriefError(true);
      setBrief(buildFallbackBrief());
    }, 15000);
    return () => clearTimeout(timeout);
  }, [isBriefLoading]); // eslint-disable-line

  // ─── Load brief after tasks have resolved (not just after auth)
  const briefLoadedRef = useRef(false);
  useEffect(() => {
    // Wait for both: user exists AND task subscription has resolved (!loading)
    if (!user || loading) return;
    // Only auto-generate once per mount; retry button re-calls loadBrief directly
    if (briefLoadedRef.current) return;
    briefLoadedRef.current = true;
    loadBrief();
  }, [user, loading]); // eslint-disable-line

  // ─── Add Task ────────────────────────────────────────────────
  const handleSubmit = async (e?: React.FormEvent, textOverride?: string) => {
    if (e) e.preventDefault();
    const text = textOverride || input;
    if (!text.trim() || !user) return;

    setIsAnalyzing(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/ai/analyze-task`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawInput: text, existingTasksCount: tasks.length })
      });

      if (!response.ok) throw new Error('Failed to analyze task');
      const analysis = await response.json();

      const newTask: Task = {
        ...analysis,
        id: crypto.randomUUID(),
        userId: user.uid,
        rawInput: text,
        status: 'todo',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      await addTask(newTask);
      setInput('');
      showToast('Task added — AI analysis complete', 'ai');
    } catch (error) {
      console.error('Error creating task:', error);
      showToast('Failed to analyze task. Please try again.', 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // ─── Toggle Complete ─────────────────────────────────────────
  const handleToggleComplete = async (task: Task) => {
    const newStatus = task.status === 'done' ? 'todo' : 'done';
    await updateTask(task.id, { status: newStatus });
    if (newStatus === 'done') {
      const compliment = COMPLIMENTS[Math.floor(Math.random() * COMPLIMENTS.length)];
      showToast(`${compliment} Task completed!`, 'success');
    }
  };


  // ─── Computed Stats ──────────────────────────────────────────
  const activeTasks = tasks.filter(t => t.status !== 'done');
  const doneTasks = tasks.filter(t => t.status === 'done');
  const totalHours = activeTasks.reduce((acc, t) => acc + (t.estimatedHours || 0), 0);
  const workloadPct = Math.min(Math.round((totalHours / 8) * 100), 100);
  const workloadColor = workloadPct < 70 ? 'text-green-400' : workloadPct <= 85 ? 'text-amber-400' : 'text-red-400';

  const p1Count = activeTasks.filter(t => t.urgency + t.importance >= 16).length;
  const p2Count = activeTasks.filter(t => { const s = t.urgency + t.importance; return s >= 12 && s < 16; }).length;
  const p3Count = activeTasks.filter(t => { const s = t.urgency + t.importance; return s >= 8 && s < 12; }).length;
  const p4Count = activeTasks.filter(t => t.urgency + t.importance < 8).length;

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const EXAMPLE_TASKS = [
    'Submit project report by Friday',
    "Prepare for tomorrow's meeting",
    'Fix critical bug before 3pm'
  ];

  return (
    <div className="p-6 md:p-8 min-h-screen">
      {/* ── Header ──────────────────────────────────────────── */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white mb-1">
            {greeting()}, <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">{user?.displayName?.split(' ')[0] || 'there'}</span>!
            <span className="inline-block animate-wave ml-2">👋</span>
          </h1>
          <p className="text-sm text-gray-500">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
        </div>

        {/* Fill dead space with quick stats */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-orange-500/10 border border-orange-500/20">
            <Flame className="w-4 h-4 text-orange-400" />
            <span className="text-sm text-orange-300 font-medium">{doneTasks.length} done today</span>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/10 border border-emerald-500/20">
            <CheckCircle className="w-4 h-4 text-emerald-400" />
            <span className="text-sm text-emerald-300 font-medium">{activeTasks.length} active</span>
          </div>
        </div>
      </div>

      {/* ── Stats Row ────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
        {[
          { icon: CheckCircle, iconColor: 'text-emerald-400', bgColor: 'bg-emerald-500/15', label: 'Tasks Active', value: activeTasks.length, pct: 100 },
          { icon: Clock, iconColor: 'text-blue-400', bgColor: 'bg-blue-500/15', label: 'Hours Planned', value: totalHours.toFixed(1), pct: Math.min((totalHours / 8) * 100, 100) },
          { icon: Zap, iconColor: workloadColor, bgColor: 'bg-indigo-500/15', label: 'Workload', value: `${workloadPct}%`, pct: workloadPct },
          { icon: Flame, iconColor: 'text-orange-400', bgColor: 'bg-orange-500/15', label: 'Done Today', value: doneTasks.length, pct: 100 },
        ].map(({ icon: Icon, iconColor, bgColor, label, value, pct }) => (
          <div key={label} className="bg-[#15152A]/60 backdrop-blur-sm border border-white/[0.06] rounded-2xl p-5 hover:border-white/[0.1] hover:translate-y-[-2px] transition-all duration-200">
            <div className="flex items-center gap-3 mb-3">
              <div className={`w-9 h-9 rounded-xl ${bgColor} flex items-center justify-center`}>
                <Icon className={`w-4.5 h-4.5 ${iconColor}`} />
              </div>
              <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">{label}</span>
            </div>
            <p className="text-3xl font-bold text-white tabular-nums value-updated">{value}</p>
            <div className="mt-3 h-[2px] bg-white/5 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
        ))}
      </div>

      {/* ── Main Grid ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">

        {/* ── LEFT: Brief + Task Input + Task List ──────────── */}
        <div className="md:col-span-2 space-y-4">

          {/* Daily Brief Card */}
          <div className="bg-gradient-to-br from-[#1A1A2E] to-[#15152A] border border-indigo-500/[0.12] rounded-3xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.3)]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-yellow-400" />
                <h2 className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent font-bold text-lg">
                  AI Daily Brief
                </h2>
              </div>
              {brief?.generatedAt && (
                <div className="flex items-center gap-1.5 text-xs text-gray-600">
                  <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></span>
                  Generated at {brief.generatedAt}
                </div>
              )}
            </div>

            {isBriefLoading ? (
              <div className="space-y-3">
                <div className="h-3 skeleton rounded w-full" />
                <div className="h-3 skeleton rounded w-4/5" />
                <div className="h-3 skeleton rounded w-3/5" />
                <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" /> NEXUS is preparing your brief...
                </p>
              </div>
            ) : brief ? (
              <div className="space-y-4">
                {briefError && (
                  <div className="flex items-center justify-between text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                    <span>⚠ Showing cached brief — AI generation failed</span>
                    <button
                      onClick={() => { briefLoadedRef.current = false; loadBrief(); }}
                      className="ml-3 underline underline-offset-2 hover:text-amber-300"
                    >Try again</button>
                  </div>
                )}
                <p className="text-gray-200 leading-relaxed text-sm">{brief.greeting}</p>

                {brief.oneThingMessage && (
                  <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-3 flex gap-2 items-start">
                    <Zap className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
                    <p className="text-indigo-300 text-sm leading-relaxed">
                      {brief.oneThingMessage}
                    </p>
                  </div>
                )}

                {brief.focusTasks?.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {brief.focusTasks.slice(0, 3).map((ft, i) => (
                      <div key={i} className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border
                        ${i === 0 ? 'bg-red-500/10 border-red-500/20 text-red-300' :
                          i === 1 ? 'bg-amber-500/10 border-amber-500/20 text-amber-300' :
                            'bg-blue-500/10 border-blue-500/20 text-blue-300'}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${i === 0 ? 'bg-red-400' : i === 1 ? 'bg-amber-400' : 'bg-blue-400'}`}></span>
                        <span className="text-sm font-medium">{ft.title}</span>
                        <span className={`text-xs ${i === 0 ? 'text-red-400/60' : i === 1 ? 'text-amber-400/60' : 'text-blue-400/60'}`}>· {ft.estimatedHours}h</span>
                      </div>
                    ))}
                  </div>
                )}

                {brief.riskAlerts?.length > 0 && (
                  <div className="bg-red-500/8 border-l-[3px] border-l-red-500 border-y border-r border-y-red-500/20 border-r-red-500/20 rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertTriangle className="w-4 h-4 text-red-400" />
                      <span className="text-red-400 font-bold text-sm">Risk Alerts</span>
                    </div>
                    {brief.riskAlerts.map((alert, i) => (
                      <p key={i} className="text-gray-300 text-xs ml-6">
                        <span className="font-medium text-white">{alert.taskTitle}</span> — {alert.message}
                      </p>
                    ))}
                  </div>
                )}

                {brief.energyNote && (
                  <div className="flex items-start gap-2 mt-4 pt-4 border-t border-white/[0.06]">
                    <Sparkles className="w-3.5 h-3.5 text-purple-400/60 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-gray-500 italic">{brief.energyNote}</p>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          {/* Task Input */}
          <div className="bg-[#1A1A2E]/60 backdrop-blur-sm border border-indigo-500/20 rounded-2xl p-4 shadow-xl focus-within:border-indigo-500/50 focus-within:shadow-[0_0_20px_rgba(99,102,241,0.2)] transition-all mb-8">
            <form onSubmit={handleSubmit} className="flex gap-3 relative">
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/5 to-purple-500/5 rounded-xl pointer-events-none" />
              <input
                ref={taskInputRef}
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="Describe a task... NEXUS will figure out the rest"
                className="flex-1 bg-transparent px-4 py-3 text-white placeholder-gray-600 outline-none text-sm"
                disabled={isAnalyzing}
              />
              <button
                type="submit"
                disabled={!input.trim() || isAnalyzing}
                className="bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-400 hover:to-purple-400 text-white rounded-xl px-5 py-3 flex items-center gap-2 font-medium text-sm transition-all shadow-lg shadow-indigo-500/20 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isAnalyzing ? <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing...</> : <><Sparkles className="w-4 h-4" /> Add Task</>}
              </button>
            </form>
            <div className="text-xs text-gray-700 ml-4 mb-2 flex items-center gap-1">
              <Keyboard className="w-3 h-3" />
              <kbd className="bg-white/5 border border-white/10 rounded px-1 text-gray-600">/</kbd>
              <span>to quickly add a task</span>
            </div>
          </div>

          {/* Task List */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <h2 className="font-semibold text-white">Your Tasks</h2>
              <span className="text-xs bg-indigo-500/20 text-indigo-300 rounded-full px-2 py-0.5">{activeTasks.length}</span>
            </div>

            {loading ? (
              <div className="flex justify-center p-8 text-gray-500">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : activeTasks.length === 0 ? (
              <div className="bg-[#1A1A2E]/50 rounded-2xl border border-dashed border-white/10 p-12 text-center">
                <Sparkles className="w-12 h-12 text-indigo-400/40 mx-auto mb-4" />
                <h3 className="text-white font-medium mb-2">Your AI assistant is ready</h3>
                <p className="text-gray-500 text-sm mb-4">Add your first task above — NEXUS will prioritize it, estimate time, and schedule it.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {EXAMPLE_TASKS.map(ex => (
                    <button key={ex} onClick={() => handleSubmit(undefined, ex)}
                      className="text-xs px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 hover:bg-indigo-500/20 transition-colors">
                      {ex}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {activeTasks.map(task => {
                  const p = getPriorityLabel(task.urgency, task.importance);
                  const isDone = task.status === 'done';
                  return (
                    <div key={task.id}
                      className={`group relative bg-[#15152A] hover:bg-[#181830] border border-white/[0.06] hover:border-white/[0.12] rounded-2xl p-4 transition-all duration-200 border-l-[3px] flex items-start gap-3 ${isDone ? 'opacity-50' : ''}`}
                      style={{ borderLeftColor: p.border }}>

                      {/* Checkbox */}
                      <button
                        onClick={() => handleToggleComplete(task)}
                        className={`mt-0.5 w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-colors`}
                        style={{ borderColor: p.border }}>
                        {isDone && <CheckCircle className="w-3 h-3" style={{ color: p.border }} />}
                      </button>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <p className={`font-medium text-sm ${isDone ? 'line-through text-gray-500' : 'text-white'}`}>
                          {task.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-gray-500">
                          <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {task.estimatedHours}h</span>
                          <span className="flex items-center gap-1"><Tag className="w-3 h-3" /> {task.category}</span>
                          {task.cognitiveLoad && <span className="flex items-center gap-1"><Brain className="w-3 h-3" /> {task.cognitiveLoad} load</span>}
                        </div>

                        {task.reasoning && (
                          <div className="flex items-start gap-1.5 mt-2 px-2.5 py-1.5 rounded-lg bg-purple-500/[0.06]">
                            <Sparkles className="w-3 h-3 text-purple-400/70 mt-0.5 flex-shrink-0" />
                            <p className="text-xs text-gray-400 italic leading-relaxed">{task.reasoning}</p>
                          </div>
                        )}
                      </div>

                      {/* Right Meta */}
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md uppercase"
                          style={{ background: `${p.border}20`, color: p.border }}>
                          {p.label}
                        </span>
                        <span className="text-[10px] text-gray-600">U:{task.urgency} I:{task.importance}</span>
                      </div>

                      {/* Hover-only quick actions */}
                      <div className="absolute top-3 right-20 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                        <button className="text-xs px-2 py-1 rounded-lg bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25">
                          Focus
                        </button>
                      </div>
                    </div>
                  );
                })}

                {doneTasks.length > 0 && (
                  <div className="mt-6">
                    <p className="text-xs text-gray-600 uppercase tracking-wider mb-2">Completed ({doneTasks.length})</p>
                    {doneTasks.map(task => {
                      const p = getPriorityLabel(task.urgency, task.importance);
                      return (
                        <div key={task.id}
                          className="bg-[#1A1A2E]/40 rounded-xl border-l-[3px] flex items-center gap-4 p-3 mb-2 opacity-40"
                          style={{ borderLeftColor: p.border }}>
                          <button onClick={() => handleToggleComplete(task)}
                            className="w-5 h-5 rounded-full border-2 border-green-500 bg-green-500 flex items-center justify-center flex-shrink-0">
                            <CheckCircle className="w-3 h-3 text-white" />
                          </button>
                          <p className="text-sm text-gray-500 line-through">{task.title}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── RIGHT: Capacity & Priority ──────────────────────── */}
        <div className="space-y-4">
          <div className="bg-[#1A1A2E] border border-white/5 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Zap className="w-4 h-4 text-indigo-400" />
              <h2 className="font-semibold text-white">Priority Breakdown</h2>
            </div>

            {/* Capacity Ring */}
            <div className="flex justify-center my-4 relative">
              <svg width="140" height="140" viewBox="0 0 140 140">
                <circle cx="70" cy="70" r="60" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="10" />
                <circle
                  cx="70" cy="70" r="60" fill="none"
                  stroke="url(#capacityGradient)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 60}`}
                  strokeDashoffset={`${2 * Math.PI * 60 * (1 - workloadPct / 100)}`}
                  transform="rotate(-90 70 70)"
                  className="transition-all duration-700 ease-out"
                />
                <defs>
                  <linearGradient id="capacityGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={workloadPct > 85 ? '#EF4444' : workloadPct > 70 ? '#F59E0B' : '#6366F1'} />
                    <stop offset="100%" stopColor={workloadPct > 85 ? '#F87171' : workloadPct > 70 ? '#FBBF24' : '#A855F7'} />
                  </linearGradient>
                </defs>
                <text x="70" y="65" textAnchor="middle" className="fill-white font-bold" style={{ fontSize: '26px' }}>{workloadPct}%</text>
                <text x="70" y="85" textAnchor="middle" className="fill-gray-500" style={{ fontSize: '10px' }}>capacity</text>
              </svg>
            </div>

            <p className="text-center text-xs text-gray-600 -mt-2 mb-4">
              {totalHours.toFixed(1)} of 8 hours scheduled
            </p>

            {/* 2x2 Priority Grid */}
            {activeTasks.length === 0 ? (
              <div className="text-center py-6 mt-4 border-t border-white/5">
                <Target className="w-10 h-10 text-gray-600 mx-auto mb-3 opacity-50" />
                <p className="text-sm text-gray-500">Add tasks to see your priority breakdown</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 mt-4">
                <div className="bg-white/[0.03] rounded-xl p-2.5 text-center border border-white/[0.02]">
                  <p className="text-[10px] font-bold tracking-wider" style={{ color: '#F87171' }}>P1</p>
                  <p className="text-xl font-bold text-white tabular-nums">{p1Count}</p>
                </div>
                <div className="bg-white/[0.03] rounded-xl p-2.5 text-center border border-white/[0.02]">
                  <p className="text-[10px] font-bold tracking-wider" style={{ color: '#FBBF24' }}>P2</p>
                  <p className="text-xl font-bold text-white tabular-nums">{p2Count}</p>
                </div>
                <div className="bg-white/[0.03] rounded-xl p-2.5 text-center border border-white/[0.02]">
                  <p className="text-[10px] font-bold tracking-wider" style={{ color: '#60A5FA' }}>P3</p>
                  <p className="text-xl font-bold text-white tabular-nums">{p3Count}</p>
                </div>
                <div className="bg-white/[0.03] rounded-xl p-2.5 text-center border border-white/[0.02]">
                  <p className="text-[10px] font-bold text-gray-500 tracking-wider">P4</p>
                  <p className="text-xl font-bold text-white tabular-nums">{p4Count}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
