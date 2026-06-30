import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Calendar, RefreshCw, Target,
  LogOut, Menu, X, Sparkles, Bot
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useAssistantStore } from '../store/assistantStore';

const NAV_ITEMS = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
  { icon: Calendar, label: 'Schedule', path: '/schedule' },
  { icon: RefreshCw, label: 'Habits', path: '/habits' },
  { icon: Target, label: 'Goals', path: '/goals' },
];

export const Sidebar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { openAssistant, isOpen, closeAssistant } = useAssistantStore();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isActive = (path: string) => {
    const basePath = path.split('#')[0];
    return location.pathname === basePath;
  };

  const handleAskNexus = () => {
    if (isOpen) closeAssistant();
    else openAssistant();
    setMobileOpen(false);
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-6 py-5">
        <div className="flex items-center gap-2">
          <div className="relative w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center">
            <div className="absolute inset-0 bg-indigo-500/30 blur-lg rounded-full"></div>
            <Sparkles className="relative w-4 h-4 text-indigo-400" />
          </div>
          <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent text-xl font-bold tracking-tight">
            NEXUS
          </span>
        </div>
        <div className="mt-4 h-px bg-gradient-to-r from-indigo-500/30 to-transparent" />
      </div>

      {/* Nav Links */}
      <nav className="flex-1 px-2 space-y-1">
        {NAV_ITEMS.map(({ icon: Icon, label, path }) => (
          <button
            key={path}
            onClick={() => {
              navigate(path.split('#')[0]);
              setMobileOpen(false);
            }}
            className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm transition-all cursor-pointer
              ${isActive(path)
                ? 'text-white bg-gradient-to-r from-indigo-500/15 to-transparent border-l-2 border-indigo-400 ml-0'
                : 'text-gray-400 hover:text-white hover:bg-white/5 border-l-2 border-transparent'
              }`}
          >
            <Icon className="w-4 h-4 flex-shrink-0" />
            {label}
          </button>
        ))}
      </nav>

      {/* Bottom Section */}
      <div className="mt-auto">
        {/* Ask NEXUS Button */}
        <div className="px-3 mb-3">
          <button
            onClick={handleAskNexus}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all group relative overflow-hidden
              bg-gradient-to-r from-indigo-500/10 to-purple-500/10
              border hover:from-indigo-500/15 hover:to-purple-500/15
              ${isOpen ? 'border-indigo-500/40' : 'border-indigo-500/15 hover:border-indigo-500/30'}`}
          >
            <div className="absolute inset-0 bg-indigo-500/10 blur-xl rounded-full group-hover:bg-indigo-500/20 transition-all"></div>
            <Bot className="relative w-4 h-4 text-indigo-400 flex-shrink-0" />
            <div className="flex-1 text-left min-w-0">
              <p className="text-sm text-indigo-300 font-medium group-hover:text-indigo-200 leading-none">
                Ask NEXUS
              </p>
              <p className="text-xs text-gray-600 mt-0.5">⌘K to open</p>
            </div>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" />
          </button>
        </div>

        <div className="mx-4 mb-3 px-2 py-1.5">
          <p className="text-xs text-gray-600">◈ Powered by Gemini AI</p>
        </div>
        <div className="mx-4 mb-3 h-px bg-white/5" />

        {user && (
          <div className="px-4 pb-4">
            <div className="flex items-center gap-3 mb-3">
              <img
                src={user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || 'User')}&background=6366f1&color=fff`}
                alt="avatar"
                className="w-8 h-8 rounded-full flex-shrink-0 border border-indigo-500/30"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white font-medium truncate">{user.displayName || 'User'}</p>
                <p className="text-xs text-gray-500 truncate">{user.email}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors text-sm"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex fixed left-0 top-0 h-full w-[240px] flex-col bg-[#1A1A2E] border-r border-indigo-500/15 z-40">
        <SidebarContent />
      </aside>

      {/* Mobile Hamburger */}
      <button
        className="md:hidden fixed top-4 left-4 z-50 w-9 h-9 rounded-lg bg-[#1A1A2E] border border-indigo-500/20 flex items-center justify-center text-gray-400 hover:text-white"
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
      </button>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <>
          <div
            className="md:hidden fixed inset-0 bg-black/60 z-40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="md:hidden fixed left-0 top-0 h-full w-[240px] bg-[#1A1A2E] border-r border-indigo-500/15 z-50 flex flex-col">
            <SidebarContent />
          </aside>
        </>
      )}
    </>
  );
};
