import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { Award } from 'lucide-react-native';
import { BingoBoardState, BingoSquare, BingoWin } from '../types/bingodo';
import { getWinningSquareIndexSet } from '../engine/bingo';
import {
  CARD_SHADOW,
  COLORS,
  FONTS,
  RADIUS,
  SPACING,
} from '../theme/stationery';
import { BingoSquareCell } from './BingoSquareCell';

export interface BingoBoardProps {
  board: BingoBoardState;
  wins: BingoWin[];
  swapMode: boolean;
  selectedSwapIndex: number | null;
  nowMs: number;
  onPressSquare: (square: BingoSquare, index: number) => void;
  onLongPressSquare: (square: BingoSquare, index: number) => void;
}

const LETTERS_BY_SIZE: Record<3 | 4 | 5, string[]> = {
  3: ['B', 'I', 'N'],
  4: ['B', 'I', 'N', 'G'],
  5: ['B', 'I', 'N', 'G', 'O'],
};

const HORIZON_CARD_TITLE: Record<BingoBoardState['horizon'], string> = {
  daily: 'DAILY CARD',
  weekly: 'WEEKLY CARD',
  monthly: 'MONTHLY CARD',
};

function getCenterCoord(slot: number, size: number): number {
  return ((slot + 0.5) / size) * 100;
}

