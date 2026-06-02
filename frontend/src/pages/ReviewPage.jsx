import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, CheckCircle, XCircle, Clock, Star } from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../lib/api';
import useStore from '../store/useStore';

export default function ReviewPage() {
  const [dueReviews, setDueReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [phase, setPhase] = useState('question'); // question | result
  const [result, setResult] = useState(null);
  const [startTime, setStartTime] = useState(null);
  const [sessionXP, setSessionXP] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);
  const { setDueCount } = useStore();

  useEffect(() => {
    loadDue();
  }, []);

  const loadDue = async () => {
    try {
      const { data } = await api.get('/spaced-rep/due');
      setDueReviews(data.dueReviews);
      setStartTime(Date.now());
    } catch (err) {
      toast.error('Failed to load reviews');
    } finally {
      setLoading(false);
    }
  };

  const submitReview = async (correct) => {
    const timeSpent = Math.round((Date.now() - startTime) / 1000);
    const current = dueReviews[currentIdx];

    try {
      const { data } = await api.post('/spaced-rep/review', {
        conceptId: current.id,
        correct,
        timeSpentSeconds: timeSpent,
        expectedTimeSeconds: (current.estimatedMinutes || 10) * 60,
      });

      setResult({ ...data, correct });
      setSessionXP(prev => prev + data.xpEarned);
      setPhase('result');
    } catch (err) {
      toast.error('Failed to submit review');
    }
  };

  const nextReview = () => {
    if (currentIdx + 1 >= dueReviews.length) {
      setSessionDone(true);
      setDueCount(0);
    } else {
      setCurrentIdx(i => i + 1);
      setPhase('question');
      setStartTime(Date.now());
    }
  };

  if (loading) {
    return <Layout><div className="flex items-center justify-center h-full"><div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" /></div></Layout>;
  }

  if (dueReviews.length === 0 || sessionDone) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-full p-6">
          <div className="card max-w-md w-full text-center">
            <div className="w-14 h-14 bg-emerald-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <CheckCircle size={28} className="text-emerald-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">
              {sessionDone ? 'All done for today!' : 'No reviews due!'}
            </h2>
            <p className="text-gray-400 text-sm mb-4">
              {sessionDone
                ? `You completed ${dueReviews.length} reviews and earned ${sessionXP} XP.`
                : 'You\'re all caught up. Come back tomorrow for your next reviews.'}
            </p>
            {sessionXP > 0 && (
              <div className="flex items-center justify-center gap-2 text-yellow-400 font-bold text-lg">
                <Star size={20} />
                +{sessionXP} XP earned
              </div>
            )}
          </div>
        </div>
      </Layout>
    );
  }

  const current = dueReviews[currentIdx];

  return (
    <Layout>
      <div className="p-6 max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <Zap size={20} className="text-yellow-400" />
              Daily Review
            </h1>
            <p className="text-sm text-gray-400 mt-1">
              {currentIdx + 1} of {dueReviews.length} · +{sessionXP} XP
            </p>
          </div>
          <div className="flex gap-1">
            {dueReviews.map((_, i) => (
              <div
                key={i}
                className={`w-2 h-2 rounded-full ${
                  i < currentIdx ? 'bg-emerald-500' :
                  i === currentIdx ? 'bg-brand-500' : 'bg-gray-700'
                }`}
              />
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {phase === 'question' && (
            <motion.div
              key="question"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="card"
            >
              <div className="flex items-center gap-2 mb-4">
                <span className="text-xs bg-gray-800 text-gray-400 px-2 py-1 rounded-full">{current.topic_name}</span>
                {current.reviewType === 'new' && (
                  <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-1 rounded-full border border-blue-500/20">New</span>
                )}
              </div>

              <h2 className="text-xl font-bold text-white mb-2">{current.name}</h2>
              <p className="text-gray-400 text-sm mb-8">{current.description}</p>

              <p className="text-sm text-gray-400 mb-4 text-center">
                How well do you know this concept right now?
              </p>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => submitReview(false)}
                  className="flex flex-col items-center gap-2 p-4 rounded-xl border border-red-500/30 bg-red-500/5 hover:bg-red-500/10 transition-colors"
                >
                  <XCircle size={24} className="text-red-400" />
                  <span className="text-sm font-medium text-red-300">Forgot</span>
                  <span className="text-xs text-gray-500">Reset to 1 day</span>
                </button>
                <button
                  onClick={() => submitReview(true)}
                  className="flex flex-col items-center gap-2 p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 transition-colors"
                >
                  <CheckCircle size={24} className="text-emerald-400" />
                  <span className="text-sm font-medium text-emerald-300">Remembered</span>
                  <span className="text-xs text-gray-500">Extend interval</span>
                </button>
              </div>
            </motion.div>
          )}

          {phase === 'result' && result && (
            <motion.div
              key="result"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="card"
            >
              <div className={`flex items-center gap-3 mb-4 p-3 rounded-xl ${
                result.correct ? 'bg-emerald-500/10' : 'bg-red-500/10'
              }`}>
                {result.correct
                  ? <CheckCircle size={20} className="text-emerald-400" />
                  : <XCircle size={20} className="text-red-400" />
                }
                <span className={`font-medium ${result.correct ? 'text-emerald-300' : 'text-red-300'}`}>
                  {result.correct ? 'Great memory!' : 'Back to the beginning'}
                </span>
                <span className="ml-auto text-yellow-400 font-bold text-sm">+{result.xpEarned} XP</span>
              </div>

              <div className="grid grid-cols-3 gap-3 mb-5">
                <div className="text-center">
                  <p className="text-xs text-gray-400">Next Review</p>
                  <p className="text-sm font-bold text-white mt-1">
                    {result.intervalDays === 1 ? 'Tomorrow' : `${result.intervalDays} days`}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-gray-400">Ease Factor</p>
                  <p className="text-sm font-bold text-white mt-1">{result.newSRState?.easeFactor?.toFixed(2)}</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-gray-400">Streak</p>
                  <p className="text-sm font-bold text-white mt-1">{result.newSRState?.repetitions || 0}x</p>
                </div>
              </div>

              <button onClick={nextReview} className="btn-primary w-full justify-center py-2.5">
                {currentIdx + 1 >= dueReviews.length ? 'Finish Session' : 'Next Review'}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
