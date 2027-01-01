import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Award,
  Crown,
  Flame,
  Sparkles,
  Trophy,
} from 'lucide-react-native';
import { CompletionCelebration, ScoreBreakdownItem } from '../types/bingodo';
import { HORIZON_LABEL } from '../engine/bingo';
import { getLevelInfo, xpForLevel } from '../engine/levels';
import {
  CARD_SHADOW,
  COLORS,
  FONTS,
  RADIUS,
  SPACING,
} from '../theme/stationery';
import { ConfettiBurst } from './ConfettiBurst';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export interface CelebrationModalProps {
  celebration: CompletionCelebration | null;
  onClose: () => void;
}

function getAccentColor(accent?: ScoreBreakdownItem['accent']): string {
  if (accent === 'hot') return COLORS.hot;
  if (accent === 'boss') return COLORS.boss;
  if (accent === 'sage') return COLORS.sage;
  return COLORS.ink;
}

function getHeadline(celebration: CompletionCelebration): string {
  const hasBlackout = celebration.newWins.some((w) => w.type === 'blackout');
  if (hasBlackout) return 'Full Blackout!';
  if (celebration.newWins.length > 1) {
    return `${celebration.newWins.length}× Bingo!`;
  }
  if (celebration.newWins.length === 1) {
    return 'Bingo!';
  }
  if (celebration.leveledUp) return 'New Rank Reached!';
  if (celebration.earnedSpeedBonus) return '2× Speed Stamp!';
  if (celebration.wasBossSquare) return 'Boss Conquered!';
  return 'Stamped!';
}

