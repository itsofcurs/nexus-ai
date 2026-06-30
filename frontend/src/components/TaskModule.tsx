import React, { useEffect, useState } from 'react';
import { Sparkles, Loader2, CheckCircle2, Clock } from 'lucide-react';
import { useTaskStore } from '../store/taskStore';
import { useAuth } from '../hooks/useAuth';
import { useToast } from './ToastProvider';
import type { Task } from '../types';

export const TaskModule: React.FC = () => {
  const [input, setInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const { tasks, subscribeToTasks, addTask, updateTask, loading } = useTaskStore();
  const { user } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToTasks(user.uid);
    return () => unsub();
  }, [user, subscribeToTasks]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !user) return;

    setIsAnalyzing(true);
    try {
      // Call backend AI endpoint
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/ai/analyze-task`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          rawInput: input,
          existingTasksCount: tasks.length
        })
      });

      if (!response.ok) throw new Error('Failed to analyze task');

      const analysis = await response.json();
      
      const newTask: Task = {
        ...analysis,
        id: crypto.randomUUID(),
        userId: user.uid,
        rawInput: input,
        status: 'todo',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      await addTask(newTask);
      setInput('');
    } catch (error) {
      console.error("Error creating task:", error);
      showToast('Failed to analyze task. Please try again.', 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getPriorityColor = (urgency: number, importance: number) => {
    const score = urgency + importance;
    if (score >= 16) return 'text-red-400 border-red-400/20 bg-red-400/10';
    if (score >= 12) return 'text-orange-400 border-orange-400/20 bg-orange-400/10';
    return 'text-blue-400 border-blue-400/20 bg-blue-400/10';
  };

  return (
    <div className="space-y-6">
      {/* Task Input Area */}
      <div className="glass p-4 rounded-xl border border-white/10 shadow-lg relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>
        <form onSubmit={handleSubmit} className="flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Dump a task here... (e.g., 'Need to prep slide deck for Friday's sync')"
            className="flex-1 bg-[#0F0F1A] border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
            disabled={isAnalyzing}
          />
          <button
            type="submit"
            disabled={!input.trim() || isAnalyzing}
            className="px-6 py-3 bg-[#6366F1] hover:bg-[#8B5CF6] text-white rounded-lg font-medium transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isAnalyzing ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Analyzing...</>
            ) : (
              <><Sparkles className="w-5 h-5" /> Add Task</>
            )}
          </button>
        </form>
      </div>

      {/* Task List */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold flex items-center gap-2">
          Your Tasks <span className="text-sm font-normal text-gray-400 bg-white/5 px-2 py-1 rounded-full">{tasks.length}</span>
        </h2>

        {loading ? (
          <div className="flex justify-center p-8 text-gray-400">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
        ) : tasks.length === 0 ? (
          <div className="text-center p-12 border border-dashed border-white/10 rounded-xl text-gray-500">
            No tasks yet. Dump something in the input above to see the AI magic!
          </div>
        ) : (
          <div className="grid gap-4">
            {tasks.map(task => (
              <div key={task.id} className="glass p-5 rounded-xl border border-white/10 flex gap-4 hover:border-indigo-500/50 hover:shadow-[0_0_15px_rgba(99,102,241,0.15)] transition-all duration-300 group">
                <button 
                  onClick={() => updateTask(task.id, { status: task.status === 'done' ? 'todo' : 'done' })}
                  className={`mt-1 flex-shrink-0 w-6 h-6 rounded-full border flex items-center justify-center transition-colors
                    ${task.status === 'done' ? 'bg-[#10B981] border-[#10B981]' : 'border-gray-500 hover:border-[#6366F1]'}`}
                >
                  {task.status === 'done' && <CheckCircle2 className="w-4 h-4 text-[#0F0F1A]" />}
                </button>
                
                <div className="flex-1 space-y-2">
                  <div className="flex justify-between items-start">
                    <h3 className={`font-medium text-lg ${task.status === 'done' ? 'text-gray-500 line-through' : 'text-white'}`}>
                      {task.title}
                    </h3>
                    <span className={`text-xs px-2 py-1 rounded-full border ${getPriorityColor(task.urgency, task.importance)}`}>
                      U:{task.urgency} I:{task.importance}
                    </span>
                  </div>
                  
                  <div className="flex gap-4 text-sm text-gray-400">
                    <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> {task.estimatedHours}h</span>
                    <span className="capitalize text-[#8B5CF6]">• {task.category}</span>
                    <span className="capitalize">• {task.cognitiveLoad} load</span>
                  </div>

                  {task.reasoning && (
                    <p className="text-sm text-gray-500 bg-black/20 p-3 rounded-lg border border-white/5 italic">
                      <span className="text-[#6366F1] font-semibold not-italic">AI says:</span> {task.reasoning}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
