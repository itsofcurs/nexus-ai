import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Bot, X, Minus, Home, Mic, MicOff, Calendar, AlertTriangle,
  Activity, Scissors, Flame, Loader2, Copy, Check, SendHorizontal
} from 'lucide-react';
import { useAssistantStore } from '../store/assistantStore';
import { useTaskStore } from '../store/taskStore';
import { useAuth } from '../hooks/useAuth';
import { useToast } from './ToastProvider';
import { useLocation } from 'react-router-dom';
import { db } from '../services/firebase';
import { collection, addDoc } from 'firebase/firestore';
import type { Task } from '../types';

// ─── Helpers ──────────────────────────────────────────────────
const formatTasksForContext = (tasks: Task[]): string => {
  const active = tasks.filter(t => t.status !== 'done');
  if (!active.length) return 'No active tasks currently.';
  return active
    .sort((a, b) => (b.urgency + b.importance) - (a.urgency + a.importance))
    .map(t => `- "${t.title}" (Urgency:${t.urgency}/10, Importance:${t.importance}/10, ~${t.estimatedHours}h, Category:${t.category}, Load:${t.cognitiveLoad})`)
    .join('\n');
};

const CHIP_PROMPTS: Record<string, (tasks: Task[], name: string) => string> = {
  'Plan Day': (tasks, name) =>
    `Plan ${name}'s day as their executive assistant. Current time: ${new Date().toLocaleTimeString()}.\n\nActive tasks:\n${formatTasksForContext(tasks)}\n\nCreate a specific time-blocked schedule for today. Put cognitively demanding tasks in the morning. Use the actual task names. Format as bullet points with time ranges. Be specific and actionable.`,

  'Risks?': (tasks, name) =>
    `Analyze deadline and priority risks for ${name}.\n\nCurrent tasks:\n${formatTasksForContext(tasks)}\n\nIdentify the top 2-3 tasks most at risk. For each: state the specific risk and give ONE concrete action to take in the next hour. Use actual task names. Be direct.`,

  'Overwhelmed': (tasks, name) =>
    `${name} feels overwhelmed right now.\n\nCurrent tasks:\n${formatTasksForContext(tasks)}\n\nDo NOT give generic advice. Provide:\n1. The ONE task to start RIGHT NOW (name it explicitly)\n2. Two tasks to defer to tomorrow — by name\n3. One task to drop or delegate entirely — by name\nBe decisive. Be specific.`,

  'Break it down': (tasks, name) =>
    `From ${name}'s task list:\n${formatTasksForContext(tasks)}\n\nPick the single most complex or overwhelming task. Break it into 4-5 concrete subtasks, each taking 20-30 minutes. Number them. Start with the easiest to build momentum. State what "done" looks like for each.`,

  'Motivate me': (tasks, name) =>
    `${name} needs genuine motivation — NOT generic quotes.\n\nTheir tasks:\n${formatTasksForContext(tasks)}\n\nFind one genuinely impressive or notable thing about their current workload or a specific task. Acknowledge it specifically. Then give them one concrete 30-minute challenge tied to their actual work. Be real, not hollow.`,
};

