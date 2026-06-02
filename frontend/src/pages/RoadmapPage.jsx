import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Map, CheckCircle, Lock, Circle, Zap, ChevronRight, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../lib/api';

const STATUS_CONFIG = {
  completed: { icon: CheckCircle, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30', label: 'Done' },
  available: { icon: Circle, color: 'text-brand-400', bg: 'bg-brand-500/10 border-brand-500/30', label: 'Up next' },
  in_progress: { icon: Zap, color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/30', label: 'In progress' },
  locked: { icon: Lock, color: 'text-gray-600', bg: 'bg-gray-800 border-gray-700', label: 'Locked' },
};

export default function RoadmapPage() {
  const [roadmap, setRoadmap] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState(null);

  useEffect(() => {
    loadRoadmap();
  }, []);

  const loadRoadmap = async () => {
    try {
      const { data } = await api.get('/roadmap/active');
      setRoadmap(data.roadmap);
    } catch (err) {
      if (err.response?.status !== 404) toast.error('Failed to load roadmap');
    } finally {
      setLoading(false);
    }
  };

  const generateRoadmap = async () => {
    setGenerating(true);
    try {
      const { data } = await api.post('/roadmap/generate', { goal: 'placement', durationWeeks: 10 });
      setRoadmap(data.roadmap);
      toast.success('Roadmap generated!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to generate roadmap');
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return <Layout><div className="flex items-center justify-center h-full"><div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" /></div></Layout>;
  }

  if (!roadmap) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-full p-6">
          <div className="card max-w-md w-full text-center">
            <Map size={40} className="text-gray-600 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">No Active Roadmap</h2>
            <p className="text-gray-400 text-sm mb-5">
              Complete the diagnostic first to get a personalized roadmap.
            </p>
            <button onClick={generateRoadmap} disabled={generating} className="btn-primary justify-center py-2.5 w-full">
              {generating ? 'Generating...' : 'Generate Roadmap'}
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  // Group by week
  const weeks = {};
  for (const node of roadmap.nodes) {
    if (!weeks[node.week]) weeks[node.week] = [];
    weeks[node.week].push(node);
  }

  const activeWeeks = Object.keys(weeks).map(Number).sort((a, b) => a - b);
  const currentWeek = selectedWeek || activeWeeks[0];

  return (
    <Layout>
      <div className="p-6 max-w-5xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Your Learning Roadmap</h1>
            <p className="text-gray-400 text-sm mt-1">
              {roadmap.completedConcepts}/{roadmap.totalConcepts} concepts · {roadmap.progressPercent}% complete
            </p>
          </div>
          <button onClick={generateRoadmap} disabled={generating} className="btn-secondary text-sm">
            <RefreshCw size={14} className={generating ? 'animate-spin' : ''} />
            Regenerate
          </button>
        </div>

        {/* Progress bar */}
        <div className="card mb-6">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-gray-400">Overall Progress</span>
            <span className="text-white font-medium">{roadmap.progressPercent}%</span>
          </div>
          <div className="h-3 bg-gray-800 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-brand-500 to-brand-400 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${roadmap.progressPercent}%` }}
              transition={{ duration: 0.8 }}
            />
          </div>
        </div>

        <div className="grid grid-cols-4 gap-5">
          {/* Week selector */}
          <div className="col-span-1">
            <h3 className="text-sm font-medium text-gray-400 mb-3">Weeks</h3>
            <div className="space-y-1.5">
              {activeWeeks.map(week => {
                const weekNodes = weeks[week] || [];
                const done = weekNodes.filter(n => n.status === 'completed').length;
                const isActive = week === currentWeek;
                return (
                  <button
                    key={week}
                    onClick={() => setSelectedWeek(week)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors ${
                      isActive ? 'bg-brand-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                    }`}
                  >
                    <div className="text-xs font-semibold">Week {week}</div>
                    <div className="text-xs opacity-70">{done}/{weekNodes.length} done</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Concept list */}
          <div className="col-span-3">
            <h3 className="text-sm font-medium text-gray-400 mb-3">Week {currentWeek} Concepts</h3>
            <div className="space-y-2.5">
              {(weeks[currentWeek] || []).map((node, i) => {
                const config = STATUS_CONFIG[node.status] || STATUS_CONFIG.locked;
                const Icon = config.icon;
                return (
                  <motion.div
                    key={node.conceptId}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className={`flex items-center gap-4 p-4 rounded-xl border ${config.bg} ${
                      node.status === 'locked' ? 'opacity-50' : ''
                    }`}
                  >
                    <Icon size={18} className={config.color} />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-white">{node.conceptName}</p>
                        {node.isGapConcept && (
                          <span className="text-xs bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded-full border border-red-500/30">Gap</span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{node.topicName} · ~{node.estimatedMinutes}min</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-medium ${config.color}`}>{config.label}</span>
                      {node.status === 'available' && (
                        <ChevronRight size={14} className="text-gray-400" />
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
