import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  RefreshControl,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { COLORS, RADIUS, SPACING } from '../constants/theme';
import { leaderboardApi } from '../services/leaderboardApi';
import { storage } from '../utils/storage';

function isoWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

// ── Periyot Tab yapılandırması ────────────────────────────────────────────────
function buildPeriods() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const month = `${y}-${m}`;
  const week = `${y}-W${String(isoWeekNumber(now)).padStart(2, '0')}`;
  return [
    { key: 'alltime',          label: 'Tüm Zaman' },
    { key: `monthly_${month}`, label: 'Bu Ay' },
    { key: `weekly_${week}`,   label: 'Bu Hafta' },
  ];
}

const PERIODS = buildPeriods();

// ── Sıra Rozeti ───────────────────────────────────────────────────────────────
function RankBadge({ rank }) {
  if (rank === 1) return <Text style={badgeStyles.medal}>🥇</Text>;
  if (rank === 2) return <Text style={badgeStyles.medal}>🥈</Text>;
  if (rank === 3) return <Text style={badgeStyles.medal}>🥉</Text>;
  return (
    <View style={badgeStyles.number}>
      <Text style={badgeStyles.numberText}>#{rank}</Text>
    </View>
  );
}

const badgeStyles = StyleSheet.create({
  medal: { fontSize: 22, width: 42, textAlign: 'center' },
  number: { width: 42, alignItems: 'center' },
  numberText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
});

// ── Sıralama Satırı ───────────────────────────────────────────────────────────
function LeaderboardRow({ entry, isCurrentUser }) {
  const accuracy =
    entry.predictionCount > 0
      ? ((entry.correctCount / entry.predictionCount) * 100).toFixed(0)
      : 0;

  return (
    <View style={[rowStyles.row, isCurrentUser && rowStyles.rowHighlight]}>
      <RankBadge rank={entry.rank} />

      {/* Avatar placeholder */}
      <View style={[rowStyles.avatar, isCurrentUser && rowStyles.avatarHighlight]}>
        <Text style={rowStyles.avatarText}>
          {entry.username?.[0]?.toUpperCase() ?? '?'}
        </Text>
      </View>

      {/* Kullanıcı adı + isabet */}
      <View style={rowStyles.info}>
        <Text style={[rowStyles.username, isCurrentUser && rowStyles.usernameHighlight]}>
          @{entry.username}
          {isCurrentUser && ' (Sen)'}
        </Text>
        <Text style={rowStyles.accuracy}>%{accuracy} isabet · {entry.predictionCount} tahmin</Text>
      </View>

      {/* Puan */}
      <View style={rowStyles.points}>
        <Text style={[rowStyles.pointsValue, isCurrentUser && rowStyles.pointsHighlight]}>
          {Number(entry.points).toFixed(1)}
        </Text>
        <Text style={rowStyles.pointsLabel}>puan</Text>
      </View>
    </View>
  );
}

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#1A2535',
  },
  rowHighlight: {
    backgroundColor: 'rgba(245,166,35,0.07)',
    borderRadius: RADIUS.md,
    borderBottomColor: 'transparent',
    marginHorizontal: -SPACING.sm,
    paddingHorizontal: SPACING.sm,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.full,
    backgroundColor: '#1E2D3D',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    borderWidth: 1.5,
    borderColor: '#2A3D52',
  },
  avatarHighlight: { borderColor: COLORS.amber },
  avatarText: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  info: { flex: 1 },
  username: { fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  usernameHighlight: { color: COLORS.amber },
  accuracy: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  points: { alignItems: 'flex-end' },
  pointsValue: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
  pointsHighlight: { color: COLORS.amber },
  pointsLabel: { fontSize: 10, color: COLORS.textSecondary },
});

