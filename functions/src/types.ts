// ── Firestore Veri Modeli Tipleri ─────────────────────────────────────────────

export type PredictionType = 'ms1' | 'msX' | 'ms2' | 'kgVar' | 'kgYok' | 'alt25' | 'ust25';
export type MatchStatus = 'scheduled' | 'live' | 'finished' | 'cancelled';
export type PredictionStatus = 'pending' | 'won' | 'lost' | 'cancelled';
export type LeaderboardPeriod = 'alltime' | `monthly_${string}` | `weekly_${string}`;

// ── users/{userId} ────────────────────────────────────────────────────────────

export interface UserPublic {
  username: string;
  avatarUrl: string;
  totalPoints: number;
  weeklyPoints: number;
  monthlyPoints: number;
  predictionCount: number;
  correctCount: number;
  rank: number;
  isActive: boolean;
  createdAt: FirebaseFirestore.Timestamp;
}

// ── userPrivate/{userId} ──────────────────────────────────────────────────────

export interface UserPrivate {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: 'user' | 'admin';
  kvkkApprovedAt: FirebaseFirestore.Timestamp;
  kvkkVersion: string;
  lastLoginAt: FirebaseFirestore.Timestamp;
  suspendedAt: FirebaseFirestore.Timestamp | null;
  suspendedBy: string | null;
}

// ── matches/{matchId} ─────────────────────────────────────────────────────────

export interface MatchOdds {
  ms1: number;
  msX: number;
  ms2: number;
  kgVar: number;
  kgYok: number;
  alt25: number;
  ust25: number;
  oddsUpdatedAt: FirebaseFirestore.Timestamp;
}

export interface MatchScore {
  home: number | null;
  away: number | null;
}

export interface MatchResult {
  ms: '1' | 'X' | '2' | null;
  kg: boolean | null;
  total: number | null;
}

export interface Match {
  apiFixtureId: number;
  league: string;
  leagueId: number;
  leagueLogo: string;
  season: number;
  matchDate: string; // "YYYY-MM-DD"
  kickoffTime: FirebaseFirestore.Timestamp;
  homeTeam: string;
  homeTeamId: number;
  homeTeamLogo: string;
  awayTeam: string;
  awayTeamId: number;
  awayTeamLogo: string;
  status: MatchStatus;
  odds: MatchOdds;
  score: MatchScore;
  result: MatchResult | null;
  predictionDeadline: FirebaseFirestore.Timestamp;
  updatedAt: FirebaseFirestore.Timestamp;
  createdAt: FirebaseFirestore.Timestamp;
}

// ── predictions/{userId_matchId} ─────────────────────────────────────────────

export interface PredictionSnapshot {
  homeTeam: string;
  awayTeam: string;
  league: string;
  kickoffTime: FirebaseFirestore.Timestamp;
}

export interface Prediction {
  userId: string;
  matchId: string;
  snapshot: PredictionSnapshot;
  predictionType: PredictionType;
  oddsAtTime: number;
  status: PredictionStatus;
  pointsEarned: number | null;
  createdAt: FirebaseFirestore.Timestamp;
  updatedAt: FirebaseFirestore.Timestamp;
}

// ── leaderboard/{period}/entries/{userId} ─────────────────────────────────────

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatarUrl: string;
  points: number;
  predictionCount: number;
  correctCount: number;
  updatedAt: FirebaseFirestore.Timestamp;
}

// ── API-Football API Tipleri ──────────────────────────────────────────────────

export interface ApiFixture {
  fixture: {
    id: number;
    date: string;
    status: { short: string };
  };
  league: {
    id: number;
    name: string;
    logo: string;
    season: number;
  };
  teams: {
    home: { id: number; name: string; logo: string };
    away: { id: number; name: string; logo: string };
  };
  goals: {
    home: number | null;
    away: number | null;
  };
}

export interface ApiOdds {
  fixture: { id: number };
  bookmakers: Array<{
    bets: Array<{
      name: string;
      values: Array<{ value: string; odd: string }>;
    }>;
  }>;
}
