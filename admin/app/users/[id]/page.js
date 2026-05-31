'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Sidebar from '../../../components/Sidebar';
import AuthGuard from '../../../components/AuthGuard';
import { apiFetch } from '../../../lib/api';

const TYPE_LABELS = {
  ms1: 'MS 1', msX: 'X', ms2: 'MS 2',
  kgVar: 'KG Var', kgYok: 'KG Yok',
  alt25: '2.5 Alt', ust25: '2.5 Üst',
};

const STATUS_STYLES = {
  won:       'bg-green/10 text-green border-green/30',
  lost:      'bg-red/10 text-red border-red/30',
  pending:   'bg-amber/10 text-amber border-amber/30',
  cancelled: 'bg-locked/20 text-secondary border-locked/30',
};

const STATUS_LABELS = { won: '✓ Tuttu', lost: '✗ Tutmadı', pending: '⏳ Bekliyor', cancelled: '— İptal' };

function InfoRow({ label, value, valueClass = 'text-primary' }) {
  return (
    <div className="flex items-start justify-between py-3 border-b border-border/50 last:border-0">
      <span className="text-secondary text-sm">{label}</span>
      <span className={`text-sm font-medium text-right max-w-xs ${valueClass}`}>{value ?? '—'}</span>
    </div>
  );
}

