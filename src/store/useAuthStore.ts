import { Platform } from 'react-native';
import { create } from 'zustand';
import {
  AuthUserProfile,
  clearLocalFirebaseConfig,
  CloudUserSnapshot,
  completePendingGoogleRedirect,
  formatFirebaseAuthError,
  initFirebaseClient,
  loadUserSnapshotFromCloud,
  resolveFirebaseConfig,
  saveLocalFirebaseConfig,
  saveUserSnapshotToCloud,
  signInWithGoogleIdToken,
  signInWithGoogleWeb,
  signOutFirebase,
  subscribeFirebaseAuth,
} from '../services/firebase';
import {
  FirebaseClientConfig,
  FirebaseConfigSource,
  parseFirebaseConfigSnippet,
} from '../services/firebaseConfig';
import { useBingodoStore } from './useBingodoStore';

export type AuthStatus = 'initializing' | 'signed_out' | 'signing_in' | 'signed_in';
export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'offline';

interface AuthStoreState {
  status: AuthStatus;
  user: AuthUserProfile | null;
  isConfigured: boolean;
  configSource: FirebaseConfigSource;
  projectId: string | null;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: number | null;
  error: string | null;

  initAuth: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  completeNativeGoogleSignIn: (idToken: string) => Promise<void>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  saveCustomFirebaseConfig: (rawInput: string) => Promise<boolean>;
  resetCustomFirebaseConfig: () => Promise<void>;
  clearError: () => void;
}

let authUnsubscribe: (() => void) | null = null;
let storeUnsubscribe: (() => void) | null = null;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let isHydratingFromCloud = false;
let initializedOnce = false;

function buildCurrentSnapshot(): CloudUserSnapshot {
  const s = useBingodoStore.getState();
  const latestBoardUpdate = Math.max(
    s.boards.daily.updatedAt || 0,
    s.boards.weekly.updatedAt || 0,
    s.boards.monthly.updatedAt || 0
  );
  return {
    boards: s.boards,
    tasks: s.tasks,
    habits: s.habits,
    goals: s.goals,
    xp: s.xp,
    totalTasksCompleted: s.totalTasksCompleted,
    totalBingos: s.totalBingos,
    totalBlackouts: s.totalBlackouts,
    hotAttempts: s.hotAttempts,
    hotSpeedWins: s.hotSpeedWins,
    bossCompleted: s.bossCompleted,
    winLog: s.winLog,
    activityByDate: s.activityByDate,
    updatedAt: latestBoardUpdate || Date.now(),
  };
}

function detachListeners() {
  if (authUnsubscribe) {
    authUnsubscribe();
    authUnsubscribe = null;
  }
  if (storeUnsubscribe) {
    storeUnsubscribe();
    storeUnsubscribe = null;
  }
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
}

function attachStoreSyncListener(uid: string) {
  if (storeUnsubscribe) {
    storeUnsubscribe();
    storeUnsubscribe = null;
  }

  storeUnsubscribe = useBingodoStore.subscribe(() => {
    if (isHydratingFromCloud) return;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      const current = useAuthStore.getState();
      if (current.user?.uid !== uid) return;
      current.syncNow().catch(() => {});
    }, 1500);
  });
}

function waitForLocalHydration(): Promise<void> {
  const persistApi = useBingodoStore.persist;
  if (!persistApi || persistApi.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const unsub = persistApi.onFinishHydration(() => {
      unsub();
      resolve();
    });
  });
}

function runWithoutSync(fn: () => void) {
  isHydratingFromCloud = true;
  try {
    fn();
  } finally {
    isHydratingFromCloud = false;
  }
}

async function hydrateOrSeedCloud(uid: string) {
  useAuthStore.setState({ syncStatus: 'syncing' });
  await waitForLocalHydration();
  // Never let one account's cached data leak into another account.
  if (useBingodoStore.getState().ownerUid !== uid) {
    runWithoutSync(() => {
      useBingodoStore.getState().clearAllData();
      useBingodoStore.getState().setOwnerUid(uid);
    });
  }
  try {
    const remote = await loadUserSnapshotFromCloud(uid);
    if (remote && remote.boards) {
      isHydratingFromCloud = true;
      try {
        useBingodoStore.setState({
          boards: remote.boards as ReturnType<typeof useBingodoStore.getState>['boards'],
          tasks: (remote.tasks as ReturnType<typeof useBingodoStore.getState>['tasks']) ?? [],
          habits: (remote.habits as ReturnType<typeof useBingodoStore.getState>['habits']) ?? [],
          goals: (remote.goals as ReturnType<typeof useBingodoStore.getState>['goals']) ?? [],
          xp: typeof remote.xp === 'number' ? remote.xp : 0,
          totalTasksCompleted:
            typeof remote.totalTasksCompleted === 'number' ? remote.totalTasksCompleted : 0,
          totalBingos: typeof remote.totalBingos === 'number' ? remote.totalBingos : 0,
          totalBlackouts: typeof remote.totalBlackouts === 'number' ? remote.totalBlackouts : 0,
          hotAttempts: typeof remote.hotAttempts === 'number' ? remote.hotAttempts : 0,
          hotSpeedWins: typeof remote.hotSpeedWins === 'number' ? remote.hotSpeedWins : 0,
          bossCompleted: typeof remote.bossCompleted === 'number' ? remote.bossCompleted : 0,
          winLog: (remote.winLog as ReturnType<typeof useBingodoStore.getState>['winLog']) ?? [],
          activityByDate:
            (remote.activityByDate as ReturnType<
              typeof useBingodoStore.getState
            >['activityByDate']) ?? {},
          ownerUid: uid,
        });
        useBingodoStore.getState().syncBoardsFromTasks();
      } finally {
        isHydratingFromCloud = false;
      }
      useAuthStore.setState({ syncStatus: 'synced', lastSyncedAt: Date.now() });
    } else {
      // First sign-in for this Google account: start from a blank slate in the cloud
      await saveUserSnapshotToCloud(uid, buildCurrentSnapshot());
      useAuthStore.setState({ syncStatus: 'synced', lastSyncedAt: Date.now() });
    }
  } catch {
    // Realtime Database may not be provisioned or rules may restrict writes; Auth still works cleanly
    useAuthStore.setState({ syncStatus: 'offline' });
  }
}

