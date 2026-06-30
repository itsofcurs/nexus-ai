import React, { useEffect, useState } from 'react';
import { Calendar, Clock, Loader2, Play, LayoutList, Sparkles, ArrowRight, Zap } from 'lucide-react';
import { useTaskStore } from '../store/taskStore';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/ToastProvider';
import { useNavigate } from 'react-router-dom';

interface TimeBlock {
  time: string;
  task: string;
  durationMins: number;
  category: string;
  reasoning: string;
}

const CATEGORY_COLORS: Record<string, { stripe: string; bg: string; emoji: string }> = {
  work: { stripe: '#6366F1', bg: 'rgba(99,102,241,0.05)', emoji: '💼' },
  personal: { stripe: '#8B5CF6', bg: 'rgba(139,92,246,0.05)', emoji: '🌟' },
  break: { stripe: '#10B981', bg: 'rgba(16,185,129,0.05)', emoji: '☕' },
  academic: { stripe: '#3B82F6', bg: 'rgba(59,130,246,0.05)', emoji: '📚' },
  health: { stripe: '#10B981', bg: 'rgba(16,185,129,0.05)', emoji: '🏃' },
  creative: { stripe: '#EC4899', bg: 'rgba(236,72,153,0.05)', emoji: '🎨' },
};

const SchedulePage: React.FC = () => {
  const { tasks, subscribeToTasks } = useTaskStore();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [schedule, setSchedule] = useState<TimeBlock[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [constraint, setConstraint] = useState('');

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToTasks(user.uid);
    return () => unsub();
  }, [user, subscribeToTasks]);

  const activeTasks = tasks.filter(t => t.status !== 'done');
  const totalHours = activeTasks.reduce((acc, t) => acc + (t.estimatedHours || 0), 0);

  const handleGenerate = async (extraConstraint?: string) => {
    if (activeTasks.length === 0) return;
    setIsGenerating(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/scheduler/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tasks: activeTasks,
          availableHours: 8,
          constraint: extraConstraint || ''
        })
      });

      if (!response.ok) throw new Error('Failed to generate schedule');
      const data = await response.json();
      setSchedule(data);
      showToast('Day plan generated!', 'ai');
    } catch (err) {
      console.error(err);
      showToast('Failed to generate schedule. Please try again.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  // ─── No Tasks State ──────────────────────────────────────────
  if (activeTasks.length === 0 && schedule.length === 0) {
    return (
      <div className="max-w-2xl mx-auto p-8 flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="w-20 h-20 rounded-3xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-6 shadow-2xl shadow-indigo-500/10 backdrop-blur-md">
          <Calendar className="w-10 h-10 text-indigo-400" />
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">No tasks to schedule yet</h1>
        <p className="text-gray-500 mb-6">Add tasks on the Dashboard first, then come back to optimize your day.</p>
        <button onClick={() => navigate('/dashboard')}
          className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium transition-all">
          <ArrowRight className="w-4 h-4" /> Go to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold neon-text-primary mb-1 flex items-center gap-3">
            <Calendar className="w-7 h-7" /> Smart Schedule
          </h1>
          <p className="text-gray-400 text-sm">Let NEXUS optimize your day based on urgency and importance.</p>
        </div>
        <button onClick={() => handleGenerate()}
          disabled={isGenerating || activeTasks.length === 0}
          className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium transition-all shadow-[0_0_15px_rgba(99,102,241,0.3)] disabled:opacity-50 flex items-center gap-2">
          {isGenerating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-4 h-4" />}
          {isGenerating ? 'Optimizing...' : 'Generate Day Plan'}
        </button>
      </div>

      {/* Pre-generate state: show tasks waiting */}
      {schedule.length === 0 && !isGenerating && (
        <div>
          <p className="text-xs text-indigo-400 animate-pulse flex items-center gap-2 mb-4">
            <Sparkles className="w-3 h-3" /> Ready to optimize your day — {activeTasks.length} tasks queued
          </p>
          <div className="grid gap-3">
            {activeTasks.slice(0, 3).map(task => (
              <div key={task.id} className="bg-[#15152A]/60 backdrop-blur-sm rounded-2xl p-4 border border-white/[0.06] hover:border-white/[0.12] flex items-center gap-4 transition-all duration-200">
                <div className="w-8 h-8 rounded-full bg-indigo-500/10 flex items-center justify-center flex-shrink-0">
                  <Clock className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="flex-1">
                  <p className="text-white text-sm font-medium">{task.title}</p>
                  <p className="text-xs text-gray-500">{task.estimatedHours}h · {task.category}</p>
                </div>
                <span className="text-xs text-gray-600 italic">waiting to be scheduled</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Skeleton Loading */}
      {isGenerating && (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-[#15152A]/60 backdrop-blur-sm rounded-2xl p-4 border border-white/[0.06] animate-pulse flex gap-4">
              <div className="w-12 h-12 bg-white/5 rounded-lg skeleton" />
              <div className="flex-1 space-y-2">
                <div className="h-4 skeleton rounded w-3/4" />
                <div className="h-3 skeleton rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Generated Schedule */}
      {schedule.length > 0 && !isGenerating && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Timeline (65%) */}
          <div className="lg:col-span-2 space-y-2">
            {schedule.map((block, idx) => {
              const cat = CATEGORY_COLORS[block.category] || CATEGORY_COLORS.work;
              const heightPx = Math.max(60, Math.round((block.durationMins / 60) * 80));
              return (
                <div key={idx}
                  className="flex gap-3 group hover:scale-[1.01] transition-transform duration-200"
                  style={{ minHeight: `${heightPx}px` }}>
                  <div className="w-14 flex-shrink-0 flex items-start pt-3">
                    <span className="text-xs text-gray-600 font-mono">{block.time}</span>
                  </div>
                  <div className="flex-1 rounded-r-xl overflow-hidden flex"
                    style={{ borderLeft: `3px solid ${cat.stripe}`, background: cat.bg }}>
                    <div className="p-3 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{cat.emoji}</span>
                          <p className="text-white text-sm font-medium">{block.task}</p>
                        </div>
                        <span className="text-xs text-gray-500 flex items-center gap-1 flex-shrink-0">
                          <Clock className="w-3 h-3" />{block.durationMins}m
                        </span>
                      </div>
                      {block.reasoning && (
                        <p className="text-xs text-gray-500 italic mt-1 ml-7">
                          <Sparkles className="w-3 h-3 inline mr-1 text-indigo-400" />
                          {block.reasoning}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary Panel (35%) */}
          <div className="space-y-4">
            {/* Snapshot */}
            <div className="bg-[#15152A]/60 backdrop-blur-sm rounded-2xl p-5 border border-white/[0.06]">
              <h3 className="font-semibold text-white text-sm mb-3 flex items-center gap-2">
                <Zap className="w-4 h-4 text-indigo-400" /> Today's Snapshot
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-gray-400"><span>Tasks scheduled</span><span className="text-white">{activeTasks.length}</span></div>
                <div className="flex justify-between text-gray-400"><span>Total hours</span><span className="text-white">{totalHours.toFixed(1)}h</span></div>
                <div className="flex justify-between text-gray-400"><span>Breaks</span><span className="text-white">{schedule.filter(b => b.category === 'break').length}</span></div>
              </div>
            </div>

            {/* Schedule Order */}
            <div className="bg-[#15152A]/60 backdrop-blur-sm rounded-2xl p-5 border border-white/[0.06]">
              <h3 className="font-semibold text-white text-sm mb-3 flex items-center gap-2">
                <LayoutList className="w-4 h-4 text-purple-400" /> Schedule Order
              </h3>
              <ol className="space-y-1.5">
                {schedule.filter(b => b.category !== 'break').map((block, i) => (
                  <li key={i} className="text-xs text-gray-400 flex items-start gap-2">
                    <span className="text-indigo-400 font-bold flex-shrink-0">{i + 1}.</span>
                    <span>{block.task}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Adjust constraint */}
            <div className="bg-[#15152A]/60 backdrop-blur-sm rounded-2xl p-5 border border-white/[0.06]">
              <h3 className="font-semibold text-white text-sm mb-2">Need to adjust?</h3>
              <input
                value={constraint}
                onChange={e => setConstraint(e.target.value)}
                placeholder="e.g., 'Meeting at 2pm'"
                className="w-full bg-[#0F0F1A] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:border-indigo-500/50 mb-2"
              />
              <button
                onClick={() => { handleGenerate(constraint); setConstraint(''); }}
                disabled={!constraint.trim() || isGenerating}
                className="w-full py-2 bg-indigo-600/40 hover:bg-indigo-600/60 text-indigo-300 rounded-lg text-xs font-medium transition-colors disabled:opacity-40">
                Regenerate with constraint
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SchedulePage;
