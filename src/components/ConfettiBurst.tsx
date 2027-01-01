import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { COLORS } from '../theme/stationery';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export interface ConfettiBurstProps {
  active: boolean;
  count?: number;
}

interface ConfettiPieceConfig {
  id: number;
  color: string;
  startXPercent: number;
  driftX: number;
  fallDistance: number;
  width: number;
  height: number;
  borderRadius: number;
  delay: number;
  duration: number;
  rotations: number;
  initialRotate: number;
}

const STATIONERY_PALETTE = [
  COLORS.stamp,
  COLORS.boss,
  COLORS.sage,
  COLORS.navy,
  COLORS.hot,
  COLORS.bossBorder,
  COLORS.paperAlt,
];

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export function ConfettiBurst({ active, count = 32 }: ConfettiBurstProps) {
  const pieces = useMemo<ConfettiPieceConfig[]>(() => {
    return Array.from({ length: count }, (_, idx) => {
      const r1 = pseudoRandom(idx + 1);
      const r2 = pseudoRandom(idx + 101);
      const r3 = pseudoRandom(idx + 211);
      const r4 = pseudoRandom(idx + 307);
      const shapeType = idx % 3;
      const width = shapeType === 0 ? 10 : shapeType === 1 ? 7 : 8;
      const height = shapeType === 0 ? 5 : shapeType === 1 ? 7 : 12;
      const borderRadius = shapeType === 1 ? 99 : 2;

      return {
        id: idx,
        color: STATIONERY_PALETTE[idx % STATIONERY_PALETTE.length],
        startXPercent: 10 + r1 * 80,
        driftX: (r2 - 0.5) * 150,
        fallDistance: 320 + r3 * 240,
        width,
        height,
        borderRadius,
        delay: Math.floor(r4 * 260),
        duration: 1500 + Math.floor(r2 * 700),
        rotations: (r3 > 0.5 ? 1 : -1) * (180 + Math.floor(r1 * 360)),
        initialRotate: Math.floor(r4 * 180),
      };
    });
  }, [count]);

  const animValues = useRef<Animated.Value[]>([]);
  if (animValues.current.length !== pieces.length) {
    animValues.current = pieces.map(() => new Animated.Value(0));
  }

  useEffect(() => {
    if (!active) {
      animValues.current.forEach((v) => v.setValue(0));
      return;
    }

    const animations = pieces.map((piece, idx) => {
      const val = animValues.current[idx];
      val.setValue(0);
      return Animated.sequence([
        Animated.delay(piece.delay),
        Animated.timing(val, {
          toValue: 1,
          duration: piece.duration,
          easing: Easing.out(Easing.quad),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]);
    });

    const group = Animated.parallel(animations);
    group.start();

    return () => {
      group.stop();
    };
  }, [active, pieces]);

  if (!active) {
    return null;
  }

  return (
    <View style={styles.container} pointerEvents="none">
      {pieces.map((piece, idx) => {
        const progress = animValues.current[idx];
        const translateY = progress.interpolate({
          inputRange: [0, 0.18, 1],
          outputRange: [-18, -55, piece.fallDistance],
        });
        const translateX = progress.interpolate({
          inputRange: [0, 0.4, 1],
          outputRange: [0, piece.driftX * 0.6, piece.driftX],
        });
        const rotate = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [
            `${piece.initialRotate}deg`,
            `${piece.initialRotate + piece.rotations}deg`,
          ],
        });
        const opacity = progress.interpolate({
          inputRange: [0, 0.08, 0.78, 1],
          outputRange: [0, 1, 0.95, 0],
        });

        return (
          <Animated.View
            key={piece.id}
            style={[
              styles.piece,
              {
                left: `${piece.startXPercent}%`,
                width: piece.width,
                height: piece.height,
                borderRadius: piece.borderRadius,
                backgroundColor: piece.color,
                opacity,
                transform: [{ translateX }, { translateY }, { rotate }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  piece: {
    position: 'absolute',
    top: '18%',
  },
});

export default ConfettiBurst;
