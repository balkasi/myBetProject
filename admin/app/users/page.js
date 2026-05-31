'use client';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Sidebar from '../../components/Sidebar';
import AuthGuard from '../../components/AuthGuard';
import { apiFetch } from '../../lib/api';

const STATUS_BADGE = {
  active:    'bg-green/10 text-green border-green/30',
  suspended: 'bg-red/10 text-red border-red/30',
};

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // 400ms debounce
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [search]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page, ...(debouncedSearch ? { search: debouncedSearch } : {}) });
      const data = await apiFetch(`/admin/users?${qs}`);
      setUsers(data.users ?? []);
      setPagination(data.pagination);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch]);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  return (
    <AuthGuard>
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8">
          <div className="max-w-6xl mx-auto">
            {/* Başlık */}
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-primary">Kullanıcılar</h1>
              <p className="text-secondary text-sm mt-1">
                {pagination ? `${pagination.total} kullanıcı` : ''}
              </p>
            </div>

            {/* Arama */}
            <div className="relative mb-5">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-secondary text-sm">🔍</span>
              <input
                type="text" value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Ad, soyad, kullanıcı adı, e-posta veya telefon ara..."
                className="w-full bg-card border border-border rounded-xl pl-10 pr-4 py-3 text-sm text-primary placeholder-secondary focus:outline-none focus:border-teal transition-colors"
              />
              {search && (
                <button onClick={() => setSearch('')}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-secondary hover:text-primary text-sm">
                  ✕
                </button>
              )}
            </div>

            {/* Tablo */}
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {['Kullanıcı', 'Ad Soyad', 'E-posta', 'Telefon', 'Puan', 'Tahmin', 'Durum', ''].map(h => (
                        <th key={h} className="text-left px-5 py-3.5 text-xs font-bold text-secondary uppercase tracking-wider whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={8} className="text-center py-16 text-secondary">Yükleniyor...</td>
                      </tr>
                    ) : users.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-16 text-secondary">
                          {debouncedSearch ? 'Sonuç bulunamadı.' : 'Henüz kullanıcı yok.'}
                        </td>
                      </tr>
                    ) : users.map(u => (
                      <tr key={u._id} className="border-b border-border/50 hover:bg-white/[0.02] transition-colors">
                        <td className="px-5 py-4 font-semibold text-teal">@{u.username}</td>
                        <td className="px-5 py-4 text-primary whitespace-nowrap">{u.firstName} {u.lastName}</td>
                        <td className="px-5 py-4 text-secondary">{u.email}</td>
                        <td className="px-5 py-4 text-secondary whitespace-nowrap">{u.phone}</td>
                        <td className="px-5 py-4 font-bold text-amber">{Number(u.totalPoints).toFixed(1)}</td>
                        <td className="px-5 py-4 text-secondary">{u.predictionCount}</td>
                        <td className="px-5 py-4">
                          <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold border ${u.isActive ? STATUS_BADGE.active : STATUS_BADGE.suspended}`}>
                            {u.isActive ? 'Aktif' : 'Askıda'}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <Link href={`/users/${u._id}`}
                            className="text-teal text-xs font-semibold hover:underline whitespace-nowrap">
                            Detay →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Sayfalama */}
            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-5">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                  className="px-4 py-2 rounded-lg border border-border text-sm text-secondary hover:text-primary hover:border-teal/40 disabled:opacity-30 transition-colors">
                  ← Önceki
                </button>
                <span className="text-secondary text-sm">{page} / {pagination.totalPages}</span>
                <button onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))} disabled={page === pagination.totalPages}
                  className="px-4 py-2 rounded-lg border border-border text-sm text-secondary hover:text-primary hover:border-teal/40 disabled:opacity-30 transition-colors">
                  Sonraki →
                </button>
              </div>
            )}
          </div>
        </main>
      </div>
    </AuthGuard>
  );
}
