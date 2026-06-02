import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Editor from '@monaco-editor/react';
import { Sword, Users, Send, Play, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../lib/api';
import useStore from '../store/useStore';

export default function BattleRoomPage() {
  const { roomCode: paramRoomCode } = useParams();
  const navigate = useNavigate();
  const { token, user } = useStore();
  const [phase, setPhase] = useState('lobby'); // lobby | battle | debrief
  const [roomCode, setRoomCode] = useState(paramRoomCode || '');
  const [joinCode, setJoinCode] = useState('');
  const [room, setRoom] = useState(null);
  const [problem, setProblem] = useState(null);
  const [code, setCode] = useState('# Write your solution here\n');
  const [language, setLanguage] = useState('python');
  const [comments, setComments] = useState([]);
  const [comment, setComment] = useState('');
  const [debrief, setDebrief] = useState(null);
  const wsRef = useRef(null);

  useEffect(() => {
    if (paramRoomCode) {
      joinRoom(paramRoomCode);
    }
    return () => wsRef.current?.close();
  }, []);

  const connectWS = (code) => {
    if (wsRef.current) wsRef.current.close();

    const ws = new WebSocket(`${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/battle`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'join_room', roomCode: code, token }));
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      handleWSMessage(msg);
    };

    ws.onerror = () => toast.error('WebSocket connection failed');
  };

  const handleWSMessage = (msg) => {
    switch (msg.type) {
      case 'room_state':
        setRoom(msg.room);
        setPhase(msg.room.currentPhase === 'lobby' ? 'lobby' : 'battle');
        break;
      case 'code_updated':
        if (msg.userId !== user?._id) {
          // Partner's code update — could show in review panel
        }
        break;
      case 'comment_added':
        setComments(prev => [...prev, msg]);
        break;
      case 'phase_changed':
        setPhase(msg.phase);
        break;
      case 'debrief':
        setDebrief(msg.aiDebrief);
        setPhase('debrief');
        break;
      case 'error':
        toast.error(msg.message);
        break;
    }
  };

  const createRoom = async () => {
    try {
      const { data } = await api.post('/battle/create', { problemId: 'placeholder' });
      setRoom(data.room);
      setRoomCode(data.roomCode);
      connectWS(data.roomCode);
      navigate(`/battle/${data.roomCode}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create room');
    }
  };

  const joinRoom = async (code) => {
    const rc = (code || joinCode).toUpperCase();
    try {
      const { data } = await api.post('/battle/join', { roomCode: rc });
      setRoom(data.room);
      setRoomCode(rc);
      connectWS(rc);

      // Get problem
      const roomData = await api.get(`/battle/${rc}`);
      if (roomData.data.problem) setProblem(roomData.data.problem);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to join room');
    }
  };

  const sendCode = () => {
    wsRef.current?.send(JSON.stringify({ type: 'code_update', roomCode, code, language }));
  };

  const sendComment = () => {
    if (!comment.trim()) return;
    wsRef.current?.send(JSON.stringify({ type: 'review_comment', roomCode, comment }));
    setComment('');
  };

  const generateDebrief = async () => {
    try {
      const { data } = await api.post(`/battle/${roomCode}/debrief`);
      setDebrief(data.debrief);
      setPhase('debrief');
      toast.success(`Battle complete! +${data.xpEarned} XP`);
    } catch (err) {
      toast.error('Failed to generate debrief');
    }
  };

  if (phase === 'lobby' && !room) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-full p-6">
          <div className="w-full max-w-md space-y-4">
            <div className="text-center mb-6">
              <div className="w-14 h-14 bg-red-500/20 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Sword size={28} className="text-red-400" />
              </div>
              <h1 className="text-2xl font-bold text-white">Battle Rooms</h1>
              <p className="text-gray-400 text-sm mt-1">Code together, review each other, learn faster</p>
            </div>

            <div className="card">
              <h3 className="font-semibold text-white mb-3">Create a Room</h3>
              <button onClick={createRoom} className="btn-primary w-full justify-center py-2.5">
                <Sword size={16} /> Create Battle Room
              </button>
            </div>

            <div className="card">
              <h3 className="font-semibold text-white mb-3">Join a Room</h3>
              <div className="flex gap-2">
                <input
                  value={joinCode}
                  onChange={e => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={6}
                  placeholder="Enter 6-char code"
                  className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-white text-sm font-mono tracking-widest focus:outline-none focus:border-brand-500"
                />
                <button onClick={() => joinRoom()} className="btn-primary px-4">
                  Join
                </button>
              </div>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <Sword size={18} className="text-red-400" />
            <span className="font-mono text-lg font-bold text-white">{roomCode}</span>
            {room && (
              <div className="flex items-center gap-1 text-xs text-gray-400">
                <Users size={13} />
                {room.participants?.length || 1}/2
              </div>
            )}
          </div>
          {phase === 'battle' && (
            <button onClick={generateDebrief} className="btn-secondary text-sm">
              <CheckCircle size={14} /> Finish & Get Debrief
            </button>
          )}
        </div>

        {phase === 'battle' && (
          <div className="flex flex-1 overflow-hidden">
            {/* Problem */}
            <div className="w-80 flex-shrink-0 border-r border-gray-800 p-4 overflow-y-auto">
              {problem ? (
                <>
                  <h3 className="font-bold text-white mb-2">{problem.title}</h3>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    problem.difficulty_label === 'Easy' ? 'bg-emerald-500/20 text-emerald-400' :
                    problem.difficulty_label === 'Medium' ? 'bg-yellow-500/20 text-yellow-400' :
                    'bg-red-500/20 text-red-400'
                  }`}>{problem.difficulty_label}</span>
                  <p className="text-sm text-gray-300 mt-3 leading-relaxed">{problem.description}</p>
                </>
              ) : (
                <p className="text-gray-400 text-sm">Loading problem...</p>
              )}

              {/* Comments */}
              <div className="mt-5 pt-4 border-t border-gray-800">
                <h4 className="text-sm font-medium text-gray-300 mb-3">Review Comments</h4>
                <div className="space-y-2 max-h-40 overflow-y-auto mb-3">
                  {comments.map((c, i) => (
                    <div key={i} className="bg-gray-800 rounded-lg p-2.5">
                      <p className="text-xs font-medium text-brand-400">{c.userName}</p>
                      <p className="text-xs text-gray-300 mt-1">{c.comment}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={comment}
                    onChange={e => setComment(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && sendComment()}
                    placeholder="Add a comment..."
                    className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-brand-500"
                  />
                  <button onClick={sendComment} className="text-brand-400 hover:text-brand-300 p-1.5">
                    <Send size={13} />
                  </button>
                </div>
              </div>
            </div>

            {/* Editor */}
            <div className="flex-1 flex flex-col">
              <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800">
                <select
                  value={language}
                  onChange={e => setLanguage(e.target.value)}
                  className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white"
                >
                  <option value="python">Python</option>
                  <option value="javascript">JavaScript</option>
                  <option value="java">Java</option>
                </select>
                <button onClick={sendCode} className="btn-secondary text-xs py-1.5 px-3">
                  <Play size={12} /> Sync Code
                </button>
              </div>
              <div className="flex-1">
                <Editor
                  value={code}
                  language={language}
                  onChange={setCode}
                  theme="vs-dark"
                  options={{
                    fontSize: 14,
                    minimap: { enabled: false },
                    padding: { top: 12 },
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Debrief */}
        {phase === 'debrief' && debrief && (
          <div className="flex-1 overflow-y-auto p-6">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto space-y-4">
              <h2 className="text-xl font-bold text-white">AI Battle Debrief</h2>
              <div className="card">
                <h3 className="font-semibold text-gray-300 mb-2">Summary</h3>
                <p className="text-sm text-gray-400">{debrief.summary}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="card">
                  <h3 className="font-semibold text-blue-400 mb-2 text-sm">Coder Feedback</h3>
                  <p className="text-sm text-gray-400">{debrief.coderFeedback}</p>
                </div>
                <div className="card">
                  <h3 className="font-semibold text-purple-400 mb-2 text-sm">Reviewer Feedback</h3>
                  <p className="text-sm text-gray-400">{debrief.reviewerFeedback}</p>
                </div>
              </div>
              <div className="card">
                <h3 className="font-semibold text-gray-300 mb-2">Key Insights</h3>
                <ul className="space-y-1.5">
                  {debrief.keyInsights?.map((insight, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-gray-400">
                      <span className="text-brand-400 mt-0.5">→</span>
                      {insight}
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    </Layout>
  );
}
