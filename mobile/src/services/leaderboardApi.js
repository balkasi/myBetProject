import { storage } from '../utils/storage';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

async function request(path) {
  const token = await storage.getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? 'Bir hata oluştu.');
  return data;
}

export const leaderboardApi = {
  // Sıralama listesi — period: 'alltime' | 'monthly_YYYY-MM' | 'weekly_YYYY-WXX'
  async getEntries(period, page = 1) {
    return request(`/api/leaderboard/${period}?page=${page}`);
  },

  // Kendi sıramı bul
  async getMyRank(period) {
    return request(`/api/leaderboard/${period}/me`);
  },
};
