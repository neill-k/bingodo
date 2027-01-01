import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Award,
  Check,
  Eye,
  EyeOff,
  Flame,
  RotateCcw,
  SlidersHorizontal,
  Star,
  Trophy,
  Zap,
} from 'lucide-react-native';
import { ActivityHeatmap } from '@/src/components/ActivityHeatmap';
import { GoogleAccountCard } from '@/src/components/GoogleAccountCard';
import { WeeklyXpChart } from '@/src/components/WeeklyXpChart';
import {
  buildActivityHeatmap,
  buildWeeklyChartData,
  getLevelInfo,
} from '@/src/engine/levels';
import { useBingodoStore } from '@/src/store/useBingodoStore';
import {
  CARD_SHADOW,
  COLORS,
  FONTS,
  RADIUS,
  SPACING,
} from '@/src/theme/stationery';
import { BoardHorizon, OcrSettings } from '@/src/types/bingodo';
import {
  computeCurrentStreak,
  formatLocalDateKey,
  formatShortDate,
} from '@/src/utils/dateUtils';
import {
  triggerLightHaptic,
  triggerStampHaptic,
} from '@/src/utils/haptics';

const OCR_PROVIDERS: {
  key: OcrSettings['provider'];
  label: string;
  caption: string;
}[] = [
  { key: 'on-device', label: 'On-Device', caption: 'Free, Offline' },
  { key: 'openai', label: 'OpenAI Vision', caption: 'API Key' },
  { key: 'gemini', label: 'Gemini Vision', caption: 'API Key' },
];

function horizonBadgeStyle(horizon: BoardHorizon) {
  if (horizon === 'daily') {
    return { bg: COLORS.stampSoft, fg: COLORS.stamp, label: 'DAILY' };
  }
  if (horizon === 'weekly') {
    return { bg: COLORS.navySoft, fg: COLORS.navy, label: 'WEEKLY' };
  }
  return { bg: COLORS.bossSoft, fg: COLORS.boss, label: 'MONTHLY' };
}

