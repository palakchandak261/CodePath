import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Trophy, Flame, Star } from 'lucide-react';
import Layout from '../components/Layout';
import api from '../lib/api';

export default function LeaderboardPage() {
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/progress/leaderboard')
      .then(({ data }) => setLeaderboard(data.leaderboard))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const rankIcon = (rank) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return rank;
  };

  return (
    <Layout>
      <div className="p-6 max-w-2xl">
        <div className="flex items-center gap-3 mb-6">
          <Trophy size={24} className="text-yellow-400" />
          <h1 className="text-2xl font-bold text-white">Leaderboard</h1>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="space-y-2">
            {leaderboard.map((entry, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04 }}
                className={`flex items-center gap-4 p-4 rounded-xl border transition-colors ${
                  entry.isCurrentUser
                    ? 'border-brand-500/40 bg-brand-500/5'
                    : 'border-gray-800 bg-gray-900'
                }`}
              >
                <span className="text-lg w-8 text-center font-bold text-gray-300">
                  {rankIcon(entry.rank)}
                </span>
                <div className="flex-1">
                  <p className="font-medium text-white">
                    {entry.name}
                    {entry.isCurrentUser && <span className="text-xs text-brand-400 ml-2">(you)</span>}
                  </p>
                  <p className="text-xs text-gray-500">Level {entry.level}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1 text-orange-400 text-sm">
                    <Flame size={13} />
                    <span>{entry.streak}</span>
                  </div>
                  <div className="flex items-center gap-1 text-yellow-400 text-sm font-bold">
                    <Star size={13} />
                    <span>{entry.xp.toLocaleString()}</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