async function bootWithConfig(
  config: FirebaseClientConfig | null,
  source: FirebaseConfigSource
) {
  detachListeners();

  if (!config) {
    useAuthStore.setState({
      status: 'signed_out',
      user: null,
      isConfigured: false,
      configSource: 'none',
      projectId: null,
      syncStatus: 'idle',
      error: null,
    });
    return;
  }

  await initFirebaseClient(config);

  useAuthStore.setState({
    isConfigured: true,
    configSource: source,
    projectId: config.projectId,
    error: null,
  });

  // Handle redirect-based Google sign-in result on web if returning from OAuth
  await completePendingGoogleRedirect();

  authUnsubscribe = subscribeFirebaseAuth((profile) => {
    if (profile) {
      useAuthStore.setState({
        status: 'signed_in',
        user: profile,
        error: null,
      });
      attachStoreSyncListener(profile.uid);
      hydrateOrSeedCloud(profile.uid).catch(() => {});
    } else {
      if (storeUnsubscribe) {
        storeUnsubscribe();
        storeUnsubscribe = null;
      }
      if (useBingodoStore.getState().ownerUid !== null) {
        runWithoutSync(() => {
          useBingodoStore.getState().clearAllData();
          useBingodoStore.getState().setOwnerUid(null);
        });
      }
      useAuthStore.setState({
        status: 'signed_out',
        user: null,
        syncStatus: 'idle',
      });
    }
  });
}

export const useAuthStore = create<AuthStoreState>((set, get) => ({
  status: 'initializing',
  user: null,
  isConfigured: false,
  configSource: 'none',
  projectId: null,
  syncStatus: 'idle',
  lastSyncedAt: null,
  error: null,

  initAuth: async () => {
    if (initializedOnce) return;
    initializedOnce = true;
    try {
      const resolved = await resolveFirebaseConfig();
      await bootWithConfig(resolved.config, resolved.source);
    } catch (err) {
      set({
        status: 'signed_out',
        isConfigured: false,
        error: formatFirebaseAuthError(err),
      });
    }
  },

  signInWithGoogle: async () => {
    const state = get();
    if (!state.isConfigured) {
      set({
        error:
          'Firebase is not configured yet. Add EXPO_PUBLIC_FIREBASE_* (or FIREBASE_*) variables on Railway, or paste your Firebase Web config below.',
      });
      return;
    }

    if (Platform.OS !== 'web') {
      set({
        error:
          'On iOS/Android, tap the native Google Sign-In button once EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID / ANDROID_CLIENT_ID are configured.',
      });
      return;
    }

    set({ status: 'signing_in', error: null });
    try {
      const profile = await signInWithGoogleWeb();
      if (profile) {
        set({ status: 'signed_in', user: profile, error: null });
      }
    } catch (err) {
      set({
        status: 'signed_out',
        error: formatFirebaseAuthError(err),
      });
    }
  },

  completeNativeGoogleSignIn: async (idToken: string) => {
    set({ status: 'signing_in', error: null });
    try {
      const profile = await signInWithGoogleIdToken(idToken);
      set({
        status: profile ? 'signed_in' : 'signed_out',
        user: profile,
        error: null,
      });
    } catch (err) {
      set({
        status: 'signed_out',
        error: formatFirebaseAuthError(err),
      });
    }
  },

  signOut: async () => {
    set({ error: null });
    try {
      await signOutFirebase();
      if (storeUnsubscribe) {
        storeUnsubscribe();
        storeUnsubscribe = null;
      }
      runWithoutSync(() => {
        useBingodoStore.getState().clearAllData();
        useBingodoStore.getState().setOwnerUid(null);
      });
      set({
        status: 'signed_out',
        user: null,
        syncStatus: 'idle',
      });
    } catch (err) {
      set({ error: formatFirebaseAuthError(err) });
    }
  },

  syncNow: async () => {
    const { user, isConfigured } = get();
    if (!user || !isConfigured) return;
    set({ syncStatus: 'syncing' });
    try {
      await saveUserSnapshotToCloud(user.uid, buildCurrentSnapshot());
      set({ syncStatus: 'synced', lastSyncedAt: Date.now() });
    } catch {
      set({ syncStatus: 'offline' });
    }
  },

  saveCustomFirebaseConfig: async (rawInput: string) => {
    const parsed = parseFirebaseConfigSnippet(rawInput);
    if (!parsed) {
      set({
        error:
          'Could not find apiKey, authDomain, projectId, and appId. Paste your Firebase Web App config JSON or JS snippet.',
      });
      return false;
    }
    try {
      await saveLocalFirebaseConfig(parsed);
      await bootWithConfig(parsed, 'local');
      return true;
    } catch (err) {
      set({ error: formatFirebaseAuthError(err) });
      return false;
    }
  },

  resetCustomFirebaseConfig: async () => {
    await clearLocalFirebaseConfig();
    const resolved = await resolveFirebaseConfig();
    await bootWithConfig(resolved.config, resolved.source);
  },

  clearError: () => set({ error: null }),
}));