export default function StatsScreen() {
  const xp = useBingodoStore((s) => s.xp);
  const totalBingos = useBingodoStore((s) => s.totalBingos);
  const totalBlackouts = useBingodoStore((s) => s.totalBlackouts);
  const totalTasksCompleted = useBingodoStore((s) => s.totalTasksCompleted);
  const hotAttempts = useBingodoStore((s) => s.hotAttempts);
  const hotSpeedWins = useBingodoStore((s) => s.hotSpeedWins);
  const bossCompleted = useBingodoStore((s) => s.bossCompleted);
  const habits = useBingodoStore((s) => s.habits);
  const activityByDate = useBingodoStore((s) => s.activityByDate);
  const winLog = useBingodoStore((s) => s.winLog);
  const ocrSettings = useBingodoStore((s) => s.ocrSettings);
  const setOcrSettings = useBingodoStore((s) => s.setOcrSettings);
  const resetAllDemoData = useBingodoStore((s) => s.resetAllDemoData);
  const clearAllData = useBingodoStore((s) => s.clearAllData);

  const [showApiKey, setShowApiKey] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'demo' | 'blank' | null>(
    null
  );
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const todayKey = formatLocalDateKey();
  const levelInfo = useMemo(() => getLevelInfo(xp), [xp]);
  const heatmapCells = useMemo(
    () => buildActivityHeatmap(activityByDate, 70),
    [activityByDate]
  );
  const weeklyData = useMemo(
    () => buildWeeklyChartData(activityByDate),
    [activityByDate]
  );

  const hotSpeedRate = Math.round(
    (hotSpeedWins / Math.max(1, hotAttempts)) * 100
  );

  const bestHabitStreakInfo = useMemo(() => {
    const dailyHabits = habits.filter((h) => !h.archived && h.cadence === 'daily');
    if (dailyHabits.length > 0) {
      const best = dailyHabits.reduce(
        (max, h) =>
          Math.max(
            max,
            h.bestStreak,
            computeCurrentStreak(h.completedDates, todayKey, 'daily')
          ),
        0
      );
      return { value: best, unit: 'd' as const, sub: 'best daily run' };
    }
    const weeklyHabits = habits.filter((h) => !h.archived && h.cadence === 'weekly');
    const bestWeekly = weeklyHabits.reduce(
      (max, h) =>
        Math.max(
          max,
          h.bestStreak,
          computeCurrentStreak(h.completedDates, todayKey, 'weekly')
        ),
      0
    );
    return { value: bestWeekly, unit: 'w' as const, sub: 'best weekly run' };
  }, [habits, todayKey]);

  const xpRemaining = Math.max(
    0,
    levelInfo.nextLevelXp - levelInfo.currentLevelXp
  );

  const needsApiKey =
    ocrSettings.provider === 'openai' || ocrSettings.provider === 'gemini';

  const handleConfirmResetDemo = () => {
    triggerStampHaptic();
    resetAllDemoData();
    setConfirmAction(null);
    setStatusNotice('Starter demo data restored.');
    setTimeout(() => setStatusNotice(null), 3200);
  };

  const handleConfirmBlankSlate = () => {
    triggerStampHaptic();
    clearAllData();
    setConfirmAction(null);
    setStatusNotice('Blank slate ready — all boards & trackers cleared.');
    setTimeout(() => setStatusNotice(null), 3200);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flexOne}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.pageWrap}>
            {/* Header */}
            <View style={styles.headerBlock}>
              <Text style={styles.headerTitle}>stats & ledger</Text>
              <Text style={styles.headerSubtitle}>
                your bingodo record book & stamp history
              </Text>
            </View>

            {/* Google Sign-In & Cloud Sync */}
            <GoogleAccountCard />

            {/* Rank & Level Hero Card */}
            <View style={[styles.heroCard, CARD_SHADOW]}>
              <View style={styles.heroTopRow}>
                <View style={styles.levelSeal}>
                  <View style={styles.levelSealInner}>
                    <Text style={styles.levelSealSmall}>LVL</Text>
                    <Text style={styles.levelSealNum}>{levelInfo.level}</Text>
                  </View>
                </View>

                <View style={styles.heroInfo}>
                  <Text style={styles.rankKicker}>CURRENT RANK</Text>
                  <Text style={styles.rankTitle}>{levelInfo.title}</Text>
                  <Text style={styles.totalXpText}>
                    {levelInfo.totalXp.toLocaleString()} total XP
                  </Text>
                </View>
              </View>

              <View style={styles.xpBarWrap}>
                <View style={styles.xpTrack}>
                  <View
                    style={[
                      styles.xpFill,
                      { width: `${Math.round(levelInfo.progress * 100)}%` },
                    ]}
                  />
                </View>
                <View style={styles.xpLabelsRow}>
                  <Text style={styles.xpMono}>
                    {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP
                  </Text>
                  <Text style={styles.xpNextText}>
                    {xpRemaining} XP to Level {levelInfo.level + 1}
                  </Text>
                </View>
              </View>
            </View>

            {/* 2x3 Metric Tiles Grid */}
            <View style={styles.metricsGrid}>
              <View style={[styles.metricTile, CARD_SHADOW]}>
                <View style={styles.metricHead}>
                  <Trophy size={15} color={COLORS.stamp} />
                  <Text style={styles.metricLabel} numberOfLines={1}>
                    Total Bingos
                  </Text>
                </View>
                <Text style={styles.metricValue}>{totalBingos}</Text>
                <Text style={styles.metricSub}>lines completed</Text>
              </View>

              <View style={[styles.metricTile, CARD_SHADOW]}>
                <View style={styles.metricHead}>
                  <Award size={15} color={COLORS.boss} />
                  <Text style={styles.metricLabel} numberOfLines={1}>
                    Blackouts
                  </Text>
                </View>
                <Text style={styles.metricValue}>{totalBlackouts}</Text>
                <Text style={styles.metricSub}>full cards cleared</Text>
              </View>

              <View style={[styles.metricTile, CARD_SHADOW]}>
                <View style={styles.metricHead}>
                  <Check size={15} color={COLORS.sage} strokeWidth={2.6} />
                  <Text style={styles.metricLabel} numberOfLines={1}>
                    Tasks Stamped
                  </Text>
                </View>
                <Text style={styles.metricValue}>{totalTasksCompleted}</Text>
                <Text style={styles.metricSub}>squares sealed</Text>
              </View>

              <View style={[styles.metricTile, CARD_SHADOW]}>
                <View style={styles.metricHead}>
                  <Zap size={15} color={COLORS.hot} />
                  <Text style={styles.metricLabel} numberOfLines={1}>
                    Hot Speed Rate
                  </Text>
                </View>
                <Text style={styles.metricValue}>{hotSpeedRate}%</Text>
                <Text style={styles.metricSub}>
                  {hotSpeedWins}/{hotAttempts} beat timer
                </Text>
              </View>

              <View style={[styles.metricTile, CARD_SHADOW]}>
                <View style={styles.metricHead}>
                  <Star size={15} color={COLORS.boss} fill={COLORS.bossSoft} />
                  <Text style={styles.metricLabel} numberOfLines={1}>
                    Bosses Conquered
                  </Text>
                </View>
                <Text style={styles.metricValue}>{bossCompleted}</Text>
                <Text style={styles.metricSub}>gold squares done</Text>
              </View>

              <View style={[styles.metricTile, CARD_SHADOW]}>
                <View style={styles.metricHead}>
                  <Flame size={15} color={COLORS.navy} />
                  <Text style={styles.metricLabel} numberOfLines={1}>
                    Best Habit Streak
                  </Text>
                </View>
                <Text style={styles.metricValue}>
                  {bestHabitStreakInfo.value}
                  {bestHabitStreakInfo.unit}
                </Text>
                <Text style={styles.metricSub}>{bestHabitStreakInfo.sub}</Text>
              </View>
            </View>

          {/* 10-Week Ink Ledger Heatmap Card */}
          <View style={[styles.sectionCard, CARD_SHADOW]}>
            <Text style={styles.sectionTitle}>10-Week Ink Ledger</Text>
            <ActivityHeatmap cells={heatmapCells} />
          </View>

          {/* Last 7 Days XP Chart Card */}
          <View style={[styles.sectionCard, CARD_SHADOW]}>
            <Text style={styles.sectionTitle}>Last 7 Days XP</Text>
            <WeeklyXpChart data={weeklyData} />
          </View>

          {/* Recent Bingo Wins Log (Receipt-Style) */}
          <View style={[styles.receiptCard, CARD_SHADOW]}>
            <View style={styles.receiptHeader}>
              <Text style={styles.sectionTitle}>Recent Bingo Wins</Text>
              <Text style={styles.receiptCount}>
                {winLog.length} {winLog.length === 1 ? 'entry' : 'entries'}
              </Text>
            </View>

            <View style={styles.receiptDivider} />

            {winLog.length === 0 ? (
              <Text style={styles.emptyLogText}>
                Complete your first row, column, diagonal, or four corners to print your first receipt entry.
              </Text>
            ) : (
              <View style={styles.receiptRows}>
                {winLog.slice(0, 12).map((entry, idx) => {
                  const badge = horizonBadgeStyle(entry.horizon);
                  const dateLabel = formatShortDate(
                    formatLocalDateKey(new Date(entry.timestamp))
                  );
                  return (
                    <View
                      key={entry.id}
                      style={[
                        styles.receiptRow,
                        idx > 0 && styles.receiptRowBorder,
                      ]}
                    >
                      <View style={styles.receiptLeft}>
                        <View style={styles.receiptBadges}>
                          <View
                            style={[
                              styles.horizonPill,
                              { backgroundColor: badge.bg },
                            ]}
                          >
                            <Text
                              style={[
                                styles.horizonPillText,
                                { color: badge.fg },
                              ]}
                            >
                              {badge.label}
                            </Text>
                          </View>

                          {entry.hadBossMultiplier ? (
                            <View style={styles.goldMultiplierPill}>
                              <Text style={styles.goldMultiplierText}>
                                2× Gold
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        <Text style={styles.receiptLabel}>{entry.label}</Text>
                        <Text style={styles.receiptDate}>{dateLabel}</Text>
                      </View>

                      <Text style={styles.receiptPoints}>+{entry.points} XP</Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Compact OCR & App Settings Card */}
          <View style={[styles.sectionCard, CARD_SHADOW]}>
            <View style={styles.settingsHeader}>
              <SlidersHorizontal size={16} color={COLORS.inkSoft} />
              <Text style={styles.sectionTitleInline}>OCR & App Settings</Text>
            </View>

            <Text style={styles.settingSubLabel}>
              Handwritten List Scanner Engine
            </Text>
            <View style={styles.providerList}>
              {OCR_PROVIDERS.map((opt) => {
                const selected = ocrSettings.provider === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => {
                      triggerLightHaptic();
                      setOcrSettings({ provider: opt.key });
                    }}
                    style={[
                      styles.providerOption,
                      selected && styles.providerOptionActive,
                    ]}
                  >
                    <View
                      style={[
                        styles.radioOuter,
                        selected && styles.radioOuterActive,
                      ]}
                    >
                      {selected ? <View style={styles.radioInner} /> : null}
                    </View>
                    <View style={styles.providerTextCol}>
                      <Text
                        style={[
                          styles.providerLabel,
                          selected && styles.providerLabelActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                      <Text style={styles.providerCaption}>{opt.caption}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {needsApiKey ? (
              <View style={styles.apiKeyBlock}>
                <Text style={styles.settingSubLabel}>
                  {ocrSettings.provider === 'openai'
                    ? 'OpenAI API Key'
                    : 'Gemini API Key'}
                </Text>
                <View style={styles.apiInputRow}>
                  <TextInput
                    value={ocrSettings.apiKey}
                    onChangeText={(val) => setOcrSettings({ apiKey: val })}
                    placeholder={
                      ocrSettings.provider === 'openai'
                        ? 'sk-...'
                        : 'AIza...'
                    }
                    placeholderTextColor={COLORS.inkMuted}
                    secureTextEntry={!showApiKey}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={styles.apiInput}
                  />
                  <Pressable
                    onPress={() => setShowApiKey((v) => !v)}
                    style={styles.eyeBtn}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showApiKey ? 'Hide API key' : 'Show API key'
                    }
                  >
                    {showApiKey ? (
                      <EyeOff size={16} color={COLORS.inkSoft} />
                    ) : (
                      <Eye size={16} color={COLORS.inkSoft} />
                    )}
                  </Pressable>
                </View>
                <Text style={styles.apiHint}>
                  Stored locally on this device for handwritten note scanning.
                </Text>
              </View>
            ) : null}

            <View style={styles.settingsDivider} />

            <View style={styles.resetRow}>
              {confirmAction ? (
                <View style={styles.confirmResetBar}>
                  <Text style={styles.confirmResetPrompt}>
                    {confirmAction === 'demo'
                      ? 'Restore starter bingodo demo boards, habits & goals?'
                      : 'Clear all boards, habits, goals & stats for a blank slate?'}
                  </Text>
                  <View style={styles.confirmResetActions}>
                    <Pressable
                      onPress={() => setConfirmAction(null)}
                      style={styles.cancelResetBtn}
                    >
                      <Text style={styles.cancelResetText}>Cancel</Text>
                    </Pressable>
                    <Pressable
                      onPress={
                        confirmAction === 'demo'
                          ? handleConfirmResetDemo
                          : handleConfirmBlankSlate
                      }
                      style={styles.confirmResetBtn}
                    >
                      <Text style={styles.confirmResetText}>
                        {confirmAction === 'demo' ? 'Yes, Reset' : 'Yes, Clear All'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View style={styles.resetButtonsRow}>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      setConfirmAction('demo');
                    }}
                    style={({ pressed }) => [
                      styles.resetBtn,
                      pressed && styles.pressedOpacity,
                    ]}
                  >
                    <RotateCcw size={14} color={COLORS.stamp} />
                    <Text style={styles.resetBtnText}>
                      Reset Starter Demo Data
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      setConfirmAction('blank');
                    }}
                    style={({ pressed }) => [
                      styles.blankSlateBtn,
                      pressed && styles.pressedOpacity,
                    ]}
                  >
                    <Text style={styles.blankSlateBtnText}>
                      Start Blank Slate
                    </Text>
                  </Pressable>
                </View>
              )}

              {statusNotice ? (
                <Text style={styles.resetNoticeText}>{statusNotice}</Text>
              ) : null}
            </View>
          </View>

          <Text style={styles.footerWordmark}>
            bingodo · tactile stationery task bingo
          </Text>
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.paper,
  },
  flexOne: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xl + 28,
  },
  pageWrap: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  headerBlock: {
    marginBottom: SPACING.md,
  },
  headerTitle: {
    fontFamily: FONTS.serif,
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.ink,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 13,
    color: COLORS.inkSoft,
    marginTop: 2,
  },
  heroCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.bossBorder,
    padding: SPACING.md + 2,
    marginBottom: SPACING.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  levelSeal: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: COLORS.bossSoft,
    borderWidth: 2,
    borderColor: COLORS.bossBorder,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-4deg' }],
  },
  levelSealInner: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: COLORS.bossBorder,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelSealSmall: {
    fontFamily: FONTS.mono,
    fontSize: 9,
    fontWeight: '700',
    color: COLORS.boss,
    letterSpacing: 1,
  },
  levelSealNum: {
    fontFamily: FONTS.serif,
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.ink,
    lineHeight: 24,
  },
  heroInfo: {
    flex: 1,
  },
  rankKicker: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.boss,
    letterSpacing: 1,
  },
  rankTitle: {
    fontFamily: FONTS.serif,
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.ink,
    marginTop: 2,
  },
  totalXpText: {
    fontFamily: FONTS.mono,
    fontSize: 12,
    color: COLORS.inkSoft,
    marginTop: 2,
  },
  xpBarWrap: {
    marginTop: SPACING.md,
  },
  xpTrack: {
    height: 9,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.paperAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    backgroundColor: COLORS.stamp,
    borderRadius: RADIUS.pill,
  },
  xpLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  xpMono: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  xpNextText: {
    fontSize: 11,
    color: COLORS.inkMuted,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: SPACING.sm + 2,
    marginBottom: SPACING.md,
  },
  metricTile: {
    width: '48%',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.md,
  },
  metricHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metricLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
    flex: 1,
  },
  metricValue: {
    fontFamily: FONTS.serif,
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.ink,
    marginTop: SPACING.xs + 2,
  },
  metricSub: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.md + 2,
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    fontFamily: FONTS.serif,
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.ink,
    marginBottom: SPACING.sm + 2,
  },
  sectionTitleInline: {
    fontFamily: FONTS.serif,
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.ink,
  },
  receiptCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    padding: SPACING.md + 2,
    marginBottom: SPACING.md,
  },
  receiptHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  receiptCount: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    color: COLORS.inkMuted,
  },
  receiptDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lineStrong,
    borderStyle: 'dashed',
    marginBottom: SPACING.sm,
  },
  emptyLogText: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.inkMuted,
    paddingVertical: SPACING.sm,
  },
  receiptRows: {
    gap: 2,
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm + 2,
    gap: SPACING.sm,
  },
  receiptRowBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    borderStyle: 'dashed',
  },
  receiptLeft: {
    flex: 1,
  },
  receiptBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  horizonPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  horizonPillText: {
    fontFamily: FONTS.mono,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  goldMultiplierPill: {
    backgroundColor: COLORS.bossSoft,
    borderWidth: 1,
    borderColor: COLORS.bossBorder,
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: RADIUS.pill,
  },
  goldMultiplierText: {
    fontFamily: FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.boss,
  },
  receiptLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.ink,
  },
  receiptDate: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 1,
  },
  receiptPoints: {
    fontFamily: FONTS.mono,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.sage,
  },
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  settingSubLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: SPACING.sm,
  },
  providerList: {
    gap: SPACING.sm,
  },
  providerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
  },
  providerOptionActive: {
    backgroundColor: COLORS.sageSoft,
    borderColor: COLORS.sage,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: COLORS.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.card,
  },
  radioOuterActive: {
    borderColor: COLORS.sage,
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: COLORS.sage,
  },
  providerTextCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  providerLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.ink,
  },
  providerLabelActive: {
    color: COLORS.sage,
  },
  providerCaption: {
    fontSize: 11,
    fontFamily: FONTS.mono,
    color: COLORS.inkMuted,
  },
  apiKeyBlock: {
    marginTop: SPACING.md,
  },
  apiInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.md,
    paddingLeft: SPACING.md,
    paddingRight: SPACING.xs,
  },
  apiInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 13,
    fontFamily: FONTS.mono,
    color: COLORS.ink,
  },
  eyeBtn: {
    padding: SPACING.sm,
  },
  apiHint: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 5,
  },
  settingsDivider: {
    height: 1,
    backgroundColor: COLORS.line,
    marginVertical: SPACING.md,
  },
  resetRow: {
    gap: SPACING.sm,
  },
  resetButtonsRow: {
    gap: SPACING.sm,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.stampSoft,
    borderWidth: 1,
    borderColor: COLORS.stamp,
    borderRadius: RADIUS.md,
    paddingVertical: 10,
    paddingHorizontal: SPACING.md,
  },
  resetBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.stamp,
  },
  blankSlateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.md,
    paddingVertical: 10,
    paddingHorizontal: SPACING.md,
  },
  blankSlateBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  confirmResetBar: {
    backgroundColor: COLORS.paperAlt,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  confirmResetPrompt: {
    fontSize: 12,
    color: COLORS.ink,
    fontWeight: '600',
  },
  confirmResetActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.sm,
  },
  cancelResetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
  },
  cancelResetText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  confirmResetBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.stamp,
  },
  confirmResetText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  resetNoticeText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.sage,
    textAlign: 'center',
  },
  pressedOpacity: {
    opacity: 0.8,
  },
  footerWordmark: {
    fontFamily: FONTS.serif,
    fontSize: 12,
    color: COLORS.inkMuted,
    textAlign: 'center',
    marginTop: SPACING.sm,
    letterSpacing: 0.4,
  },
});
