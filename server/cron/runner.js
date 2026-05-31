require('dotenv').config({ path: '../.env' });
const cron = require('node-cron');
const { connectDB } = require('../config/db');
const { fetchDailyMatches } = require('./fetchMatches');
const { evaluateAndNotify } = require('./evaluatePredictions');

async function start() {
  await connectDB();
  console.log('[Cron] Zamanlanmış görevler başlatıldı.');

  // 09:00 Istanbul — Günün maçlarını ve oranlarını API'den çek
  cron.schedule('0 9 * * *', async () => {
    console.log('[Cron 09:00] fetchDailyMatches başladı.');
    try {
      await fetchDailyMatches();
    } catch (err) {
      console.error('[Cron 09:00] Hata:', err.message);
    }
  }, { timezone: 'Europe/Istanbul' });

  // 02:00 Istanbul — Dünün sonuçlarını değerlendir, puanları güncelle, bildir
  cron.schedule('0 2 * * *', async () => {
    console.log('[Cron 02:00] evaluateAndNotify başladı.');
    try {
      await evaluateAndNotify();
    } catch (err) {
      console.error('[Cron 02:00] Hata:', err.message);
    }
  }, { timezone: 'Europe/Istanbul' });
}

start();
