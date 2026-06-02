import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Brain, Map, Zap, Sword, ArrowRight, Flame, Star, TrendingUp } from 'lucide-react';
import Layout from '../components/Layout';
import api from '../lib/api';
import useStore from '../store/useStore';

function StatCard({ label, value, icon: Icon, color, link }) {
  const content = (
    <motion.div
      whileHover={{ scale: 1.02 }}
      className="card flex items-center gap-4 cursor-pointer group"
    >
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
        <Icon size={22} />
      </div>
      <div>
        <p className="text-2xl font-bold text-white">{value}</p>
        <p className="text-sm text-gray-400">{label}</p>
      </div>
      <ArrowRight size={16} className="ml-auto text-gray-600 group-hover:text-gray-400 transition-colors" />
    </motion.div>
  );

  return link ? <Link to={link}>{content}</Link> : content;
}

function MasteryBar({ mastered, proficient, learning, total }) {
  const pct = (n) => total > 0 ? `${(n / total * 100).toFixed(0)}%` : '0%';
  return (
    <div className="card">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-white">Knowledge Overview</h3>
        <span className="text-xs text-gray-400">{total} concepts tracked</span>
      </div>
      <div className="flex h-3 rounded-full overflow-hidden gap-0.5">
        <div className="bg-emerald-500 rounded-l-full transition-all" style={{ width: pct(mastered) }} title={`Mastered: ${mastered}`} />
        <div className="bg-blue-500 transition-all" style={{ width: pct(proficient) }} title={`Proficient: ${proficient}`} />
        <div className="bg-yellow-500 transition-all" style={{ width: pct(learning) }} title={`Learning: ${learning}`} />
        <div className="bg-gray-700 flex-1 rounded-r-full" title="Not started" />
      </div>
      <div className="flex items-center gap-4 mt-2.5">
        {[
          { label: 'Mastered', count: mastered, color: 'bg-emerald-500' },
          { label: 'Proficient', count: proficient, color: 'bg-blue-500' },
          { label: 'Learning', count: learning, color: 'bg-yellow-500' },
        ].map(item => (
          <div key={item.label} className="flex items-center gap-1.5">
            <div className={`w-2 h-2 rounded-full ${item.color}`} />
            <span className="text-xs text-gray-400">{item.label}: <span className="text-white font-medium">{item.count}</span></span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user, setDashboard, dashboard, setDueCount } = useStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [dashRes, dueRes] = await Promise.all([
          api.get('/progress/dashboard'),
          api.get('/spaced-rep/due/count'),
        ]);
        setDashboard(dashRes.data);
        setDueCount(dueRes.data.count);
      } catch (err) {
        console.error('Dashboard load error:', err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-full">
          <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  const data = dashboard;
  const knowledge = data?.knowledge || {};
  const dueCount = data?.dueReviews || 0;

  return (
    <Layout>
      <div className="p-6 space-y-6 max-w-5xl">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Hey, {user?.name?.split(' ')[0]} 👋
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              {user?.diagnosticCompleted
                ? 'Your learning path is active. Keep going.'
                : 'Start with the diagnostic to map your knowledge DNA.'}
            </p>
          </div>
          <div className="flex items-center gap-3 bg-gray-800/50 rounded-xl px-4 py-2 border border-gray-700">
            <Flame size={18} className="text-orange-400" />
            <div>
              <p className="text-lg font-bold text-white leading-none">{user?.streak || 0}</p>
              <p className="text-xs text-gray-400">day streak</p>
            </div>
          </div>
        </div>

        {/* CTA if no diagnostic */}
        {!user?.diagnosticCompleted && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="card border-brand-500/40 bg-brand-500/5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-white flex items-center gap-2">
                  <Brain size={18} className="text-brand-400" />
                  Map your Knowledge DNA
                </h3>
                <p className="text-sm text-gray-400 mt-1">
                  20-minute adaptive diagnostic — finds your exact gaps, not just broad topics.
                </p>
              </div>
              <Link to="/diagnostic" className="btn-primary whitespace-nowrap">
                Start Diagnostic
              </Link>
            </div>
          </motion.div>
        )}

        {/* Stats grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="XP Earned" value={user?.xp || 0} icon={Star} color="bg-yellow-500/20 text-yellow-400" />
          <StatCard label="Level" value={user?.level || 1} icon={TrendingUp} color="bg-brand-500/20 text-brand-400" />
          <StatCard label="Due Reviews" value={dueCount} icon={Zap} color="bg-red-500/20 text-red-400" link="/review" />
          <StatCard label="Mastered" value={knowledge.mastered || 0} icon={Brain} color="bg-emerald-500/20 text-emerald-400" link="/knowledge-map" />
        </div>

        {/* Knowledge bar */}
        {knowledge.total > 0 && (
          <MasteryBar
            mastered={knowledge.mastered || 0}
            proficient={knowledge.proficient || 0}
            learning={knowledge.learning || 0}
            total={knowledge.total || 0}
          />
        )}

        {/* Quick actions */}
        <div>
          <h2 className="text-lg font-semibold text-white mb-3">Quick Actions</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { to: '/roadmap', icon: Map, label: 'My Roadmap', color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20' },
              { to: '/socratic', icon: Brain, label: 'AI Tutor', color: 'text-purple-400', bg: 'bg-purple-500/10 border-purple-500/20' },
              { to: '/review', icon: Zap, label: 'Daily Review', color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/20' },
              { to: '/battle', icon: Sword, label: 'Battle Room', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' },
            ].map(item => (
              <Link key={item.to} to={item.to}>
                <motion.div
                  whileHover={{ scale: 1.03 }}
                  className={`card border ${item.bg} flex flex-col items-center gap-2 py-5 cursor-pointer`}
                >
                  <item.icon size={22} className={item.color} />
                  <span className="text-sm font-medium text-white">{item.label}</span>
                </motion.div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
