import { create } from 'zustand';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  hasActions?: boolean;
  actions?: { label: string; action: string }[];
}

interface AssistantStore {
  isOpen: boolean;
  isMinimized: boolean;
  messages: AssistantMessage[];
  isThinking: boolean;
  hasNotification: boolean;
  notificationPreview: string | null;
  position: { x: number; y: number } | null; // null = default bottom-right
  greetingCacheKey: string | null;

  // Actions
  openAssistant: () => void;
  closeAssistant: () => void;
  minimizeAssistant: () => void;
  toggleAssistant: () => void;
  setThinking: (val: boolean) => void;
  addMessage: (msg: Omit<AssistantMessage, 'id' | 'timestamp'>) => void;
  addProactiveMessage: (content: string, actions?: { label: string; action: string }[]) => void;
  clearNotification: () => void;
  setPosition: (pos: { x: number; y: number } | null) => void;
  clearMessages: () => void;
  setGreetingCacheKey: (key: string) => void;
}

export const useAssistantStore = create<AssistantStore>((set, get) => ({
  isOpen: false,
  isMinimized: false,
  messages: [],
  isThinking: false,
  hasNotification: false,
  notificationPreview: null,
  position: null,
  greetingCacheKey: null,

  openAssistant: () =>
    set({ isOpen: true, isMinimized: false, hasNotification: false, notificationPreview: null }),

  closeAssistant: () => set({ isOpen: false, isMinimized: false }),

  minimizeAssistant: () => set({ isOpen: false, isMinimized: true }),

  toggleAssistant: () => {
    const { isOpen } = get();
    if (isOpen) {
      set({ isOpen: false });
    } else {
      set({ isOpen: true, isMinimized: false, hasNotification: false, notificationPreview: null });
    }
  },

  setThinking: (val) => set({ isThinking: val }),

  addMessage: (msg) =>
    set((state) => ({
      messages: [
        ...state.messages,
        { ...msg, id: `${Date.now()}-${Math.random()}`, timestamp: new Date() },
      ],
    })),

  addProactiveMessage: (content, actions) =>
    set((state) => ({
      hasNotification: true,
      notificationPreview: content.slice(0, 60),
      messages: [
        ...state.messages,
        {
          id: `proactive-${Date.now()}`,
          role: 'assistant' as const,
          content,
          timestamp: new Date(),
          hasActions: !!actions?.length,
          actions: actions || [],
        },
      ],
    })),

  clearNotification: () => set({ hasNotification: false, notificationPreview: null }),

  setPosition: (pos) => set({ position: pos }),

  clearMessages: () => set({ messages: [] }),

  setGreetingCacheKey: (key) => set({ greetingCacheKey: key }),
}));
