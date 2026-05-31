const jwt = require('jsonwebtoken');
const User = require('../models/User');

// JWT doğrulama — korunan route'lar için
async function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Yetkilendirme token\'ı eksik.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Kullanıcının hâlâ aktif olup olmadığını kontrol et
    const user = await User.findById(decoded.userId).select('isActive role').lean();
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Hesap bulunamadı veya askıya alındı.' });
    }
    req.user = { id: decoded.userId, role: user.role };
    next();
  } catch {
    return res.status(401).json({ error: 'Geçersiz veya süresi dolmuş token.' });
  }
}

// Admin kontrolü — requireAuth'tan sonra zincire ekle
function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Bu işlem için admin yetkisi gereklidir.' });
  }
  next();
}

module.exports = { requireAuth, requireAdmin };
