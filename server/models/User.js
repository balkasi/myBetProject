const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// ── Sub-schema: FCM Token kaydı ───────────────────────────────────────────────
const fcmTokenSchema = new mongoose.Schema(
  {
    token: { type: String, required: true },
    device: { type: String, default: 'unknown' }, // 'ios' | 'android'
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

// ── Ana Schema ────────────────────────────────────────────────────────────────
const userSchema = new mongoose.Schema(
  {
    // ── Public (leaderboard + profil sayfasında görünür) ──────────────────────
    username: {
      type: String,
      required: [true, 'Kullanıcı adı zorunludur.'],
      unique: true,
      lowercase: true,
      trim: true,
      minlength: [3, 'Kullanıcı adı en az 3 karakter olmalıdır.'],
      maxlength: [20, 'Kullanıcı adı en fazla 20 karakter olabilir.'],
      match: [/^[a-z0-9_]+$/, 'Sadece harf, rakam ve alt çizgi kullanılabilir.'],
    },
    avatarUrl: { type: String, default: '' },

    // Puanlar — cron job ve puan güncelleme servisi tarafından yazılır
    totalPoints: { type: Number, default: 0, min: 0 },
    weeklyPoints: { type: Number, default: 0, min: 0 },
    monthlyPoints: { type: Number, default: 0, min: 0 },

    // İstatistik
    predictionCount: { type: Number, default: 0, min: 0 },
    correctCount: { type: Number, default: 0, min: 0 },

    // Leaderboard sırası — cron job tarafından güncellenir
    rank: { type: Number, default: 0 },

    isActive: { type: Boolean, default: true },

    // ── Private (sadece kendi kullanıcı + admin API'si görebilir) ─────────────
    firstName: { type: String, required: [true, 'Ad zorunludur.'], trim: true },
    lastName: { type: String, required: [true, 'Soyad zorunludur.'], trim: true },
    email: {
      type: String,
      required: [true, 'E-posta zorunludur.'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Geçerli bir e-posta adresi girin.'],
    },
    phone: {
      type: String,
      required: [true, 'Telefon zorunludur.'],
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false }, // select:false → sorgularda otomatik gizlenir

    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },

    // KVKK — hukuki kayıt
    kvkkApprovedAt: { type: Date },
    kvkkVersion: { type: String, default: 'v1.0' },

    // Hesap yönetimi
    lastLoginAt: { type: Date },
    suspendedAt: { type: Date, default: null },
    suspendedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

    // FCM — birden fazla cihaz desteklenir
    fcmTokens: { type: [fcmTokenSchema], default: [] },
  },
  {
    timestamps: true, // createdAt, updatedAt otomatik eklenir
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ── Virtual: İsabet yüzdesi (hesaplanır, saklanmaz) ──────────────────────────
userSchema.virtual('accuracy').get(function () {
  if (this.predictionCount === 0) return 0;
  return parseFloat(((this.correctCount / this.predictionCount) * 100).toFixed(1));
});

// ── Method: Şifre doğrulama ───────────────────────────────────────────────────
userSchema.methods.comparePassword = async function (plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

// ── Pre-save Hook: Şifre hashleme ────────────────────────────────────────────
userSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash')) return next();
  this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
  next();
});

// ── Indexler ──────────────────────────────────────────────────────────────────
// username ve email zaten unique:true ile index'lendi.

// Leaderboard sıralaması için — DESC sıralama
userSchema.index({ totalPoints: -1 });
userSchema.index({ weeklyPoints: -1 });
userSchema.index({ monthlyPoints: -1 });

// Admin paneli: aktif kullanıcı listesi + sıralama
userSchema.index({ isActive: 1, totalPoints: -1 });

// Admin arama: ad/soyad/telefon araması text index ile
userSchema.index(
  { firstName: 'text', lastName: 'text', email: 'text', phone: 'text', username: 'text' },
  { name: 'admin_user_search' }
);

// ── Static: Public projeksiyon (gerçek kimlik gizli) ─────────────────────────
userSchema.statics.PUBLIC_FIELDS =
  'username avatarUrl totalPoints weeklyPoints monthlyPoints predictionCount correctCount rank isActive createdAt';

// ── Static: Private projeksiyon (admin için) ─────────────────────────────────
userSchema.statics.ADMIN_FIELDS =
  'username avatarUrl totalPoints weeklyPoints monthlyPoints predictionCount correctCount rank isActive firstName lastName email phone role kvkkApprovedAt kvkkVersion lastLoginAt suspendedAt suspendedBy createdAt';

const User = mongoose.model('User', userSchema);
module.exports = User;
