import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  SectionList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { COLORS, RADIUS, SPACING } from '../constants/theme';

const TR_MONTHS = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
const TR_DAYS = ['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
function toHHMM(date) {
  return `${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`;
}
function toDateStr(date) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
function toTurkishLabel(date) {
  return `${date.getDate()} ${TR_MONTHS[date.getMonth()]} ${date.getFullYear()}, ${TR_DAYS[date.getDay()]}`;
}
import { matchApi } from '../services/matchApi';
import { predictionApi } from '../services/predictionApi';
import { storage } from '../utils/storage';

// ── Sabitler ──────────────────────────────────────────────────────────────────

const ODDS_LABELS = {
  ms1: 'MS 1', msX: 'X', ms2: 'MS 2',
  kgVar: 'KG Var', kgYok: 'KG Yok',
  alt25: '2.5 Alt', ust25: '2.5 Üst',
};

const STATUS_MAP = {
  scheduled: { label: 'Yaklaşıyor', color: COLORS.textSecondary },
  live:      { label: '● Canlı',    color: COLORS.lossRed },
  finished:  { label: 'Bitti',      color: COLORS.locked },
  cancelled: { label: 'İptal',      color: COLORS.locked },
};

// ── Yardımcı: Maçlar lige göre section'a dönüşür ─────────────────────────────
function groupByLeague(matches) {
  const map = {};
  for (const m of matches) {
    if (!map[m.league]) map[m.league] = [];
    map[m.league].push(m);
  }
  return Object.entries(map).map(([title, data]) => ({ title, data }));
}

// ── Tek Oran Butonu ───────────────────────────────────────────────────────────
function OddsButton({ label, value, selected, disabled, onPress }) {
  const isSelected = selected;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.75}
      style={[
        oddsStyles.btn,
        isSelected && oddsStyles.btnSelected,
        disabled && !isSelected && oddsStyles.btnDisabled,
      ]}
    >
      <Text style={[oddsStyles.label, isSelected && oddsStyles.labelSelected, disabled && !isSelected && oddsStyles.labelDisabled]}>
        {label}
      </Text>
      <Text style={[oddsStyles.value, isSelected && oddsStyles.valueSelected, disabled && !isSelected && oddsStyles.valueDisabled]}>
        {value > 0 ? value.toFixed(2) : '-'}
      </Text>
    </TouchableOpacity>
  );
}

const oddsStyles = StyleSheet.create({
  btn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    borderColor: '#1E2D3D',
    backgroundColor: COLORS.bg,
    marginHorizontal: 3,
  },
  btnSelected: { borderColor: COLORS.teal, backgroundColor: 'rgba(0,212,170,0.12)' },
  btnDisabled: { opacity: 0.35 },
  label: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '600' },
  labelSelected: { color: COLORS.teal },
  labelDisabled: { color: COLORS.locked },
  value: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary, marginTop: 2 },
  valueSelected: { color: COLORS.teal },
  valueDisabled: { color: COLORS.locked },
});