export function BingoBoard({
  board,
  wins,
  swapMode,
  selectedSwapIndex,
  nowMs,
  onPressSquare,
  onLongPressSquare,
}: BingoBoardProps) {
  const { size, squares, horizon, periodKey } = board;
  const letters = LETTERS_BY_SIZE[size];
  const winningIndices = useMemo(() => getWinningSquareIndexSet(wins), [wins]);

  const gap = size === 3 ? 8 : size === 4 ? 6 : 3;

  const { stampedCount, totalCount } = useMemo(() => {
    const playable = squares.filter(
      (s) => s.isFreeSpace || Boolean(s.title.trim())
    );
    const stamped = playable.filter((s) => s.completed || s.isFreeSpace);
    return { stampedCount: stamped.length, totalCount: playable.length };
  }, [squares]);

  const rows = useMemo(() => {
    const grid: { square: BingoSquare; index: number }[][] = [];
    for (let r = 0; r < size; r++) {
      const row: { square: BingoSquare; index: number }[] = [];
      for (let c = 0; c < size; c++) {
        const index = r * size + c;
        const square = squares[index];
        if (square) {
          row.push({ square, index });
        }
      }
      grid.push(row);
    }
    return grid;
  }, [size, squares]);

  return (
    <View style={[styles.card, size === 5 && styles.cardCompact5, CARD_SHADOW]}>
      {/* Top stationery header strip */}
      <View style={styles.metaRow}>
        <View style={styles.metaLeft}>
          <Text style={styles.cardKicker}>{HORIZON_CARD_TITLE[horizon]}</Text>
          <Text style={styles.periodText}>{periodKey}</Text>
        </View>

        <View style={styles.metaRight}>
          <View style={styles.countPill}>
            <Text style={styles.countText}>
              {stampedCount}/{totalCount}
            </Text>
          </View>
          {wins.length > 0 ? (
            <View style={styles.winPill}>
              <Award size={12} color={COLORS.sage} strokeWidth={2.3} />
              <Text style={styles.winPillText}>
                {wins.length} {wins.length === 1 ? 'BINGO' : 'BINGOS'}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* B-I-N / B-I-N-G / B-I-N-G-O perforated header bar */}
      <View style={[styles.letterRow, { gap }]}>
        {letters.map((letter, idx) => (
          <View key={`${letter}-${idx}`} style={styles.letterSlot}>
            <Text
              style={[
                styles.letterText,
                size === 5 && styles.letterTextCompact,
              ]}
            >
              {letter}
            </Text>
          </View>
        ))}
      </View>

      {/* Perforated stationery hairline */}
      <View style={styles.perforationLine} />

      {/* Responsive NxN grid + subtle winning-line highlighter SVG overlay */}
      <View style={styles.gridWrapper}>
        <View style={[styles.grid, { gap }]}>
          {rows.map((row, rIdx) => (
            <View key={`row-${rIdx}`} style={[styles.row, { gap }]}>
              {row.map(({ square, index }) => (
                <BingoSquareCell
                  key={square.id}
                  square={square}
                  index={index}
                  boardSize={size}
                  nowMs={nowMs}
                  isWinning={winningIndices.has(index)}
                  swapMode={swapMode}
                  isSwapSelected={swapMode && selectedSwapIndex === index}
                  onPress={() => onPressSquare(square, index)}
                  onLongPress={() => onLongPressSquare(square, index)}
                />
              ))}
            </View>
          ))}
        </View>

        {wins.length > 0 ? (
          <View style={styles.winOverlay} pointerEvents="none">
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              {wins.map((win) => {
                const strokeColor = win.hasBossMultiplier
                  ? COLORS.boss
                  : COLORS.sage;

                if (win.type === 'row') {
                  const rowIdx = Math.floor(win.indices[0] / size);
                  const y = getCenterCoord(rowIdx, size);
                  return (
                    <Line
                      key={win.id}
                      x1={getCenterCoord(0, size)}
                      y1={y}
                      x2={getCenterCoord(size - 1, size)}
                      y2={y}
                      stroke={strokeColor}
                      strokeWidth={2.8}
                      strokeOpacity={0.48}
                      strokeLinecap="round"
                    />
                  );
                }

                if (win.type === 'col') {
                  const colIdx = win.indices[0] % size;
                  const x = getCenterCoord(colIdx, size);
                  return (
                    <Line
                      key={win.id}
                      x1={x}
                      y1={getCenterCoord(0, size)}
                      x2={x}
                      y2={getCenterCoord(size - 1, size)}
                      stroke={strokeColor}
                      strokeWidth={2.8}
                      strokeOpacity={0.48}
                      strokeLinecap="round"
                    />
                  );
                }

                if (win.type === 'diag-main') {
                  return (
                    <Line
                      key={win.id}
                      x1={getCenterCoord(0, size)}
                      y1={getCenterCoord(0, size)}
                      x2={getCenterCoord(size - 1, size)}
                      y2={getCenterCoord(size - 1, size)}
                      stroke={strokeColor}
                      strokeWidth={2.8}
                      strokeOpacity={0.48}
                      strokeLinecap="round"
                    />
                  );
                }

                if (win.type === 'diag-anti') {
                  return (
                    <Line
                      key={win.id}
                      x1={getCenterCoord(size - 1, size)}
                      y1={getCenterCoord(0, size)}
                      x2={getCenterCoord(0, size)}
                      y2={getCenterCoord(size - 1, size)}
                      stroke={strokeColor}
                      strokeWidth={2.8}
                      strokeOpacity={0.48}
                      strokeLinecap="round"
                    />
                  );
                }

                if (win.type === 'four-corners') {
                  const c0 = getCenterCoord(0, size);
                  const cLast = getCenterCoord(size - 1, size);
                  const cornerRadius = size === 3 ? 12 : size === 4 ? 9 : 7.5;
                  return (
                    <React.Fragment key={win.id}>
                      <Circle
                        cx={c0}
                        cy={c0}
                        r={cornerRadius}
                        stroke={strokeColor}
                        strokeWidth={1.8}
                        strokeOpacity={0.58}
                        strokeDasharray="3.5 2"
                        fill="none"
                      />
                      <Circle
                        cx={cLast}
                        cy={c0}
                        r={cornerRadius}
                        stroke={strokeColor}
                        strokeWidth={1.8}
                        strokeOpacity={0.58}
                        strokeDasharray="3.5 2"
                        fill="none"
                      />
                      <Circle
                        cx={c0}
                        cy={cLast}
                        r={cornerRadius}
                        stroke={strokeColor}
                        strokeWidth={1.8}
                        strokeOpacity={0.58}
                        strokeDasharray="3.5 2"
                        fill="none"
                      />
                      <Circle
                        cx={cLast}
                        cy={cLast}
                        r={cornerRadius}
                        stroke={strokeColor}
                        strokeWidth={1.8}
                        strokeOpacity={0.58}
                        strokeDasharray="3.5 2"
                        fill="none"
                      />
                    </React.Fragment>
                  );
                }

                if (win.type === 'blackout') {
                  return (
                    <Rect
                      key={win.id}
                      x={1.2}
                      y={1.2}
                      width={97.6}
                      height={97.6}
                      rx={3}
                      stroke={COLORS.boss}
                      strokeWidth={2.2}
                      strokeOpacity={0.62}
                      strokeDasharray="4 2"
                      fill="none"
                    />
                  );
                }

                return null;
              })}
            </Svg>
          </View>
        ) : null}
      </View>

      {/* Subtle stationery card footer cue */}
      <View style={styles.footerRow}>
        <Text style={styles.footerText}>
          {swapMode
            ? selectedSwapIndex !== null
              ? 'Tap another square to swap places'
              : 'Tap any square to pick it up'
            : 'Tap to stamp · Hold for details'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.md,
    width: '100%',
  },
  cardCompact5: {
    paddingHorizontal: 10,
    paddingVertical: 12,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  cardKicker: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: COLORS.inkMuted,
  },
  periodText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    color: COLORS.inkSoft,
  },
  metaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countPill: {
    backgroundColor: COLORS.paperAlt,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  countText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  winPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.sageSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(58, 107, 84, 0.28)',
  },
  winPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.sage,
    letterSpacing: 0.6,
  },
  letterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  letterSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    backgroundColor: COLORS.paper,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  letterText: {
    fontFamily: FONTS.serif,
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.stamp,
    letterSpacing: 1.5,
  },
  letterTextCompact: {
    fontSize: 15,
  },
  perforationLine: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lineStrong,
    borderStyle: 'dashed',
    marginBottom: 10,
  },
  gridWrapper: {
    position: 'relative',
  },
  grid: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    width: '100%',
  },
  winOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  footerRow: {
    marginTop: 10,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 11,
    color: COLORS.inkMuted,
    letterSpacing: 0.2,
  },
});

export default BingoBoard;
