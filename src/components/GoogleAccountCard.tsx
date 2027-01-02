import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { getGoogleOAuthClientIds } from '@/src/services/firebaseConfig';
import { useAuthStore } from '@/src/store/useAuthStore';
import { triggerLightHaptic } from '@/src/utils/haptics';
import * as Google from 'expo-auth-session/providers/google';
import { useEffect, useMemo, useState } from 'react';
import { Platform, View } from 'react-native';

export function GoogleGMark(_props: { size?: number }) {
  return null;
}

export function NativeGoogleSignInButton({
  disabled,
  loading,
  onIdToken,
}: {
  disabled: boolean;
  loading: boolean;
  onIdToken: (idToken: string) => void;
}) {
  const clientIds = useMemo(() => getGoogleOAuthClientIds(), []);
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    iosClientId: clientIds.iosClientId,
    androidClientId: clientIds.androidClientId,
    webClientId: clientIds.webClientId,
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const idToken = response.params?.id_token;
      if (idToken) onIdToken(idToken);
    }
  }, [response, onIdToken]);

  return (
    <Button
      disabled={disabled || !request || loading}
      onPress={() => {
        triggerLightHaptic();
        promptAsync().catch(() => {});
      }}
    >
      <Text>{loading ? 'Signing in…' : 'Continue with Google'}</Text>
    </Button>
  );
}

export function GoogleAccountCard({
  compact = false,
  onSignedIn,
}: {
  compact?: boolean;
  onSignedIn?: () => void;
}) {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const isConfigured = useAuthStore((s) => s.isConfigured);
  const syncStatus = useAuthStore((s) => s.syncStatus);
  const error = useAuthStore((s) => s.error);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const completeNativeGoogleSignIn = useAuthStore((s) => s.completeNativeGoogleSignIn);
  const signOut = useAuthStore((s) => s.signOut);
  const syncNow = useAuthStore((s) => s.syncNow);
  const saveCustomFirebaseConfig = useAuthStore((s) => s.saveCustomFirebaseConfig);
  const resetCustomFirebaseConfig = useAuthStore((s) => s.resetCustomFirebaseConfig);

  const [showConfig, setShowConfig] = useState(false);
  const [configInput, setConfigInput] = useState('');
  const signingIn = status === 'signing_in' || status === 'initializing';

  const body = (
    <View className="gap-3">
      {user ? (
        <>
          <Text>{user.displayName || user.email || 'Signed in'}</Text>
          <Text variant="muted">
            {syncStatus === 'syncing'
              ? 'Syncing…'
              : syncStatus === 'synced'
                ? 'Synced'
                : syncStatus === 'offline'
                  ? 'Signed in, using local storage'
                  : 'Cloud sync ready'}
          </Text>
          <View className="flex-row gap-2">
            <Button variant="outline" onPress={() => syncNow()}>
              <Text>Sync now</Text>
            </Button>
            <Button variant="ghost" onPress={() => signOut()}>
              <Text>Sign out</Text>
            </Button>
          </View>
        </>
      ) : (
        <>
          {Platform.OS !== 'web' && isConfigured ? (
            <NativeGoogleSignInButton
              disabled={!isConfigured}
              loading={signingIn}
              onIdToken={async (token) => {
                await completeNativeGoogleSignIn(token);
                if (useAuthStore.getState().status === 'signed_in') onSignedIn?.();
              }}
            />
          ) : (
            <Button
              disabled={signingIn}
              onPress={async () => {
                await signInWithGoogle();
                if (useAuthStore.getState().status === 'signed_in') onSignedIn?.();
              }}
            >
              <Text>{signingIn ? 'Signing in…' : 'Continue with Google'}</Text>
            </Button>
          )}
        </>
      )}

      {error ? <Text className="text-sm text-destructive">{error}</Text> : null}

      <Button variant="ghost" onPress={() => setShowConfig((value) => !value)}>
        <Text>{showConfig ? 'Hide Firebase setup' : 'Firebase setup'}</Text>
      </Button>

      {showConfig ? (
        <View className="gap-2">
          <Label>Firebase web config</Label>
          <Textarea
            value={configInput}
            onChangeText={setConfigInput}
            placeholder="Paste Firebase config JSON"
            autoCapitalize="none"
          />
          <View className="flex-row gap-2">
            <Button
              onPress={async () => {
                const ok = await saveCustomFirebaseConfig(configInput);
                if (ok) setConfigInput('');
              }}
            >
              <Text>Save</Text>
            </Button>
            <Button variant="outline" onPress={() => resetCustomFirebaseConfig()}>
              <Text>Clear</Text>
            </Button>
          </View>
        </View>
      ) : null}
    </View>
  );

  if (compact) return body;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Account</CardTitle>
        <CardDescription>
          {isConfigured ? 'Google sign-in and cloud sync' : 'Firebase is not configured yet'}
        </CardDescription>
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  );
}
