const admin = require('firebase-admin');

// Firebase Admin SDK — sadece FCM için kullanılır (DB yok, Auth yok)
// serviceAccountKey.json → Firebase Console > Project Settings > Service Accounts
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(
      require('../config/serviceAccountKey.json')
    ),
  });
}

const messaging = admin.messaging();

/**
 * Tek bir FCM token'a bildirim gönderir.
 * Geçersiz token hatası alınırsa token DB'den temizlenir.
 */
async function sendToToken(token, { title, body, data = {} }) {
  try {
    await messaging.send({
      token,
      notification: { title, body },
      data,
      android: { priority: 'high' },
      apns: { payload: { aps: { sound: 'default' } } },
    });
    return { success: true };
  } catch (err) {
    // registration-token-not-registered: cihaz uygulamayı silmiş
    const isInvalidToken =
      err.code === 'messaging/registration-token-not-registered' ||
      err.code === 'messaging/invalid-registration-token';
    return { success: false, invalidToken: isInvalidToken };
  }
}

/**
 * Çok sayıda token'a toplu bildirim gönderir (sendEachForMulticast).
 * Geçersiz token'ları döndürür — çağıran taraf DB'yi temizler.
 */
async function sendMulticast(tokens, { title, body, data = {} }) {
  if (tokens.length === 0) return { successCount: 0, invalidTokens: [] };

  // FCM tekil batch limiti 500 token
  const chunks = [];
  for (let i = 0; i < tokens.length; i += 500) {
    chunks.push(tokens.slice(i, i + 500));
  }

  let successCount = 0;
  const invalidTokens = [];

  for (const chunk of chunks) {
    const response = await messaging.sendEachForMulticast({
      tokens: chunk,
      notification: { title, body },
      data,
      android: { priority: 'high' },
      apns: { payload: { aps: { sound: 'default' } } },
    });

    successCount += response.successCount;

    response.responses.forEach((res, idx) => {
      if (!res.success) {
        const code = res.error?.code ?? '';
        if (
          code === 'messaging/registration-token-not-registered' ||
          code === 'messaging/invalid-registration-token'
        ) {
          invalidTokens.push(chunk[idx]);
        }
      }
    });
  }

  return { successCount, invalidTokens };
}

/**
 * Tüm aktif kullanıcılara toplu bildirim gönderir.
 * Geçersiz token'lar otomatik olarak kullanıcı dökümanından temizlenir.
 */
async function notifyAllUsers(notification) {
  const User = require('../models/User');

  // Tüm aktif kullanıcıların FCM token'larını çek
  const users = await User.find(
    { isActive: true, 'fcmTokens.0': { $exists: true } },
    { _id: 1, fcmTokens: 1 }
  ).lean();

  const tokenToUser = {};
  const allTokens = [];

  for (const user of users) {
    for (const t of user.fcmTokens) {
      tokenToUser[t.token] = user._id;
      allTokens.push(t.token);
    }
  }

  console.log(`[FCM] ${allTokens.length} token'a bildirim gönderiliyor...`);

  const { successCount, invalidTokens } = await sendMulticast(allTokens, notification);

  // Geçersiz token'ları kullanıcı dökümanlarından temizle
  if (invalidTokens.length > 0) {
    await User.bulkWrite(
      invalidTokens.map((token) => ({
        updateOne: {
          filter: { _id: tokenToUser[token] },
          update: { $pull: { fcmTokens: { token } } },
        },
      }))
    );
    console.log(`[FCM] ${invalidTokens.length} geçersiz token temizlendi.`);
  }

  console.log(`[FCM] Gönderim tamamlandı. Başarılı: ${successCount}/${allTokens.length}`);
}

module.exports = { sendToToken, sendMulticast, notifyAllUsers };
