import * as admin from 'firebase-admin';

admin.initializeApp();

// ── Scheduled Functions ───────────────────────────────────────────────────────
export { fetchDailyMatches } from './scheduled/fetchMatches';
export { evaluateDailyPredictions } from './scheduled/evaluatePredictions';

// ── Auth / Kayıt ──────────────────────────────────────────────────────────────
export { registerUser, setAdminRole } from './auth/onUserCreated';
