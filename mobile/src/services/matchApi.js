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

export const matchApi = {
  // Belirli bir tarihin maçlarını çek (varsayılan: bugün)
  async getMatches(date) {
    return request(`/api/matches?date=${date}`);
  },
};
