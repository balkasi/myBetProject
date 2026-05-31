import { storage } from '../utils/storage';

// VPS adresini .env veya app.config.js üzerinden alın
const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

async function request(path, options = {}) {
  const token = await storage.getToken();

  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error ?? 'Bir hata oluştu.');
  }

  return data;
}

export const authApi = {
  /**
   * Yeni kullanıcı kaydı.
   * Başarılı olursa JWT token ve user bilgilerini AsyncStorage'a kaydeder.
   */
  async register({ firstName, lastName, username, email, phone, password, kvkkVersion }) {
    const data = await request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ firstName, lastName, username, email, phone, password, kvkkVersion }),
    });

    await storage.saveToken(data.token);
    await storage.saveUser(data.user);

    return data;
  },

  /**
   * Giriş yapma.
   */
  async login({ email, password }) {
    const data = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    await storage.saveToken(data.token);
    await storage.saveUser(data.user);

    return data;
  },

  /**
   * Kullanıcı adı benzersizlik kontrolü (canlı önizleme için).
   * 400ms debounce ile çağrılması önerilir.
   */
  async checkUsername(username) {
    const data = await request(`/api/auth/check-username?username=${encodeURIComponent(username)}`);
    return data.available; // boolean
  },

  async logout() {
    await storage.clear();
  },
};
