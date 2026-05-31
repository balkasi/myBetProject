import * as admin from 'firebase-admin';
import { onRequest } from 'firebase-functions/v2/https';
import { UserPublic, UserPrivate } from '../types';

const db = admin.firestore();

// Kayıt isteği — client'dan çağrılır (Firebase Auth kaydından sonra).
// Auth trigger yerine HTTP fonksiyon kullandık: böylece KVKK verilerini
// güvenli biçimde client'dan alıp iki koleksiyona ayrı yazabiliriz.
export const registerUser = onRequest(
  { cors: true },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method Not Allowed' });
      return;
    }

    const authHeader = req.headers.authorization ?? '';
    const idToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7)
      : null;

    if (!idToken) {
      res.status(401).json({ error: 'Token eksik.' });
      return;
    }

    let decodedToken: admin.auth.DecodedIdToken;
    try {
      decodedToken = await admin.auth().verifyIdToken(idToken);
    } catch {
      res.status(401).json({ error: 'Geçersiz token.' });
      return;
    }

    const { uid } = decodedToken;
    const { firstName, lastName, email, phone, username, kvkkVersion } = req.body;

    if (!firstName || !lastName || !email || !phone || !username || !kvkkVersion) {
      res.status(400).json({ error: 'Tüm alanlar zorunludur.' });
      return;
    }

    // Kullanıcı adı benzersizlik kontrolü
    const usernameSnap = await db
      .collection('users')
      .where('username', '==', username.toLowerCase())
      .limit(1)
      .get();

    if (!usernameSnap.empty) {
      res.status(409).json({ error: 'Bu kullanıcı adı zaten alınmış.' });
      return;
    }

    const now = admin.firestore.Timestamp.now();

    const publicData: UserPublic = {
      username: username.toLowerCase(),
      avatarUrl: '',
      totalPoints: 0,
      weeklyPoints: 0,
      monthlyPoints: 0,
      predictionCount: 0,
      correctCount: 0,
      rank: 0,
      isActive: true,
      createdAt: now,
    };

    const privateData: UserPrivate = {
      firstName,
      lastName,
      email,
      phone,
      role: 'user',
      kvkkApprovedAt: now,
      kvkkVersion,
      lastLoginAt: now,
      suspendedAt: null,
      suspendedBy: null,
    };

    const batch = db.batch();
    batch.set(db.collection('users').doc(uid), publicData);
    batch.set(db.collection('userPrivate').doc(uid), privateData);
    await batch.commit();

    // Auth display name'i güncelle
    await admin.auth().updateUser(uid, { displayName: username.toLowerCase() });

    res.status(201).json({ success: true, username: username.toLowerCase() });
  }
);

// Admin tarafından kullanıcıya admin rolü atama
export const setAdminRole = onRequest(
  { cors: false }, // Sadece sunucu tarafı çağrılır
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).end();
      return;
    }

    // Bu endpoint'i yalnızca yetkili server-to-server çağrılar kullanır.
    // Production'da bir secret key ile koruyun.
    const serverSecret = req.headers['x-admin-secret'];
    if (serverSecret !== process.env.ADMIN_SECRET) {
      res.status(403).json({ error: 'Yetkisiz.' });
      return;
    }

    const { targetUserId } = req.body;
    if (!targetUserId) {
      res.status(400).json({ error: 'targetUserId zorunludur.' });
      return;
    }

    await admin.auth().setCustomUserClaims(targetUserId, { role: 'admin' });
    await db.collection('userPrivate').doc(targetUserId).update({ role: 'admin' });

    res.status(200).json({ success: true });
  }
);
