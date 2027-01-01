import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { WeeklyBarPoint } from '@/src/engine/levels';
import { COLORS, FONTS, RADIUS, SPACING } from '@/src/theme/stationery';

interface WeeklyXpChartProps {
  data: WeeklyBarPoint[];
}

const CHART_WIDTH = 336;
const CHART_HEIGHT = 164;
const PADDING_TOP = 26;
const PADDING_BOTTOM = 28;
const PADDING_X = 12;
const PLOT_HEIGHT = CHART_HEIGHT - PADDING_TOP - PADDING_BOTTOM;
const BASELINE_Y = PADDING_TOP + PLOT_HEIGHT;

export function WeeklyXpChart({ data }: WeeklyXpChartProps) {
  const { maxXp, totalXp, avgXp } = useMemo(() => {
    const sum = data.reduce((acc, pt) => acc + pt.xp, 0);
    const peak = data.reduce((m, pt) => Math.max(m, pt.xp), 0);
    return {
      maxXp: Math.max(peak, 60),
      totalXp: sum,
      avgXp: data.length > 0 ? Math.round(sum / data.length) : 0,
    };
  }, [data]);

  const slotWidth =
    data.length > 0 ? (CHART_WIDTH - PADDING_X * 2) / data.length : 40;
  const barWidth = Math.min(28, Math.max(16, slotWidth * 0.54));

  return (
    <View style={styles.container}>
      <View style={styles.metaRow}>
        <Text style={styles.metaText}>
          Total <Text style={styles.metaValue}>{totalXp.toLocaleString()} XP</Text>
        </Text>
        <Text style={styles.metaText}>
          Avg <Text style={styles.metaValue}>{avgXp} / day</Text>
        </Text>
      </View>

      <View style={styles.chartBox}>
        <Svg
          width="100%"
          height={CHART_HEIGHT}
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        >
          {/* Subtle stationery ruled guide lines */}
          <Line
            x1={PADDING_X}
            y1={PADDING_TOP}
            x2={CHART_WIDTH - PADDING_X}
            y2={PADDING_TOP}
            stroke={COLORS.line}
            strokeWidth={1}
            strokeDasharray="3,4"
          />
          <Line
            x1={PADDING_X}
            y1={PADDING_TOP + PLOT_HEIGHT * 0.5}
            x2={CHART_WIDTH - PADDING_X}
            y2={PADDING_TOP + PLOT_HEIGHT * 0.5}
            stroke={COLORS.line}
            strokeWidth={1}
            strokeDasharray="3,4"
          />
          <Line
            x1={PADDING_X}
            y1={BASELINE_Y}
            x2={CHART_WIDTH - PADDING_X}
            y2={BASELINE_Y}
            stroke={COLORS.lineStrong}
            strokeWidth={1.25}
          />

          {data.map((point, index) => {
            const isToday = index === data.length - 1;
            const centerX = PADDING_X + slotWidth * index + slotWidth / 2;
            const barX = centerX - barWidth / 2;
            const ratio = point.xp > 0 ? point.xp / maxXp : 0;
            const rawHeight = ratio * (PLOT_HEIGHT - 4);
            const barHeight = point.xp > 0 ? Math.max(6, rawHeight) : 4;
            const barY = BASELINE_Y - barHeight;

            const fillColor =
              point.xp <= 0
                ? COLORS.paperAlt
                : isToday
                  ? COLORS.stamp
                  : COLORS.sage;

            return (
              <G key={point.date}>
                <Rect
                  x={barX}
                  y={barY}
                  width={barWidth}
                  height={barHeight}
                  rx={5}
                  ry={5}
                  fill={fillColor}
                  stroke={point.xp <= 0 ? COLORS.line : 'none'}
                  strokeWidth={point.xp <= 0 ? 1 : 0}
                />

                <SvgText
                  x={centerX}
                  y={barY - 7}
                  fontSize={10}
                  fontWeight={isToday ? '700' : '600'}
                  fontFamily={FONTS.mono}
                  fill={
                    point.xp <= 0
                      ? COLORS.inkMuted
                      : isToday
                        ? COLORS.stamp
                        : COLORS.inkSoft
                  }
                  textAnchor="middle"
                >
                  {point.xp > 0 ? String(point.xp) : '0'}
                </SvgText>

                <SvgText
                  x={centerX}
                  y={BASELINE_Y + 18}
                  fontSize={11}
                  fontWeight={isToday ? '700' : '500'}
                  fill={isToday ? COLORS.stamp : COLORS.inkMuted}
                  textAnchor="middle"
                >
                  {point.dayLabel}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: COLORS.sage }]} />
          <Text style={styles.legendText}>Past 6 days</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: COLORS.stamp }]} />
          <Text style={styles.legendText}>Today</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.inkSoft,
  },
  metaValue: {
    fontFamily: FONTS.mono,
    fontWeight: '700',
    color: COLORS.ink,
  },
  chartBox: {
    backgroundColor: COLORS.paper,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: SPACING.xs,
    paddingVertical: SPACING.xs,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: SPACING.md,
    marginTop: SPACING.sm,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    color: COLORS.inkMuted,
  },
});
