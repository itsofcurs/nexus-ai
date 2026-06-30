import React, { useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useNavigate, useLocation } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import OnboardingPage from './pages/OnboardingPage';
import SchedulePage from './pages/SchedulePage';
import GoalsPage from './pages/GoalsPage';
import HabitsPage from './pages/HabitsPage';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Sidebar } from './components/Sidebar';
import { ToastProvider } from './components/ToastProvider';
import NEXUSAssistant from './components/NEXUSAssistant';
import { useAssistantStore } from './store/assistantStore';
import { useTaskStore } from './store/taskStore';
import { useAuthStore } from './store/authStore';
import { db } from './services/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

// ─── Proactive behaviors & keyboard shortcut live here ─────────
const AppBehaviors: React.FC = () => {
  const { tasks } = useTaskStore();
  const { user } = useAuthStore();
  const { isOpen, openAssistant, closeAssistant, addProactiveMessage } = useAssistantStore();
  const notifiedTasksRef = useRef<Set<string>>(new Set());

  // Keyboard shortcut: Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) closeAssistant();
        else openAssistant();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, openAssistant, closeAssistant]);

  // Welcome back message (> 2 hours away)
  useEffect(() => {
    if (!user) return;
    const lastActive = localStorage.getItem('nexus-last-active');
    const now = Date.now();
    if (lastActive) {
      const elapsed = now - parseInt(lastActive, 10);
      if (elapsed > 2 * 60 * 60 * 1000 && tasks.length > 0) {
        const topTask = [...tasks]
          .filter(t => t.status !== 'done')
          .sort((a, b) => (b.urgency + b.importance) - (a.urgency + a.importance))[0];
        if (topTask) {
          setTimeout(() => {
            addProactiveMessage(
              `Welcome back! 👋 While you were away, "${topTask.title}" moved to the top of your priority list. Want a quick plan to get back on track?`,
              [
                { label: 'Plan my day', action: 'PLAN' },
                { label: 'Show risks', action: 'RISKS' },
              ]
            );
          }, 2000);
        }
      }
    }
    localStorage.setItem('nexus-last-active', now.toString());
    const interval = setInterval(() => {
      localStorage.setItem('nexus-last-active', Date.now().toString());
    }, 60 * 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Overdue task detector — runs every 3 minutes
  useEffect(() => {
    const check = () => {
      const now = new Date();
      tasks.forEach(task => {
        const deadline = (task as any).deadline;
        if (
          task.status !== 'done' &&
          deadline &&
          new Date(deadline) < now &&
          !notifiedTasksRef.current.has(task.id)
        ) {
          notifiedTasksRef.current.add(task.id);
          addProactiveMessage(
            `⚠️ "${task.title}" just became overdue. Want me to help you reschedule it or break it into a quick 20-minute version?`,
            [
              { label: 'Reschedule', action: 'RESCHEDULE' },
              { label: 'Break it down', action: 'BREAKDOWN' },
              { label: 'Mark done', action: 'COMPLETE' },
            ]
          );
        }
      });
    };
    check();
    const interval = setInterval(check, 3 * 60 * 1000);
    return () => clearInterval(interval);
  }, [tasks, addProactiveMessage]);

  return null;
};

// ─── New user onboarding check ─────────────────────────────────
const AuthWatcher: React.FC = () => {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const checkedRef = useRef<string | null>(null);

  useEffect(() => {
    // Don't run if no user, already on /onboarding, or already checked this uid
    if (!user || location.pathname === '/onboarding' || checkedRef.current === user.uid) return;

    const checkOnboarding = async () => {
      checkedRef.current = user.uid; // mark as checked immediately to prevent re-runs
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (!userDoc.exists()) {
          // Brand new user — create profile and send to onboarding
          await setDoc(doc(db, 'users', user.uid), {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            photoURL: user.photoURL,
            createdAt: Date.now(),
            onboardingComplete: false,
          });
          navigate('/onboarding', { replace: true });
        } else if (userDoc.data()?.onboardingComplete === false) {
          navigate('/onboarding', { replace: true });
        }
        // If onboardingComplete === true: do nothing, let existing routing handle it
      } catch (err) {
        console.error('Error checking onboarding status:', err);
      }
    };
    checkOnboarding();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]); // only re-run when the user uid actually changes

  return null;
};

// ─── App layout: sidebar + content + floating assistant ─────────
const AppLayout: React.FC = () => (
  <div className="flex min-h-screen dashboard-bg overflow-hidden relative">
    <div className="dashboard-mesh-blob" />
    <Sidebar />
    <main className="flex-1 md:ml-[240px] min-h-screen overflow-y-auto z-10 relative">
      <div className="page-enter min-h-full">
        <Outlet />
      </div>
    </main>
    {/* NEXUSAssistant floats above all page content */}
    <NEXUSAssistant />
    <AppBehaviors />
  </div>
);

const App: React.FC = () => {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AuthWatcher />
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              {/* /chat redirects to dashboard — assistant replaces it */}
              <Route path="/chat" element={<Navigate to="/dashboard" replace />} />
              <Route path="/schedule" element={<SchedulePage />} />
              <Route path="/goals" element={<GoalsPage />} />
              <Route path="/habits" element={<HabitsPage />} />
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
};

export default App;
