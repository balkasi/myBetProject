'use client';
import { useEffect, useState, useCallback } from 'react';
import Sidebar from '../../components/Sidebar';
import AuthGuard from '../../components/AuthGuard';
import { apiFetch } from '../../lib/api';

// ── Sabitler ──────────────────────────────────────────────────────────────────

const STATUS_STYLES = {
  scheduled: { badge: 'bg-secondary/10 text-secondary border-secondary/30', label: 'Yaklaşıyor' },
  live:      { badge: 'bg-red/10 text-red border-red/30',                   label: '● Canlı' },
  finished:  { badge: 'bg-teal/10 text-teal border-teal/30',                label: 'Bitti' },
  cancelled: { badge: 'bg-locked/20 text-secondary border-locked/30',       label: 'İptal' },
};

const ODDS_KEYS   = ['ms1', 'msX', 'ms2', 'kgVar', 'kgYok', 'alt25', 'ust25'];
const ODDS_LABELS = { ms1: 'MS 1', msX: 'X', ms2: 'MS 2', kgVar: 'KG Var', kgYok: 'KG Yok', alt25: '2.5 Alt', ust25: '2.5 Üst' };

const PRED_STATUS_STYLE = {
  won:       'text-green',
  lost:      'text-red',
  pending:   'text-amber',
  cancelled: 'text-secondary',
};
const PRED_STATUS_LABEL = { won: '✓ Tuttu', lost: '✗ Tutmadı', pending: '⏳ Bekliyor', cancelled: '— İptal' };

// ── Yardımcılar ───────────────────────────────────────────────────────────────

function pad(n) { return String(n).padStart(2, '0'); }

function localDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formatTime(iso) {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function isMatchLocked(match) {
  return match.status !== 'scheduled' || new Date() >= new Date(match.kickoffTime);
}

// ── Tahmin Onay Modalı ────────────────────────────────────────────────────────

function PredictionModal({ match, selectedType, existingPred, onConfirm, onClose, loading }) {
  if (!match || !selectedType) return null;
  const oddsValue = match.odds?.[selectedType] ?? 0;
  const isEdit = !!existingPred;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />

      {/* Sheet */}
      <div className="relative w-full max-w-md bg-card border border-border rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl mx-auto">
        <div className="w-10 h-1 bg-border rounded-full mx-auto mb-5 sm:hidden" />

        <h3 className="text-lg font-bold text-primary mb-1">
          {isEdit ? 'Tahmini Değiştir' : 'Tahmin Onayla'}
        </h3>
        <p className="text-secondary text-sm mb-5">
          {match.homeTeam} vs {match.awayTeam}
        </p>

        {/* Seçim kutusu */}
        <div className="bg-bg border border-teal rounded-xl p-4 flex items-center justify-between mb-4">
          <div>
            <p className="text-xs text-secondary uppercase tracking-wider mb-1">Seçimin</p>
            <p className="text-2xl font-bold text-teal">{ODDS_LABELS[selectedType]}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-secondary uppercase tracking-wider mb-1">Oran</p>
            <p className="text-2xl font-bold text-primary">{oddsValue.toFixed(2)}</p>
          </div>
        </div>

        <p className="text-sm text-secondary text-center mb-5">
          Bu tahmin doğru çıkarsa{' '}
          <span className="text-teal font-bold">+{oddsValue.toFixed(2)} puan</span>{' '}
          kazanırsın.
        </p>

        <button
          onClick={onConfirm}
          disabled={loading}
          className="w-full bg-teal hover:bg-teal/90 disabled:bg-locked text-bg font-bold py-3 rounded-xl text-sm tracking-widest transition-colors mb-2"
        >
          {loading ? 'Kaydediliyor...' : isEdit ? 'GÜNCELLE' : 'ONAYLA'}
        </button>
        <button
          onClick={onClose}
          className="w-full text-secondary hover:text-primary py-2 text-sm transition-colors"
        >
          Vazgeç
        </button>
      </div>
    </div>
  );
}

// ── Maç Kartı ─────────────────────────────────────────────────────────────────

