require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const Match = require('../models/Match');
const Prediction = require('../models/Prediction');
const Leaderboard = require('../models/Leaderboard');

// ── Yardımcı: Bugünün tarihini sistem saat dilimiyle YYYY-MM-DD formatında ver ─
function todayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hoursFromNow(h) {
  return new Date(Date.now() + h * 3600 * 1000);
}

function tomorrowStr() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function tomorrowAt(hour, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(hour, minute, 0, 0);
  return d;
}

// ── Ana seed fonksiyonu ───────────────────────────────────────────────────────
async function seed() {
  await connectDB();
  console.log('[Seed] MongoDB bağlantısı kuruldu.\n');

  // ── 1. Temizlik ─────────────────────────────────────────────────────────────
  await Promise.all([
    User.deleteMany({ email: { $regex: /@skorio\.test$/ } }),
    Match.deleteMany({ apiFixtureId: { $gte: 900000 } }),
  ]);
  console.log('[Seed] Eski test verisi temizlendi.');

  // ── 2. Kullanıcılar ─────────────────────────────────────────────────────────
  // insertMany Mongoose pre-save hook'unu tetiklemez, şifreleri manuel hashliyoruz.
  const hash = (p) => bcrypt.hash(p, 12);
  const usersRaw = [
    {
      firstName: 'Admin',      lastName: 'Skorio',
      username: 'superadmin',  email: 'admin@skorio.test',
      phone: '+905551110000',  passwordHash: await hash('Admin1234!'),
      role: 'admin',
      totalPoints: 0, weeklyPoints: 0, monthlyPoints: 0,
      predictionCount: 0, correctCount: 0, rank: 0,
      kvkkApprovedAt: new Date(), kvkkVersion: 'v1.0',
    },
    {
      firstName: 'Ahmet',      lastName: 'Yılmaz',
      username: 'goalprophet', email: 'ahmet@skorio.test',
      phone: '+905321234567',  passwordHash: await hash('Test1234!'),
      totalPoints: 298.40, weeklyPoints: 42.30, monthlyPoints: 118.75,
      predictionCount: 47, correctCount: 32, rank: 2,
      kvkkApprovedAt: new Date(), kvkkVersion: 'v1.0',
    },
    {
      firstName: 'Mehmet',     lastName: 'Kaya',
      username: 'kingpredict', email: 'mehmet@skorio.test',
      phone: '+905431234567',  passwordHash: await hash('Test1234!'),
      totalPoints: 312.85, weeklyPoints: 55.10, monthlyPoints: 134.20,
      predictionCount: 51, correctCount: 36, rank: 1,
      kvkkApprovedAt: new Date(), kvkkVersion: 'v1.0',
    },
    {
      firstName: 'Burak',      lastName: 'Demir',
      username: 'tactico99',   email: 'burak@skorio.test',
      phone: '+905551234567',  passwordHash: await hash('Test1234!'),
      totalPoints: 276.15, weeklyPoints: 31.60, monthlyPoints: 98.40,
      predictionCount: 39, correctCount: 25, rank: 3,
      kvkkApprovedAt: new Date(), kvkkVersion: 'v1.0',
    },
    {
      firstName: 'Elif',       lastName: 'Şahin',
      username: 'elittipper',  email: 'elif@skorio.test',
      phone: '+905361234567',  passwordHash: await hash('Test1234!'),
      totalPoints: 244.70, weeklyPoints: 28.90, monthlyPoints: 87.55,
      predictionCount: 35, correctCount: 22, rank: 4,
      kvkkApprovedAt: new Date(), kvkkVersion: 'v1.0',
    },
    {
      firstName: 'Can',        lastName: 'Arslan',
      username: 'betterballer',email: 'can@skorio.test',
      phone: '+905421234567',  passwordHash: await hash('Test1234!'),
      totalPoints: 251.00, weeklyPoints: 19.70, monthlyPoints: 75.20,
      predictionCount: 44, correctCount: 28, rank: 5,
      kvkkApprovedAt: new Date(), kvkkVersion: 'v1.0',
    },
  ];

  const users = await User.insertMany(usersRaw);
  console.log(`[Seed] ${users.length} kullanıcı oluşturuldu.`);
  users.forEach(u => console.log(`  → @${u.username} (${u.email})`));

  // ── 3. Bugünün Maçları ──────────────────────────────────────────────────────
  const today = todayStr();

  const matchesRaw = [
    {
      apiFixtureId: 900001,
      league: 'Premier League', leagueId: 39, leagueLogo: '', season: 2025,
      matchDate: today,
      kickoffTime: hoursFromNow(2),
      homeTeam: 'Arsenal',    homeTeamId: 42, homeTeamLogo: '',
      awayTeam: 'Chelsea',    awayTeamId: 49, awayTeamLogo: '',
      status: 'scheduled',
      odds: { ms1: 2.10, msX: 3.40, ms2: 4.20, kgVar: 1.85, kgYok: 1.95, alt25: 1.70, ust25: 2.10, updatedAt: new Date() },
      score: { home: null, away: null }, result: null,
      predictionDeadline: hoursFromNow(2),
    },
    {
      apiFixtureId: 900002,
      league: 'Süper Lig', leagueId: 203, leagueLogo: '', season: 2025,
      matchDate: today,
      kickoffTime: hoursFromNow(4),
      homeTeam: 'Galatasaray', homeTeamId: 645, homeTeamLogo: '',
      awayTeam: 'Fenerbahçe',  awayTeamId: 611, awayTeamLogo: '',
      status: 'scheduled',
      odds: { ms1: 2.60, msX: 3.10, ms2: 2.80, kgVar: 1.90, kgYok: 1.88, alt25: 2.05, ust25: 1.75, updatedAt: new Date() },
      score: { home: null, away: null }, result: null,
      predictionDeadline: hoursFromNow(4),
    },
    {
      apiFixtureId: 900003,
      league: 'La Liga', leagueId: 140, leagueLogo: '', season: 2025,
      matchDate: today,
      kickoffTime: hoursFromNow(5),
      homeTeam: 'Real Madrid', homeTeamId: 541, homeTeamLogo: '',
      awayTeam: 'Barcelona',   awayTeamId: 529, awayTeamLogo: '',
      status: 'scheduled',
      odds: { ms1: 2.30, msX: 3.50, ms2: 3.10, kgVar: 1.72, kgYok: 2.05, alt25: 2.20, ust25: 1.65, updatedAt: new Date() },
      score: { home: null, away: null }, result: null,
      predictionDeadline: hoursFromNow(5),
    },
    // ── Yarının maçları ──
    {
      apiFixtureId: 900005,
      league: 'Premier League', leagueId: 39, leagueLogo: '', season: 2025,
      matchDate: tomorrowStr(),
      kickoffTime: tomorrowAt(19, 0),
      homeTeam: 'Liverpool',    homeTeamId: 40, homeTeamLogo: '',
      awayTeam: 'Manchester City', awayTeamId: 50, awayTeamLogo: '',
      status: 'scheduled',
      odds: { ms1: 2.75, msX: 3.20, ms2: 2.55, kgVar: 1.72, kgYok: 2.05, alt25: 2.30, ust25: 1.60, updatedAt: new Date() },
      score: { home: null, away: null }, result: null,
      predictionDeadline: tomorrowAt(19, 0),
    },
    {
      apiFixtureId: 900006,
      league: 'Süper Lig', leagueId: 203, leagueLogo: '', season: 2025,
      matchDate: tomorrowStr(),
      kickoffTime: tomorrowAt(20, 0),
      homeTeam: 'Beşiktaş',    homeTeamId: 630, homeTeamLogo: '',
      awayTeam: 'Trabzonspor', awayTeamId: 626, awayTeamLogo: '',
      status: 'scheduled',
      odds: { ms1: 2.20, msX: 3.10, ms2: 3.40, kgVar: 1.80, kgYok: 1.98, alt25: 2.10, ust25: 1.72, updatedAt: new Date() },
      score: { home: null, away: null }, result: null,
      predictionDeadline: tomorrowAt(20, 0),
    },
    {
      apiFixtureId: 900007,
      league: 'Serie A', leagueId: 135, leagueLogo: '', season: 2025,
      matchDate: tomorrowStr(),
      kickoffTime: tomorrowAt(21, 45),
      homeTeam: 'Inter Milan', homeTeamId: 505, homeTeamLogo: '',
      awayTeam: 'AC Milan',    awayTeamId: 489, awayTeamLogo: '',
      status: 'scheduled',
      odds: { ms1: 2.05, msX: 3.30, ms2: 3.60, kgVar: 1.68, kgYok: 2.10, alt25: 2.40, ust25: 1.55, updatedAt: new Date() },
      score: { home: null, away: null }, result: null,
      predictionDeadline: tomorrowAt(21, 45),
    },
    // Dünden kalmış bitmiş maç
    {
      apiFixtureId: 900004,
      league: 'Bundesliga', leagueId: 78, leagueLogo: '', season: 2025,
      matchDate: new Date(Date.now() - 86400000).toISOString().slice(0, 10),
      kickoffTime: new Date(Date.now() - 18 * 3600 * 1000),
      homeTeam: 'Bayern Münih', homeTeamId: 157, homeTeamLogo: '',
      awayTeam: 'Dortmund',     awayTeamId: 165, awayTeamLogo: '',
      status: 'finished',
      odds: { ms1: 1.55, msX: 4.20, ms2: 5.50, kgVar: 1.68, kgYok: 2.10, alt25: 2.80, ust25: 1.45, updatedAt: new Date() },
      score: { home: 3, away: 1 },
      result: { ms: '1', kg: true, total: 4 },
      predictionDeadline: new Date(Date.now() - 19 * 3600 * 1000),
    },
  ];

  const matches = await Match.insertMany(matchesRaw);
  console.log(`\n[Seed] ${matches.length} maç oluşturuldu.`);
  matches.forEach(m => console.log(`  → ${m.homeTeam} vs ${m.awayTeam} [${m.status}]`));

  // ── 4. Tahminler ────────────────────────────────────────────────────────────
  // Bugünün maçları (pending)
  const todayMatch1 = matches[0]; // Arsenal vs Chelsea
  const todayMatch2 = matches[1]; // Galatasaray vs Fenerbahçe
  const finishedMatch = matches[3]; // Bayern vs Dortmund

  const regularUsers = users.filter(u => u.role !== 'admin');

  const predictionsRaw = [
    // Bugünkü tahminler — pending
    { userId: regularUsers[0]._id, matchId: todayMatch1._id, predictionType: 'ms1', oddsAtTime: 2.10, status: 'pending', pointsEarned: null,
      snapshot: { homeTeam: 'Arsenal', awayTeam: 'Chelsea', league: 'Premier League', kickoffTime: todayMatch1.kickoffTime } },
    { userId: regularUsers[1]._id, matchId: todayMatch1._id, predictionType: 'kgVar', oddsAtTime: 1.85, status: 'pending', pointsEarned: null,
      snapshot: { homeTeam: 'Arsenal', awayTeam: 'Chelsea', league: 'Premier League', kickoffTime: todayMatch1.kickoffTime } },
    { userId: regularUsers[2]._id, matchId: todayMatch1._id, predictionType: 'ust25', oddsAtTime: 2.10, status: 'pending', pointsEarned: null,
      snapshot: { homeTeam: 'Arsenal', awayTeam: 'Chelsea', league: 'Premier League', kickoffTime: todayMatch1.kickoffTime } },
    { userId: regularUsers[0]._id, matchId: todayMatch2._id, predictionType: 'ms1', oddsAtTime: 2.60, status: 'pending', pointsEarned: null,
      snapshot: { homeTeam: 'Galatasaray', awayTeam: 'Fenerbahçe', league: 'Süper Lig', kickoffTime: todayMatch2.kickoffTime } },
    // Bitmiş maç tahminleri
    { userId: regularUsers[0]._id, matchId: finishedMatch._id, predictionType: 'ms1', oddsAtTime: 1.55, status: 'won', pointsEarned: 1.55,
      snapshot: { homeTeam: 'Bayern Münih', awayTeam: 'Dortmund', league: 'Bundesliga', kickoffTime: finishedMatch.kickoffTime } },
    { userId: regularUsers[1]._id, matchId: finishedMatch._id, predictionType: 'ms2', oddsAtTime: 5.50, status: 'lost', pointsEarned: 0,
      snapshot: { homeTeam: 'Bayern Münih', awayTeam: 'Dortmund', league: 'Bundesliga', kickoffTime: finishedMatch.kickoffTime } },
    { userId: regularUsers[2]._id, matchId: finishedMatch._id, predictionType: 'kgVar', oddsAtTime: 1.68, status: 'won', pointsEarned: 1.68,
      snapshot: { homeTeam: 'Bayern Münih', awayTeam: 'Dortmund', league: 'Bundesliga', kickoffTime: finishedMatch.kickoffTime } },
  ];

  await Prediction.insertMany(predictionsRaw);
  console.log(`\n[Seed] ${predictionsRaw.length} tahmin oluşturuldu.`);

  // ── 5. Leaderboard ──────────────────────────────────────────────────────────
  await Leaderboard.rebuildAll();
  console.log('\n[Seed] Leaderboard güncellendi.');

  // ── Özet ────────────────────────────────────────────────────────────────────
  console.log('\n' + '='.repeat(50));
  console.log('✅ SEED TAMAMLANDI');
  console.log('='.repeat(50));
  console.log('\nAdmin girişi:');
  console.log('  Email   : admin@skorio.test');
  console.log('  Şifre   : Admin1234!');
  console.log('\nTest kullanıcısı:');
  console.log('  Email   : ahmet@skorio.test');
  console.log('  Şifre   : Test1234!');
  console.log('\nSunucu: node server/index.js');
  console.log('Admin : cd admin && npm run dev\n');

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch(err => {
  console.error('[Seed] HATA:', err.message);
  process.exit(1);
});