// ── Maç Kartı ─────────────────────────────────────────────────────────────────
function MatchCard({ match, prediction, onSelectOdds }) {
  const [expanded, setExpanded] = useState(false);

  const isLocked =
    match.status !== 'scheduled' || new Date() >= new Date(match.kickoffTime);
  const isCancelled = match.status === 'cancelled';
  const statusInfo = STATUS_MAP[match.status] ?? STATUS_MAP.scheduled;
  const kickoff = toHHMM(new Date(match.kickoffTime));

  const mainOddsTypes = ['ms1', 'msX', 'ms2'];
  const extraOddsTypes = ['kgVar', 'kgYok', 'alt25', 'ust25'];

  const renderOddsRow = (types) => (
    <View style={cardStyles.oddsRow}>
      {types.map((type) => (
        <OddsButton
          key={type}
          label={ODDS_LABELS[type]}
          value={match.odds?.[type] ?? 0}
          selected={prediction?.predictionType === type}
          disabled={isLocked || isCancelled || (!!prediction && prediction.predictionType !== type)}
          onPress={() => onSelectOdds(match, type)}
        />
      ))}
    </View>
  );

  return (
    <View style={[cardStyles.card, isCancelled && cardStyles.cardCancelled]}>
      {/* Başlık satırı */}
      <View style={cardStyles.header}>
        <Text style={[cardStyles.statusText, { color: statusInfo.color }]}>
          {statusInfo.label}
        </Text>
        <Text style={cardStyles.kickoff}>{kickoff}</Text>
        {isLocked && !isCancelled && (
          <Ionicons name="lock-closed" size={12} color={COLORS.locked} style={{ marginLeft: 4 }} />
        )}
      </View>

      {/* Takımlar */}
      <View style={cardStyles.teams}>
        <Text style={cardStyles.teamName} numberOfLines={1}>{match.homeTeam}</Text>
        <View style={cardStyles.vsBox}>
          {match.status === 'finished' ? (
            <Text style={cardStyles.score}>
              {match.score?.home ?? 0} - {match.score?.away ?? 0}
            </Text>
          ) : (
            <Text style={cardStyles.vs}>vs</Text>
          )}
        </View>
        <Text style={[cardStyles.teamName, { textAlign: 'right' }]} numberOfLines={1}>
          {match.awayTeam}
        </Text>
      </View>

      {/* İptal durumu */}
      {isCancelled && (
        <View style={cardStyles.cancelledBadge}>
          <Text style={cardStyles.cancelledText}>Bu maç iptal edildi.</Text>
        </View>
      )}

      {/* Oranlar — iptal değilse göster */}
      {!isCancelled && (
        <>
          {/* Tahmin yapılmış durum */}
          {prediction && (
            <View style={cardStyles.predBanner}>
              <Ionicons
                name={prediction.status === 'won' ? 'checkmark-circle' : prediction.status === 'lost' ? 'close-circle' : 'time'}
                size={16}
                color={prediction.status === 'won' ? COLORS.winGreen : prediction.status === 'lost' ? COLORS.lossRed : COLORS.amber}
              />
              <Text style={cardStyles.predBannerText}>
                {ODDS_LABELS[prediction.predictionType]}  ·  oran {prediction.oddsAtTime.toFixed(2)}
                {prediction.status === 'won' && `  ·  +${prediction.pointsEarned.toFixed(2)} puan`}
              </Text>
              {!isLocked && (
                <TouchableOpacity onPress={() => setExpanded(true)} style={cardStyles.editBtn}>
                  <Text style={cardStyles.editBtnText}>Değiştir</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Ana oranlar — tahmin yoksa veya düzenleme modundaysa */}
          {(!prediction || expanded) && renderOddsRow(mainOddsTypes)}

          {/* Diğer oranlar (açılır) */}
          {(!prediction || expanded) && (
            <TouchableOpacity
              style={cardStyles.expandRow}
              onPress={() => setExpanded((v) => !v)}
            >
              <Text style={cardStyles.expandText}>
                {expanded ? 'Diğer Tahminleri Gizle' : 'Diğer Tahmin Türleri'}
              </Text>
              <Ionicons
                name={expanded ? 'chevron-up' : 'chevron-down'}
                size={14}
                color={COLORS.textSecondary}
              />
            </TouchableOpacity>
          )}

          {expanded && !prediction && renderOddsRow(extraOddsTypes)}
          {expanded && prediction && renderOddsRow(extraOddsTypes)}
        </>
      )}
    </View>
  );
}

const cardStyles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#1E2D3D',
    marginBottom: SPACING.sm,
    padding: SPACING.md,
  },
  cardCancelled: { opacity: 0.5 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  statusText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  kickoff: { fontSize: 12, color: COLORS.textSecondary, marginLeft: 'auto' },
  teams: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  teamName: { flex: 1, fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  vsBox: { paddingHorizontal: 10 },
  vs: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '500' },
  score: { fontSize: 18, fontWeight: '700', color: COLORS.textPrimary },
  oddsRow: { flexDirection: 'row', marginBottom: 6 },
  predBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,212,170,0.08)',
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
  },
  predBannerText: { flex: 1, fontSize: 13, color: COLORS.textPrimary, fontWeight: '500' },
  editBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.teal,
  },
  editBtnText: { fontSize: 11, color: COLORS.teal, fontWeight: '600' },
  expandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingTop: 4,
  },
  expandText: { fontSize: 12, color: COLORS.textSecondary },
  cancelledBadge: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  cancelledText: { fontSize: 13, color: COLORS.locked, fontStyle: 'italic' },
});

