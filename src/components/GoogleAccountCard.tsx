import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import * as Google from 'expo-auth-session/providers/google';
import {
  Check,
  Cloud,
  CloudOff,
  LogOut,
  RefreshCw,
  Settings2,
  ShieldCheck,
} from 'lucide-react-native';
import { CARD_SHADOW, COLORS, FONTS, RADIUS, SPACING } from '@/src/theme/stationery';
import { useAuthStore } from '@/src/store/useAuthStore';
import { getGoogleOAuthClientIds } from '@/src/services/firebaseConfig';
import { triggerLightHaptic, triggerStampHaptic } from '@/src/utils/haptics';

export function GoogleGMark({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24z"
      />
      <Path
        fill="#FBBC05"
        d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.62H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4.01-3.1z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.62l4.01 3.1C6.23 6.88 8.88 4.77 12 4.77z"
      />
    </Svg>
  );
}

export interface NativeButtonProps {
  disabled: boolean;
  loading: boolean;
  onIdToken: (idToken: string) => void;
}

export function NativeGoogleSignInButton({ disabled, loading, onIdToken }: NativeButtonProps) {
  const clientIds = useMemo(() => getGoogleOAuthClientIds(), []);
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    iosClientId: clientIds.iosClientId,
    androidClientId: clientIds.androidClientId,
    webClientId: clientIds.webClientId,
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const idToken = response.params?.id_token;
      if (idToken) {
        onIdToken(idToken);
      }
    }
  }, [response, onIdToken]);

  return (
    <Pressable
      disabled={disabled || !request || loading}
      onPress={() => {
        triggerLightHaptic();
        promptAsync().catch(() => {});
      }}
      style={({ pressed }) => [
        styles.googleBtn,
        (disabled || !request || loading) && styles.googleBtnDisabled,
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={COLORS.ink} />
      ) : (
        <GoogleGMark size={18} />
      )}
      <Text style={styles.googleBtnText}>
        {loading ? 'Signing in…' : 'Continue with Google'}
      </Text>
    </Pressable>
  );
}

export interface GoogleAccountCardProps {
  compact?: boolean;
  onSignedIn?: () => void;
}

