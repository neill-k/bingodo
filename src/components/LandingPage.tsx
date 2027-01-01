import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Flame,
  Grid3x3,
  Repeat,
  Settings2,
  Sparkles,
} from 'lucide-react-native';
import { CARD_SHADOW, COLORS, FONTS, RADIUS, SPACING } from '@/src/theme/stationery';
import { useAuthStore } from '@/src/store/useAuthStore';
import { triggerLightHaptic } from '@/src/utils/haptics';
import {
  GoogleAccountCard,
  GoogleGMark,
  NativeGoogleSignInButton,
} from './GoogleAccountCard';

interface PreviewTile {
  label: string;
  stamped?: boolean;
  hot?: boolean;
  boss?: boolean;
  angle?: string;
}

const PREVIEW_TILES: PreviewTile[] = [
  { label: 'Inbox zero', stamped: true, angle: '-6deg' },
  { label: 'Call dentist' },
  { label: 'Ship deck', hot: true },
  { label: 'Walk 20 min' },
  { label: 'Tax filing', stamped: true, boss: true, angle: '5deg' },
  { label: 'Buy coffee' },
  { label: 'Water plants' },
  { label: 'Draft notes' },
  { label: 'Pay rent', stamped: true, angle: '-4deg' },
];

const FEATURES = [
  {
    icon: Grid3x3,
    tint: COLORS.stamp,
    bg: COLORS.stampSoft,
    title: 'Three board horizons',
    body: 'Daily 3×3 sprints, Weekly 4×4 goals, and Monthly 5×5 milestones with a classic center free space.',
  },
  {
    icon: Camera,
    tint: COLORS.navy,
    bg: COLORS.navySoft,
    title: 'Photo-to-board scan',
    body: 'Snap a handwritten list to split bullets and auto-tag deadlines, urgency, and priority clues.',
  },
  {
    icon: Flame,
    tint: COLORS.hot,
    bg: COLORS.hotSoft,
    title: 'Hot & Boss squares',
    body: 'Beat live countdown rings for 2× speed XP, and clear gold Boss squares for 2× line multipliers.',
  },
  {
    icon: Repeat,
    tint: COLORS.sage,
    bg: COLORS.sageSoft,
    title: 'Habits, goals & stats',
    body: 'Track daily and weekly streaks, break down big goals into milestones, and watch your heatmap fill.',
  },
] as const;

