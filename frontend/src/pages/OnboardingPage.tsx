import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { db } from '../services/firebase';
import { doc, setDoc, addDoc, collection } from 'firebase/firestore';
import { Zap, Brain, Target, GraduationCap, Briefcase, Laptop, Rocket, Pencil, Sparkles } from 'lucide-react';

// ─── Time options: 4:00 AM → 11:00 PM ─────────────────────────
const generateTimeOptions = () => {
  const options: { value: string; label: string }[] = [];
  for (let h = 4; h <= 23; h++) {
    const ampm = h < 12 ? 'AM' : 'PM';
    const hour = h === 0 ? 12 : h > 12 ? h - 12 : h;
    const label = `${hour}:00 ${ampm}`;
    const value = `${String(h).padStart(2, '0')}:00`;
    options.push({ value, label });
  }
  return options;
};
const TIME_OPTIONS = generateTimeOptions();

const FOCUS_OPTIONS = [
  { value: 'morning',   emoji: '🌅', label: 'Morning',   hint: 'Before noon' },
  { value: 'afternoon', emoji: '☀️',  label: 'Afternoon', hint: '12 PM – 5 PM' },
  { value: 'night',     emoji: '🌙',  label: 'Night Owl', hint: 'Evening & late' },
];

const COACH_STYLES = [
  { name: 'Direct',     desc: '"Just tell me what to do, no fluff"',  icon: '⚡' },
  { name: 'Analytical', desc: '"Give me data, reasoning, and options"', icon: '📊' },
  { name: 'Gentle',     desc: '"Be encouraging and supportive"',        icon: '💙' },
];

const GOALS = [
  { label: 'Complete a work project',       emoji: '💼' },
  { label: 'Academic success / exams',      emoji: '🎓' },
  { label: 'Build better habits',           emoji: '🔄' },
  { label: 'Reduce stress and overwhelm',   emoji: '🧘' },
  { label: 'Ship something new',            emoji: '🚀' },
  { label: 'Improve focus and deep work',   emoji: '🧠' },
];

const ROLES = [
  { id: 'student', label: 'Student', icon: GraduationCap },
  { id: 'professional', label: 'Working Professional', icon: Briefcase },
  { id: 'freelancer', label: 'Freelancer', icon: Laptop },
  { id: 'founder', label: 'Founder', icon: Rocket },
];

export interface SuggestedTask {
  title: string;
  category: string;
  urgency: number;
  importance: number;
  estimatedHours: number;
  reasoning: string;
  selected?: boolean;
}

