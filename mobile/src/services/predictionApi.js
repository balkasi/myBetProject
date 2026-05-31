import { storage } from '../utils/storage';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

async function request(path, options = {}) {
  const token = await storage.getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? 'Bir hata oluştu.');
  return data;
}

export const predictionApi = {
  // Belirli tarihteki kendi tahminlerimi çek
  async getMyPredictions(date) {
    return request(`/api/predictions/me?date=${date}`);
  },

  // Yeni tahmin oluştur
  async create(matchId, predictionType) {
    return request('/api/predictions', {
      method: 'POST',
      body: JSON.stringify({ matchId, predictionType }),
    });
  },

  // Mevcut tahmini güncelle (maç başlamadan önce)
  async update(predictionId, predictionType) {
    return request(`/api/predictions/${predictionId}`, {
      method: 'PATCH',
      body: JSON.stringify({ predictionType }),
    });
  },
};
