import React, { useState, useEffect } from 'react';
import { Target, Flag, Trophy, Plus, X, Calendar, ChevronRight, Loader2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/ToastProvider';
import { db } from '../services/firebase';
import { collection, onSnapshot, doc, setDoc } from 'firebase/firestore';

interface Goal {
  goalId: string;
  title: string;
  category: 'career' | 'personal' | 'academic' | 'health' | 'creative';
  targetDate: number; // timestamp
  progress: number; // 0-100
  status: 'on_track' | 'in_progress' | 'at_risk' | 'completed';
  linkedTaskIds: string[];
  createdAt: number;
}

const DEFAULT_GOALS: Goal[] = [
  {
    goalId: '', title: 'Q3 Product Launch', category: 'career',
    targetDate: new Date('2026-09-30').getTime(), progress: 65,
    status: 'in_progress', linkedTaskIds: [], createdAt: Date.now()
  },
  {
    goalId: '', title: 'Learn AI Engineering', category: 'academic',
    targetDate: new Date('2026-12-31').getTime(), progress: 40,
    status: 'on_track', linkedTaskIds: [], createdAt: Date.now()
  },
];

const CATEGORY_COLORS: Record<string, string> = {
  career: 'text-indigo-400 border-indigo-500/30 bg-indigo-500/10',
  personal: 'text-purple-400 border-purple-500/30 bg-purple-500/10',
  academic: 'text-blue-400  border-blue-500/30  bg-blue-500/10',
  health: 'text-green-400 border-green-500/30 bg-green-500/10',
  creative: 'text-pink-400  border-pink-500/30  bg-pink-500/10',
};

const STATUS_CONFIG = {
  on_track: { label: 'On Track', cls: 'text-green-400 bg-green-500/10 border-green-500/30' },
  in_progress: { label: 'In Progress', cls: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/30' },
  at_risk: { label: 'At Risk', cls: 'text-red-400 bg-red-500/10 border-red-500/30' },
  completed: { label: 'Completed', cls: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30' },
};

const PROGRESS_COLORS: Record<string, string> = {
  career: 'from-indigo-500 to-purple-500',
  personal: 'from-purple-500 to-pink-500',
  academic: 'from-blue-500 to-indigo-500',
  health: 'from-green-500 to-teal-500',
  creative: 'from-pink-500 to-rose-500',
};

const GoalsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<Goal['category']>('career');
  const [newTargetDate, setNewTargetDate] = useState('');
  const [newProgress, setNewProgress] = useState(0);

  // ─── Subscribe to Firestore goals ────────────────────────────
  useEffect(() => {
    if (!user) return;
    const goalsRef = collection(db, 'users', user.uid, 'goals');

    const unsub = onSnapshot(goalsRef, async (snapshot) => {
      if (snapshot.empty) {
        // Seed default goals
        for (const g of DEFAULT_GOALS) {
          const goalId = crypto.randomUUID();
          await setDoc(doc(db, 'users', user.uid, 'goals', goalId), { ...g, goalId });
        }
        return;
      }
      setGoals(snapshot.docs.map(d => d.data() as Goal));
      setLoading(false);
    });
    return () => unsub();
  }, [user]);

  // ─── Add New Goal ─────────────────────────────────────────────
  const handleAddGoal = async () => {
    if (!user || !newTitle.trim() || !newTargetDate) return;
    const goalId = crypto.randomUUID();
    const newGoal: Goal = {
      goalId, title: newTitle.trim(), category: newCategory,
      targetDate: new Date(newTargetDate).getTime(), progress: newProgress,
      status: 'in_progress', linkedTaskIds: [], createdAt: Date.now()
    };
    await setDoc(doc(db, 'users', user.uid, 'goals', goalId), newGoal);
    showToast(`Goal "${newTitle}" added!`, 'success');
    setNewTitle(''); setNewCategory('career'); setNewTargetDate(''); setNewProgress(0);
    setShowModal(false);
  };

  const daysRemaining = (ts: number) => {
    const diff = ts - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-gray-500">
      <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading goals...
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Target className="w-8 h-8 text-indigo-500" />
          <div>
            <h1 className="text-2xl font-bold neon-text-primary">Long-term Goals</h1>
            <p className="text-gray-400 text-sm">Align your daily actions with your big picture.</p>
          </div>
        </div>
        <button onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/25 transition-colors text-sm font-medium">
          <Plus className="w-4 h-4" /> Add Goal
        </button>
      </div>

      {/* Empty State */}
      {goals.length === 0 ? (
        <div className="text-center py-20">
          <Target className="w-16 h-16 text-indigo-400/40 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white mb-2">Set your first goal</h2>
          <p className="text-gray-500 text-sm mb-6 max-w-sm mx-auto">Goals give your tasks meaning. NEXUS connects your daily work to what matters.</p>
          <button onClick={() => setShowModal(true)}
            className="px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-xl font-medium hover:from-indigo-400 hover:to-purple-400 transition-all">
            + Add Your First Goal
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {goals.map(goal => {
            const days = daysRemaining(goal.targetDate);
            const statusCfg = STATUS_CONFIG[goal.status];
            const gradClass = PROGRESS_COLORS[goal.category] || 'from-indigo-500 to-purple-500';
            const catCls = CATEGORY_COLORS[goal.category] || 'text-indigo-400 border-indigo-500/30 bg-indigo-500/10';
            const catIcon = goal.category === 'career' ? Flag :
              goal.category === 'academic' ? Trophy : Target;
            const CatIcon = catIcon;
            return (
              <div key={goal.goalId} className="bg-[#15152A]/60 backdrop-blur-sm border border-white/[0.06] hover:border-white/[0.12] hover:translate-y-[-2px] p-6 rounded-3xl transition-all duration-300 group shadow-lg">
                <div className="flex justify-between items-start mb-4">
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <CatIcon className="w-5 h-5 text-indigo-400" /> {goal.title}
                  </h2>
                  <div className="flex flex-col items-end gap-1">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${statusCfg.cls}`}>
                      {statusCfg.label}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded-full border capitalize ${catCls}`}>
                      {goal.category}
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-white/5 rounded-full h-2 mb-2 overflow-hidden">
                  <div className={`bg-gradient-to-r ${gradClass} h-2 rounded-full transition-all duration-700`}
                    style={{ width: `${goal.progress}%` }} />
                </div>
                <div className="flex justify-between text-sm text-gray-400 mb-4">
                  <span className="font-medium">{goal.progress}% Complete</span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(goal.targetDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    <ChevronRight className="w-3 h-3" />
                    <span className={days < 30 ? 'text-amber-400' : 'text-gray-400'}>{days} days left</span>
                  </span>
                </div>

                {/* Linked Tasks placeholder */}
                {goal.linkedTaskIds.length === 0 && (
                  <div className="border border-dashed border-white/10 rounded-lg p-2 text-center">
                    <span className="text-xs text-gray-600">+ Link tasks to track progress automatically</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Goal Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
          <div className="bg-gradient-to-b from-[#1A1A2E] to-[#15152A] border border-indigo-500/30 rounded-3xl p-6 w-full max-w-md shadow-[0_8px_32px_rgba(99,102,241,0.2)]">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-white">New Goal</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-500 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs text-gray-400 uppercase tracking-wide mb-1 block">Title *</label>
                <input value={newTitle} onChange={e => setNewTitle(e.target.value)}
                  placeholder="e.g., Launch MVP by Q3"
                  className="w-full bg-[#0F0F1A] border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500/50" />
              </div>

              <div>
                <label className="text-xs text-gray-400 uppercase tracking-wide mb-2 block">Category</label>
                <div className="flex flex-wrap gap-2">
                  {(['career', 'personal', 'academic', 'health', 'creative'] as const).map(cat => (
                    <button key={cat} onClick={() => setNewCategory(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs capitalize border transition-all ${CATEGORY_COLORS[cat]}
                        ${newCategory === cat ? 'opacity-100' : 'opacity-40 hover:opacity-70'}`}>
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs text-gray-400 uppercase tracking-wide mb-1 block">Target Date *</label>
                <input type="date" value={newTargetDate} onChange={e => setNewTargetDate(e.target.value)}
                  className="w-full bg-[#0F0F1A] border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500/50" />
              </div>

              <div>
                <label className="text-xs text-gray-400 uppercase tracking-wide mb-1 block">Initial Progress: {newProgress}%</label>
                <input type="range" min={0} max={100} value={newProgress} onChange={e => setNewProgress(Number(e.target.value))}
                  className="w-full accent-indigo-500" />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowModal(false)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-white/10 text-gray-400 hover:bg-white/5 transition-colors text-sm">
                Cancel
              </button>
              <button onClick={handleAddGoal} disabled={!newTitle.trim() || !newTargetDate}
                className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-medium text-sm disabled:opacity-40 hover:from-indigo-400 hover:to-purple-400 transition-all">
                Add Goal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GoalsPage;
