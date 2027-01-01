import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { deleteApp, FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import {
  doc,
  Firestore,
  getDoc,
  getFirestore,
  setDoc,
} from 'firebase/firestore';
import {
  FirebaseClientConfig,
  FirebaseConfigSource,
  getEnvFirebaseConfig,
  normalizeFirebaseConfig,
} from './firebaseConfig';

const LOCAL_CONFIG_STORAGE_KEY = 'bingodo-firebase-config-v1';

export interface AuthUserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export interface ResolvedFirebaseConfig {
  config: FirebaseClientConfig | null;
  source: FirebaseConfigSource;
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let activeConfigSignature: string | null = null;

function toUserProfile(user: User | null): AuthUserProfile | null {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
  };
}

function configSignature(config: FirebaseClientConfig): string {
  return `${config.projectId}:${config.apiKey}:${config.appId}:${config.authDomain}`;
}

export async function loadSavedLocalFirebaseConfig(): Promise<FirebaseClientConfig | null> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    return normalizeFirebaseConfig(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function saveLocalFirebaseConfig(config: FirebaseClientConfig): Promise<void> {
  await AsyncStorage.setItem(LOCAL_CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export async function clearLocalFirebaseConfig(): Promise<void> {
  await AsyncStorage.removeItem(LOCAL_CONFIG_STORAGE_KEY);
}

/**
 * Resolves Firebase client config from:
 * 1. Build-time EXPO_PUBLIC_FIREBASE_* env vars
 * 2. Runtime /api/firebase-config endpoint served by Railway server.mjs (Web)
 * 3. User-saved local config in AsyncStorage
 */
export async function resolveFirebaseConfig(): Promise<ResolvedFirebaseConfig> {
  const fromEnv = getEnvFirebaseConfig();
  if (fromEnv) {
    return { config: fromEnv, source: 'env' };
  }

  if (Platform.OS === 'web' && typeof fetch === 'function') {
    try {
      const res = await fetch('/api/firebase-config', {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const data = (await res.json()) as {
          configured?: boolean;
          config?: Partial<FirebaseClientConfig> | null;
        };
        const fromRuntime = normalizeFirebaseConfig(data?.config);
        if (fromRuntime) {
          return { config: fromRuntime, source: 'runtime' };
        }
      }
    } catch {
      // Static dev server without /api/firebase-config — fall through to local storage
    }
  }

  const fromLocal = await loadSavedLocalFirebaseConfig();
  if (fromLocal) {
    return { config: fromLocal, source: 'local' };
  }

  return { config: null, source: 'none' };
}

export async function initFirebaseClient(config: FirebaseClientConfig): Promise<{
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}> {
  const sig = configSignature(config);
  if (appInstance && authInstance && dbInstance && activeConfigSignature === sig) {
    return { app: appInstance, auth: authInstance, db: dbInstance };
  }

  // Re-initialize cleanly if config changed
  const existingApps = getApps();
  if (existingApps.length > 0 && activeConfigSignature !== sig) {
    await Promise.all(existingApps.map((a) => deleteApp(a).catch(() => {})));
    appInstance = null;
    authInstance = null;
    dbInstance = null;
  }

  appInstance = getApps()[0] ?? initializeApp(config);
  authInstance = getAuth(appInstance);
  dbInstance = getFirestore(appInstance);
  activeConfigSignature = sig;

  return { app: appInstance, auth: authInstance, db: dbInstance };
}

export function getActiveAuth(): Auth | null {
  return authInstance;
}

export function subscribeFirebaseAuth(
  callback: (user: AuthUserProfile | null) => void
): () => void {
  if (!authInstance) return () => {};
  return onAuthStateChanged(authInstance, (user) => {
    callback(toUserProfile(user));
  });
}

export async function completePendingGoogleRedirect(): Promise<AuthUserProfile | null> {
  if (Platform.OS !== 'web' || !authInstance) return null;
  try {
    const result = await getRedirectResult(authInstance);
    return toUserProfile(result?.user ?? null);
  } catch {
    return null;
  }
}

/**
 * Signs in with Google on Web using Firebase Auth popup (with redirect fallback
 * if the browser blocks popups).
 */
export async function signInWithGoogleWeb(): Promise<AuthUserProfile | null> {
  if (!authInstance) {
    throw new Error('Firebase is not configured yet.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    const result = await signInWithPopup(authInstance, provider);
    return toUserProfile(result.user);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code ?? '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(authInstance, provider);
      return null;
    }
    throw err;
  }
}

/**
 * Signs in with a Google OAuth ID token obtained via expo-auth-session on iOS/Android.
 */
export async function signInWithGoogleIdToken(idToken: string): Promise<AuthUserProfile | null> {
  if (!authInstance) {
    throw new Error('Firebase is not configured yet.');
  }
  const credential = GoogleAuthProvider.credential(idToken);
  const result = await signInWithCredential(authInstance, credential);
  return toUserProfile(result.user);
}

export async function signOutFirebase(): Promise<void> {
  if (!authInstance) return;
  await signOut(authInstance);
}

export interface CloudUserSnapshot {
  boards: unknown;
  habits: unknown;
  goals: unknown;
  xp: number;
  totalTasksCompleted: number;
  totalBingos: number;
  totalBlackouts: number;
  hotAttempts: number;
  hotSpeedWins: number;
  bossCompleted: number;
  winLog: unknown;
  activityByDate: unknown;
  updatedAt: number;
}

/**
 * Removes undefined values recursively before writing to Firestore.
 */
function sanitizeForFirestore<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export async function loadUserSnapshotFromCloud(
  uid: string
): Promise<CloudUserSnapshot | null> {
  if (!dbInstance) return null;
  const ref = doc(dbInstance, 'users', uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const data = snap.data() as Partial<CloudUserSnapshot>;
  if (!data || typeof data.updatedAt !== 'number' || !data.boards) return null;
  return data as CloudUserSnapshot;
}

export async function saveUserSnapshotToCloud(
  uid: string,
  snapshot: CloudUserSnapshot
): Promise<void> {
  if (!dbInstance) return;
  const ref = doc(dbInstance, 'users', uid);
  await setDoc(ref, sanitizeForFirestore(snapshot), { merge: true });
}

export function formatFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before finishing.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in request is already open.';
    case 'auth/unauthorized-domain':
      return 'This domain needs to be added under Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'Enable Google as a sign-in provider in Firebase Console → Authentication → Sign-in method.';
    case 'auth/invalid-api-key':
      return 'Firebase API key looks invalid. Double-check your Firebase Web App config.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase. Check your connection and try again.';
    default: {
      const message = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      return message;
    }
  }
}
