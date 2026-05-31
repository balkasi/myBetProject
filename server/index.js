require('dotenv').config();
const express = require('express');
const { connectDB } = require('./config/db');
const authRoutes = require('./routes/auth');
const matchRoutes = require('./routes/matches');
const predictionRoutes = require('./routes/predictions');
const leaderboardRoutes = require('./routes/leaderboard');
const adminRoutes = require('./routes/admin');

const app = express();

app.use(express.json());

// Sağlık kontrolü
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// Route'lar
app.use('/api/auth', authRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/predictions', predictionRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/admin', adminRoutes);

// Global hata yakalayıcı
app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err);
  res.status(500).json({ error: 'Beklenmeyen bir sunucu hatası oluştu.' });
});

const PORT = process.env.PORT ?? 3000;

connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`[Server] http://localhost:${PORT} adresinde çalışıyor.`));
  })
  .catch((err) => {
    console.error('[Server] MongoDB bağlantısı kurulamadı:', err.message);
    process.exit(1);
  });

module.exports = app;