// ─── Simple Markdown Renderer ─────────────────────────────────
const MarkdownText: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        if (/^\d+\.\s/.test(line)) {
          // numbered list item
          const text = line.replace(/^\d+\.\s/, '');
          return (
            <div key={i} className="flex gap-2">
              <span className="text-indigo-400 font-semibold flex-shrink-0 text-xs mt-0.5">
                {line.match(/^\d+/)?.[0]}.
              </span>
              <span className="text-sm text-gray-200 leading-relaxed"
                dangerouslySetInnerHTML={{
                  __html: text.replace(/\*\*(.+?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>')
                }}
              />
            </div>
          );
        }
        if (/^[-•]\s/.test(line)) {
          const text = line.replace(/^[-•]\s/, '');
          return (
            <div key={i} className="flex gap-2">
              <span className="text-indigo-500 mt-1.5 flex-shrink-0">•</span>
              <span className="text-sm text-gray-200 leading-relaxed"
                dangerouslySetInnerHTML={{
                  __html: text.replace(/\*\*(.+?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>')
                }}
              />
            </div>
          );
        }
        if (!line.trim()) return <div key={i} className="h-1" />;
        return (
          <p key={i} className="text-sm text-gray-200 leading-relaxed"
            dangerouslySetInnerHTML={{
              __html: line.replace(/\*\*(.+?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>')
            }}
          />
        );
      })}
    </div>
  );
};

// ─── Main Component ────────────────────────────────────────────
const NEXUSAssistant: React.FC = () => {
  const {
    isOpen, isMinimized, messages, isThinking, hasNotification, notificationPreview,
    openAssistant, closeAssistant, minimizeAssistant,
    setThinking, addMessage, clearNotification, setPosition, setGreetingCacheKey,
  } = useAssistantStore();

  const { tasks } = useTaskStore();
  const { user } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();

  const [inputValue, setInputValue] = useState('');
  const [showTooltip, setShowTooltip] = useState(false);
  const [panelPos, setPanelPos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [greetingGenerated, setGreetingGenerated] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ startX: 0, startY: 0, startPanelX: 0, startPanelY: 0 });
  const recognitionRef = useRef<any>(null);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─── Auto-scroll to bottom ──────────────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  // ─── Preview strip auto-hide ────────────────────────────────
  useEffect(() => {
    if (isMinimized && hasNotification) {
      setPreviewVisible(true);
      previewTimerRef.current = setTimeout(() => setPreviewVisible(false), 5000);
    } else {
      setPreviewVisible(false);
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
    }
    return () => { if (previewTimerRef.current) clearTimeout(previewTimerRef.current); };
  }, [isMinimized, hasNotification]);

  // ─── Generate greeting when panel opens ─────────────────────
  useEffect(() => {
    if (!isOpen || messages.length > 0 || greetingGenerated || !user || tasks.length === 0) return;

    const todayKey = `nexus-greeting-${new Date().toDateString()}`;
    const cached = sessionStorage.getItem(todayKey);

    if (cached) {
      addMessage({ role: 'assistant', content: cached });
      setGreetingCacheKey(todayKey);
      setGreetingGenerated(true);
      return;
    }

    const generateGreeting = async () => {
      const activeTasks = tasks.filter(t => t.status !== 'done');
      const p1Count = activeTasks.filter(t => t.urgency >= 8 && t.importance >= 8).length;
      const firstName = user?.displayName?.split(' ')[0] || 'there';
      const topTask = activeTasks.sort((a, b) => (b.urgency + b.importance) - (a.urgency + a.importance))[0];

      const prompt = `Greet ${firstName} as NEXUS, their AI executive assistant. They have ${activeTasks.length} active tasks, ${p1Count} are critical priority. ${topTask ? `Their most urgent task is: "${topTask.title}" (Urgency: ${topTask.urgency}/10, Importance: ${topTask.importance}/10).` : 'No critical tasks currently.'} Write a 1-2 sentence greeting. Be specific and direct. Mention what they should focus on first. Do not be overly cheerful.`;

      setThinking(true);
      try {
        const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/ai/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: prompt,
            history: [],
            taskContext: formatTasksForContext(tasks),
            currentPage: location.pathname,
          }),
        });
        const data = await res.json();
        const greeting = data.response || `Hello ${firstName}! You have ${activeTasks.length} tasks. Let's focus on what matters most today.`;
        sessionStorage.setItem(todayKey, greeting);
        addMessage({ role: 'assistant', content: greeting });
        setGreetingCacheKey(todayKey);
      } catch {
        addMessage({ role: 'assistant', content: `Hey ${firstName}! You have ${tasks.filter(t => t.status !== 'done').length} active tasks. Ask me anything to get started.` });
      } finally {
        setThinking(false);
        setGreetingGenerated(true);
      }
    };

    generateGreeting();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Reset greeting flag when messages are cleared
  useEffect(() => {
    if (messages.length === 0) setGreetingGenerated(false);
  }, [messages.length]);

  // ─── Drag logic ─────────────────────────────────────────────
  const handleDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    const rect = panelRef.current?.getBoundingClientRect();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startPanelX: rect?.left ?? window.innerWidth - 406,
      startPanelY: rect?.top ?? window.innerHeight - 640,
    };
  }, []);

  useEffect(() => {
    if (!isDragging) return;
    const handleMove = (e: MouseEvent) => {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      const newX = Math.max(0, Math.min(window.innerWidth - 380, dragRef.current.startPanelX + dx));
      const newY = Math.max(0, Math.min(window.innerHeight - 540, dragRef.current.startPanelY + dy));
      setPanelPos({ x: newX, y: newY });
    };
    const handleUp = () => setIsDragging(false);
    document.addEventListener('mousemove', handleMove);
    document.addEventListener('mouseup', handleUp);
    return () => {
      document.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseup', handleUp);
    };
  }, [isDragging]);

  // ─── Send message to Gemini (with function calling) ────────────
  const sendToGemini = useCallback(async (text: string) => {
    if (!text.trim() || isThinking) return;
    addMessage({ role: 'user', content: text });
    setInputValue('');
    setThinking(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: messages.slice(-8).map(m => ({ role: m.role, content: m.content })),
          taskContext: formatTasksForContext(tasks),
          currentPage: location.pathname,
          currentTime: new Date().toISOString(),
        }),
      });
      const data = await res.json();

      // ── Function call: Gemini decided to create a task ────────
      if (data.type === 'function_call' && data.functionName === 'create_task' && user) {
        const args = data.functionArgs as {
          title: string; category: string; urgency: number;
          importance: number; estimatedHours: number;
          cognitiveLoad: string; reasoning?: string;
        };

        // Write to Firestore — this is the REAL task creation
        await addDoc(collection(db, 'tasks'), {
          title: args.title,
          category: args.category,
          urgency: args.urgency,
          importance: args.importance,
          estimatedHours: args.estimatedHours,
          cognitiveLoad: args.cognitiveLoad,
          reasoning: args.reasoning || 'Created via NEXUS assistant',
          rawInput: text,
          subtasks: [],
          riskFlags: [],
          decompositionNeeded: false,
          status: 'todo',
          userId: user.uid,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });

        // Confirm with WHAT ACTUALLY HAPPENED — not what Gemini imagined
        const priority = args.urgency + args.importance >= 16 ? 'P1 🔴' :
                         args.urgency + args.importance >= 12 ? 'P2 🟡' : 'P3 🔵';
        addMessage({
          role: 'assistant',
          content: `Done ✓ I've added **"${args.title}"** to your tasks.\n\n- **Category:** ${args.category}\n- **Priority:** ${priority} (U:${args.urgency} I:${args.importance})\n- **Est. time:** ${args.estimatedHours}h\n${args.reasoning ? `- **Why:** ${args.reasoning}` : ''}\n\nIt's now in your Dashboard task list.`,
        });
        showToast(`Task added: ${args.title}`, 'success');

      } else {
        // ── Normal text response ───────────────────────────────
        addMessage({
          role: 'assistant',
          content: data.textResponse || data.response || data.message || 'Something went wrong. Please try again.',
        });
      }
    } catch {
      addMessage({ role: 'assistant', content: 'Connection error. Check your network and try again.' });
    } finally {
      setThinking(false);
    }
  }, [isThinking, messages, tasks, location.pathname, addMessage, setThinking, user, showToast]);

  const handleChip = (chipLabel: string) => {
    const fn = CHIP_PROMPTS[chipLabel];
    const firstName = user?.displayName?.split(' ')[0] || 'User';
    if (fn) sendToGemini(fn(tasks, firstName));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendToGemini(inputValue);
    }
  };

  // ─── Voice input ─────────────────────────────────────────────
  const handleVoiceToggle = () => {
    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      alert('Voice input is not supported in your browser. Try Chrome.');
      return;
    }
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      return;
    }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInputValue(prev => prev ? `${prev} ${transcript}` : transcript);
    };
    recognition.onend = () => setIsRecording(false);
    recognition.onerror = () => setIsRecording(false);
    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
  };

  // ─── Copy message ─────────────────────────────────────────────
  const handleCopy = (id: string, content: string) => {
    navigator.clipboard.writeText(content).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    });
  };

  // ─── Panel position style ─────────────────────────────────────
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const panelStyle: React.CSSProperties = panelPos
    ? { position: 'fixed', left: panelPos.x, top: panelPos.y }
    : isMobile
    ? { position: 'fixed', bottom: '96px', left: '16px', right: '16px' }
    : { position: 'fixed', bottom: '96px', right: '24px' };

  // ─── Button appearance ─────────────────────────────────────────
  const buttonGradient = isThinking
    ? 'bg-gradient-to-br from-purple-500 to-pink-500'
    : 'bg-gradient-to-br from-indigo-500 to-purple-600';

  const pulseClass = isThinking ? 'nexus-pulse-fast' : 'nexus-pulse';

  const chips = [
    { label: 'Plan Day', icon: Calendar },
    { label: 'Risks?', icon: AlertTriangle },
    { label: 'Overwhelmed', icon: Activity },
    { label: 'Break it down', icon: Scissors },
    { label: 'Motivate me', icon: Flame },
  ];

  return (
    <>
      {/* ─── Preview Strip (minimized + notification) ──────────────── */}
      {isMinimized && previewVisible && notificationPreview && (
        <div
          className="fixed bottom-[88px] right-6 z-[9998] preview-enter cursor-pointer"
          onClick={openAssistant}
        >
          <div className="bg-[#1A1A2E] border border-indigo-500/20 rounded-xl px-3 py-2 max-w-[220px] shadow-xl">
            <p className="text-xs text-gray-300 truncate">{notificationPreview}</p>
            <p className="text-xs text-indigo-400 mt-0.5">Tap to open →</p>
          </div>
        </div>
      )}

      {/* ─── Assistant Panel ───────────────────────────────────────── */}
      {isOpen && (
        <div
          ref={panelRef}
          className="assistant-enter z-[9998] flex flex-col overflow-hidden"
          style={{
            ...panelStyle,
            width: isMobile ? undefined : '380px',
            height: isMobile ? '480px' : '540px',
            background: '#1A1A2E',
            border: '1px solid rgba(99,102,241,0.2)',
            borderRadius: '20px',
            boxShadow: '0 25px 60px rgba(0,0,0,0.7), 0 0 0 1px rgba(99,102,241,0.08)',
          }}
        >
          {/* Header / Drag Handle */}
          <div
            className={`h-14 px-4 flex items-center justify-between flex-shrink-0 border-b select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{ background: '#141428', borderColor: 'rgba(255,255,255,0.06)' }}
            onMouseDown={handleDragStart}
          >
            {/* Left: status */}
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full animate-pulse ${isThinking ? 'bg-purple-400' : 'bg-emerald-400'}`}
              />
              <span className="text-sm font-semibold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                NEXUS
              </span>
              <span className="text-xs text-gray-500 ml-1">
                {isThinking ? '· Thinking...' : '· Executive Assistant'}
              </span>
            </div>
            {/* Right: controls */}
            <div className="flex items-center gap-0.5">
              <button
                onMouseDown={e => e.stopPropagation()}
                onClick={minimizeAssistant}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:bg-white/5 hover:text-gray-200 transition-colors"
                title="Minimize"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                onMouseDown={e => e.stopPropagation()}
                onClick={() => { setPanelPos(null); setPosition(null); }}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:bg-white/5 hover:text-gray-200 transition-colors"
                title="Snap to default"
              >
                <Home className="w-3.5 h-3.5" />
              </button>
              <button
                onMouseDown={e => e.stopPropagation()}
                onClick={closeAssistant}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:bg-white/5 hover:text-red-400 transition-colors"
                title="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Quick Action Chips */}
          <div
            className="px-3 py-2.5 flex gap-2 flex-shrink-0 border-b overflow-x-auto"
            style={{ borderColor: 'rgba(255,255,255,0.04)', scrollbarWidth: 'none' }}
          >
            {chips.map(({ label, icon: Icon }) => (
              <button
                key={label}
                onClick={() => handleChip(label)}
                disabled={isThinking}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs text-gray-400 whitespace-nowrap flex-shrink-0 transition-all disabled:opacity-40"
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.07)',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.background = 'rgba(99,102,241,0.12)';
                  (e.currentTarget as HTMLElement).style.borderColor = 'rgba(99,102,241,0.25)';
                  (e.currentTarget as HTMLElement).style.color = '#a5b4fc';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.04)';
                  (e.currentTarget as HTMLElement).style.borderColor = 'rgba(255,255,255,0.07)';
                  (e.currentTarget as HTMLElement).style.color = '';
                }}
              >
                <Icon className="w-3 h-3" />
                {label}
              </button>
            ))}
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 assistant-messages">
            {/* Empty state */}
            {messages.length === 0 && !isThinking && (
              <div className="h-full flex flex-col items-center justify-center gap-2 text-center">
                <Bot className="w-10 h-10 text-indigo-500/25" />
                <p className="text-sm text-gray-500">Ask me anything</p>
                <p className="text-xs text-gray-600">I know all your tasks and deadlines.</p>
              </div>
            )}

            {/* Messages */}
            {messages.map(msg => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'user' ? (
                  <div
                    className="max-w-[85%] px-3.5 py-2.5 rounded-2xl rounded-tr-sm text-sm text-white"
                    style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.8), rgba(147,51,234,0.8))' }}
                  >
                    <p className="leading-relaxed">{msg.content}</p>
                  </div>
                ) : (
                  <div className="max-w-[88%] space-y-2">
                    <div
                      className="relative group px-3.5 py-3 rounded-2xl rounded-tl-sm"
                      style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.06)' }}
                    >
                      <MarkdownText content={msg.content} />
                      {/* Copy button */}
                      <button
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity w-6 h-6 flex items-center justify-center rounded"
                      >
                        {copiedId === msg.id
                          ? <Check className="w-3 h-3 text-emerald-400" />
                          : <Copy className="w-3 h-3 text-gray-600 hover:text-gray-300" />
                        }
                      </button>
                    </div>
                    {/* Action chips for proactive messages */}
                    {msg.hasActions && msg.actions && msg.actions.length > 0 && (
                      <div className="flex gap-2 flex-wrap pl-1">
                        {msg.actions.map(action => (
                          <button
                            key={action.action}
                            onClick={() => sendToGemini(`Help me ${action.label.toLowerCase()} the overdue task mentioned above.`)}
                            className="text-xs px-3 py-1 rounded-full transition-colors"
                            style={{ background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.25)', color: '#a5b4fc' }}
                            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(99,102,241,0.25)'; }}
                            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(99,102,241,0.15)'; }}
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {/* Typing indicator */}
            {isThinking && (
              <div className="flex justify-start">
                <div
                  className="px-4 py-3 rounded-2xl rounded-tl-sm"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.06)' }}
                >
                  <div className="flex gap-1.5 items-center">
                    <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div
            className="h-14 px-3 flex items-center gap-2 flex-shrink-0 border-t"
            style={{ background: '#141428', borderColor: 'rgba(255,255,255,0.05)' }}
          >
            <input
              type="text"
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask NEXUS..."
              className="flex-1 text-sm text-white placeholder-gray-600 outline-none rounded-xl px-3 py-2 transition-colors"
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.07)',
              }}
              onFocus={e => { e.currentTarget.style.borderColor = 'rgba(99,102,241,0.4)'; }}
              onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.07)'; }}
            />
            {/* Voice button */}
            <button
              onClick={handleVoiceToggle}
              className="w-8 h-8 rounded-full flex items-center justify-center transition-all flex-shrink-0"
              style={{
                background: isRecording ? 'rgba(239,68,68,0.2)' : 'rgba(255,255,255,0.04)',
                border: isRecording ? '1px solid rgba(239,68,68,0.4)' : '1px solid rgba(255,255,255,0.07)',
              }}
              title={isRecording ? 'Stop recording' : 'Voice input'}
            >
              {isRecording
                ? <MicOff className="w-4 h-4 text-red-400" />
                : <Mic className="w-4 h-4 text-gray-500" />
              }
            </button>
            {/* Send button */}
            <button
              onClick={() => sendToGemini(inputValue)}
              disabled={!inputValue.trim() || isThinking}
              className="w-8 h-8 rounded-full bg-indigo-500 hover:bg-indigo-400 flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
            >
              <SendHorizontal className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>
      )}

      {/* ─── Floating Trigger Button ───────────────────────────────── */}
      <div className="fixed bottom-6 right-6 z-[9999] flex flex-col items-end gap-2">
        {/* Tooltip */}
        {showTooltip && !isOpen && (
          <div className="mb-1 px-3 py-1.5 rounded-lg text-xs text-white whitespace-nowrap shadow-lg"
            style={{ background: '#1A1A2E', border: '1px solid rgba(99,102,241,0.2)' }}
          >
            Ask NEXUS
            <span className="ml-2 text-gray-500">⌘K</span>
          </div>
        )}

        {/* Button */}
        <div className="relative">
          {/* Notification badge */}
          {hasNotification && !isOpen && (
            <span
              className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 rounded-full z-10 animate-pulse"
              style={{ border: '2px solid #0F0F1A' }}
            />
          )}

          <button
            onClick={() => {
              if (isOpen) closeAssistant();
              else { openAssistant(); clearNotification(); }
            }}
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
            className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 ${buttonGradient} ${isOpen ? '' : pulseClass}`}
            style={{ boxShadow: '0 8px 25px rgba(99,102,241,0.4)' }}
            aria-label="Toggle NEXUS Assistant"
          >
            {isOpen ? (
              <X className="w-6 h-6 text-white transition-transform duration-300 rotate-0" />
            ) : isThinking ? (
              <Loader2 className="w-7 h-7 text-white animate-spin" />
            ) : (
              <Bot className="w-7 h-7 text-white" />
            )}
          </button>
        </div>
      </div>
    </>
  );
};

export default NEXUSAssistant;
