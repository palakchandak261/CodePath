import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Lightbulb, Star, RefreshCw, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../lib/api';

export default function SocraticPage() {
  const [concept, setConcept] = useState('');
  const [question, setQuestion] = useState('');
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState('exploration');
  const [sessionComplete, setSessionComplete] = useState(false);
  const [xpEarned, setXpEarned] = useState(0);
  const [phase, setPhase] = useState('setup'); // setup | session
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const startSession = async () => {
    if (!concept.trim() || !question.trim()) return;
    setLoading(true);
    try {
      const { data } = await api.post('/socratic/start', {
        conceptSlug: concept,
        question,
      });
      setSessionId(data.sessionId);
      setMessages([
        { role: 'user', content: question },
        { role: 'assistant', content: data.message, hint: data.hint },
      ]);
      setStage(data.stage);
      setPhase('session');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to start session');
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || loading || sessionComplete) return;
    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setLoading(true);

    try {
      const { data } = await api.post(`/socratic/${sessionId}/respond`, { message: userMessage });
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: data.message,
        hint: data.hint,
        revealedInsight: data.revealedInsight,
      }]);
      setStage(data.stage);
      if (data.sessionComplete) {
        setSessionComplete(true);
        setXpEarned(data.xpAwarded);
        toast.success(`🎉 You discovered it! +${data.xpAwarded} XP`);
      }
    } catch (err) {
      toast.error('Failed to get response');
      setMessages(prev => prev.slice(0, -1));
      setInput(userMessage);
    } finally {
      setLoading(false);
    }
  };

  const STAGE_LABELS = {
    exploration: { label: 'Exploring', color: 'text-blue-400' },
    guided_discovery: { label: 'Guided Discovery', color: 'text-yellow-400' },
    insight: { label: 'Getting Close!', color: 'text-orange-400' },
    consolidation: { label: 'Consolidating', color: 'text-purple-400' },
    complete: { label: 'Complete!', color: 'text-emerald-400' },
  };

  const stageInfo = STAGE_LABELS[stage] || STAGE_LABELS.exploration;

  if (phase === 'setup') {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-full p-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-lg"
          >
            <div className="card">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-purple-500/20 rounded-xl flex items-center justify-center">
                  <MessageCircle size={20} className="text-purple-400" />
                </div>
                <div>
                  <h1 className="font-bold text-white">Socratic AI Tutor</h1>
                  <p className="text-xs text-gray-400">Guides you to discover answers yourself</p>
                </div>
              </div>

              <div className="bg-gray-800/50 rounded-xl p-4 mb-5 border border-gray-700/50">
                <p className="text-xs text-gray-400 mb-1">How this works</p>
                <p className="text-sm text-gray-300">
                  Instead of giving you the answer, the AI asks questions that guide your thinking.
                  When you discover it yourself, retention is 6x higher.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-sm text-gray-400 block mb-1.5">Concept slug</label>
                  <input
                    type="text"
                    value={concept}
                    onChange={e => setConcept(e.target.value)}
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-brand-500"
                    placeholder="e.g. dijkstra, avl-trees, dynamic-programming"
                  />
                </div>
                <div>
                  <label className="text-sm text-gray-400 block mb-1.5">What are you stuck on?</label>
                  <textarea
                    value={question}
                    onChange={e => setQuestion(e.target.value)}
                    rows={3}
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-brand-500 resize-none"
                    placeholder="e.g. Why does Dijkstra fail on negative edges? I don't understand the relaxation step..."
                  />
                </div>
                <button
                  onClick={startSession}
                  disabled={loading || !concept.trim() || !question.trim()}
                  className="btn-primary w-full justify-center py-2.5"
                >
                  {loading ? 'Starting...' : 'Start Socratic Session'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex flex-col h-full max-w-3xl mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-semibold text-white">{concept}</h2>
            <span className={`text-xs font-medium ${stageInfo.color}`}>
              Stage: {stageInfo.label}
            </span>
          </div>
          <button
            onClick={() => { setPhase('setup'); setMessages([]); setSessionId(null); setSessionComplete(false); }}
            className="btn-secondary text-sm py-1.5"
          >
            <RefreshCw size={13} /> New Session
          </button>
        </div>

        {/* Session complete banner */}
        {sessionComplete && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 mb-4 flex items-center gap-3"
          >
            <Star size={20} className="text-emerald-400" />
            <div>
              <p className="text-sm font-semibold text-emerald-400">You discovered it yourself!</p>
              <p className="text-xs text-gray-400">Self-discovery retention is 6x higher. +{xpEarned} XP earned.</p>
            </div>
          </motion.div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto space-y-4 mb-4">
          <AnimatePresence initial={false}>
            {messages.map((msg, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-full bg-purple-500/20 flex items-center justify-center mr-2 mt-1 flex-shrink-0">
                    <MessageCircle size={14} className="text-purple-400" />
                  </div>
                )}
                <div className={`max-w-[80%] space-y-2`}>
                  <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-brand-600 text-white rounded-tr-sm'
                      : 'bg-gray-800 text-gray-200 rounded-tl-sm'
                  }`}>
                    {msg.content}
                  </div>
                  {msg.hint && (
                    <div className="flex items-start gap-2 bg-yellow-500/10 border border-yellow-500/20 rounded-xl px-3 py-2">
                      <Lightbulb size={13} className="text-yellow-400 mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-yellow-200">{msg.hint}</p>
                    </div>
                  )}
                  {msg.revealedInsight && (
                    <div className="flex items-start gap-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2">
                      <Star size={13} className="text-emerald-400 mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-emerald-300">{msg.revealedInsight}</p>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {loading && (
            <div className="flex justify-start">
              <div className="w-7 h-7 rounded-full bg-purple-500/20 flex items-center justify-center mr-2">
                <MessageCircle size={14} className="text-purple-400" />
              </div>
              <div className="bg-gray-800 rounded-2xl rounded-tl-sm px-4 py-3">
                <div className="flex gap-1">
                  {[0, 1, 2].map(i => (
                    <motion.div
                      key={i}
                      className="w-1.5 h-1.5 bg-gray-500 rounded-full"
                      animate={{ y: [0, -4, 0] }}
                      transition={{ duration: 0.6, delay: i * 0.15, repeat: Infinity }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        {!sessionComplete && (
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
              disabled={loading}
              className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-brand-500 disabled:opacity-50"
              placeholder="Type your answer or ask a clarifying question..."
            />
            <button
              onClick={sendMessage}
              disabled={loading || !input.trim()}
              className="btn-primary px-4 py-3"
            >
              <Send size={16} />
            </button>
          </div>
        )}
      </div>
    </Layout>
  );
}
