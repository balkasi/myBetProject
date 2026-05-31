import * as admin from 'firebase-admin';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { format } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';
import {
  fetchTodayFixtures,
  fetchFixtureOdds,
  parseOdds,
} from '../helpers/apiFootball';
import { Match, MatchOdds } from '../types';

const db = admin.firestore();
const TIMEZONE = 'Europe/Istanbul';

// Her gün 09:00 (Istanbul) — API'den günün maçlarını ve oranlarını çeker.
// Bu fonksiyon günlük 1 API isteği kotasını kullanır.
export const fetchDailyMatches = onSchedule(
  {
    schedule: '0 9 * * *',
    timeZone: TIMEZONE,
    secrets: ['API_FOOTBALL_KEY'],
  },
  async () => {
    const nowInTurkey = toZonedTime(new Date(), TIMEZONE);
    const dateStr = format(nowInTurkey, 'yyyy-MM-dd');

    console.log(`[fetchDailyMatches] Tarih: ${dateStr}`);

    const fixtures = await fetchTodayFixtures(dateStr);
    console.log(`[fetchDailyMatches] ${fixtures.length} maç bulundu.`);

    const batch = db.batch();
    const now = admin.firestore.Timestamp.now();

    for (const fixture of fixtures) {
      const matchId = String(fixture.fixture.id);
      const kickoffTime = admin.firestore.Timestamp.fromDate(
        new Date(fixture.fixture.date)
      );

      // Oranları çek (aynı API isteğinin parçası — fixture bulk çekerken odds embedded geliyorsa kullan)
      const apiOdds = await fetchFixtureOdds(fixture.fixture.id);
      const parsedOdds = apiOdds ? parseOdds(apiOdds) : {};

      const odds: MatchOdds = {
        ms1: parsedOdds['ms1'] ?? 0,
        msX: parsedOdds['msX'] ?? 0,
        ms2: parsedOdds['ms2'] ?? 0,
        kgVar: parsedOdds['kgVar'] ?? 0,
        kgYok: parsedOdds['kgYok'] ?? 0,
        alt25: parsedOdds['alt25'] ?? 0,
        ust25: parsedOdds['ust25'] ?? 0,
        oddsUpdatedAt: now,
      };

      const matchData: Partial<Match> = {
        apiFixtureId: fixture.fixture.id,
        league: fixture.league.name,
        leagueId: fixture.league.id,
        leagueLogo: fixture.league.logo,
        season: fixture.league.season,
        matchDate: dateStr,
        kickoffTime,
        homeTeam: fixture.teams.home.name,
        homeTeamId: fixture.teams.home.id,
        homeTeamLogo: fixture.teams.home.logo,
        awayTeam: fixture.teams.away.name,
        awayTeamId: fixture.teams.away.id,
        awayTeamLogo: fixture.teams.away.logo,
        status: 'scheduled',
        odds,
        score: { home: null, away: null },
        result: null,
        predictionDeadline: kickoffTime,
        updatedAt: now,
        createdAt: now,
      };

      const ref = db.collection('matches').doc(matchId);
      // merge: true → maç zaten varsa (tekrar çalışma) üstüne yazar, veri kaybı olmaz
      batch.set(ref, matchData, { merge: true });
    }

    await batch.commit();
    console.log(`[fetchDailyMatches] ${fixtures.length} maç Firestore'a yazıldı.`);
  }
);
