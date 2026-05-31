'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, saveToken } from '../../lib/api';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (data.user?.role !== 'admin' && data.user?.role !== undefined) {
        setError('Bu hesabın admin yetkisi yok.');
        return;
      }
      saveToken(data.token);
      router.replace('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full border-2 border-teal mb-4">
            <span className="text-3xl">⚽</span>
          </div>
          <h1 className="text-2xl font-bold tracking-widest text-primary">SKORIO</h1>
          <p className="text-secondary text-sm mt-1">Admin Paneli</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="bg-card border border-border rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-bold text-secondary tracking-widest uppercase mb-2">
            Yönetici Girişi
          </h2>

          {error && (
            <div className="bg-red/10 border border-red/30 rounded-lg px-4 py-3 text-red text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-secondary uppercase tracking-wide mb-1.5">
              E-posta
            </label>
            <input
              type="email" required value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="admin@skorio.test"
              className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-primary text-sm focus:outline-none focus:border-teal transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-secondary uppercase tracking-wide mb-1.5">
              Şifre
            </label>
            <input
              type="password" required value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-primary text-sm focus:outline-none focus:border-teal transition-colors"
            />
          </div>

          <button
            type="submit" disabled={loading}
            className="w-full bg-teal hover:bg-teal/90 disabled:bg-locked text-bg font-bold py-3 rounded-xl text-sm tracking-widest transition-colors"
          >
            {loading ? 'Giriş yapılıyor...' : 'GİRİŞ YAP'}
          </button>
        </form>
      </div>
    </div>
  );
}
