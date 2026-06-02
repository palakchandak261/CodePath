import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard, Map, Brain, BookOpen, Sword,
  Network, Trophy, LogOut, Bell, Zap, Flame
} from 'lucide-react';
import useStore from '../store/useStore';

const NAV_ITEMS = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/knowledge-map', label: 'Knowledge DNA', icon: Network },
  { path: '/diagnostic', label: 'Diagnostic', icon: Brain },
  { path: '/roadmap', label: 'Roadmap', icon: Map },
  { path: '/socratic', label: 'AI Tutor', icon: BookOpen },
  { path: '/review', label: 'Reviews', icon: Zap },
  { path: '/battle', label: 'Battle Rooms', icon: Sword },
  { path: '/leaderboard', label: 'Leaderboard', icon: Trophy },
];

export default function Layout({ children }) {
  const location = useLocation();
  const { user, dueCount, logout } = useStore();

  return (
    <div className="flex h-screen bg-gray-950 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 bg-gray-900 border-r border-gray-800 flex flex-col">
        {/* Logo */}
        <div className="p-5 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center text-lg font-bold">
              CP
            </div>
            <div>
              <p className="font-bold text-white text-sm">CodePath</p>
              <p className="text-xs text-gray-500">Adaptive Learning OS</p>
            </div>
          </div>
        </div>

        {/* User info */}
        {user && (
          <div className="px-4 py-3 border-b border-gray-800">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-white">{user.name}</p>
                <p className="text-xs text-gray-400">Level {user.level} · {user.xp} XP</p>
              </div>
              <div className="flex items-center gap-1 text-orange-400">
                <Flame size={14} />
                <span className="text-xs font-bold">{user.streak}</span>
              </div>
            </div>
            {/* XP progress bar */}
            <div className="mt-2 h-1.5 bg-gray-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-brand-500 rounded-full transition-all"
                style={{ width: `${((user.xp % 100) / 100) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-3 px-2">
          {NAV_ITEMS.map(({ path, label, icon: Icon }) => {
            const isActive = location.pathname.startsWith(path);
            return (
              <Link key={path} to={path}>
                <motion.div
                  whileHover={{ x: 2 }}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg mb-0.5 transition-colors ${
                    isActive
                      ? 'bg-brand-600 text-white'
                      : 'text-gray-400 hover:text-white hover:bg-gray-800'
                  }`}
                >
                  <Icon size={17} />
                  <span className="text-sm font-medium">{label}</span>
                  {path === '/review' && dueCount > 0 && (
                    <span className="ml-auto bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold">
                      {dueCount > 9 ? '9+' : dueCount}
                    </span>
                  )}
                </motion.div>
              </Link>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="p-3 border-t border-gray-800">
          <button
            onClick={logout}
            className="flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-gray-400 hover:text-red-400 hover:bg-gray-800 transition-colors text-sm font-medium"
          >
            <LogOut size={17} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
