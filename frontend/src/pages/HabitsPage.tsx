import React, { useState, useEffect } from 'react';
import { Repeat, CheckCircle, Flame, Plus, X, Brain, BookOpen, Zap, Activity, RefreshCw } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/ToastProvider';
import { db } from '../services/firebase';
import { collection, onSnapshot, doc, setDoc, updateDoc } from 'firebase/firestore';

interface Habit {
  habitId: string;
  title: string;
  icon: string;
  frequency: 'daily' | 'weekdays';
  currentStreak: number;
  completionLog: Record<string, boolean>;
  createdAt: number;
}

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  meditation: Brain,
  reading: BookOpen,
  deepwork: Zap,
  exercise: Activity,
  custom: RefreshCw,
};

const ICON_COLOR: Record<string, string> = {
  meditation: 'text-teal-400',
  reading: 'text-blue-400',
  deepwork: 'text-purple-400',
  exercise: 'text-green-400',
  custom: 'text-gray-400',
};

const ICON_OPTIONS = [
  { value: 'meditation', emoji: '🧘', label: 'Meditation' },
  { value: 'reading', emoji: '📚', label: 'Reading' },
  { value: 'deepwork', emoji: '⚡', label: 'Deep Work' },
  { value: 'exercise', emoji: '🏃', label: 'Exercise' },
  { value: 'custom', emoji: '⭐', label: 'Other' },
];

const DEFAULT_HABITS = [
  { title: 'Morning Meditation', icon: 'meditation', frequency: 'daily' as const },
  { title: 'Read 30 mins', icon: 'reading', frequency: 'daily' as const },
  { title: 'Deep Work Block', icon: 'deepwork', frequency: 'daily' as const },
];

// ─── Streak Calculator ────────────────────────────────────────
const calcStreak = (log: Record<string, boolean>): number => {
  let streak = 0;
  const today = new Date();
  for (let i = 0; i <= 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().split('T')[0];
    if (log[key]) streak++;
    else if (i > 0) break;
  }
  return streak;
};

// ─── Last 7 days ─────────────────────────────────────────────
const getLast7Days = (): { key: string; label: string }[] => {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return {
      key: d.toISOString().split('T')[0],
      label: ['S', 'M', 'T', 'W', 'T', 'F', 'S'][d.getDay()]
    };
  });
};

const HabitsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newIcon, setNewIcon] = useState('custom');
  const [newFrequency, setNewFrequency] = useState<'daily' | 'weekdays'>('daily');

  const days = getLast7Days();
  const todayKey = new Date().toISOString().split('T')[0];

  // ─── Subscribe to Firestore habits ───────────────────────────
  useEffect(() => {
    if (!user) return;
    const habitsRef = collection(db, 'users', user.uid, 'habits');

    const unsub = onSnapshot(habitsRef, async (snapshot) => {
      if (snapshot.empty) {
        // Seed default habits on first load
        for (const h of DEFAULT_HABITS) {
          const habitId = crypto.randomUUID();
          await setDoc(doc(db, 'users', user.uid, 'habits', habitId), {
            habitId, ...h, currentStreak: 0, completionLog: {}, createdAt: Date.now()
          });
        }
        return;
      }
      const data = snapshot.docs.map(d => d.data() as Habit);
      // Recalculate streaks from logs
      const withStreaks = data.map(h => ({ ...h, currentStreak: calcStreak(h.completionLog || {}) }));
      setHabits(withStreaks);
      setLoading(false);
    });
    return () => unsub();
  }, [user]);

  // ─── Toggle Day Completion ────────────────────────────────────
  const toggleDay = async (habit: Habit, dayKey: string) => {
    if (!user) return;
    const newLog = { ...habit.completionLog, [dayKey]: !habit.completionLog[dayKey] };
    const newStreak = calcStreak(newLog);
    await updateDoc(doc(db, 'users', user.uid, 'habits', habit.habitId), {
      completionLog: newLog,
      currentStreak: newStreak
    });
    showToast(newLog[dayKey] ? `✅ ${habit.title} marked complete!` : `Unmarked for today`, 'success');
  };

  // ─── Add New Habit ────────────────────────────────────────────
  const handleAddHabit = async () => {
    if (!user || !newTitle.trim()) return;
    const habitId = crypto.randomUUID();
    await setDoc(doc(db, 'users', user.uid, 'habits', habitId), {
      habitId, title: newTitle.trim(), icon: newIcon, frequency: newFrequency,
      currentStreak: 0, completionLog: {}, createdAt: Date.now()
    });
    showToast(`Habit "${newTitle}" added!`, 'success');
    setNewTitle(''); setNewIcon('custom'); setNewFrequency('daily');
    setShowModal(false);
  };

  // ─── Stats ────────────────────────────────────────────────────
  const maxStreak = habits.reduce((max, h) => Math.max(max, h.currentStreak), 0);
  const completedToday = habits.filter(h => h.completionLog?.[todayKey]).length;
  const weeklyPct = habits.length === 0 ? 0 : Math.round(
    (habits.reduce((acc, h) => {
      const done = days.filter(d => h.completionLog?.[d.key]).length;
      return acc + (done / 7);
    }, 0) / habits.length) * 100
  );

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-gray-500">
      <RefreshCw className="w-6 h-6 animate-spin mr-2" /> Loading habits...
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto p-6 md:p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Repeat className="w-8 h-8 text-emerald-500" />
          <div>
            <h1 className="text-2xl font-bold text-white">Daily Habits</h1>
            <p className="text-gray-400 text-sm">Build consistency, one day at a time.</p>
          </div>
        </div>
        <button onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/25 transition-colors text-sm font-medium">
          <Plus className="w-4 h-4" /> Add Habit
        </button>
      </div>

      {/* Stats Row */}
      <div className="flex flex-wrap gap-3 mb-6">
        <span className="text-xs font-medium px-3 py-1.5 rounded-full bg-orange-500/10 text-orange-300 border border-orange-500/20">
          🔥 Best Streak: {maxStreak} days
        </span>
        <span className="text-xs font-medium px-3 py-1.5 rounded-full bg-green-500/10 text-green-300 border border-green-500/20">
          ✅ Today: {completedToday}/{habits.length}
        </span>
        <span className="text-xs font-medium px-3 py-1.5 rounded-full bg-blue-500/10 text-blue-300 border border-blue-500/20">
          📈 This Week: {weeklyPct}%
        </span>
      </div>

      {/* Habit Cards */}
      <div className="space-y-4">
        {habits.map(habit => {
          const IconComp = ICON_MAP[habit.icon] || RefreshCw;
          const iconColor = ICON_COLOR[habit.icon] || 'text-gray-400';
          return (
            <div key={habit.habitId} className="bg-[#15152A]/60 backdrop-blur-sm border border-white/[0.06] hover:border-white/[0.12] hover:translate-y-[-2px] p-5 rounded-3xl transition-all duration-300 group shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-3">
                    <IconComp className={`w-5 h-5 ${iconColor}`} />
                    <h3 className="font-bold text-lg text-white">{habit.title}</h3>
                  </div>
                  <div className="flex gap-2">
                    {days.map(({ key, label }) => {
                      const done = !!habit.completionLog?.[key];
                      const isToday = key === todayKey;
                      const isPast = key < todayKey;
                      return (
                        <div key={key} className="flex flex-col items-center gap-1">
                          <span className="text-[10px] text-gray-500">{label}</span>
                          <button
                            onClick={() => toggleDay(habit, key)}
                            className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all
                              ${done
                                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.2)]'
                                : isToday
                                  ? 'border-indigo-400 border-dashed text-transparent hover:border-indigo-300'
                                  : isPast
                                    ? 'bg-red-500/10 border-red-500/20 text-transparent'
                                    : 'border-white/10 text-transparent'
                              }`}>
                            <CheckCircle className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center p-4 bg-orange-500/10 rounded-xl border border-orange-500/20 ml-4 min-w-[90px]">
                  <Flame className="w-5 h-5 text-orange-500 mb-1" />
                  <span className="text-xl font-bold text-orange-400">{habit.currentStreak}</span>
                  <span className="text-[10px] text-orange-500/70 uppercase font-bold tracking-wider">Streak</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Habit Card */}
      <button onClick={() => setShowModal(true)}
        className="w-full mt-4 p-6 rounded-3xl border border-dashed border-white/20 flex items-center justify-center gap-2 text-indigo-400 hover:bg-indigo-500/5 hover:border-indigo-500/40 hover:scale-[1.01] transition-all duration-300">
        <Plus className="w-5 h-5" />
        <span className="font-medium">Add New Habit</span>
      </button>

      {/* Add Habit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
          <div className="bg-gradient-to-b from-[#1A1A2E] to-[#15152A] border border-indigo-500/30 rounded-3xl p-6 w-full max-w-md shadow-[0_8px_32px_rgba(99,102,241,0.2)]">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-white">New Habit</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-500 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs text-gray-400 uppercase tracking-wide mb-1 block">Title *</label>
                <input value={newTitle} onChange={e => setNewTitle(e.target.value)}
                  placeholder="e.g., Morning run"
                  className="w-full bg-[#0F0F1A] border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-indigo-500/50" />
              </div>

              <div>
                <label className="text-xs text-gray-400 uppercase tracking-wide mb-2 block">Icon</label>
                <div className="flex gap-2">
                  {ICON_OPTIONS.map(opt => (
                    <button key={opt.value} onClick={() => setNewIcon(opt.value)}
                      className={`flex flex-col items-center gap-1 p-2 rounded-lg border transition-all text-xs
                        ${newIcon === opt.value ? 'border-indigo-500 bg-indigo-500/15 text-indigo-300' : 'border-white/10 text-gray-500 hover:border-white/20'}`}>
                      <span className="text-xl">{opt.emoji}</span>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs text-gray-400 uppercase tracking-wide mb-2 block">Frequency</label>
                <div className="flex gap-2">
                  {(['daily', 'weekdays'] as const).map(f => (
                    <button key={f} onClick={() => setNewFrequency(f)}
                      className={`px-4 py-2 rounded-lg text-sm border transition-all capitalize
                        ${newFrequency === f ? 'border-indigo-500 bg-indigo-500/15 text-indigo-300' : 'border-white/10 text-gray-400 hover:border-white/20'}`}>
                      {f === 'weekdays' ? 'Weekdays only' : 'Daily'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowModal(false)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-white/10 text-gray-400 hover:bg-white/5 transition-colors text-sm">
                Cancel
              </button>
              <button onClick={handleAddHabit} disabled={!newTitle.trim()}
                className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-medium text-sm disabled:opacity-40 hover:from-indigo-400 hover:to-purple-400 transition-all">
                Add Habit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HabitsPage;
