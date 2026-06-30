import { db } from './firebase';
import { 
  collection, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  onSnapshot,
  query, 
  where
} from 'firebase/firestore';
import type { Task } from '../types';

export const dbService = {
  async createTask(task: Task) {
    const taskRef = doc(db, 'tasks', task.id);
    await setDoc(taskRef, task);
    return task;
  },

  // Returns an unsubscribe function — call it on cleanup
  subscribeToTasks(userId: string, onUpdate: (tasks: Task[]) => void): () => void {
    const tasksRef = collection(db, 'tasks');
    const q = query(
      tasksRef, 
      where('userId', '==', userId)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const tasks = snapshot.docs.map(d => d.data() as Task);
      tasks.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      onUpdate(tasks);
    });
    return unsubscribe;
  },

  async updateTask(taskId: string, updates: Partial<Task>) {
    const taskRef = doc(db, 'tasks', taskId);
    await updateDoc(taskRef, {
      ...updates,
      updatedAt: Date.now()
    });
  },

  async deleteTask(taskId: string) {
    const taskRef = doc(db, 'tasks', taskId);
    await deleteDoc(taskRef);
  }
};
