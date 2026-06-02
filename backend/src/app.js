const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

// Route imports
const authRoutes = require('./routes/auth');
const diagnosticRoutes = require('./routes/diagnostic');
const roadmapRoutes = require('./routes/roadmap');
const socraticRoutes = require('./routes/socratic');
const spacedRepRoutes = require('./routes/spacedRepetition');
const battleRoutes = require('./routes/battle');
const conceptRoutes = require('./routes/concepts');
const progressRoutes = require('./routes/progress');
const codeRunnerRoutes = require('./routes/codeRunner');

const app = express();

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Logging
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), service: 'CodePath API' });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/concepts', conceptRoutes);
app.use('/api/diagnostic', diagnosticRoutes);
app.use('/api/roadmap', roadmapRoutes);
app.use('/api/socratic', socraticRoutes);
app.use('/api/spaced-rep', spacedRepRoutes);
app.use('/api/battle', battleRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/code', codeRunnerRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('❌ Error:', err);
  const status = err.status || 500;
  res.status(status).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

module.exports = app;
