import axios from 'axios';
import { ApiFixture, ApiOdds } from '../types';

const BASE_URL = 'https://v3.football.api-sports.io';

const client = axios.create({
  baseURL: BASE_URL,
  headers: {
    'x-apisports-key': process.env.API_FOOTBALL_KEY ?? '',
  },
  timeout: 15000,
});

// Günde maksimum 2 istek — her fonksiyon yalnızca 1 istek atar.

export async function fetchTodayFixtures(date: string): Promise<ApiFixture[]> {
  const res = await client.get('/fixtures', {
    params: { date, timezone: 'Europe/Istanbul' },
  });
  return res.data.response as ApiFixture[];
}

export async function fetchFixtureOdds(fixtureId: number): Promise<ApiOdds | null> {
  const res = await client.get('/odds', {
    params: { fixture: fixtureId, bookmaker: 8 }, // bookmaker 8 = Bet365
  });
  const results = res.data.response as ApiOdds[];
  return results.length > 0 ? results[0] : null;
}

export async function fetchFinishedFixtures(date: string): Promise<ApiFixture[]> {
  const res = await client.get('/fixtures', {
    params: { date, status: 'FT-AET-PEN', timezone: 'Europe/Istanbul' },
  });
  return res.data.response as ApiFixture[];
}

// API-Football'dan gelen oran adlarını iç tiplere çevirir
export function parseOdds(apiOdds: ApiOdds): Partial<Record<string, number>> {
  const result: Record<string, number> = {};

  for (const bookmaker of apiOdds.bookmakers) {
    for (const bet of bookmaker.bets) {
      if (bet.name === 'Match Winner') {
        for (const v of bet.values) {
          if (v.value === 'Home') result['ms1'] = parseFloat(v.odd);
          if (v.value === 'Draw') result['msX'] = parseFloat(v.odd);
          if (v.value === 'Away') result['ms2'] = parseFloat(v.odd);
        }
      }
      if (bet.name === 'Both Teams Score') {
        for (const v of bet.values) {
          if (v.value === 'Yes') result['kgVar'] = parseFloat(v.odd);
          if (v.value === 'No') result['kgYok'] = parseFloat(v.odd);
        }
      }
      if (bet.name === 'Goals Over/Under') {
        for (const v of bet.values) {
          if (v.value === 'Under 2.5') result['alt25'] = parseFloat(v.odd);
          if (v.value === 'Over 2.5') result['ust25'] = parseFloat(v.odd);
        }
      }
    }
  }

  return result;
}
