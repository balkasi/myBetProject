'use client';
import { useEffect, useState } from 'react';
import Sidebar from '../../components/Sidebar';
import AuthGuard from '../../components/AuthGuard';
import { apiFetch } from '../../lib/api';

function StatCard({ icon, label, value, color = 'text-teal' }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-5">
      <div className="flex items-center gap-3 mb-3">
        <span className="text-2xl">{icon}</span>
        <span className="text-secondary text-sm font-medium">{label}</span>
      </div>
      <p className={`text-3xl font-bold ${color}`}>{value ?? '—'}</p>
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [resetMsg, setResetMsg] = useState('');

  useEffect(() => {
    apiFetch('/admin/stats')
      .then(setStats)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleSeasonReset() {
    if (!confirm('⚠️ Haftalık ve aylık puanlar sıfırlanacak. Emin misiniz?')) return;
    setResetting(true);
    try {
      const data = await apiFetch('/admin/season/reset', { method: 'POST' });
      setResetMsg(data.message);
    } catch (err) {
      setResetMsg('Hata: ' + err.message);
    } finally {
      setResetting(false);
    }
  }

  return (
    <AuthGuard>
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8">
          <div className="max-w-5xl mx-auto">
            {/* Başlık */}
            <div className="flex items-center justify-between mb-8">
              <div>
                <h1 className="text-2xl font-bold text-primary">Dashboard</h1>
                <p className="text-secondary text-sm mt-1">Genel Bakış</p>
              </div>
              <button
                onClick={handleSeasonReset}
                disabled={resetting}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber/40 text-amber text-sm font-semibold hover:bg-amber/10 disabled:opacity-50 transition-colors"
              >
                🔄 {resetting ? 'Sıfırlanıyor...' : 'Sezonu Sıfırla'}
              </button>
            </div>

            {resetMsg && (
              <div className="mb-6 bg-teal/10 border border-teal/30 rounded-xl px-4 py-3 text-teal text-sm">
                ✓ {resetMsg}
              </div>
            )}

            {/* Stat Kartları */}
            {loading ? (
              <div className="text-secondary text-sm">Yükleniyor...</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <StatCard icon="👥" label="Toplam Kullanıcı"      value={stats?.totalUsers}                color="text-teal" />
                <StatCard icon="⚽" label="Bugünün Maçları"       value={stats?.todayMatches}              color="text-amber" />
                <StatCard icon="🎯" label="Toplam Tahmin"          value={stats?.totalPredictions}          color="text-primary" />
                <StatCard icon="🏆" label="Dağıtılan Puan"         value={stats?.totalPointsDistributed}   color="text-green" />
              </div>
            )}

            {/* Hızlı Linkler */}
            <div className="bg-card border border-border rounded-2xl p-6">
              <h2 className="text-sm font-bold text-secondary uppercase tracking-widest mb-4">
                Hızlı Erişim
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a href="/users"
                  className="flex items-center gap-3 p-4 rounded-xl bg-bg border border-border hover:border-teal/40 transition-colors group">
                  <span className="text-xl">👥</span>
                  <div>
                    <p className="text-sm font-semibold text-primary group-hover:text-teal transition-colors">
                      Kullanıcı Listesi
                    </p>
                    <p className="text-xs text-secondary">Ara, görüntüle, askıya al</p>
                  </div>
                </a>
                <div className="flex items-center gap-3 p-4 rounded-xl bg-bg border border-border opacity-50 cursor-not-allowed">
                  <span className="text-xl">📈</span>
                  <div>
                    <p className="text-sm font-semibold text-primary">İstatistikler</p>
                    <p className="text-xs text-secondary">Yakında</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </AuthGuard>
  );
}