export default function UserDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [predictions, setPredictions] = useState([]);
  const [predPagination, setPredPagination] = useState(null);
  const [predPage, setPredPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [suspending, setSuspending] = useState(false);

  useEffect(() => {
    Promise.all([
      apiFetch(`/admin/users/${id}`),
      apiFetch(`/admin/users/${id}/predictions?page=1`),
    ]).then(([u, p]) => {
      setUser(u);
      setPredictions(p.predictions);
      setPredPagination(p.pagination);
    }).catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  async function loadMorePredictions(nextPage) {
    const data = await apiFetch(`/admin/users/${id}/predictions?page=${nextPage}`);
    setPredictions(prev => nextPage === 1 ? data.predictions : [...prev, ...data.predictions]);
    setPredPagination(data.pagination);
    setPredPage(nextPage);
  }

  async function handleSuspend() {
    const action = user.isActive ? 'askıya almak' : 'aktif etmek';
    if (!confirm(`Bu hesabı ${action} istediğinize emin misiniz?`)) return;
    setSuspending(true);
    try {
      const data = await apiFetch(`/admin/users/${id}/suspend`, { method: 'PATCH' });
      setUser(prev => ({ ...prev, isActive: data.isActive }));
    } catch (err) {
      alert('Hata: ' + err.message);
    } finally {
      setSuspending(false);
    }
  }

  if (loading) {
    return (
      <AuthGuard>
        <div className="flex min-h-screen">
          <Sidebar />
          <main className="flex-1 flex items-center justify-center text-secondary text-sm">Yükleniyor...</main>
        </div>
      </AuthGuard>
    );
  }

  if (!user) {
    return (
      <AuthGuard>
        <div className="flex min-h-screen">
          <Sidebar />
          <main className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <p className="text-secondary mb-4">Kullanıcı bulunamadı.</p>
              <Link href="/users" className="text-teal text-sm hover:underline">← Geri Dön</Link>
            </div>
          </main>
        </div>
      </AuthGuard>
    );
  }

  const accuracy = user.predictionCount > 0
    ? ((user.correctCount / user.predictionCount) * 100).toFixed(1)
    : '0';

  return (
    <AuthGuard>
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8">
          <div className="max-w-5xl mx-auto">
            {/* Geri + başlık */}
            <div className="flex items-center gap-3 mb-6">
              <Link href="/users" className="text-secondary hover:text-teal text-sm transition-colors">
                ← Kullanıcılar
              </Link>
              <span className="text-border">/</span>
              <span className="text-primary text-sm font-semibold">@{user.username}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Sol: Profil */}
              <div className="lg:col-span-1 space-y-4">
                {/* Avatar + temel bilgi */}
                <div className="bg-card border border-border rounded-2xl p-6 text-center">
                  <div className="w-20 h-20 rounded-full bg-bg border-2 border-teal flex items-center justify-center mx-auto mb-3">
                    <span className="text-3xl font-bold text-teal">
                      {user.username[0].toUpperCase()}
                    </span>
                  </div>
                  <p className="text-lg font-bold text-teal">@{user.username}</p>
                  <p className="text-primary font-medium">{user.firstName} {user.lastName}</p>
                  <span className={`inline-flex mt-2 px-3 py-1 rounded-full text-xs font-semibold border ${user.isActive ? 'bg-green/10 text-green border-green/30' : 'bg-red/10 text-red border-red/30'}`}>
                    {user.isActive ? 'Aktif' : 'Askıda'}
                  </span>
                </div>

                {/* Stat kartları */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Puan', value: Number(user.totalPoints).toFixed(1), color: 'text-amber' },
                    { label: 'Tahmin', value: user.predictionCount, color: 'text-primary' },
                    { label: 'İsabet', value: `%${accuracy}`, color: 'text-teal' },
                  ].map(s => (
                    <div key={s.label} className="bg-card border border-border rounded-xl p-3 text-center">
                      <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
                      <p className="text-secondary text-xs mt-0.5">{s.label}</p>
                    </div>
                  ))}
                </div>

                {/* Kişisel veri */}
                <div className="bg-card border border-border rounded-2xl p-5">
                  <h3 className="text-xs font-bold text-secondary uppercase tracking-widest mb-3">
                    🔒 Kişisel Bilgiler
                  </h3>
                  <InfoRow label="E-posta"   value={user.email} />
                  <InfoRow label="Telefon"   value={user.phone} />
                  <InfoRow label="KVKK"      value={user.kvkkVersion} valueClass="text-teal" />
                  <InfoRow label="Kayıt"     value={user.createdAt ? new Date(user.createdAt).toLocaleDateString('tr-TR') : '—'} />
                  <InfoRow label="Son Giriş" value={user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleDateString('tr-TR') : 'Hiç'} />
                </div>

                {/* Aksiyonlar */}
                <div className="space-y-2">
                  <button
                    onClick={handleSuspend}
                    disabled={suspending}
                    className={`w-full py-2.5 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-50 ${
                      user.isActive
                        ? 'border-red/40 text-red hover:bg-red/10'
                        : 'border-green/40 text-green hover:bg-green/10'
                    }`}
                  >
                    {suspending ? 'İşleniyor...' : user.isActive ? '🚫 Hesabı Askıya Al' : '✓ Hesabı Aktif Et'}
                  </button>
                </div>
              </div>

              {/* Sağ: Tahmin geçmişi */}
              <div className="lg:col-span-2">
                <div className="bg-card border border-border rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                    <h2 className="font-bold text-primary">Tahmin Geçmişi</h2>
                    <span className="text-secondary text-xs">{predPagination?.total ?? 0} kayıt</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          {['Tarih', 'Maç', 'Tahmin', 'Oran', 'Sonuç', 'Puan'].map(h => (
                            <th key={h} className="text-left px-5 py-3 text-xs font-bold text-secondary uppercase tracking-wider whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {predictions.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="text-center py-12 text-secondary">Henüz tahmin yok.</td>
                          </tr>
                        ) : predictions.map(p => (
                          <tr key={p._id} className="border-b border-border/50 hover:bg-white/[0.02] transition-colors">
                            <td className="px-5 py-3.5 text-secondary whitespace-nowrap">
                              {new Date(p.createdAt).toLocaleDateString('tr-TR')}
                            </td>
                            <td className="px-5 py-3.5 text-primary">
                              <div className="font-medium">{p.snapshot?.homeTeam} vs {p.snapshot?.awayTeam}</div>
                              <div className="text-secondary text-xs">{p.snapshot?.league}</div>
                            </td>
                            <td className="px-5 py-3.5 font-semibold text-primary whitespace-nowrap">
                              {TYPE_LABELS[p.predictionType] ?? p.predictionType}
                            </td>
                            <td className="px-5 py-3.5 text-primary">{p.oddsAtTime?.toFixed(2)}</td>
                            <td className="px-5 py-3.5">
                              <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${STATUS_STYLES[p.status]}`}>
                                {STATUS_LABELS[p.status]}
                              </span>
                            </td>
                            <td className={`px-5 py-3.5 font-bold whitespace-nowrap ${p.status === 'won' ? 'text-green' : p.status === 'lost' ? 'text-secondary' : 'text-secondary'}`}>
                              {p.status === 'won' ? `+${p.pointsEarned?.toFixed(2)}` : p.status === 'lost' ? '0' : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Daha fazla yükle */}
                  {predPagination && predPage < predPagination.totalPages && (
                    <div className="px-6 py-4 border-t border-border text-center">
                      <button
                        onClick={() => loadMorePredictions(predPage + 1)}
                        className="text-teal text-sm font-semibold hover:underline"
                      >
                        Daha Fazla Yükle ({predictions.length} / {predPagination.total})
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </AuthGuard>
  );
}
