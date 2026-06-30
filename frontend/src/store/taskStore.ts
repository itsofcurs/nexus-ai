import { create } from 'zustand';
import type { Task } from '../types';
import { dbService } from '../services/db.service';

interface TaskState {
  tasks: Task[];
  loading: boolean;
  error: string | null;
  subscribeToTasks: (userId: string) => () => void;
  addTask: (task: Task) => Promise<void>;
  updateTask: (id: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  setTasks: (tasks: Task[]) => void;
}

export const useTaskStore = create<TaskState>((set) => ({
  tasks: [],
  loading: true,
  error: null,

  setTasks: (tasks) => set({ tasks, loading: false }),

  // Returns an unsubscribe function to call on cleanup
  subscribeToTasks: (userId: string) => {
    set({ loading: true });
    const unsubscribe = dbService.subscribeToTasks(userId, (tasks) => {
      set({ tasks, loading: false, error: null });
    });
    return unsubscribe;
  },

  addTask: async (task: Task) => {
    try {
      await dbService.createTask(task);
      // onSnapshot will auto-update the tasks list — no manual set needed
    } catch (error: any) {
      set({ error: error.message });
      throw error;
    }
  },

  updateTask: async (id: string, updates: Partial<Task>) => {
    try {
      await dbService.updateTask(id, updates);
      // onSnapshot will auto-update
    } catch (error: any) {
      set({ error: error.message });
      throw error;
    }
  },

  deleteTask: async (id: string) => {
    try {
      await dbService.deleteTask(id);
      // onSnapshot will auto-update
    } catch (error: any) {
      set({ error: error.message });
      throw error;
    }
  }
}));