export function CelebrationModal({
  celebration,
  onClose,
}: CelebrationModalProps) {
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!celebration) return;
    scaleAnim.setValue(0.88);
    opacityAnim.setValue(0);

    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 7,
        tension: 110,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [celebration, opacityAnim, scaleAnim]);

  if (!celebration) {
    return null;
  }

  const hasGoldMultiplierWin = celebration.newWins.some(
    (w) => w.hasBossMultiplier
  );
  const headline = getHeadline(celebration);
  const newRankTitle =
    celebration.leveledUp && celebration.newLevel
      ? getLevelInfo(xpForLevel(celebration.newLevel)).title
      : null;

  return (
    <Modal
      visible={Boolean(celebration)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Dismiss celebration"
        />

        <ConfettiBurst active={Boolean(celebration)} count={36} />

        <Animated.View
          style={[
            styles.ticket,
            CARD_SHADOW,
            {
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          {/* Decorative top ticket stripe */}
          <View style={styles.topBand}>
            <Text style={styles.brandMark}>bingodo · victory ticket</Text>
            <Text style={styles.horizonChip}>
              {HORIZON_LABEL[celebration.horizon]}
            </Text>
          </View>

          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Emblem + Headline */}
            <View style={styles.heroSection}>
              <View
                style={[
                  styles.emblemRing,
                  hasGoldMultiplierWin || celebration.wasBossSquare
                    ? styles.emblemGold
                    : celebration.newWins.length > 0
                    ? styles.emblemSage
                    : styles.emblemStamp,
                ]}
              >
                {celebration.newWins.length > 0 ? (
                  <Trophy
                    size={28}
                    color={hasGoldMultiplierWin ? COLORS.boss : COLORS.sage}
                    strokeWidth={2}
                  />
                ) : celebration.wasBossSquare ? (
                  <Crown size={28} color={COLORS.boss} strokeWidth={2} />
                ) : celebration.earnedSpeedBonus ? (
                  <Flame size={28} color={COLORS.hot} strokeWidth={2} />
                ) : (
                  <Sparkles size={28} color={COLORS.stamp} strokeWidth={2} />
                )}
              </View>

              <Text style={styles.headline}>{headline}</Text>
              <Text style={styles.squareTitle} numberOfLines={2}>
                “{celebration.squareTitle}”
              </Text>
            </View>

            {/* Special Bonus Callout Pills */}
            {celebration.earnedSpeedBonus ||
            hasGoldMultiplierWin ||
            celebration.wasBossSquare ? (
              <View style={styles.calloutRow}>
                {celebration.earnedSpeedBonus ? (
                  <View style={[styles.calloutPill, styles.calloutHot]}>
                    <Flame size={13} color={COLORS.hot} strokeWidth={2.3} />
                    <Text style={[styles.calloutText, { color: COLORS.hot }]}>
                      2× Speed Bonus
                    </Text>
                  </View>
                ) : null}

                {hasGoldMultiplierWin ? (
                  <View style={[styles.calloutPill, styles.calloutBoss]}>
                    <Crown size={13} color={COLORS.boss} strokeWidth={2.3} />
                    <Text style={[styles.calloutText, { color: COLORS.boss }]}>
                      2× Gold Line Multiplier
                    </Text>
                  </View>
                ) : celebration.wasBossSquare ? (
                  <View style={[styles.calloutPill, styles.calloutBoss]}>
                    <Crown size={13} color={COLORS.boss} strokeWidth={2.3} />
                    <Text style={[styles.calloutText, { color: COLORS.boss }]}>
                      Boss Square Bonus
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Unlocked Win Pattern Badges */}
            {celebration.newWins.length > 0 ? (
              <View style={styles.winsBox}>
                {celebration.newWins.map((win) => (
                  <View
                    key={win.id}
                    style={[
                      styles.winRow,
                      win.hasBossMultiplier && styles.winRowBoss,
                    ]}
                  >
                    <View style={styles.winRowLeft}>
                      <Award
                        size={16}
                        color={win.hasBossMultiplier ? COLORS.boss : COLORS.sage}
                        strokeWidth={2.2}
                      />
                      <Text style={styles.winLabel}>{win.label}</Text>
                      {win.hasBossMultiplier ? (
                        <View style={styles.goldTag}>
                          <Text style={styles.goldTagText}>2× GOLD</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.winPoints,
                        win.hasBossMultiplier && { color: COLORS.boss },
                      ]}
                    >
                      +{win.totalPoints} XP
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Ticket Perforation Divider */}
            <View style={styles.perforationWrap}>
              <View style={[styles.notch, styles.notchLeft]} />
              <View style={styles.dashedDivider} />
              <View style={[styles.notch, styles.notchRight]} />
            </View>

            {/* Itemized XP Receipt */}
            <View style={styles.receiptBox}>
              <Text style={styles.receiptHeading}>XP LEDGER</Text>
              {celebration.breakdown.map((item, idx) => (
                <View key={`${item.label}-${idx}`} style={styles.receiptRow}>
                  <Text
                    style={[
                      styles.receiptLabel,
                      { color: getAccentColor(item.accent) },
                    ]}
                  >
                    {item.label}
                  </Text>
                  <Text
                    style={[
                      styles.receiptPoints,
                      { color: getAccentColor(item.accent) },
                    ]}
                  >
                    +{item.points} XP
                  </Text>
                </View>
              ))}

              <View style={styles.receiptTotalRow}>
                <Text style={styles.receiptTotalLabel}>Total Earned</Text>
                <Text style={styles.receiptTotalPoints}>
                  +{celebration.totalXpGained} XP
                </Text>
              </View>
            </View>

            {/* Level-up Notice */}
            {celebration.leveledUp && celebration.newLevel ? (
              <View style={styles.levelBanner}>
                <Sparkles size={16} color={COLORS.boss} strokeWidth={2.2} />
                <View style={styles.levelBannerCopy}>
                  <Text style={styles.levelBannerTitle}>
                    Level {celebration.newLevel} Unlocked
                  </Text>
                  {newRankTitle ? (
                    <Text style={styles.levelBannerSub}>
                      New rank: {newRankTitle}
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && styles.primaryBtnPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Back to Board"
            >
              <Text style={styles.primaryBtnText}>Back to Board</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(43, 36, 29, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  ticket: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '88%',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.lineStrong,
    overflow: 'hidden',
  },
  topBand: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.paperAlt,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
  },
  brandMark: {
    fontFamily: FONTS.serif,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.inkSoft,
    letterSpacing: 0.4,
  },
  horizonChip: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.inkMuted,
  },
  scrollBody: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  emblemRing: {
    width: 60,
    height: 60,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    marginBottom: 10,
  },
  emblemGold: {
    backgroundColor: COLORS.bossSoft,
    borderColor: COLORS.bossBorder,
  },
  emblemSage: {
    backgroundColor: COLORS.sageSoft,
    borderColor: COLORS.sage,
  },
  emblemStamp: {
    backgroundColor: COLORS.stampSoft,
    borderColor: COLORS.stamp,
  },
  headline: {
    fontFamily: FONTS.serif,
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.ink,
    textAlign: 'center',
    marginBottom: 4,
  },
  squareTitle: {
    fontSize: 14,
    color: COLORS.inkSoft,
    textAlign: 'center',
    lineHeight: 19,
  },
  calloutRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: SPACING.md,
  },
  calloutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  calloutHot: {
    backgroundColor: COLORS.hotSoft,
    borderColor: COLORS.hotRingTrack,
  },
  calloutBoss: {
    backgroundColor: COLORS.bossSoft,
    borderColor: COLORS.bossBorder,
  },
  calloutText: {
    fontSize: 12,
    fontWeight: '700',
  },
  winsBox: {
    gap: 8,
    marginBottom: SPACING.md,
  },
  winRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.sageSoft,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: 'rgba(58, 107, 84, 0.25)',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  winRowBoss: {
    backgroundColor: COLORS.bossSoft,
    borderColor: COLORS.bossBorder,
  },
  winRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 1,
  },
  winLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.ink,
  },
  goldTag: {
    backgroundColor: COLORS.boss,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  goldTagText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: 0.4,
  },
  winPoints: {
    fontFamily: FONTS.mono,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.sage,
  },
  perforationWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: -SPACING.lg,
    marginVertical: SPACING.sm,
  },
  notch: {
    width: 14,
    height: 14,
    borderRadius: 99,
    backgroundColor: COLORS.paperAlt,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
  },
  notchLeft: {
    marginLeft: -7,
  },
  notchRight: {
    marginRight: -7,
  },
  dashedDivider: {
    flex: 1,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lineStrong,
    borderStyle: 'dashed',
    marginHorizontal: 6,
  },
  receiptBox: {
    backgroundColor: COLORS.paper,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.md,
    gap: 8,
  },
  receiptHeading: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: COLORS.inkMuted,
    marginBottom: 2,
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  receiptLabel: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  receiptPoints: {
    fontFamily: FONTS.mono,
    fontSize: 12.5,
    fontWeight: '700',
  },
  receiptTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.lineStrong,
    borderStyle: 'dashed',
    paddingTop: 9,
    marginTop: 4,
  },
  receiptTotalLabel: {
    fontFamily: FONTS.serif,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.ink,
  },
  receiptTotalPoints: {
    fontFamily: FONTS.mono,
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.stamp,
  },
  levelBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: SPACING.md,
    backgroundColor: COLORS.bossSoft,
    borderWidth: 1,
    borderColor: COLORS.bossBorder,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  levelBannerCopy: {
    flex: 1,
  },
  levelBannerTitle: {
    fontFamily: FONTS.serif,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.ink,
  },
  levelBannerSub: {
    fontSize: 12,
    color: COLORS.boss,
    fontWeight: '600',
    marginTop: 1,
  },
  footer: {
    padding: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    backgroundColor: COLORS.card,
  },
  primaryBtn: {
    backgroundColor: COLORS.stamp,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnPressed: {
    opacity: 0.88,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});

export default CelebrationModal;
