import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useAuthStore } from '@/src/store/useAuthStore';
import { Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GoogleAccountCard, NativeGoogleSignInButton } from './GoogleAccountCard';

export function LandingPage() {
  const status = useAuthStore((s) => s.status);
  const isConfigured = useAuthStore((s) => s.isConfigured);
  const error = useAuthStore((s) => s.error);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const completeNativeGoogleSignIn = useAuthStore((s) => s.completeNativeGoogleSignIn);
  const signingIn = status === 'signing_in';

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="mx-auto w-full max-w-md flex-1 justify-center gap-6 px-4">
        <View className="gap-2">
          <Text variant="h3">bingodo</Text>
          <Text variant="muted">
            A task list for today, with habits and a bingo board that fills as you finish work.
          </Text>
        </View>

        <Card>
          <CardHeader>
            <CardTitle>Sign in</CardTitle>
            <CardDescription>Your tasks sync to your Google account.</CardDescription>
          </CardHeader>
          <CardContent className="gap-3">
            {isConfigured ? (
              Platform.OS === 'web' ? (
                <Button disabled={signingIn} onPress={() => signInWithGoogle().catch(() => {})}>
                  <Text>{signingIn ? 'Signing in…' : 'Continue with Google'}</Text>
                </Button>
              ) : (
                <NativeGoogleSignInButton
                  disabled={!isConfigured}
                  loading={signingIn}
                  onIdToken={(token) => {
                    completeNativeGoogleSignIn(token).catch(() => {});
                  }}
                />
              )
            ) : (
              <GoogleAccountCard compact />
            )}
            {error ? <Text className="text-sm text-destructive">{error}</Text> : null}
          </CardContent>
        </Card>
      </View>
    </SafeAreaView>
  );
}