const OnboardingPage: React.FC = () => {
  const [step, setStep] = useState(1);
  const [isCompleting, setIsCompleting] = useState(false);
  const [isParsingContext, setIsParsingContext] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();

  // Step 1 state
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [focusTime, setFocusTime] = useState('morning');

  // Step 2 state
  const [coachStyle, setCoachStyle] = useState('Direct');
  const [selectedRole, setSelectedRole] = useState('professional');
  const [customDescription, setCustomDescription] = useState('');

  // Step 3 state
  const [selectedChips, setSelectedChips] = useState<string[]>([]);
  const [additionalContext, setAdditionalContext] = useState('');

  // Step 4 state (Task Confirmation)
  const [suggestedTasks, setSuggestedTasks] = useState<SuggestedTask[]>([]);

  const toggleChip = (label: string) => {
    setSelectedChips(prev => 
      prev.includes(label) ? prev.filter(c => c !== label) : [...prev, label]
    );
  };

  const handleNext = async () => {
    if (step < 3) {
      setStep(step + 1);
    } else if (step === 3) {
      if (!user) { navigate('/dashboard'); return; }
      
      const isCustomRole = selectedRole === 'custom';
      // Disable next if custom role selected but description empty
      if (isCustomRole && !customDescription.trim()) return;

      setIsCompleting(true);
      try {
        // Save profile to Firestore
        await setDoc(doc(db, 'users', user.uid), {
          onboardingComplete: true,
          profile: {
            role: selectedRole,
            customDescription: isCustomRole ? customDescription : null,
            focusAreas: selectedChips,
            additionalContext: additionalContext || null,
            peakHours: focusTime,
            workingHours: { start: startTime, end: endTime },
            coachingStyle: coachStyle,
          },
        }, { merge: true });

        // If user provided rich context, parse it into starter tasks
        if (additionalContext && additionalContext.trim().length > 10) {
          setIsParsingContext(true);
          try {
            const token = await user.getIdToken();
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/ai/parse-onboarding-context`, {
              method: 'POST',
              headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
              },
              body: JSON.stringify({ 
                context: additionalContext,
                role: isCustomRole ? customDescription : ROLES.find(r => r.id === selectedRole)?.label || selectedRole,
              }),
            });
            
            if (response.ok) {
              const data = await response.json();
              if (data.suggestedTasks && data.suggestedTasks.length > 0) {
                setSuggestedTasks(data.suggestedTasks.map((t: any) => ({ ...t, selected: true })));
                setStep(4); // Move to confirmation step
                return; // Don't navigate away yet
              }
            }
          } catch (err) {
            console.error('Failed to parse onboarding context:', err);
            // Fail silently and proceed to dashboard
          } finally {
            setIsParsingContext(false);
          }
        }
        
        navigate('/dashboard');
      } catch (err) {
        console.error('Failed to update onboarding status:', err);
        navigate('/dashboard');
      } finally {
        setIsCompleting(false);
      }
    }
  };

  const confirmAndSaveTasks = async () => {
    if (!user) { navigate('/dashboard'); return; }
    setIsCompleting(true);
    try {
      const selectedTasksToSave = suggestedTasks.filter(t => t.selected);
      for (const task of selectedTasksToSave) {
        await addDoc(collection(db, 'tasks'), {
          title: task.title,
          category: task.category,
          urgency: task.urgency,
          importance: task.importance,
          estimatedHours: task.estimatedHours,
          reasoning: task.reasoning,
          cognitiveLoad: 'medium', // default
          status: 'todo',
          userId: user.uid,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      }
    } catch (err) {
      console.error('Failed to save suggested tasks:', err);
    } finally {
      setIsCompleting(false);
      navigate('/dashboard');
    }
  };

  const toggleSuggestedTask = (index: number) => {
    setSuggestedTasks(prev => {
      const copy = [...prev];
      copy[index].selected = !copy[index].selected;
      return copy;
    });
  };

  const progress = (Math.min(step, 3) / 3) * 100;
  
  // Validation for Next button
  const canProceed = step !== 3 || (selectedRole !== 'custom' || customDescription.trim().length > 0);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0F0F1A] text-[#F9FAFB] p-4">
      <div className="max-w-md w-full">
        {step < 4 && (
          <>
            {/* Header */}
            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/20 rounded-full px-4 py-2 mb-4">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs text-indigo-300 font-medium">Setting up your AI assistant</span>
              </div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                Welcome to NEXUS
              </h1>
              <p className="text-gray-500 mt-2 text-sm">Step {step} of 3</p>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-white/5 rounded-full h-1 mb-8 overflow-hidden">
              <div
                className="bg-gradient-to-r from-indigo-500 to-purple-500 h-1 rounded-full transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </>
        )}

        {/* Card */}
        <div className="bg-[#1A1A2E] rounded-2xl border border-white/10 shadow-2xl overflow-hidden">
          <div className="p-8">

            {/* ── STEP 1: Working Hours ────────────────────────── */}
            {step === 1 && (
              <div className="space-y-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
                    <Zap className="w-5 h-5 text-indigo-400" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white">Working Hours</h3>
                    <p className="text-xs text-gray-500">NEXUS plans your day around this</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="block text-xs text-gray-400 mb-2 uppercase tracking-wide">Start Time</label>
                    <select
                      value={startTime}
                      onChange={e => setStartTime(e.target.value)}
                      className="w-full bg-[#0F0F1A] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500/50 cursor-pointer"
                    >
                      {TIME_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                    </select>
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs text-gray-400 mb-2 uppercase tracking-wide">End Time</label>
                    <select
                      value={endTime}
                      onChange={e => setEndTime(e.target.value)}
                      className="w-full bg-[#0F0F1A] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500/50 cursor-pointer"
                    >
                      {TIME_OPTIONS.filter(opt => opt.value > startTime).map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-gray-400 mb-3 uppercase tracking-wide">Peak Focus Time</label>
                  <div className="grid grid-cols-3 gap-3">
                    {FOCUS_OPTIONS.map(opt => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setFocusTime(opt.value)}
                        className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-all text-center cursor-pointer ${focusTime === opt.value ? 'border-indigo-500 bg-indigo-500/15 shadow-[0_0_12px_rgba(99,102,241,0.2)]' : 'border-white/10 hover:border-indigo-500/40 hover:bg-indigo-500/5'}`}
                      >
                        <span className="text-2xl leading-none">{opt.emoji}</span>
                        <span className={`text-sm font-medium ${focusTime === opt.value ? 'text-indigo-300' : 'text-gray-300'}`}>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── STEP 2: Role & Coaching Style ───────────────────────── */}
            {step === 2 && (
              <div className="space-y-6">
                {/* Role Selection */}
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                      <Briefcase className="w-4 h-4 text-blue-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-white">What are you working toward?</h3>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    {ROLES.map(role => (
                      <button
                        key={role.id}
                        onClick={() => setSelectedRole(role.id)}
                        className={`flex items-center gap-2 p-3 rounded-xl border transition-all text-left ${selectedRole === role.id ? 'border-indigo-500 bg-indigo-500/10 shadow-[0_0_10px_rgba(99,102,241,0.15)] text-indigo-300' : 'border-white/10 hover:border-indigo-500/30 hover:bg-indigo-500/5 text-gray-300'}`}
                      >
                        <role.icon className="w-4 h-4 shrink-0" />
                        <span className="text-sm font-medium">{role.label}</span>
                      </button>
                    ))}
                  </div>
                  
                  {/* Custom Role Option */}
                  {selectedRole === 'custom' ? (
                    <div className="border-2 border-indigo-500 rounded-2xl p-4 bg-indigo-500/5">
                      <div className="flex items-center gap-2 mb-3">
                        <Pencil className="w-5 h-5 text-indigo-400" />
                        <span className="text-white font-medium">Tell us about yourself</span>
                      </div>
                      <input 
                        type="text" 
                        value={customDescription}
                        onChange={e => setCustomDescription(e.target.value)}
                        placeholder="e.g., Final year CS student doing a summer internship"
                        className="w-full bg-[#0F0F1A] border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-indigo-500"
                        autoFocus
                      />
                      <p className="text-xs text-gray-500 mt-2">
                        This helps NEXUS understand your context better.
                      </p>
                    </div>
                  ) : (
                    <button
                      onClick={() => setSelectedRole('custom')}
                      className="w-full flex items-center gap-2 p-3 rounded-xl border border-white/10 hover:border-indigo-500/30 hover:bg-indigo-500/5 text-gray-300 transition-all text-left"
                    >
                      <Pencil className="w-4 h-4 shrink-0" />
                      <span className="text-sm font-medium">Something else</span>
                    </button>
                  )}
                </div>

                {/* Coaching Style */}
                <div className="pt-4 border-t border-white/5">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
                      <Brain className="w-4 h-4 text-purple-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-white">Coaching Style</h3>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {COACH_STYLES.map(style => (
                      <button
                        key={style.name}
                        type="button"
                        onClick={() => setCoachStyle(style.name)}
                        className={`w-full flex items-center gap-4 p-3 rounded-xl border transition-all text-left ${coachStyle === style.name ? 'border-indigo-500 bg-indigo-500/10 shadow-[0_0_12px_rgba(99,102,241,0.15)]' : 'border-white/10 hover:border-indigo-500/30 hover:bg-indigo-500/5'}`}
                      >
                        <span className="text-xl">{style.icon}</span>
                        <div className="flex-1">
                          <p className={`font-medium text-sm ${coachStyle === style.name ? 'text-indigo-300' : 'text-white'}`}>{style.name}</p>
                          <p className="text-xs text-gray-500">{style.desc}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── STEP 3: Goals & Context ───────────────────────────────── */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                    <Target className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white">Your Goals</h3>
                    <p className="text-xs text-gray-500">NEXUS prioritizes tasks to match these</p>
                  </div>
                </div>
                
                <div className="space-y-2 mb-6">
                  {GOALS.map(goal => (
                    <label
                      key={goal.label}
                      className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${selectedChips.includes(goal.label) ? 'border-indigo-500/50 bg-indigo-500/10' : 'border-white/[0.07] hover:border-indigo-500/30 hover:bg-indigo-500/5'}`}
                    >
                      <input 
                        type="checkbox" 
                        checked={selectedChips.includes(goal.label)}
                        onChange={() => toggleChip(goal.label)}
                        className="w-4 h-4 rounded accent-indigo-500 flex-shrink-0" 
                      />
                      <span className="text-base">{goal.emoji}</span>
                      <span className={`text-sm ${selectedChips.includes(goal.label) ? 'text-indigo-200' : 'text-gray-300'}`}>{goal.label}</span>
                    </label>
                  ))}
                </div>

                <div className="mt-4">
                  <label className="text-sm text-gray-400 mb-2 block">
                    Anything specific NEXUS should know? (optional)
                  </label>
                  <textarea
                    value={additionalContext}
                    onChange={e => setAdditionalContext(e.target.value)}
                    placeholder="e.g., Starting a new internship 11am-6pm starting Monday, also studying for finals in 3 weeks"
                    className="w-full bg-[#0F0F1A] border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm resize-none focus:outline-none focus:border-indigo-500/50"
                    rows={4}
                  />
                </div>
              </div>
            )}

            {/* ── STEP 4: Task Confirmation ───────────────────────────────── */}
            {step === 4 && (
              <div className="space-y-4">
                <div className="text-center mb-6">
                  <Sparkles className="w-10 h-10 text-indigo-400 mx-auto mb-3" />
                  <h2 className="text-xl font-bold text-white mb-2">I found a few things to add</h2>
                  <p className="text-sm text-gray-400">Based on what you told me, here's what I'll set up:</p>
                </div>
                
                <div className="space-y-2 mb-6 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                  {suggestedTasks.map((task, idx) => (
                    <div key={idx} className={`flex items-center gap-3 bg-[#1A1A2E] border ${task.selected ? 'border-indigo-500/40' : 'border-white/8 opacity-60'} rounded-xl p-3 transition-all`}>
                      <input 
                        type="checkbox" 
                        checked={task.selected} 
                        onChange={() => toggleSuggestedTask(idx)}
                        className="w-4 h-4 accent-indigo-500 cursor-pointer" 
                      />
                      <div>
                        <p className={`text-sm font-medium ${task.selected ? 'text-white' : 'text-gray-400 line-through'}`}>{task.title}</p>
                        <p className="text-xs text-gray-500 capitalize">{task.category} · ~{task.estimatedHours}h</p>
                      </div>
                    </div>
                  ))}
                </div>

                <button 
                  onClick={confirmAndSaveTasks} 
                  disabled={isCompleting}
                  className="w-full px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white rounded-xl font-medium text-sm transition-all shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2"
                >
                  {isCompleting ? (
                    <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving...</>
                  ) : (
                    'Add these tasks and get started'
                  )}
                </button>
                <button 
                  onClick={() => navigate('/dashboard')} 
                  disabled={isCompleting}
                  className="w-full text-center text-gray-500 text-sm mt-3 hover:text-gray-300 transition-colors"
                >
                  Skip — I'll add tasks myself
                </button>
              </div>
            )}
          </div>

          {/* Footer for Steps 1-3 */}
          {step < 4 && (
            <div className="px-8 pb-6 pt-2 flex justify-between items-center border-t border-white/[0.05]">
              <button
                onClick={() => setStep(step > 1 ? step - 1 : 1)}
                className={`px-4 py-2 text-sm text-gray-400 hover:text-white transition-colors ${step === 1 ? 'invisible' : ''}`}
                disabled={isCompleting || isParsingContext}
              >
                ← Back
              </button>
              <button
                onClick={handleNext}
                disabled={isCompleting || isParsingContext || !canProceed}
                className="px-6 py-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white rounded-xl font-medium text-sm transition-all shadow-lg shadow-indigo-500/25 disabled:opacity-60 flex items-center gap-2"
              >
                {isCompleting ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Saving...
                  </>
                ) : isParsingContext ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                    Thinking...
                  </>
                ) : step === 3 ? (
                  'Start Using NEXUS →'
                ) : (
                  'Next →'
                )}
              </button>
            </div>
          )}
        </div>

        {/* Skip link */}
        {step < 4 && (
          <p className="text-center mt-4 text-xs text-gray-600">
            <button
              onClick={() => navigate('/dashboard')}
              className="hover:text-gray-400 transition-colors underline underline-offset-2"
            >
              Skip setup for now
            </button>
          </p>
        )}
      </div>
    </div>
  );
};

export default OnboardingPage;