export function LandingPage() {
  const { width } = useWindowDimensions();
  const isWide = width >= 820;

  const status = useAuthStore((s) => s.status);
  const isConfigured = useAuthStore((s) => s.isConfigured);
  const error = useAuthStore((s) => s.error);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const completeNativeGoogleSignIn = useAuthStore((s) => s.completeNativeGoogleSignIn);
  const clearError = useAuthStore((s) => s.clearError);

  const [showSetupDrawer, setShowSetupDrawer] = useState(false);

  const isSigningIn = status === 'signing_in';

  const handleWebSignIn = () => {
    triggerLightHaptic();
    clearError();
    signInWithGoogle().catch(() => {});
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          isWide && styles.scrollContentWide,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Top Bar */}
          <View style={styles.navBar}>
            <View style={styles.brandLockup}>
              <View style={styles.stampLogo}>
                <View style={styles.stampLogoDot} />
                <View style={[styles.stampLogoDot, styles.stampLogoDotAccent]} />
                <View style={[styles.stampLogoDot, styles.stampLogoDotAccent]} />
                <View style={styles.stampLogoDot} />
              </View>
              <Text style={styles.wordmark}>bingodo</Text>
              <View style={styles.horizonTag}>
                <Text style={styles.horizonTagText}>3×3 · 4×4 · 5×5</Text>
              </View>
            </View>

            {isConfigured && Platform.OS === 'web' ? (
              <Pressable
                onPress={handleWebSignIn}
                disabled={isSigningIn}
                style={({ pressed }) => [
                  styles.navSignInBtn,
                  pressed && styles.pressed,
                ]}
              >
                <GoogleGMark size={15} />
                <Text style={styles.navSignInText}>Sign in</Text>
              </Pressable>
            ) : null}
          </View>

          {/* Hero Section */}
          <View style={[styles.hero, isWide && styles.heroWide]}>
            <View style={[styles.heroCopy, isWide && styles.heroCopyWide]}>
              <View style={styles.eyebrowPill}>
                <Sparkles size={13} color={COLORS.stamp} />
                <Text style={styles.eyebrowText}>STATIONERY TASK BINGO</Text>
              </View>

              <Text style={[styles.headline, isWide && styles.headlineWide]}>
                Turn flat todo lists into tactile bingo cards.
              </Text>

              <Text style={styles.lead}>
                Add tasks or snap a photo of a handwritten list. bingodo deals them onto a
                paper-warm bingo grid so finishing chores feels like chasing lines, stamping
                squares, and clearing bosses—starting from your own clean slate.
              </Text>

              {/* Auth CTA Card */}
              <View style={styles.ctaCard}>
                {isConfigured ? (
                  <>
                    {Platform.OS === 'web' ? (
                      <Pressable
                        onPress={handleWebSignIn}
                        disabled={isSigningIn}
                        style={({ pressed }) => [
                          styles.googlePrimaryBtn,
                          isSigningIn && styles.btnDisabled,
                          pressed && styles.pressed,
                        ]}
                      >
                        {isSigningIn ? (
                          <ActivityIndicator size="small" color={COLORS.ink} />
                        ) : (
                          <GoogleGMark size={20} />
                        )}
                        <Text style={styles.googlePrimaryBtnText}>
                          {isSigningIn ? 'Signing in…' : 'Continue with Google'}
                        </Text>
                      </Pressable>
                    ) : (
                      <NativeGoogleSignInButton
                        disabled={!isConfigured}
                        loading={isSigningIn}
                        onIdToken={(token) => {
                          completeNativeGoogleSignIn(token).catch(() => {});
                        }}
                      />
                    )}
                    <Text style={styles.ctaCaption}>
                      Sign in to open your private workspace. New accounts start completely
                      empty—no demo clutter—and sync across devices via Firebase.
                    </Text>
                  </>
                ) : (
                  <View style={styles.unconfiguredBox}>
                    <View style={styles.unconfiguredHeader}>
                      <Settings2 size={16} color={COLORS.boss} />
                      <Text style={styles.unconfiguredTitle}>
                        Google sign-in is being set up
                      </Text>
                    </View>
                    <Text style={styles.unconfiguredBody}>
                      Connect a Firebase project to unlock Google Sign-In and cloud sync.
                      Configure <Text style={styles.monoInline}>FIREBASE_*</Text> variables on
                      the server, or paste your Firebase Web config below.
                    </Text>

                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        setShowSetupDrawer((prev) => !prev);
                      }}
                      style={({ pressed }) => [
                        styles.setupToggleBtn,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.setupToggleText}>
                        {showSetupDrawer ? 'Hide Firebase setup' : 'Admin: paste Firebase config'}
                      </Text>
                      {showSetupDrawer ? (
                        <ChevronUp size={15} color={COLORS.inkSoft} />
                      ) : (
                        <ChevronDown size={15} color={COLORS.inkSoft} />
                      )}
                    </Pressable>

                    {showSetupDrawer ? (
                      <View style={styles.setupDrawer}>
                        <GoogleAccountCard compact />
                      </View>
                    ) : null}
                  </View>
                )}

                {error ? (
                  <View style={styles.errorBanner}>
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                ) : null}
              </View>
            </View>

            {/* Right: Stationery Mini Bingo Card Illustration */}
            <View style={[styles.heroCardWrap, isWide && styles.heroCardWrapWide]}>
              <View style={styles.previewSheet}>
                <View style={styles.previewHeader}>
                  <View>
                    <Text style={styles.previewLabel}>EXAMPLE CARD</Text>
                    <Text style={styles.previewTitle}>Daily Sprint · 3×3</Text>
                  </View>
                  <View style={styles.bingoBadge}>
                    <Text style={styles.bingoBadgeText}>DIAGONAL 2×</Text>
                  </View>
                </View>

                <View style={styles.previewGrid}>
                  {PREVIEW_TILES.map((tile) => (
                    <View
                      key={tile.label}
                      style={[
                        styles.previewTile,
                        tile.stamped && styles.previewTileStamped,
                        tile.boss && styles.previewTileBoss,
                        tile.hot && styles.previewTileHot,
                      ]}
                    >
                      <View style={styles.previewTileBadges}>
                        {tile.boss ? (
                          <View style={styles.miniBossPill}>
                            <Crown size={10} color={COLORS.boss} />
                            <Text style={styles.miniBossText}>2×</Text>
                          </View>
                        ) : tile.hot ? (
                          <View style={styles.miniHotPill}>
                            <Flame size={10} color={COLORS.hot} />
                            <Text style={styles.miniHotText}>42m</Text>
                          </View>
                        ) : (
                          <View style={styles.miniSpacer} />
                        )}

                        {tile.stamped ? (
                          <View
                            style={[
                              styles.inkStamp,
                              { transform: [{ rotate: tile.angle ?? '-5deg' }] },
                            ]}
                          >
                            <Check size={12} color={COLORS.stamp} strokeWidth={3} />
                          </View>
                        ) : null}
                      </View>

                      <Text
                        style={[
                          styles.previewTileText,
                          tile.stamped && styles.previewTileTextStamped,
                        ]}
                        numberOfLines={2}
                      >
                        {tile.label}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={styles.previewFooter}>
                  <Text style={styles.previewFooterLeft}>Diagonal bingo · +150 XP</Text>
                  <Text style={styles.previewFooterRight}>Boss 2× bonus</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Feature Highlights */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionEyebrow}>BUILT LIKE GOOD PAPER</Text>
            <Text style={styles.sectionTitle}>Everything inside bingodo</Text>
          </View>

          <View style={[styles.featuresGrid, isWide && styles.featuresGridWide]}>
            {FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <View
                  key={item.title}
                  style={[styles.featureCard, isWide && styles.featureCardWide]}
                >
                  <View style={[styles.featureIconWrap, { backgroundColor: item.bg }]}>
                    <Icon size={18} color={item.tint} strokeWidth={2} />
                  </View>
                  <Text style={styles.featureTitle}>{item.title}</Text>
                  <Text style={styles.featureBody}>{item.body}</Text>
                </View>
              );
            })}
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              bingodo · private boards, habits & goals — empty until you deal them
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.paper,
  },
  scroll: {
    flex: 1,
    backgroundColor: COLORS.paper,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xl * 1.5,
  },
  scrollContentWide: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.lg,
  },
  container: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    marginBottom: SPACING.xl,
  },
  brandLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stampLogo: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1.5,
    borderColor: COLORS.lineStrong,
    padding: 5,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampLogoDot: {
    width: 6,
    height: 6,
    borderRadius: 2,
    backgroundColor: COLORS.lineStrong,
  },
  stampLogoDotAccent: {
    backgroundColor: COLORS.stamp,
  },
  wordmark: {
    fontFamily: FONTS.serif,
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.ink,
    letterSpacing: -0.4,
  },
  horizonTag: {
    backgroundColor: COLORS.paperAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  horizonTagText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
    color: COLORS.inkSoft,
  },
  navSignInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    ...CARD_SHADOW,
  },
  navSignInText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.ink,
  },
  hero: {
    gap: SPACING.xl,
    marginBottom: SPACING.xl * 1.4,
  },
  heroWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 36,
  },
  heroCopy: {
    gap: SPACING.md,
  },
  heroCopyWide: {
    flex: 1.15,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: COLORS.stampSoft,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  eyebrowText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: COLORS.stamp,
  },
  headline: {
    fontFamily: FONTS.serif,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '700',
    color: COLORS.ink,
    letterSpacing: -0.5,
  },
  headlineWide: {
    fontSize: 42,
    lineHeight: 48,
  },
  lead: {
    fontSize: 15,
    lineHeight: 23,
    color: COLORS.inkSoft,
  },
  ctaCard: {
    marginTop: SPACING.xs,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.lg,
    gap: SPACING.sm,
    ...CARD_SHADOW,
  },
  googlePrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 11,
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    paddingHorizontal: 18,
    ...CARD_SHADOW,
  },
  googlePrimaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.ink,
  },
  ctaCaption: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.inkMuted,
  },
  unconfiguredBox: {
    gap: 10,
  },
  unconfiguredHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  unconfiguredTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.ink,
  },
  unconfiguredBody: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.inkSoft,
  },
  monoInline: {
    fontFamily: FONTS.mono,
    fontSize: 12,
    color: COLORS.ink,
  },
  setupToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.paperAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  setupToggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  setupDrawer: {
    marginTop: 4,
  },
  errorBanner: {
    backgroundColor: COLORS.stampSoft,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.stamp,
    fontWeight: '500',
  },
  heroCardWrap: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  heroCardWrapWide: {
    flex: 0.9,
  },
  previewSheet: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.lineStrong,
    padding: SPACING.md,
    gap: 12,
    ...CARD_SHADOW,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: COLORS.inkMuted,
  },
  previewTitle: {
    fontFamily: FONTS.serif,
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.ink,
    marginTop: 2,
  },
  bingoBadge: {
    backgroundColor: COLORS.stampSoft,
    borderWidth: 1,
    borderColor: COLORS.stamp,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  bingoBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: COLORS.stamp,
  },
  previewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  previewTile: {
    width: '31%',
    aspectRatio: 1,
    backgroundColor: COLORS.paper,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 8,
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
  },
  previewTileStamped: {
    backgroundColor: COLORS.cardStamped,
    borderColor: COLORS.stamp,
  },
  previewTileBoss: {
    borderWidth: 1.5,
    borderColor: COLORS.bossBorder,
    backgroundColor: COLORS.bossSoft,
  },
  previewTileHot: {
    borderColor: COLORS.hot,
    backgroundColor: COLORS.hotSoft,
  },
  previewTileBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 22,
  },
  miniSpacer: {
    height: 14,
  },
  miniBossPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  miniBossText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: COLORS.boss,
  },
  miniHotPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  miniHotText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.hot,
  },
  previewTileText: {
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '600',
    color: COLORS.ink,
  },
  previewTileTextStamped: {
    color: COLORS.inkSoft,
  },
  inkStamp: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: COLORS.stamp,
    backgroundColor: 'rgba(200, 75, 49, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  previewFooterLeft: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  previewFooterRight: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.boss,
  },
  sectionHeader: {
    marginBottom: SPACING.md,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: COLORS.inkMuted,
  },
  sectionTitle: {
    fontFamily: FONTS.serif,
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.ink,
    marginTop: 4,
  },
  featuresGrid: {
    gap: SPACING.md,
  },
  featuresGridWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  featureCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: SPACING.lg,
    gap: 8,
    ...CARD_SHADOW,
  },
  featureCardWide: {
    width: '48.8%',
  },
  featureIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  featureTitle: {
    fontFamily: FONTS.serif,
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.ink,
  },
  featureBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.inkSoft,
  },
  footer: {
    marginTop: SPACING.xl * 1.2,
    paddingTop: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: COLORS.inkMuted,
    textAlign: 'center',
  },
  btnDisabled: {
    opacity: 0.65,
  },
  pressed: {
    opacity: 0.85,
  },
});

export default LandingPage;
