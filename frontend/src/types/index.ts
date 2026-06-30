export interface Subtask {
  id: string;
  title: string;
  estimatedMinutes: number;
  completed: boolean;
}

export interface Task {
  id: string;
  userId: string;
  rawInput: string;
  title: string;
  category: 'work' | 'personal' | 'academic' | 'health' | 'creative';
  complexity: number; // 1-10
  estimatedHours: number;
  urgency: number; // 1-10
  importance: number; // 1-10
  cognitiveLoad: 'high' | 'medium' | 'low';
  riskFlags: string[];
  decompositionNeeded: boolean;
  subtasks: Subtask[];
  reasoning: string;
  status: 'todo' | 'in_progress' | 'done';
  createdAt: number;
  updatedAt: number;
}
