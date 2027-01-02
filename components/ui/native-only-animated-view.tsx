import { Platform, Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedView = Animated.createAnimatedComponent(View);

function NativeOnlyAnimatedView(props: Record<string, unknown> & { as?: 'View' | 'Pressable'; children?: React.ReactNode }) {
  if (Platform.OS === 'web') {
    return <>{props.children}</>;
  }
  if (props.as === 'Pressable') {
    return <AnimatedPressable {...(props as object)} />;
  }
  return <AnimatedView {...(props as object)} />;
}

export { NativeOnlyAnimatedView };
