require('dotenv').config();
const path = require('path');
const express = require('express');
const { errorHandler } = require('./middleware/errorHandler');

// Initialize SQLite database and seed demo records if empty
require('./database/db');

const authRoutes = require('./routes/auth');
const donorRoutes = require('./routes/donors');
const requestRoutes = require('./routes/requests');
const bankRoutes = require('./routes/banks');
const notificationRoutes = require('./routes/notifications');
const statsRoutes = require('./routes/stats');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, status: 'healthy', uptime: Math.round(process.uptime()) });
});

app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', authRoutes);
app.use('/api', donorRoutes);
app.use('/api', requestRoutes);
app.use('/api', bankRoutes);
app.use('/api', notificationRoutes);
app.use('/api', statsRoutes);

app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// SPA fallback for client routes
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use(errorHandler);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`LifeLine Blood Portal running at http://localhost:${PORT}`);
});
