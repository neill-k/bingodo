import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { COLORS } from '../theme/stationery';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export interface InkStampOverlayProps {
  completed: boolean;
  stampAngle?: number;
  color?: string;
  size?: 'sm' | 'md' | 'lg';
}

const DIMENSIONS_BY_SIZE = {
  sm: 40,
  md: 58,
  lg: 74,
} as const;

export function InkStampOverlay({
  completed,
  stampAngle = -4,
  color = COLORS.stamp,
  size = 'md',
}: InkStampOverlayProps) {
  const prevCompleted = useRef(completed);
  const scaleAnim = useRef(new Animated.Value(completed ? 1 : 1.65)).current;
  const opacityAnim = useRef(new Animated.Value(completed ? 0.9 : 0)).current;

  useEffect(() => {
    const justCompleted = completed && !prevCompleted.current;
    prevCompleted.current = completed;

    if (justCompleted) {
      scaleAnim.setValue(1.7);
      opacityAnim.setValue(0);

      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 6,
          tension: 135,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0.9,
          duration: 130,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start();
    } else if (completed) {
      scaleAnim.setValue(1);
      opacityAnim.setValue(0.9);
    } else {
      scaleAnim.setValue(1.65);
      opacityAnim.setValue(0);
    }
  }, [completed, opacityAnim, scaleAnim]);

  if (!completed) {
    return null;
  }

  const dim = DIMENSIONS_BY_SIZE[size];

  return (
    <View style={styles.overlay} pointerEvents="none">
      <Animated.View
        style={[
          styles.stampWrap,
          {
            opacity: opacityAnim,
            transform: [
              { rotate: `${stampAngle}deg` },
              { scale: scaleAnim },
            ],
          },
        ]}
      >
        <Svg width={dim} height={dim} viewBox="0 0 80 80">
          {/* Subtle ink wash inside the rubber stamp ring */}
          <Circle cx={40} cy={40} r={34} fill={color} fillOpacity={0.11} />
          {/* Outer ink ring */}
          <Circle
            cx={40}
            cy={40}
            r={34}
            stroke={color}
            strokeWidth={3.1}
            strokeOpacity={0.85}
            fill="none"
          />
          {/* Inner double ink ring with subtle tactile break */}
          <Circle
            cx={40}
            cy={40}
            r={28.5}
            stroke={color}
            strokeWidth={1.35}
            strokeOpacity={0.72}
            strokeDasharray="24 4 32 3 28 3"
            fill="none"
          />
          {/* Small vintage stamp register dots */}
          <Circle cx={15} cy={40} r={1.6} fill={color} fillOpacity={0.75} />
          <Circle cx={65} cy={40} r={1.6} fill={color} fillOpacity={0.75} />
          {/* Bold hand-carved rubber-stamp checkmark */}
          <Path
            d="M25 41.5 L35.5 52 L56.5 29"
            stroke={color}
            strokeWidth={5.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={0.92}
            fill="none"
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default InkStampOverlay;
