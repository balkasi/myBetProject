const mongoose = require('mongoose');

// ── Sub-schema: Oranlar ───────────────────────────────────────────────────────
const oddsSchema = new mongoose.Schema(
  {
    ms1: { type: Number, default: 0 },   // Ev sahibi kazanır
    msX: { type: Number, default: 0 },   // Beraberlik
    ms2: { type: Number, default: 0 },   // Deplasman kazanır
    kgVar: { type: Number, default: 0 }, // Karşılıklı gol var
    kgYok: { type: Number, default: 0 }, // Karşılıklı gol yok
    alt25: { type: Number, default: 0 }, // 2.5 Altı
    ust25: { type: Number, default: 0 }, // 2.5 Üstü
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

// ── Sub-schema: Skor ──────────────────────────────────────────────────────────
const scoreSchema = new mongoose.Schema(
  {
    home: { type: Number, default: null },
    away: { type: Number, default: null },
  },
  { _id: false }
);

// ── Sub-schema: Sonuç (cron job 02:00'da doldurur) ───────────────────────────
const resultSchema = new mongoose.Schema(
  {
    ms: { type: String, enum: ['1', 'X', '2'], default: null }, // Maç sonucu
    kg: { type: Boolean, default: null },                        // Karşılıklı gol
    total: { type: Number, default: null },                      // Toplam gol
  },
  { _id: false }
);

// ── Ana Schema ────────────────────────────────────────────────────────────────
const matchSchema = new mongoose.Schema(
  {
    // API-Football kimliği — tekrar çekimde çakışma önler
    apiFixtureId: {
      type: Number,
      required: true,
      unique: true,
    },

    // Lig bilgileri
    league: { type: String, required: true },
    leagueId: { type: Number, required: true },
    leagueLogo: { type: String, default: '' },
    season: { type: Number, required: true },

    // Tarih & saat
    // "YYYY-MM-DD" string olarak tutulur — günlük sorgularda index kolaylığı sağlar
    matchDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'matchDate YYYY-MM-DD formatında olmalıdır.'],
    },
    kickoffTime: { type: Date, required: true },

    // Takımlar
    homeTeam: { type: String, required: true },
    homeTeamId: { type: Number, required: true },
    homeTeamLogo: { type: String, default: '' },
    awayTeam: { type: String, required: true },
    awayTeamId: { type: Number, required: true },
    awayTeamLogo: { type: String, default: '' },

    // Durum
    // cancelled: İptal edilen maç — tahminler 'cancelled' olur, puan verilmez.
    status: {
      type: String,
      enum: ['scheduled', 'live', 'finished', 'cancelled'],
      default: 'scheduled',
    },

    odds: { type: oddsSchema, default: () => ({}) },
    score: { type: scoreSchema, default: () => ({}) },

    // result: null iken maç bitmemiş demektir
    result: { type: resultSchema, default: null },

    // Tahmin son tarihi = kickoffTime (ayrı alan: gelecekte esnetmek kolaylaşır)
    predictionDeadline: { type: Date, required: true },
  },
  {
    timestamps: true,
  }
);

// ── Indexler ──────────────────────────────────────────────────────────────────

// 09:00 cron job: Bugünün scheduled maçlarını çek
matchSchema.index({ matchDate: 1, status: 1 });

// Ana ekran sıralaması: Bugünün maçları kickoff saatine göre
matchSchema.index({ matchDate: 1, kickoffTime: 1 });

// 02:00 cron job: Dünkü bitmemiş/live maçları bul ve değerlendir
matchSchema.index({ status: 1, kickoffTime: 1 });

// apiFixtureId zaten unique:true ile indexlendi (API sync için)

const Match = mongoose.model('Match', matchSchema);
module.exports = Match;
