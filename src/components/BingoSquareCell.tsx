import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowLeftRight, Crown, Plus, Sparkles } from 'lucide-react-native';
import { BingoSquare } from '../types/bingodo';
import { COLORS, FONTS, RADIUS } from '../theme/stationery';
import { HotCountdownRing } from './HotCountdownRing';
import { InkStampOverlay } from './InkStampOverlay';

export interface BingoSquareCellProps {
  square: BingoSquare;
  index: number;
  boardSize: 3 | 4 | 5;
  nowMs: number;
  isWinning: boolean;
  swapMode: boolean;
  isSwapSelected: boolean;
  onPress: () => void;
  onLongPress: () => void;
}

export function BingoSquareCell({
  square,
  boardSize,
  nowMs,
  isWinning,
  swapMode,
  isSwapSelected,
  onPress,
  onLongPress,
}: BingoSquareCellProps) {
  const isEmpty = !square.isFreeSpace && !square.title.trim();
  const isActiveHot = Boolean(
    square.isHot &&
      !square.completed &&
      square.deadlineAt &&
      square.deadlineAt > nowMs
  );
  const isCooled = Boolean(square.cooledAt && !square.completed && !isActiveHot);
  const hasLinkedHabit = Boolean(square.habitId);
  const hasLinkedGoal = Boolean(square.goalId);

  const isCompact5 = boardSize === 5;
  const isMedium4 = boardSize === 4;
  const stampSize: 'sm' | 'md' | 'lg' = isCompact5 ? 'sm' : isMedium4 ? 'md' : 'lg';

  // Classic FREE SPACE center seal
  if (square.isFreeSpace) {
    return (
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityRole="button"
        accessibilityLabel={
          swapMode
            ? 'Free space center seal, anchored and cannot be swapped'
            : 'Free space center seal'
        }
        style={[
          styles.cellBase,
          isCompact5 ? styles.cellPad5 : isMedium4 ? styles.cellPad4 : styles.cellPad3,
          styles.freeSpaceCell,
          isWinning && styles.freeSpaceWinning,
          swapMode && styles.freeSpaceSwapLocked,
        ]}
      >
        <View style={styles.freeInnerBorder}>
          <Sparkles
            size={isCompact5 ? 11 : 14}
            color={isWinning ? COLORS.sage : COLORS.boss}
            strokeWidth={2}
          />
          <Text
            numberOfLines={1}
            style={[
              styles.freeTitle,
              isCompact5 && styles.freeTitle5,
              isWinning && { color: COLORS.sage },
            ]}
          >
            FREE
          </Text>
          {swapMode ? (
            <Text style={isCompact5 ? styles.freeSub5 : styles.freeSub}>
              LOCKED
            </Text>
          ) : !isCompact5 ? (
            <Text style={styles.freeSub}>SPACE</Text>
          ) : (
            <Text style={styles.freeSub5}>SEAL</Text>
          )}
        </View>
      </Pressable>
    );
  }

  // Empty placeholder slot
  if (isEmpty) {
    return (
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityRole="button"
        accessibilityLabel="Add task to empty square"
        style={({ pressed }) => [
          styles.cellBase,
          isCompact5 ? styles.cellPad5 : isMedium4 ? styles.cellPad4 : styles.cellPad3,
          styles.emptyCell,
          swapMode && styles.swapTargetCell,
          isSwapSelected && styles.swapSelectedCell,
          pressed && styles.pressedCell,
        ]}
      >
        <Plus
          size={isCompact5 ? 14 : 18}
          color={isSwapSelected ? COLORS.stamp : COLORS.inkMuted}
          strokeWidth={1.8}
        />
        {boardSize === 3 ? (
          <Text style={styles.emptyHint}>Add task</Text>
        ) : null}
      </Pressable>
    );
  }

  // Filled task square
  const borderColor = isSwapSelected
    ? COLORS.stamp
    : square.isBoss
    ? COLORS.bossBorder
    : isWinning
    ? COLORS.sage
    : isActiveHot
    ? COLORS.hot
    : COLORS.line;

  const backgroundColor = isSwapSelected
    ? COLORS.stampSoft
    : isWinning
    ? square.isBoss
      ? COLORS.bossSoft
      : COLORS.sageSoft
    : square.completed
    ? COLORS.cardStamped
    : square.isBoss
    ? '#FFFBF0'
    : COLORS.card;

  const showTopRow =
    square.isBoss || hasLinkedHabit || hasLinkedGoal || isSwapSelected;
  const hasBottomRow =
    (isActiveHot && Boolean(square.deadlineAt)) || isCooled;

  const titleLines = isCompact5
    ? showTopRow && hasBottomRow
      ? 1
      : showTopRow || hasBottomRow
      ? 2
      : 3
    : isMedium4
    ? 3
    : 4;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={320}
      accessibilityRole="button"
      accessibilityLabel={`${square.title}${square.completed ? ', stamped complete' : ''}${square.isBoss ? ', boss 2x square' : ''}`}
      style={({ pressed }) => [
        styles.cellBase,
        isCompact5 ? styles.cellPad5 : isMedium4 ? styles.cellPad4 : styles.cellPad3,
        {
          backgroundColor,
          borderColor,
          borderWidth: square.isBoss || isSwapSelected || isWinning ? 1.6 : 1,
        },
        swapMode && !isSwapSelected && styles.swapTargetCell,
        isSwapSelected && styles.swapSelectedCell,
        pressed && styles.pressedCell,
      ]}
    >
      {/* Top badge strip: Boss 2x seal, Habit/Goal indicator dot, Swap indicator */}
      {showTopRow ? (
        <View style={[styles.topRow, isCompact5 && styles.topRow5]}>
          {square.isBoss ? (
            <View
              style={[
                styles.bossPill,
                isCompact5 && styles.bossPill5,
              ]}
            >
              <Crown
                size={isCompact5 ? 7.5 : 10}
                color={COLORS.boss}
                strokeWidth={2.4}
              />
              <Text style={[styles.bossText, isCompact5 && styles.bossText5]}>
                2×
              </Text>
            </View>
          ) : (
            <View />
          )}

          <View style={styles.dotGroup}>
            {isSwapSelected ? (
              <ArrowLeftRight
                size={isCompact5 ? 9 : 12}
                color={COLORS.stamp}
                strokeWidth={2.4}
              />
            ) : null}
            {hasLinkedHabit ? (
              <View
                style={[
                  styles.linkDot,
                  isCompact5 && styles.linkDot5,
                  { backgroundColor: COLORS.sage },
                ]}
              />
            ) : null}
            {hasLinkedGoal ? (
              <View
                style={[
                  styles.linkDot,
                  isCompact5 && styles.linkDot5,
                  { backgroundColor: COLORS.navy },
                ]}
              />
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Center task title */}
      <View style={styles.titleWrap}>
        <Text
          numberOfLines={titleLines}
          ellipsizeMode="tail"
          style={[
            styles.title,
            isCompact5
              ? styles.title5
              : isMedium4
              ? styles.title4
              : styles.title3,
            square.completed && styles.titleCompleted,
          ]}
        >
          {square.title}
        </Text>
      </View>

      {/* Bottom status strip: live Hot countdown ring OR Cooled tag */}
      {isActiveHot && square.deadlineAt ? (
        <View style={[styles.bottomRow, isCompact5 && styles.bottomRow5]}>
          <HotCountdownRing
            deadlineAt={square.deadlineAt}
            hotDurationMs={square.hotDurationMs}
            nowMs={nowMs}
            size={isCompact5 ? 10 : 14}
            compact
            micro={isCompact5}
            showLabel
          />
        </View>
      ) : isCooled ? (
        <View style={[styles.bottomRow, isCompact5 && styles.bottomRow5]}>
          <View style={[styles.cooledPill, isCompact5 && styles.cooledPill5]}>
            <Text style={[styles.cooledText, isCompact5 && styles.cooledText5]}>
              Cooled
            </Text>
          </View>
        </View>
      ) : null}

      {/* Tactile rubber-stamp overlay */}
      <InkStampOverlay
        completed={square.completed}
        stampAngle={square.stampAngle}
        color={
          isWinning && !square.isBoss
            ? COLORS.sage
            : square.isBoss && isWinning
            ? COLORS.boss
            : COLORS.stamp
        }
        size={stampSize}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cellBase: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.card,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  cellPad3: {
    padding: 8,
  },
  cellPad4: {
    padding: 6,
  },
  cellPad5: {
    padding: 3,
  },
  pressedCell: {
    opacity: 0.84,
    transform: [{ scale: 0.97 }],
  },
  emptyCell: {
    backgroundColor: COLORS.paper,
    borderStyle: 'dashed',
    borderColor: COLORS.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  emptyHint: {
    fontSize: 10.5,
    color: COLORS.inkMuted,
    fontWeight: '500',
  },
  swapTargetCell: {
    borderStyle: 'dashed',
    borderColor: COLORS.lineStrong,
  },
  swapSelectedCell: {
    borderStyle: 'dashed',
    borderWidth: 2,
    borderColor: COLORS.stamp,
    transform: [{ translateY: -2 }],
  },
  freeSpaceCell: {
    backgroundColor: COLORS.bossSoft,
    borderColor: COLORS.bossBorder,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  freeSpaceWinning: {
    backgroundColor: COLORS.sageSoft,
    borderColor: COLORS.sage,
  },
  freeSpaceSwapLocked: {
    opacity: 0.72,
  },
  freeInnerBorder: {
    flex: 1,
    width: '100%',
    borderRadius: RADIUS.sm - 3,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(184, 132, 30, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  freeTitle: {
    fontFamily: FONTS.serif,
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.boss,
    letterSpacing: 1.1,
  },
  freeTitle5: {
    fontSize: 9.5,
    letterSpacing: 0.7,
  },
  freeSub: {
    fontSize: 8.5,
    fontWeight: '700',
    color: COLORS.inkMuted,
    letterSpacing: 1.4,
  },
  freeSub5: {
    fontSize: 7.5,
    fontWeight: '700',
    color: COLORS.inkMuted,
    letterSpacing: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 14,
    zIndex: 2,
  },
  topRow5: {
    minHeight: 11,
  },
  bossPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: COLORS.bossSoft,
    borderWidth: 1,
    borderColor: COLORS.bossBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  bossPill5: {
    paddingHorizontal: 3,
    paddingVertical: 0.5,
    gap: 1.5,
  },
  bossText: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.boss,
    fontFamily: FONTS.mono,
  },
  bossText5: {
    fontSize: 7.5,
    lineHeight: 9.5,
  },
  dotGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  linkDot: {
    width: 6,
    height: 6,
    borderRadius: 99,
  },
  linkDot5: {
    width: 5,
    height: 5,
  },
  titleWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 1,
  },
  title: {
    color: COLORS.ink,
    textAlign: 'center',
    fontWeight: '600',
  },
  title3: {
    fontSize: 13,
    lineHeight: 16.5,
  },
  title4: {
    fontSize: 11,
    lineHeight: 13.8,
  },
  title5: {
    fontSize: 9,
    lineHeight: 10.8,
  },
  titleCompleted: {
    color: COLORS.inkSoft,
    opacity: 0.72,
  },
  bottomRow: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    zIndex: 2,
  },
  bottomRow5: {
    marginTop: 1,
  },
  cooledPill: {
    backgroundColor: COLORS.paperAlt,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  cooledPill5: {
    paddingHorizontal: 3.5,
    paddingVertical: 0.5,
  },
  cooledText: {
    fontSize: 9,
    color: COLORS.inkMuted,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  cooledText5: {
    fontSize: 7.5,
    lineHeight: 9.5,
  },
});

export default BingoSquareCell;
