import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain, CheckCircle, XCircle, ChevronRight, Loader } from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../lib/api';
import useStore from '../store/useStore';

const MASTERY_COLORS = {
  mastered: 'text-emerald-400',
  proficient: 'text-blue-400',
  learning: 'text-yellow-400',
  introduced: 'text-orange-400',
  not_started: 'text-gray-500',
};

export default function DiagnosticPage() {
  const navigate = useNavigate();
  const { updateUser } = useStore();
  const [phase, setPhase] = useState('intro'); // intro | testing | results
  const [sessionId, setSessionId] = useState(null);
  const [question, setQuestion] = useState(null);
  const [progress, setProgress] = useState({ answered: 0, maxQuestions: 30 });
  const [selected, setSelected] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [startTime, setStartTime] = useState(null);

  const startDiagnostic = async () => {
    setLoading(true);
    try {
      const { data } = await api.post('/diagnostic/start');
      setSessionId(data.sessionId);
      setPhase('testing');
      await loadNextQuestion(data.sessionId);
    } catch (err) {
      toast.error('Failed to start diagnostic');
    } finally {
      setLoading(false);
    }
  };

  const loadNextQuestion = async (sid) => {
    setSelected(null);
    setFeedback(null);
    setStartTime(Date.now());
    try {
      const { data } = await api.get(`/diagnostic/${sid || sessionId}/next-question`);
      if (data.finished) {
        await completeDiagnostic(sid || sessionId);
        return;
      }
      setQuestion(data.question);
      setProgress(data.progress);
    } catch (err) {
      toast.error('Failed to load question');
    }
  };

  const submitAnswer = async (optionText) => {
    if (feedback) return; // Already answered
    setSelected(optionText);
    const timeSpent = Math.round((Date.now() - startTime) / 1000);

    try {
      const { data } = await api.post(`/diagnostic/${sessionId}/answer`, {
        questionId: question.id,
        selectedOption: optionText,
        timeSpentSeconds: timeSpent,
      });
      setFeedback(data);
    } catch (err) {
      toast.error('Failed to submit answer');
    }
  };

  const completeDiagnostic = async (sid) => {
    try {
      const { data } = await api.post(`/diagnostic/${sid || sessionId}/complete`);
      setResults(data.results);
      setPhase('results');
      updateUser({ diagnosticCompleted: true });
    } catch (err) {
      toast.error('Failed to complete diagnostic');
    }
  };

  const progressPercent = (progress.answered / progress.maxQuestions) * 100;

  if (phase === 'intro') {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-full p-6">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-lg w-full">
            <div className="card text-center">
              <div className="w-16 h-16 bg-brand-500/20 rounded-2xl flex items-center justify-center mx-auto mb-5">
                <Brain size={32} className="text-brand-400" />
              </div>
              <h1 className="text-2xl font-bold text-white mb-2">Knowledge DNA Mapper</h1>
              <p className="text-gray-400 text-sm mb-6">
                A 20-minute adaptive diagnostic that finds your exact knowledge gaps —
                not just "weak at graphs" but which specific concept and why.
              </p>
              <div className="bg-gray-800 rounded-xl p-4 mb-6 text-left space-y-2.5">
                {[
                  'Uses Item Response Theory (IRT) — adapts difficulty per question',
                  'Questions target your exact ability level in real time',
                  'Stops automatically when your skill level is determined',
                  'Generates a personalized learning roadmap after',
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <CheckCircle size={15} className="text-emerald-400 mt-0.5 flex-shrink-0" />
                    <span className="text-sm text-gray-300">{item}</span>
                  </div>
                ))}
              </div>
              <button onClick={startDiagnostic} disabled={loading} className="btn-primary w-full justify-center py-3 text-base">
                {loading ? 'Starting...' : 'Start Diagnostic'}
              </button>
            </div>
          </motion.div>
        </div>
      </Layout>
    );
  }

  if (phase === 'testing') {
    return (
      <Layout>
        <div className="p-6 max-w-2xl mx-auto">
          {/* Progress bar */}
          <div className="mb-6">
            <div className="flex justify-between text-sm text-gray-400 mb-2">
              <span>Question {progress.answered + 1}</span>
              <span>{Math.round(progressPercent)}% complete</span>
            </div>
            <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-brand-500 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.4 }}
              />
            </div>
          </div>

          {question && (
            <AnimatePresence mode="wait">
              <motion.div
                key={question.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="card"
              >
                <div className="flex items-center gap-2 mb-4">
                  <span className="text-xs bg-gray-800 text-gray-400 px-2 py-1 rounded-full">{question.topicName}</span>
                  <span className="text-xs text-gray-500">→ {question.conceptName}</span>
                </div>

                <h2 className="text-lg font-medium text-white mb-5 leading-relaxed">
                  {question.text}
                </h2>

                {question.type === 'mcq' && question.options && (
                  <div className="space-y-2.5">
                    {question.options.map((option, i) => {
                      const optText = option.text || option;
                      const isSelected = selected === optText;
                      const isCorrect = feedback?.isCorrect && isSelected;
                      const isWrong = !feedback?.isCorrect && isSelected;
                      const isRightAnswer = feedback && option.is_correct && !isSelected;

                      return (
                        <motion.button
                          key={i}
                          whileHover={!feedback ? { scale: 1.01 } : {}}
                          onClick={() => submitAnswer(optText)}
                          disabled={!!feedback}
                          className={`w-full text-left p-4 rounded-xl border transition-all ${
                            isCorrect ? 'border-emerald-500 bg-emerald-500/10 text-emerald-300' :
                            isWrong ? 'border-red-500 bg-red-500/10 text-red-300' :
                            isRightAnswer ? 'border-emerald-500/50 bg-emerald-500/5 text-emerald-400' :
                            'border-gray-700 text-gray-200 hover:border-gray-600'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-gray-500 font-mono">
                              {String.fromCharCode(65 + i)}
                            </span>
                            <span className="text-sm">{optText}</span>
                            <span className="ml-auto">
                              {isCorrect && <CheckCircle size={16} className="text-emerald-400" />}
                              {isWrong && <XCircle size={16} className="text-red-400" />}
                            </span>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                )}

                {/* Feedback */}
                {feedback && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`mt-4 p-4 rounded-xl border ${
                      feedback.isCorrect
                        ? 'border-emerald-500/30 bg-emerald-500/5'
                        : 'border-red-500/30 bg-red-500/5'
                    }`}
                  >
                    <p className={`text-sm font-medium mb-1 ${feedback.isCorrect ? 'text-emerald-400' : 'text-red-400'}`}>
                      {feedback.isCorrect ? '✓ Correct!' : '✗ Incorrect'}
                    </p>
                    <p className="text-sm text-gray-300">{feedback.explanation}</p>
                    <button
                      onClick={() => loadNextQuestion()}
                      className="mt-3 btn-primary text-sm py-2"
                    >
                      Next Question <ChevronRight size={14} />
                    </button>
                  </motion.div>
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </Layout>
    );
  }

  if (phase === 'results' && results) {
    return (
      <Layout>
        <div className="p-6 max-w-3xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-emerald-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Brain size={28} className="text-emerald-400" />
              </div>
              <h1 className="text-2xl font-bold text-white">Your Knowledge DNA</h1>
              <p className="text-gray-400 mt-1">
                {results.masteredCount} mastered · {results.gapCount} gaps identified
              </p>
            </div>

            {/* Summary stats */}
            <div className="grid grid-cols-3 gap-4 mb-6">
              {[
                { label: 'Concepts Assessed', value: results.totalConcepts },
                { label: 'Mastered', value: results.masteredCount, color: 'text-emerald-400' },
                { label: 'Gaps Found', value: results.gapCount, color: 'text-red-400' },
              ].map(s => (
                <div key={s.label} className="card text-center">
                  <p className={`text-2xl font-bold ${s.color || 'text-white'}`}>{s.value}</p>
                  <p className="text-xs text-gray-400 mt-1">{s.label}</p>
                </div>
              ))}
            </div>

            {/* Knowledge map */}
            <div className="card mb-6">
              <h2 className="font-semibold text-white mb-4">Per-Concept Results</h2>
              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {results.knowledgeMap?.map((item) => (
                  <div key={item.conceptId} className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-white">{item.conceptName}</p>
                      <p className="text-xs text-gray-500">{item.topicName}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-24 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-brand-500 rounded-full"
                          style={{ width: `${item.masteryScore * 100}%` }}
                        />
                      </div>
                      <span className={`text-xs font-medium w-20 text-right ${MASTERY_COLORS[item.masteryLevel]}`}>
                        {item.masteryLevel.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  api.post('/roadmap/generate', { goal: 'placement' })
                    .then(() => navigate('/roadmap'))
                    .catch(() => navigate('/roadmap'));
                }}
                className="btn-primary flex-1 justify-center py-3"
              >
                Generate My Roadmap
              </button>
              <button onClick={() => navigate('/knowledge-map')} className="btn-secondary">
                View Knowledge Map
              </button>
            </div>
          </motion.div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex items-center justify-center h-full">
        <Loader size={24} className="animate-spin text-brand-400" />
      </div>
    </Layout>
  );
}
