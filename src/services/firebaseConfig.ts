export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  databaseURL?: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  measurementId?: string;
}

export interface GoogleOAuthClientIds {
  webClientId?: string;
  iosClientId?: string;
  androidClientId?: string;
}

export type FirebaseConfigSource = 'env' | 'runtime' | 'local' | 'none';

export function isValidFirebaseConfig(
  cfg: Partial<FirebaseClientConfig> | null | undefined
): cfg is FirebaseClientConfig {
  if (!cfg) return false;
  return Boolean(
    cfg.apiKey?.trim() &&
      cfg.authDomain?.trim() &&
      cfg.projectId?.trim() &&
      cfg.appId?.trim()
  );
}

export function normalizeFirebaseConfig(
  raw: Partial<FirebaseClientConfig> | null | undefined
): FirebaseClientConfig | null {
  if (!raw) return null;
  const normalized: Partial<FirebaseClientConfig> = {
    apiKey: raw.apiKey?.trim(),
    authDomain: raw.authDomain?.trim(),
    databaseURL: raw.databaseURL?.trim() || undefined,
    projectId: raw.projectId?.trim(),
    storageBucket: raw.storageBucket?.trim() || undefined,
    messagingSenderId: raw.messagingSenderId?.trim() || undefined,
    appId: raw.appId?.trim(),
    measurementId: raw.measurementId?.trim() || undefined,
  };
  return isValidFirebaseConfig(normalized) ? normalized : null;
}

/**
 * Reads Firebase config from build-time Expo public env vars.
 */
export function getEnvFirebaseConfig(
  env: Record<string, string | undefined> = process.env
): FirebaseClientConfig | null {
  return normalizeFirebaseConfig({
    apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    databaseURL: env.EXPO_PUBLIC_FIREBASE_DATABASE_URL,
    projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.EXPO_PUBLIC_FIREBASE_APP_ID,
    measurementId: env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID,
  });
}

export function getGoogleOAuthClientIds(
  env: Record<string, string | undefined> = process.env
): GoogleOAuthClientIds {
  return {
    webClientId: env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || undefined,
    iosClientId: env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || undefined,
    androidClientId: env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim() || undefined,
  };
}

/**
 * Parses either strict JSON or a pasted Firebase Console JS snippet:
 *   const firebaseConfig = { apiKey: "...", authDomain: "...", projectId: "...", appId: "..." };
 */
export function parseFirebaseConfigSnippet(input: string): FirebaseClientConfig | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // 1. Try direct JSON parse first
  try {
    const parsed = JSON.parse(trimmed);
    const normalized = normalizeFirebaseConfig(parsed);
    if (normalized) return normalized;
  } catch {
    // fall through to JS object snippet parser
  }

  // 2. Extract brace block if user pasted `const firebaseConfig = { ... };`
  const braceMatch = trimmed.match(/\{[\s\S]*\}/);
  if (!braceMatch) return null;

  const block = braceMatch[0];
  const extractField = (key: string): string | undefined => {
    const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
    const match = block.match(regex);
    return match?.[1]?.trim();
  };

  return normalizeFirebaseConfig({
    apiKey: extractField('apiKey'),
    authDomain: extractField('authDomain'),
    databaseURL: extractField('databaseURL'),
    projectId: extractField('projectId'),
    storageBucket: extractField('storageBucket'),
    messagingSenderId: extractField('messagingSenderId'),
    appId: extractField('appId'),
    measurementId: extractField('measurementId'),
  });
}
