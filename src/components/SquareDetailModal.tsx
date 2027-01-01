import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  CheckCircle2,
  Clock,
  Crown,
  FileText,
  Pencil,
  Repeat,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react-native';
import { BingoSquare, BoardHorizon } from '../types/bingodo';
import { HORIZON_LABEL } from '../engine/bingo';
import { useBingodoStore } from '../store/useBingodoStore';
import { formatClockTime } from '../utils/dateUtils';
import {
  CARD_SHADOW,
  COLORS,
  FONTS,
  RADIUS,
  SPACING,
} from '../theme/stationery';
import { HotCountdownRing } from './HotCountdownRing';

export interface SquareDetailModalProps {
  square: BingoSquare | null;
  horizon: BoardHorizon;
  onClose: () => void;
  onToggleComplete: () => void;
  onEdit: () => void;
  onClear: () => void;
}

const DIFFICULTY_LABEL: Record<BingoSquare['difficulty'], string> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
};

export function SquareDetailModal({
  square,
  horizon,
  onClose,
  onToggleComplete,
  onEdit,
  onClear,
}: SquareDetailModalProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const habits = useBingodoStore((s) => s.habits);
  const goals = useBingodoStore((s) => s.goals);

  useEffect(() => {
    if (!square || !square.isHot || square.completed) return;
    setNowMs(Date.now());
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [square]);

  if (!square) {
    return null;
  }

  const isActiveHot = Boolean(
    square.isHot &&
      !square.completed &&
      square.deadlineAt &&
      square.deadlineAt > nowMs
  );
  const isCooled = Boolean(square.cooledAt && !square.completed && !isActiveHot);

  const linkedHabit = square.habitId
    ? habits.find((h) => h.id === square.habitId)
    : undefined;
  const linkedGoal = square.goalId
    ? goals.find((g) => g.id === square.goalId)
    : undefined;

  return (
    <Modal
      visible={Boolean(square)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close square details"
        />

        <View style={[styles.card, CARD_SHADOW]}>
          {/* Top bar */}
          <View style={styles.header}>
            <View style={styles.metaTags}>
              <View style={styles.horizonPill}>
                <Text style={styles.horizonPillText}>
                  {HORIZON_LABEL[horizon]}
                </Text>
              </View>
              {!square.isFreeSpace ? (
                <View style={styles.diffPill}>
                  <Text style={styles.diffPillText}>
                    {DIFFICULTY_LABEL[square.difficulty]}
                  </Text>
                </View>
              ) : null}
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <X size={18} color={COLORS.inkSoft} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.body}
            showsVerticalScrollIndicator={false}
          >
            {/* Title */}
            {square.isFreeSpace ? (
              <View style={styles.freeSpaceHeader}>
                <Sparkles size={22} color={COLORS.boss} strokeWidth={2} />
                <Text style={styles.title}>FREE SPACE</Text>
                <Text style={styles.freeDescription}>
                  Your anchored center seal is automatically stamped on the
                  Monthly 5×5 card, helping unlock center rows, columns, and
                  both diagonals.
                </Text>
              </View>
            ) : (
              <>
                <Text style={styles.title}>{square.title}</Text>

                {/* Notes card */}
                {square.notes?.trim() ? (
                  <View style={styles.notesBox}>
                    <Text style={styles.notesLabel}>NOTES</Text>
                    <Text style={styles.notesText}>{square.notes.trim()}</Text>
                  </View>
                ) : null}

                {/* Status Badges / Banners */}
                <View style={styles.statusStack}>
                  {square.completed ? (
                    <View style={[styles.statusRow, styles.statusStamped]}>
                      <CheckCircle2
                        size={17}
                        color={COLORS.stamp}
                        strokeWidth={2.2}
                      />
                      <View style={styles.statusCopy}>
                        <Text style={[styles.statusTitle, { color: COLORS.stamp }]}>
                          Stamped Complete
                          {square.completedAt
                            ? ` · ${formatClockTime(square.completedAt)}`
                            : ''}
                        </Text>
                        <Text style={styles.statusSub}>
                          {square.earnedSpeedBonus
                            ? '2× Hot Speed Bonus earned!'
                            : 'Counts toward rows, columns, diagonals & corners'}
                          {square.xpAwarded ? ` · +${square.xpAwarded} XP` : ''}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {isActiveHot && square.deadlineAt ? (
                    <View style={[styles.statusRow, styles.statusHot]}>
                      <HotCountdownRing
                        deadlineAt={square.deadlineAt}
                        hotDurationMs={square.hotDurationMs}
                        nowMs={nowMs}
                        size={24}
                        compact={false}
                        showLabel
                      />
                      <View style={styles.statusCopy}>
                        <Text style={[styles.statusTitle, { color: COLORS.hot }]}>
                          Hot 2× Speed Bonus Active
                        </Text>
                        <Text style={styles.statusSub}>
                          Stamp before {formatClockTime(square.deadlineAt)} to
                          claim 2× speed points
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {isCooled ? (
                    <View style={[styles.statusRow, styles.statusCooled]}>
                      <Clock size={16} color={COLORS.inkMuted} strokeWidth={2} />
                      <View style={styles.statusCopy}>
                        <Text style={styles.statusTitle}>Cooled</Text>
                        <Text style={styles.statusSub}>
                          Speed deadline passed — still counts fully for bingo
                          lines
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {square.isBoss ? (
                    <View style={[styles.statusRow, styles.statusBoss]}>
                      <Crown size={17} color={COLORS.boss} strokeWidth={2.2} />
                      <View style={styles.statusCopy}>
                        <Text style={[styles.statusTitle, { color: COLORS.boss }]}>
                          Boss / Gold Square · 2× Line Multiplier
                        </Text>
                        <Text style={styles.statusSub}>
                          Completing any bingo line through this square doubles
                          that line’s XP
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {linkedHabit ? (
                    <View style={[styles.statusRow, styles.statusSage]}>
                      <Repeat size={16} color={COLORS.sage} strokeWidth={2.2} />
                      <View style={styles.statusCopy}>
                        <Text style={[styles.statusTitle, { color: COLORS.sage }]}>
                          Linked Habit: {linkedHabit.title}
                        </Text>
                        <Text style={styles.statusSub}>
                          Stamping here also logs today’s streak in Habits
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {linkedGoal ? (
                    <View style={[styles.statusRow, styles.statusNavy]}>
                      <Target size={16} color={COLORS.navy} strokeWidth={2.2} />
                      <View style={styles.statusCopy}>
                        <Text style={[styles.statusTitle, { color: COLORS.navy }]}>
                          Linked Big Goal: {linkedGoal.title}
                        </Text>
                        <Text style={styles.statusSub}>
                          Stamping here checks off this milestone in Big Goals
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {!square.completed &&
                  !isActiveHot &&
                  !isCooled &&
                  !square.isBoss &&
                  !linkedHabit &&
                  !linkedGoal ? (
                    <View style={[styles.statusRow, styles.statusCooled]}>
                      <FileText
                        size={15}
                        color={COLORS.inkMuted}
                        strokeWidth={2}
                      />
                      <View style={styles.statusCopy}>
                        <Text style={styles.statusTitle}>Open Square</Text>
                        <Text style={styles.statusSub}>
                          Stamp when done, or edit to make it Hot or a Boss 2×
                          square
                        </Text>
                      </View>
                    </View>
                  ) : null}
                </View>
              </>
            )}
          </ScrollView>

          {/* Footer actions */}
          <View style={styles.footer}>
            {square.isFreeSpace ? (
              <Pressable
                onPress={onClose}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <Text style={styles.primaryBtnText}>Back to Board</Text>
              </Pressable>
            ) : (
              <>
                <Pressable
                  onPress={onToggleComplete}
                  style={({ pressed }) => [
                    square.completed
                      ? styles.unstampBtn
                      : styles.primaryBtn,
                    pressed && styles.btnPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    square.completed ? 'Unstamp Square' : 'Stamp Complete'
                  }
                >
                  {square.completed ? (
                    <RotateCcw
                      size={16}
                      color={COLORS.inkSoft}
                      strokeWidth={2.2}
                    />
                  ) : (
                    <CheckCircle2
                      size={17}
                      color={COLORS.white}
                      strokeWidth={2.2}
                    />
                  )}
                  <Text
                    style={
                      square.completed
                        ? styles.unstampBtnText
                        : styles.primaryBtnText
                    }
                  >
                    {square.completed ? 'Unstamp Square' : 'Stamp Complete'}
                  </Text>
                </Pressable>

                <View style={styles.secondaryRow}>
                  <Pressable
                    onPress={onEdit}
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      pressed && styles.btnPressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Edit square"
                  >
                    <Pencil size={15} color={COLORS.inkSoft} strokeWidth={2} />
                    <Text style={styles.secondaryBtnText}>Edit</Text>
                  </Pressable>

                  <Pressable
                    onPress={onClear}
                    style={({ pressed }) => [
                      styles.removeBtn,
                      pressed && styles.btnPressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Remove square"
                  >
                    <Trash2 size={15} color={COLORS.stamp} strokeWidth={2} />
                    <Text style={styles.removeBtnText}>Remove</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(43, 36, 29, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.md,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '86%',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.paperAlt,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
  },
  metaTags: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  horizonPill: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  horizonPillText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  diffPill: {
    backgroundColor: COLORS.paper,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  diffPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.inkMuted,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  body: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  freeSpaceHeader: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  freeDescription: {
    fontSize: 13.5,
    color: COLORS.inkSoft,
    textAlign: 'center',
    lineHeight: 20,
  },
  title: {
    fontFamily: FONTS.serif,
    fontSize: 21,
    fontWeight: '700',
    color: COLORS.ink,
    lineHeight: 27,
  },
  notesBox: {
    backgroundColor: COLORS.paper,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 12,
    gap: 4,
  },
  notesLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.3,
    color: COLORS.inkMuted,
  },
  notesText: {
    fontSize: 13.5,
    color: COLORS.inkSoft,
    lineHeight: 19,
  },
  statusStack: {
    gap: 8,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  statusStamped: {
    backgroundColor: COLORS.stampSoft,
    borderColor: 'rgba(200, 75, 49, 0.25)',
  },
  statusHot: {
    backgroundColor: COLORS.hotSoft,
    borderColor: COLORS.hotRingTrack,
    flexWrap: 'wrap',
  },
  statusCooled: {
    backgroundColor: COLORS.paper,
    borderColor: COLORS.line,
  },
  statusBoss: {
    backgroundColor: COLORS.bossSoft,
    borderColor: COLORS.bossBorder,
  },
  statusSage: {
    backgroundColor: COLORS.sageSoft,
    borderColor: 'rgba(58, 107, 84, 0.25)',
  },
  statusNavy: {
    backgroundColor: COLORS.navySoft,
    borderColor: 'rgba(52, 78, 108, 0.25)',
  },
  statusCopy: {
    flex: 1,
    minWidth: 150,
  },
  statusTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.ink,
  },
  statusSub: {
    fontSize: 11.5,
    color: COLORS.inkSoft,
    lineHeight: 16,
    marginTop: 1,
  },
  footer: {
    padding: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    backgroundColor: COLORS.card,
    gap: 9,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.stamp,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 14.5,
    fontWeight: '700',
  },
  unstampBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.paperAlt,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    paddingVertical: 12,
  },
  unstampBtnText: {
    color: COLORS.inkSoft,
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  removeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.stampSoft,
    borderWidth: 1,
    borderColor: 'rgba(200, 75, 49, 0.25)',
  },
  removeBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.stamp,
  },
  btnPressed: {
    opacity: 0.85,
  },
});

export default SquareDetailModal;
