import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { COLORS, FONTS, RADIUS } from '../theme/stationery';
import { formatCountdown } from '../utils/dateUtils';

export interface HotCountdownRingProps {
  deadlineAt: number;
  hotDurationMs?: number;
  nowMs: number;
  size?: number;
  compact?: boolean;
  micro?: boolean;
  showLabel?: boolean;
}

export function formatShortCountdown(remainingMs: number): string {
  if (remainingMs <= 0) return '0m';
  const totalSec = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remH = hours % 24;
    return remH > 0 ? `${days}d ${remH}h` : `${days}d`;
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  if (minutes > 0) {
    return `${minutes}m`;
  }
  return `${seconds}s`;
}

export function formatMicroCountdown(remainingMs: number): string {
  if (remainingMs <= 0) return '0m';
  const totalSec = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  if (hours >= 24) {
    return `${Math.floor(hours / 24)}d`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  if (minutes > 0) {
    return `${minutes}m`;
  }
  return `${seconds}s`;
}

export function HotCountdownRing({
  deadlineAt,
  hotDurationMs,
  nowMs,
  size,
  compact = true,
  micro = false,
  showLabel = true,
}: HotCountdownRingProps) {
  const ringSize = size ?? (micro ? 10 : 16);
  const remainingMs = Math.max(0, deadlineAt - nowMs);
  const totalMs = Math.max(hotDurationMs ?? 3600 * 1000, remainingMs, 1);
  const fraction = Math.max(0, Math.min(1, remainingMs / totalMs));

  const strokeWidth = micro ? 1.8 : ringSize >= 24 ? 2.6 : 2.1;
  const radius = (ringSize - strokeWidth) / 2;
  const cx = ringSize / 2;
  const cy = ringSize / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - fraction);
  const isUrgent = remainingMs > 0 && (fraction < 0.25 || remainingMs <= 15 * 60 * 1000);

  const label = micro
    ? formatMicroCountdown(remainingMs)
    : compact
    ? formatShortCountdown(remainingMs)
    : formatCountdown(remainingMs);

  return (
    <View
      style={[
        styles.pill,
        micro
          ? styles.pillMicro
          : compact
          ? styles.pillCompact
          : styles.pillRegular,
        isUrgent && styles.pillUrgent,
      ]}
      accessibilityLabel={`Hot deadline ${label} remaining`}
    >
      <View style={{ width: ringSize, height: ringSize }}>
        <Svg width={ringSize} height={ringSize} viewBox={`0 0 ${ringSize} ${ringSize}`}>
          <Circle
            cx={cx}
            cy={cy}
            r={radius}
            stroke={COLORS.hotRingTrack}
            strokeWidth={strokeWidth}
            fill="none"
          />
          <Circle
            cx={cx}
            cy={cy}
            r={radius}
            stroke={isUrgent ? COLORS.stamp : COLORS.hot}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="none"
            rotation={-90}
            origin={`${cx}, ${cy}`}
          />
          <Circle
            cx={cx}
            cy={cy}
            r={Math.max(1.2, ringSize * 0.13)}
            fill={isUrgent ? COLORS.stamp : COLORS.hot}
          />
        </Svg>
      </View>
      {showLabel ? (
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            micro
              ? styles.labelMicro
              : compact
              ? styles.labelCompact
              : styles.labelRegular,
            isUrgent && styles.labelUrgent,
          ]}
        >
          {label}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.hotSoft,
    borderWidth: 1,
    borderColor: COLORS.hotRingTrack,
    borderRadius: RADIUS.pill,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  pillMicro: {
    paddingHorizontal: 3.5,
    paddingVertical: 1,
    gap: 2,
  },
  pillCompact: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    gap: 3,
  },
  pillRegular: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 6,
  },
  pillUrgent: {
    borderColor: COLORS.hot,
    backgroundColor: COLORS.stampSoft,
  },
  label: {
    fontFamily: FONTS.mono,
    color: COLORS.hot,
    fontWeight: '700',
  },
  labelMicro: {
    fontSize: 8,
    lineHeight: 10,
  },
  labelCompact: {
    fontSize: 9.5,
    lineHeight: 12,
  },
  labelRegular: {
    fontSize: 12.5,
    lineHeight: 16,
  },
  labelUrgent: {
    color: COLORS.stamp,
  },
});

export default HotCountdownRing;
