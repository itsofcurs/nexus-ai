import React, { useState, useRef, useEffect } from 'react';
import { Send, User, Sparkles, AlertTriangle, Calendar, Activity, Scissors } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTaskStore } from '../store/taskStore';
import { VoiceFAB } from '../components/voice/VoiceFAB';

interface Message {
  id: string;
  role: 'user' | 'ai';
  content: string;
  timestamp: number;
}

const CHIP_PROMPTS: Record<string, (tasks: any[]) => string> = {
  'Plan my day': (tasks) =>
    `Plan my day. Here are ALL my current tasks: ${JSON.stringify(tasks.map(t => ({ title: t.title, urgency: t.urgency, importance: t.importance, estimatedHours: t.estimatedHours, status: t.status })))}. 
Create a specific time-blocked schedule for today. Order tasks by urgency and importance. Assign realistic time slots. Be specific — use actual task names.`,

  'What is at risk?': (tasks) =>
    `Analyze risk for ALL my tasks: ${JSON.stringify(tasks.map(t => ({ title: t.title, urgency: t.urgency, importance: t.importance, cognitiveLoad: t.cognitiveLoad, status: t.status })))}. 
Identify which tasks are at risk. Explain WHY each is at risk. Suggest one specific action for each risk.`,

  'I feel overwhelmed': (tasks) =>
    `I feel overwhelmed. My current tasks are: ${JSON.stringify(tasks.map(t => ({ title: t.title, urgency: t.urgency, importance: t.importance, estimatedHours: t.estimatedHours })))}. 
Do NOT give generic advice. Identify the ONE task I must focus on RIGHT NOW. Tell me exactly 2 tasks I should defer to tomorrow. Give me a specific 3-step action plan for the next 2 hours.`,

  'Break down biggest task': (tasks) =>
    `Find the most complex task in this list: ${JSON.stringify(tasks.map(t => ({ title: t.title, urgency: t.urgency, importance: t.importance, cognitiveLoad: t.cognitiveLoad })))}. 
Break it into specific 25-30 minute subtasks. Give me the subtasks as a numbered list with time estimates.`,
};

const QUICK_CHIPS = [
  { label: 'Plan my day',           icon: Calendar },
  { label: 'What is at risk?',      icon: AlertTriangle },
  { label: 'I feel overwhelmed',    icon: Activity },
  { label: 'Break down biggest task', icon: Scissors },
];

const AIChatPage: React.FC = () => {
  const { user } = useAuth();
  const { tasks, subscribeToTasks } = useTaskStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Subscribe to real-time tasks for context
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToTasks(user.uid);
    return () => unsub();
  }, [user, subscribeToTasks]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const taskContext = tasks.map(t => ({
    title: t.title,
    status: t.status,
    urgency: t.urgency,
    importance: t.importance,
    estimatedHours: t.estimatedHours,
    cognitiveLoad: t.cognitiveLoad,
    category: t.category,
  }));

  const handleSend = async (e?: React.FormEvent, textOverride?: string) => {
    if (e) e.preventDefault();
    const textToSend = textOverride || input;
    if (!textToSend.trim() || !user) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: textToSend,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.uid,
          message: textToSend,
          history: messages.slice(-10),
          taskContext,  // FIX 2: inject real task data
        })
      });

      if (!response.ok) throw new Error('Chat failed');
      const data = await response.json();

      setMessages(prev => [...prev, {
        id: crypto.randomUUID(),
        role: 'ai',
        content: data.response,
        timestamp: Date.now()
      }]);
    } catch {
      setMessages(prev => [...prev, {
        id: crypto.randomUUID(),
        role: 'ai',
        content: 'I am having trouble connecting to my neural network right now. Please try again in a moment.',
        timestamp: Date.now()
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleChip = (label: string) => {
    const promptFn = CHIP_PROMPTS[label];
    if (promptFn) {
      handleSend(undefined, promptFn(tasks));
    } else {
      handleSend(undefined, label);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#0F0F1A]">
      {/* Header */}
      <div className="bg-[#1A1A2E] border-b border-indigo-500/10 px-6 py-4 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
          <div>
            <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent font-bold">NEXUS</span>
            <span className="text-gray-500 text-sm ml-2">Active</span>
          </div>
        </div>
        <span className="text-xs text-gray-500">Context: {taskContext.length} task{taskContext.length !== 1 ? 's' : ''} loaded</span>
      </div>

      {/* Quick Chips */}
      <div className="bg-[#141428] border-b border-white/5 px-6 py-3 flex gap-2 overflow-x-auto no-scrollbar flex-shrink-0">
        {QUICK_CHIPS.map(({ label, icon: Icon }) => (
          <button
            key={label}
            onClick={() => handleChip(label)}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-indigo-300 text-sm whitespace-nowrap hover:bg-indigo-500/20 hover:border-indigo-500/50 hover:text-indigo-200 transition-all"
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6 bg-[#0F0F1A]">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center py-16">
            <Sparkles className="w-16 h-16 text-indigo-500/40 mb-4" />
            <h2 className="text-xl font-semibold text-white mb-2">What can I help with?</h2>
            <p className="text-gray-500 text-sm max-w-sm">
              I know all your tasks, priorities, and deadlines. Ask me anything.
            </p>
          </div>
        )}

        {messages.map(msg => (
          <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${msg.role === 'user' ? 'bg-purple-500/20' : 'bg-indigo-500/20'}`}>
              {msg.role === 'user'
                ? <User className="w-4 h-4 text-purple-400" />
                : <Sparkles className="w-4 h-4 text-indigo-400" />}
            </div>
            <div className={`max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed ${
              msg.role === 'user'
                ? 'bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-tr-sm'
                : 'bg-[#1E1E30] border border-white/5 text-gray-200 rounded-tl-sm'
            }`}>
              <p className="whitespace-pre-wrap">{msg.content}</p>
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="bg-[#1E1E30] border border-white/5 rounded-2xl rounded-tl-sm p-4 flex gap-1.5 items-center">
              {[0, 150, 300].map(delay => (
                <div key={delay} className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce"
                     style={{ animationDelay: `${delay}ms` }} />
              ))}
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="bg-[#1A1A2E] border-t border-white/5 px-6 py-4 flex gap-3 flex-shrink-0">
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
          placeholder="Ask NEXUS anything..."
          className="flex-1 bg-[#0F0F1A] border border-white/8 rounded-2xl px-5 py-3 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:border-indigo-500/50"
        />
        <VoiceFAB onTranscript={(text) => handleSend(undefined, text)} />
        <button
          onClick={() => handleSend()}
          disabled={!input.trim() || isTyping}
          className="w-11 h-11 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 flex items-center justify-center text-white disabled:opacity-40 disabled:cursor-not-allowed hover:from-indigo-400 hover:to-purple-400 transition-all shadow-lg"
        >
          <Send className="w-4 h-4 ml-0.5" />
        </button>
      </div>
    </div>
  );
};

export default AIChatPage;
