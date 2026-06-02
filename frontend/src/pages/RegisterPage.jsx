import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../lib/api';
import useStore from '../store/useStore';

const GOALS = [
  { value: 'placement', label: 'Campus Placements', desc: 'Crack product company interviews' },
  { value: 'interview_prep', label: 'Interview Prep', desc: 'FAANG/MAANG preparation' },
  { value: 'competitive', label: 'Competitive Programming', desc: 'Codeforces, ICPC level' },
  { value: 'learning', label: 'Learning CS', desc: 'Build strong fundamentals' },
];

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '', goal: 'placement', experienceLevel: 'beginner' });
  const [loading, setLoading] = useState(false);
  const { login } = useStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register', form);
      login(data.token, data.user);
      toast.success('Account created! Let\'s map your knowledge.');
      navigate('/diagnostic');
    } catch (err) {
      toast.error(err.response?.data?.error || err.response?.data?.errors?.[0]?.msg || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg"
      >
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-brand-600 flex items-center justify-center text-2xl font-bold mx-auto mb-4">CP</div>
          <h1 className="text-2xl font-bold text-white">Join CodePath</h1>
          <p className="text-gray-400 mt-1 text-sm">Get your Knowledge DNA mapped in 20 minutes</p>
        </div>

        <div className="card">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="text-sm text-gray-400 block mb-1.5">Full Name</label>
                <input
                  type="text" required value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-brand-500"
                  placeholder="Rahul Sharma"
                />
              </div>
              <div className="col-span-2">
                <label className="text-sm text-gray-400 block mb-1.5">Email</label>
                <input
                  type="email" required value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-brand-500"
                  placeholder="you@college.edu"
                />
              </div>
              <div className="col-span-2">
                <label className="text-sm text-gray-400 block mb-1.5">Password</label>
                <input
                  type="password" required minLength={8} value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-brand-500"
                  placeholder="min. 8 characters"
                />
              </div>
            </div>

            <div>
              <label className="text-sm text-gray-400 block mb-2">Your Goal</label>
              <div className="grid grid-cols-2 gap-2">
                {GOALS.map(g => (
                  <button
                    key={g.value} type="button"
                    onClick={() => setForm(f => ({ ...f, goal: g.value }))}
                    className={`text-left p-3 rounded-lg border transition-colors ${
                      form.goal === g.value
                        ? 'border-brand-500 bg-brand-500/10 text-white'
                        : 'border-gray-700 text-gray-400 hover:border-gray-600'
                    }`}
                  >
                    <p className="text-xs font-semibold">{g.label}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{g.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm text-gray-400 block mb-1.5">Experience Level</label>
              <select
                value={form.experienceLevel}
                onChange={e => setForm(f => ({ ...f, experienceLevel: e.target.value }))}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-brand-500"
              >
                <option value="beginner">Beginner (1st/2nd year)</option>
                <option value="intermediate">Intermediate (knows basics)</option>
                <option value="advanced">Advanced (LeetCode 200+)</option>
              </select>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-2.5">
              {loading ? 'Creating account...' : 'Create account & start diagnostic'}
            </button>
          </form>
          <p className="text-center text-sm text-gray-400 mt-4">
            Already have an account?{' '}
            <Link to="/login" className="text-brand-400 hover:text-brand-300 font-medium">Sign in</Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