// ── Tahmin Onay Modalı (Bottom Sheet) ─────────────────────────────────────────
function ConfirmModal({ item, onConfirm, onCancel, loading }) {
  if (!item) return null;
  const { match, oddsType } = item;
  const oddsValue = match.odds?.[oddsType] ?? 0;

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={onCancel}
    >
      <TouchableOpacity style={modalStyles.overlay} activeOpacity={1} onPress={onCancel} />
      <View style={modalStyles.sheet}>
        <View style={modalStyles.handle} />

        <Text style={modalStyles.title}>Tahmini Onayla</Text>

        <View style={modalStyles.matchRow}>
          <Text style={modalStyles.matchTeams}>
            {match.homeTeam}  vs  {match.awayTeam}
          </Text>
        </View>

        <View style={modalStyles.selectionBox}>
          <Text style={modalStyles.selLabel}>Seçimin</Text>
          <Text style={modalStyles.selValue}>{ODDS_LABELS[oddsType]}</Text>
          <Text style={modalStyles.selOdds}>Oran: {oddsValue.toFixed(2)}</Text>
        </View>

        <Text style={modalStyles.pointsInfo}>
          Bu tahmin doğru çıkarsa{' '}
          <Text style={{ color: COLORS.teal, fontWeight: '700' }}>
            +{oddsValue.toFixed(2)} puan
          </Text>{' '}
          kazanırsın.
        </Text>

        <TouchableOpacity
          style={modalStyles.confirmBtn}
          onPress={onConfirm}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color={COLORS.bg} />
            : <Text style={modalStyles.confirmText}>ONAYLA</Text>}
        </TouchableOpacity>

        <TouchableOpacity style={modalStyles.cancelBtn} onPress={onCancel}>
          <Text style={modalStyles.cancelText}>Vazgeç</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: SPACING.lg,
    paddingBottom: 36,
    borderTopWidth: 1,
    borderColor: '#1E2D3D',
  },
  handle: {
    width: 40, height: 4,
    borderRadius: 2,
    backgroundColor: '#2A3D52',
    alignSelf: 'center',
    marginBottom: SPACING.md,
  },
  title: { fontSize: 18, fontWeight: '700', color: COLORS.textPrimary, marginBottom: SPACING.md },
  matchRow: { marginBottom: SPACING.md },
  matchTeams: { fontSize: 15, color: COLORS.textPrimary, fontWeight: '500', textAlign: 'center' },
  selectionBox: {
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    alignItems: 'center',
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.teal,
  },
  selLabel: { fontSize: 11, color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 1 },
  selValue: { fontSize: 22, fontWeight: '700', color: COLORS.teal, marginVertical: 4 },
  selOdds: { fontSize: 14, color: COLORS.textSecondary },
  pointsInfo: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', marginBottom: SPACING.lg },
  confirmBtn: {
    backgroundColor: COLORS.teal,
    borderRadius: RADIUS.md,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  confirmText: { color: COLORS.bg, fontSize: 15, fontWeight: '700', letterSpacing: 1 },
  cancelBtn: { alignItems: 'center', paddingVertical: SPACING.sm },
  cancelText: { color: COLORS.textSecondary, fontSize: 14 },
});