function MatchCard({ match, prediction, onOddsClick }) {
  const [oddsOpen, setOddsOpen] = useState(false);
  const locked = isMatchLocked(match);
  const st = STATUS_STYLES[match.status] ?? STATUS_STYLES.scheduled;

  const mainOdds = ['ms1', 'msX', 'ms2'];
  const extraOdds = ['kgVar', 'kgYok', 'alt25', 'ust25'];

  const renderOddsRow = (keys) => (
    <div className="flex gap-2">
      {keys.map(key => {
        const isSelected = prediction?.predictionType === key;
        const isDisabled = locked || (!!prediction && !isSelected);
        return (
          <button
            key={key}
            onClick={() => !isDisabled && onOddsClick(match, key)}
            disabled={isDisabled}
            className={`flex-1 flex flex-col items-center py-2.5 rounded-xl border text-xs font-bold transition-all
              ${isSelected
                ? 'border-teal bg-teal/10 text-teal'
                : isDisabled
                  ? 'border-border text-secondary/40 cursor-not-allowed bg-bg/30'
                  : 'border-border hover:border-teal/50 hover:bg-teal/5 text-secondary hover:text-teal cursor-pointer bg-bg'
              }`}
          >
            <span className="text-[10px] mb-0.5">{ODDS_LABELS[key]}</span>
            <span className={`text-base ${isSelected ? 'text-teal' : isDisabled ? 'text-secondary/40' : 'text-primary'}`}>
              {match.odds?.[key] > 0 ? match.odds[key].toFixed(2) : '—'}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      {/* Üst satır */}
      <div className="flex items-center gap-4 px-5 py-4">
        {/* Saat + durum */}
        <div className="w-14 text-center shrink-0">
          <p className="text-primary font-bold text-lg leading-none mb-1">
            {formatTime(match.kickoffTime)}
          </p>
          <span className={`inline-flex px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${st.badge}`}>
            {st.label}
          </span>
        </div>

        {/* Takımlar + skor */}
        <div className="flex-1 grid grid-cols-3 items-center gap-2">
          <p className="font-semibold text-primary text-sm truncate">{match.homeTeam}</p>
          <p className="text-center font-bold text-lg text-amber">
            {match.status === 'finished'
              ? `${match.score?.home ?? 0} – ${match.score?.away ?? 0}`
              : <span className="text-secondary text-sm font-normal">vs</span>
            }
          </p>
          <p className="font-semibold text-primary text-sm truncate text-right">{match.awayTeam}</p>
        </div>

        {/* Kilitli ikonu */}
        {locked && match.status === 'scheduled' && (
          <span className="text-secondary text-xs shrink-0">🔒</span>
        )}
      </div>

      {/* Tahmin bölümü */}
      {match.status !== 'cancelled' && (
        <div className="border-t border-border px-5 py-4 space-y-2">
          {/* Mevcut tahmin varsa banner göster */}
          {prediction && (
            <div className="flex items-center gap-2 bg-bg rounded-xl px-3 py-2 border border-border mb-3">
              <span className="text-lg">🎯</span>
              <div className="flex-1">
                <span className="text-sm font-semibold text-primary">
                  {ODDS_LABELS[prediction.predictionType]}
                </span>
                <span className="text-secondary text-xs ml-2">
                  oran {prediction.oddsAtTime?.toFixed(2)}
                </span>
              </div>
              <span className={`text-xs font-bold ${PRED_STATUS_STYLE[prediction.status]}`}>
                {PRED_STATUS_LABEL[prediction.status]}
              </span>
              {prediction.status === 'won' && (
                <span className="text-green text-xs font-bold">
                  +{prediction.pointsEarned?.toFixed(2)}p
                </span>
              )}
              {!locked && (
                <span className="text-secondary text-xs ml-1">(değiştir ↓)</span>
              )}
            </div>
          )}

          {/* Ana oranlar */}
          {renderOddsRow(mainOdds)}

          {/* Diğer oranlar */}
          <button
            onClick={() => setOddsOpen(v => !v)}
            className="w-full text-center text-secondary text-xs py-1 hover:text-teal transition-colors"
          >
            {oddsOpen ? '▲ Diğer oranları gizle' : '▼ Diğer oranlar (KG / 2.5)'}
          </button>
          {oddsOpen && renderOddsRow(extraOdds)}
        </div>
      )}

      {match.status === 'cancelled' && (
        <div className="border-t border-border px-5 py-3 text-center text-secondary text-sm italic">
          Bu maç iptal edildi.
        </div>
      )}

      {/* Sonuç bilgisi */}
      {match.result && (
        <div className="border-t border-border px-5 py-3 flex gap-4 text-xs text-secondary">
          <span>Sonuç: MS <strong className="text-primary">{match.result.ms}</strong></span>
          <span>KG <strong className="text-primary">{match.result.kg ? 'Var' : 'Yok'}</strong></span>
          <span>Toplam <strong className="text-primary">{match.result.total}</strong> gol</span>
        </div>
      )}
    </div>
  );
}

// ── Ana Sayfa ─────────────────────────────────────────────────────────────────

export default function MatchesPage() {
  const [matches, setMatches]             = useState([]);
  const [predictionMap, setPredictionMap] = useState({}); // { matchId: prediction }
  const [date, setDate]                   = useState(localDate(0));
  const [loading, setLoading]             = useState(true);
  const [modal, setModal]                 = useState(null);   // { match, selectedType }
  const [submitting, setSubmitting]       = useState(false);
  const [toast, setToast]                 = useState('');

  // ── Veri yükle ─────────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [matchData, predData] = await Promise.all([
        apiFetch(`/matches?date=${date}`),
        apiFetch(`/predictions/me?date=${date}`),
      ]);

      setMatches(matchData ?? []);

      const map = {};
      for (const p of (predData ?? [])) map[p.matchId] = p;
      setPredictionMap(map);
    } catch {
      setMatches([]);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Oran seçimi → modal aç ─────────────────────────────────────────────────
  function handleOddsClick(match, oddsType) {
    setModal({ match, selectedType: oddsType });
  }

  // ── Tahmin kaydet ──────────────────────────────────────────────────────────
  async function handleConfirm() {
    if (!modal) return;
    const { match, selectedType } = modal;
    const existing = predictionMap[match._id];

    setSubmitting(true);
    try {
      let saved;
      if (existing) {
        saved = await apiFetch(`/predictions/${existing._id}`, {
          method: 'PATCH',
          body: JSON.stringify({ predictionType: selectedType }),
        });
      } else {
        saved = await apiFetch('/predictions', {
          method: 'POST',
          body: JSON.stringify({ matchId: match._id, predictionType: selectedType }),
        });
      }

      setPredictionMap(prev => ({ ...prev, [match._id]: saved }));
      setModal(null);

      const label = ODDS_LABELS[selectedType];
      const odds  = match.odds?.[selectedType]?.toFixed(2);
      showToast(`✓ ${match.homeTeam} vs ${match.awayTeam} — ${label} (${odds}) kaydedildi`);
    } catch (err) {
      showToast(`✗ Hata: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  }

  // ── Tarih navigasyonu ──────────────────────────────────────────────────────
  function shiftDate(delta) {
    const d = new Date(date);
    d.setDate(d.getDate() + delta);
    setDate(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
  }

  // ── Lig gruplama ────────────────────────────────────────────────────────────
  const grouped = matches.reduce((acc, m) => {
    if (!acc[m.league]) acc[m.league] = [];
    acc[m.league].push(m);
    return acc;
  }, {});

  return (
    <AuthGuard>
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 p-8">
          <div className="max-w-3xl mx-auto">

            {/* Toast bildirimi */}
            {toast && (
              <div className={`fixed top-5 right-5 z-40 px-5 py-3 rounded-xl text-sm font-semibold shadow-xl border transition-all
                ${toast.startsWith('✓')
                  ? 'bg-green/10 border-green/40 text-green'
                  : 'bg-red/10 border-red/40 text-red'}`}>
                {toast}
              </div>
            )}

            {/* Tahmin modalı */}
            <PredictionModal
              match={modal?.match}
              selectedType={modal?.selectedType}
              existingPred={modal ? predictionMap[modal.match._id] : null}
              onConfirm={handleConfirm}
              onClose={() => setModal(null)}
              loading={submitting}
            />

            {/* Başlık + tarih nav */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-primary">Maç Bülteni</h1>
                <p className="text-secondary text-sm mt-1">
                  {Object.values(predictionMap).length > 0
                    ? `${Object.values(predictionMap).length} tahmin yapıldı`
                    : `${matches.length} maç listelendi`}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button onClick={() => shiftDate(-1)}
                  className="px-3 py-2 rounded-lg border border-border text-secondary hover:text-primary hover:border-teal/40 transition-colors text-sm">
                  ←
                </button>
                <input type="date" value={date} onChange={e => setDate(e.target.value)}
                  className="bg-card border border-border rounded-xl px-4 py-2 text-primary text-sm focus:outline-none focus:border-teal transition-colors" />
                <button onClick={() => shiftDate(1)}
                  className="px-3 py-2 rounded-lg border border-border text-secondary hover:text-primary hover:border-teal/40 transition-colors text-sm">
                  →
                </button>
                <button onClick={() => setDate(localDate(0))}
                  className="px-3 py-2 rounded-lg bg-teal/10 border border-teal/30 text-teal text-sm font-semibold hover:bg-teal/20 transition-colors">
                  Bugün
                </button>
              </div>
            </div>

            {/* İçerik */}
            {loading ? (
              <div className="text-center py-20 text-secondary text-sm">Yükleniyor...</div>
            ) : matches.length === 0 ? (
              <div className="text-center py-20">
                <p className="text-4xl mb-4">⚽</p>
                <p className="text-secondary">{date} için kayıtlı maç yok.</p>
                <p className="text-secondary/60 text-xs mt-2">
                  Seed'i çalıştırarak test verisi ekleyebilirsin.
                </p>
              </div>
            ) : (
              Object.entries(grouped).map(([league, leagueMatches]) => (
                <div key={league} className="mb-6">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-1 h-4 bg-teal rounded-full" />
                    <h2 className="text-xs font-bold text-secondary uppercase tracking-widest">{league}</h2>
                  </div>
                  <div className="space-y-3">
                    {leagueMatches.map(match => (
                      <MatchCard
                        key={match._id}
                        match={match}
                        prediction={predictionMap[match._id] ?? null}
                        onOddsClick={handleOddsClick}
                      />
                    ))}
                  </div>
                </div>
              ))
            )}

          </div>
        </main>
      </div>
    </AuthGuard>
  );
}