export function GoogleAccountCard({ compact = false, onSignedIn }: GoogleAccountCardProps) {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const isConfigured = useAuthStore((s) => s.isConfigured);
  const configSource = useAuthStore((s) => s.configSource);
  const projectId = useAuthStore((s) => s.projectId);
  const syncStatus = useAuthStore((s) => s.syncStatus);
  const error = useAuthStore((s) => s.error);

  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const completeNativeGoogleSignIn = useAuthStore((s) => s.completeNativeGoogleSignIn);
  const signOut = useAuthStore((s) => s.signOut);
  const syncNow = useAuthStore((s) => s.syncNow);
  const saveCustomFirebaseConfig = useAuthStore((s) => s.saveCustomFirebaseConfig);
  const resetCustomFirebaseConfig = useAuthStore((s) => s.resetCustomFirebaseConfig);
  const clearError = useAuthStore((s) => s.clearError);

  const [showConfigDrawer, setShowConfigDrawer] = useState(false);
  const [configInput, setConfigInput] = useState('');
  const [configSavedMsg, setConfigSavedMsg] = useState<string | null>(null);

  const clientIds = useMemo(() => getGoogleOAuthClientIds(), []);
  const hasNativeClientIds = Boolean(
    clientIds.iosClientId || clientIds.androidClientId || clientIds.webClientId
  );

  const handleWebSignIn = async () => {
    triggerLightHaptic();
    clearError();
    await signInWithGoogle();
    if (useAuthStore.getState().status === 'signed_in') {
      triggerStampHaptic();
      onSignedIn?.();
    }
  };

  const handleNativeToken = async (idToken: string) => {
    await completeNativeGoogleSignIn(idToken);
    if (useAuthStore.getState().status === 'signed_in') {
      triggerStampHaptic();
      onSignedIn?.();
    }
  };

  const handleSaveConfig = async () => {
    triggerLightHaptic();
    const ok = await saveCustomFirebaseConfig(configInput);
    if (ok) {
      triggerStampHaptic();
      setConfigInput('');
      setShowConfigDrawer(false);
      setConfigSavedMsg('Firebase connected! Ready for Google Sign-In.');
      setTimeout(() => setConfigSavedMsg(null), 3500);
    }
  };

  const initials = useMemo(() => {
    const label = user?.displayName || user?.email || 'B';
    return label.trim().charAt(0).toUpperCase();
  }, [user]);

  const isSigningIn = status === 'signing_in' || status === 'initializing';

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.eyebrow}>ACCOUNT & CLOUD SYNC</Text>
          <Text style={styles.title}>
            {user ? 'Signed in with Google' : 'Sync bingodo with Google'}
          </Text>
        </View>
        {isConfigured ? (
          <View style={styles.readyBadge}>
            <ShieldCheck size={12} color={COLORS.sage} strokeWidth={2.2} />
            <Text style={styles.readyBadgeText}>Firebase</Text>
          </View>
        ) : (
          <View style={styles.pendingBadge}>
            <Text style={styles.pendingBadgeText}>Setup needed</Text>
          </View>
        )}
      </View>

      {user ? (
        <View style={styles.signedInBlock}>
          <View style={styles.profileRow}>
            {user.photoURL ? (
              <Image source={{ uri: user.photoURL }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>{initials}</Text>
              </View>
            )}
            <View style={styles.profileInfo}>
              <Text style={styles.profileName} numberOfLines={1}>
                {user.displayName || 'bingodo member'}
              </Text>
              {user.email ? (
                <Text style={styles.profileEmail} numberOfLines={1}>
                  {user.email}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.syncRow}>
            <View style={styles.syncPill}>
              {syncStatus === 'syncing' ? (
                <ActivityIndicator size="small" color={COLORS.sage} />
              ) : syncStatus === 'offline' ? (
                <CloudOff size={13} color={COLORS.inkMuted} strokeWidth={2} />
              ) : (
                <Cloud size={13} color={COLORS.sage} strokeWidth={2.1} />
              )}
              <Text style={styles.syncPillText}>
                {syncStatus === 'syncing'
                  ? 'Syncing boards & habits…'
                  : syncStatus === 'synced'
                    ? 'Boards, habits & stats synced'
                    : syncStatus === 'offline'
                      ? 'Signed in (local storage active)'
                      : 'Cloud sync ready'}
              </Text>
            </View>

            <View style={styles.profileActions}>
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  syncNow();
                }}
                style={({ pressed }) => [styles.smallActionBtn, pressed && styles.pressed]}
                accessibilityLabel="Sync now"
              >
                <RefreshCw size={13} color={COLORS.inkSoft} strokeWidth={2.1} />
                <Text style={styles.smallActionText}>Sync</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  signOut();
                }}
                style={({ pressed }) => [styles.signOutBtn, pressed && styles.pressed]}
                accessibilityLabel="Sign out"
              >
                <LogOut size={13} color={COLORS.stamp} strokeWidth={2.1} />
                <Text style={styles.signOutText}>Sign out</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.signedOutBlock}>
          <Text style={styles.description}>
            Sign in with your Google account via Firebase Authentication to back up your
            bingodo cards, habit streaks, big goals, and XP ledger across devices.
          </Text>

          {Platform.OS !== 'web' && isConfigured && hasNativeClientIds ? (
            <NativeGoogleSignInButton
              disabled={!isConfigured}
              loading={isSigningIn}
              onIdToken={handleNativeToken}
            />
          ) : (
            <Pressable
              disabled={isSigningIn}
              onPress={handleWebSignIn}
              style={({ pressed }) => [
                styles.googleBtn,
                !isConfigured && styles.googleBtnMuted,
                isSigningIn && styles.googleBtnDisabled,
                pressed && styles.pressed,
              ]}
            >
              {isSigningIn ? (
                <ActivityIndicator size="small" color={COLORS.ink} />
              ) : (
                <GoogleGMark size={18} />
              )}
              <Text style={styles.googleBtnText}>
                {isSigningIn ? 'Connecting…' : 'Continue with Google'}
              </Text>
            </Pressable>
          )}

          {!isConfigured && (
            <View style={styles.setupHintBox}>
              <Text style={styles.setupHintTitle}>Connect your Firebase project</Text>
              <Text style={styles.setupHintBody}>
                Set <Text style={styles.monoInline}>FIREBASE_API_KEY</Text>,{' '}
                <Text style={styles.monoInline}>FIREBASE_AUTH_DOMAIN</Text>,{' '}
                <Text style={styles.monoInline}>FIREBASE_PROJECT_ID</Text>, and{' '}
                <Text style={styles.monoInline}>FIREBASE_APP_ID</Text> in Railway Variables
                (or paste your Firebase Web snippet below).
              </Text>
            </View>
          )}
        </View>
      )}

      {configSavedMsg && (
        <View style={styles.successBanner}>
          <Check size={13} color={COLORS.sage} strokeWidth={2.4} />
          <Text style={styles.successBannerText}>{configSavedMsg}</Text>
        </View>
      )}

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{error}</Text>
        </View>
      )}

      {/* Optional Firebase Web Config Paste Helper */}
      <View style={styles.footerRow}>
        <Text style={styles.sourceMeta}>
          {isConfigured
            ? `Project: ${projectId} (${configSource})`
            : 'Guest mode · stored on this device'}
        </Text>
        <Pressable
          onPress={() => {
            triggerLightHaptic();
            setShowConfigDrawer((v) => !v);
          }}
          style={({ pressed }) => [styles.configToggleBtn, pressed && styles.pressed]}
          hitSlop={6}
        >
          <Settings2 size={12} color={COLORS.inkMuted} strokeWidth={2} />
          <Text style={styles.configToggleText}>
            {showConfigDrawer ? 'Hide setup' : isConfigured ? 'Config' : 'Paste config'}
          </Text>
        </Pressable>
      </View>

      {showConfigDrawer && (
        <View style={styles.configDrawer}>
          <Text style={styles.drawerLabel}>
            Paste Firebase Web App config (JSON or const firebaseConfig = &#123;…&#125;)
          </Text>
          <TextInput
            value={configInput}
            onChangeText={setConfigInput}
            placeholder={'{\n  "apiKey": "...",\n  "authDomain": "your-app.firebaseapp.com",\n  "projectId": "your-app",\n  "appId": "1:..."\n}'}
            placeholderTextColor={COLORS.inkMuted}
            multiline
            numberOfLines={5}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.configInput}
          />
          <View style={styles.drawerActions}>
            {configSource === 'local' && (
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  resetCustomFirebaseConfig();
                }}
                style={({ pressed }) => [styles.drawerSecondaryBtn, pressed && styles.pressed]}
              >
                <Text style={styles.drawerSecondaryText}>Clear local config</Text>
              </Pressable>
            )}
            <Pressable
              onPress={handleSaveConfig}
              style={({ pressed }) => [styles.drawerPrimaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.drawerPrimaryText}>Save & Connect</Text>
            </Pressable>
          </View>
        </View>
      )}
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
    gap: 12,
    ...CARD_SHADOW,
  },
  cardCompact: {
    borderWidth: 0,
    padding: 0,
    backgroundColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerLeft: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    color: COLORS.inkMuted,
  },
  title: {
    fontFamily: FONTS.serif,
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.ink,
  },
  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.sageSoft,
  },
  readyBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.sage,
  },
  pendingBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bossSoft,
    borderWidth: 1,
    borderColor: COLORS.bossBorder,
  },
  pendingBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.boss,
  },
  signedOutBlock: {
    gap: 10,
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.inkSoft,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1.2,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  googleBtnMuted: {
    backgroundColor: COLORS.paper,
    borderStyle: 'dashed',
  },
  googleBtnDisabled: {
    opacity: 0.65,
  },
  googleBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.ink,
  },
  setupHintBox: {
    backgroundColor: COLORS.paperAlt,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 10,
    gap: 4,
  },
  setupHintTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.ink,
  },
  setupHintBody: {
    fontSize: 11.5,
    lineHeight: 17,
    color: COLORS.inkSoft,
  },
  monoInline: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    color: COLORS.ink,
  },
  signedInBlock: {
    gap: 12,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.paper,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 10,
  },
  avatarImg: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    borderColor: COLORS.lineStrong,
  },
  avatarFallback: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.stampSoft,
    borderWidth: 1.5,
    borderColor: COLORS.stamp,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontFamily: FONTS.serif,
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.stamp,
  },
  profileInfo: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.ink,
  },
  profileEmail: {
    fontSize: 12.5,
    color: COLORS.inkMuted,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  syncPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  profileActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    backgroundColor: COLORS.paper,
  },
  smallActionText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.stampSoft,
    backgroundColor: COLORS.stampSoft,
  },
  signOutText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.stamp,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.sageSoft,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  successBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.sage,
  },
  errorBanner: {
    backgroundColor: COLORS.stampSoft,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.stamp,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  errorBannerText: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.stamp,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    paddingTop: 8,
    gap: 8,
  },
  sourceMeta: {
    flex: 1,
    fontSize: 11,
    color: COLORS.inkMuted,
  },
  configToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  configToggleText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  configDrawer: {
    backgroundColor: COLORS.paper,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 10,
    gap: 8,
  },
  drawerLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  configInput: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.sm,
    padding: 10,
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    color: COLORS.ink,
    minHeight: 96,
    textAlignVertical: 'top',
  },
  drawerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  drawerSecondaryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    backgroundColor: COLORS.card,
  },
  drawerSecondaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  drawerPrimaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.stamp,
  },
  drawerPrimaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  pressed: {
    opacity: 0.78,
  },
});

export default GoogleAccountCard;