// ── Ana Ekran ─────────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const [sections, setSections] = useState([]);
  const [predictionMap, setPredictionMap] = useState({});
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmItem, setConfirmItem] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);

  const today = toDateStr(new Date());

  const loadData = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const [matches, predictions, savedUser] = await Promise.all([
        matchApi.getMatches(today),
        predictionApi.getMyPredictions(today),
        storage.getUser(),
      ]);

      setSections(groupByLeague(matches));
      setUpdatedAt(new Date());

      const map = {};
      for (const p of predictions) map[p.matchId] = p;
      setPredictionMap(map);

      setUser(savedUser);
    } catch (err) {
      Alert.alert('Hata', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [today]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSelectOdds = (match, oddsType) => {
    setConfirmItem({ match, oddsType });
  };

  const handleConfirm = async () => {
    if (!confirmItem) return;
    const { match, oddsType } = confirmItem;
    const existing = predictionMap[match._id];

    setSubmitting(true);
    try {
      let saved;
      if (existing) {
        saved = await predictionApi.update(existing._id, oddsType);
      } else {
        saved = await predictionApi.create(match._id, oddsType);
      }

      setPredictionMap((prev) => ({ ...prev, [match._id]: saved }));
      setConfirmItem(null);
    } catch (err) {
      Alert.alert('Hata', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={COLORS.teal} size="large" style={{ flex: 1 }} />
      </SafeAreaView>
    );
  }

  const todayLabel = toTurkishLabel(new Date());

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />

      <ConfirmModal
        item={confirmItem}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmItem(null)}
        loading={submitting}
      />

      <SectionList
        sections={sections}
        keyExtractor={(item) => item._id}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); loadData(true); }}
            tintColor={COLORS.teal}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            {/* Selamlama + kullanıcı stats */}
            <View style={styles.greetRow}>
              <View>
                <Text style={styles.greetText}>
                  Merhaba, <Text style={styles.greetUsername}>@{user?.username ?? '...'}</Text>
                </Text>
                <Text style={styles.greetSub}>{todayLabel}</Text>
              </View>
              <View style={styles.statsBadge}>
                <Ionicons name="trophy" size={13} color={COLORS.amber} />
                <Text style={styles.statsText}>
                  {user?.totalPoints != null
                    ? Number(user.totalPoints).toFixed(1) + 'p'
                    : '—'}
                </Text>
              </View>
            </View>

            {/* Bülten başlığı */}
            <View style={styles.bulletinHeader}>
              <Text style={styles.bulletinTitle}>GÜNÜN MAÇ BÜLTENİ</Text>
              {updatedAt && (
                <Text style={styles.bulletinSub}>
                  Güncellendi {toHHMM(updatedAt)}
                </Text>
              )}
            </View>

            {sections.length === 0 && (
              <View style={styles.emptyBox}>
                <Ionicons name="football-outline" size={40} color={COLORS.textSecondary} />
                <Text style={styles.emptyText}>Bugün için listelenmiş maç yok.</Text>
              </View>
            )}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Text style={styles.leagueHeader}>{section.title}</Text>
        )}
        renderItem={({ item }) => (
          <MatchCard
            match={item}
            prediction={predictionMap[item._id] ?? null}
            onSelectOdds={handleSelectOdds}
          />
        )}
        contentContainerStyle={styles.listContent}
        stickySectionHeadersEnabled={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { paddingHorizontal: SPACING.md, paddingBottom: SPACING.xl },
  header: { paddingTop: SPACING.md, marginBottom: SPACING.sm },
  greetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.lg,
  },
  greetText: { fontSize: 20, fontWeight: '700', color: COLORS.textPrimary },
  greetUsername: { color: COLORS.teal },
  greetSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  statsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.amber,
  },
  statsText: { fontSize: 13, fontWeight: '700', color: COLORS.amber },
  bulletinHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  bulletinTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    letterSpacing: 1.5,
  },
  bulletinSub: { fontSize: 11, color: COLORS.locked },
  leagueHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    letterSpacing: 1,
    marginTop: SPACING.md,
    marginBottom: SPACING.xs,
    textTransform: 'uppercase',
  },
  emptyBox: { alignItems: 'center', paddingVertical: 60, gap: SPACING.sm },
  emptyText: { fontSize: 14, color: COLORS.textSecondary },
});