// ── Ana Ekran ─────────────────────────────────────────────────────────────────
export default function LeaderboardScreen() {
  const [activePeriod, setActivePeriod] = useState(PERIODS[0].key);
  const [entries, setEntries] = useState([]);
  const [myRank, setMyRank] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const [data, rankData, savedUser] = await Promise.all([
        leaderboardApi.getEntries(activePeriod),
        leaderboardApi.getMyRank(activePeriod),
        storage.getUser(),
      ]);
      setEntries(data.entries ?? []);
      setMyRank(rankData);
      setCurrentUser(savedUser);
    } catch (err) {
      Alert.alert('Hata', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activePeriod]);

  useEffect(() => { loadData(); }, [loadData]);

  const handlePeriodChange = (key) => {
    if (key !== activePeriod) {
      setActivePeriod(key);
      setEntries([]);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />

      {/* ── Başlık ────────────────────────────────────────── */}
      <View style={styles.topBar}>
        <Ionicons name="trophy" size={20} color={COLORS.amber} />
        <Text style={styles.topBarTitle}>DÜNYA SIRALAMASI</Text>
      </View>

      {/* ── Periyot Sekmeleri ──────────────────────────────── */}
      <View style={styles.tabs}>
        {PERIODS.map((p) => (
          <TouchableOpacity
            key={p.key}
            onPress={() => handlePeriodChange(p.key)}
            style={[styles.tab, activePeriod === p.key && styles.tabActive]}
          >
            <Text style={[styles.tabText, activePeriod === p.key && styles.tabTextActive]}>
              {p.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator color={COLORS.teal} style={{ flex: 1 }} />
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(item) => item.userId}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); loadData(true); }}
              tintColor={COLORS.teal}
            />
          }
          ListHeaderComponent={
            myRank && currentUser ? (
              <View style={styles.myRankCard}>
                <Text style={styles.myRankLabel}>Senin sıran</Text>
                <View style={styles.myRankRow}>
                  <Text style={styles.myRankNumber}>#{myRank.rank}</Text>
                  <View style={{ flex: 1, marginLeft: SPACING.sm }}>
                    <Text style={styles.myRankUsername}>@{currentUser.username}</Text>
                    <Text style={styles.myRankPoints}>
                      {Number(myRank.points).toFixed(1)} puan
                    </Text>
                  </View>
                  {entries.length > 0 && myRank.rank > 1 && (
                    <View style={styles.gapBox}>
                      <Ionicons name="arrow-up" size={12} color={COLORS.teal} />
                      <Text style={styles.gapText}>
                        {(entries.find(e => e.rank === myRank.rank - 1)?.points - myRank.points).toFixed(1)} puan fark
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="trophy-outline" size={40} color={COLORS.textSecondary} />
              <Text style={styles.emptyText}>Henüz sıralama oluşmadı.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <LeaderboardRow
              entry={item}
              isCurrentUser={item.username === currentUser?.username}
            />
          )}
          contentContainerStyle={styles.listContent}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: '#1A2535',
  },
  topBarTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: 1.5,
  },

  // Periyot sekmeleri
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: '#1E2D3D',
  },
  tabActive: { backgroundColor: 'rgba(0,212,170,0.15)', borderColor: COLORS.teal },
  tabText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  tabTextActive: { color: COLORS.teal },

  // Kendi sıram kartı
  myRankCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.amber,
    padding: SPACING.md,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.md,
  },
  myRankLabel: { fontSize: 11, color: COLORS.amber, fontWeight: '700', letterSpacing: 1, marginBottom: 6 },
  myRankRow: { flexDirection: 'row', alignItems: 'center' },
  myRankNumber: { fontSize: 28, fontWeight: '700', color: COLORS.amber },
  myRankUsername: { fontSize: 15, fontWeight: '600', color: COLORS.textPrimary },
  myRankPoints: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  gapBox: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  gapText: { fontSize: 11, color: COLORS.teal },

  listContent: { paddingHorizontal: SPACING.md, paddingBottom: SPACING.xl },
  emptyBox: { alignItems: 'center', paddingVertical: 60, gap: SPACING.sm },
  emptyText: { fontSize: 14, color: COLORS.textSecondary },
});
