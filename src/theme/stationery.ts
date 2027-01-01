import { Platform, ViewStyle } from 'react-native';

export const COLORS = {
  paper: '#FAF6F0',
  paperAlt: '#F3ECE1',
  card: '#FFFDF9',
  cardStamped: '#F6F1E7',
  line: '#E6DDD0',
  lineStrong: '#D2C4B0',
  ink: '#2B241D',
  inkSoft: '#594E43',
  inkMuted: '#857768',
  stamp: '#C84B31',
  stampSoft: '#F9E6E1',
  hot: '#D95D39',
  hotSoft: '#FCEAE3',
  hotRingTrack: '#F2D3C8',
  boss: '#B8841E',
  bossBorder: '#C6922B',
  bossSoft: '#FBF3DC',
  sage: '#3A6B54',
  sageSoft: '#E4EFE9',
  navy: '#344E6C',
  navySoft: '#E6ECF3',
  white: '#FFFFFF',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
} as const;

export const RADIUS = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

export const FONTS = {
  serif: Platform.select({
    ios: 'Georgia',
    android: 'serif',
    default: 'Georgia, serif',
  }),
  mono: Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    default: 'monospace',
  }),
} as const;

export const CARD_SHADOW: ViewStyle = Platform.select<ViewStyle>({
  web: {
    boxShadow: '0px 4px 14px rgba(43, 36, 29, 0.06)',
  },
  android: {
    elevation: 2,
  },
  default: {
    shadowColor: '#2B241D',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
  },
}) ?? {};
