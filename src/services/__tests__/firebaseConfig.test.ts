import { describe, expect, it } from 'vitest';
import {
  getEnvFirebaseConfig,
  isValidFirebaseConfig,
  parseFirebaseConfigSnippet,
} from '../firebaseConfig';

describe('firebaseConfig', () => {
  it('validates required Firebase Web fields', () => {
    expect(
      isValidFirebaseConfig({
        apiKey: 'AIzaTest123',
        authDomain: 'bingodo.firebaseapp.com',
        projectId: 'bingodo-prod',
        appId: '1:123456:web:abcdef',
      })
    ).toBe(true);

    expect(
      isValidFirebaseConfig({
        apiKey: 'AIzaTest123',
        authDomain: 'bingodo.firebaseapp.com',
        projectId: '',
        appId: '1:123456:web:abcdef',
      })
    ).toBe(false);
  });

  it('reads EXPO_PUBLIC_FIREBASE_* env variables cleanly', () => {
    const cfg = getEnvFirebaseConfig({
      EXPO_PUBLIC_FIREBASE_API_KEY: ' AIzaKey ',
      EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'bingodo.firebaseapp.com',
      EXPO_PUBLIC_FIREBASE_DATABASE_URL: 'https://bingodo-app.firebaseio.com',
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'bingodo-app',
      EXPO_PUBLIC_FIREBASE_APP_ID: '1:999:web:xyz',
      EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: 'bingodo-app.firebasestorage.app',
    });
    expect(cfg).toEqual({
      apiKey: 'AIzaKey',
      authDomain: 'bingodo.firebaseapp.com',
      databaseURL: 'https://bingodo-app.firebaseio.com',
      projectId: 'bingodo-app',
      storageBucket: 'bingodo-app.firebasestorage.app',
      messagingSenderId: undefined,
      appId: '1:999:web:xyz',
      measurementId: undefined,
    });
  });

  it('parses strict JSON Firebase configs', () => {
    const parsed = parseFirebaseConfigSnippet(
      JSON.stringify({
        apiKey: 'AIzaJson',
        authDomain: 'demo.firebaseapp.com',
        projectId: 'demo',
        appId: '1:1:web:2',
      })
    );
    expect(parsed?.projectId).toBe('demo');
    expect(parsed?.apiKey).toBe('AIzaJson');
  });

  it('parses pasted Firebase Console JS snippets', () => {
    const snippet = `
      const firebaseConfig = {
        apiKey: "AIzaSnippetKey",
        authDomain: "bingodo-123.firebaseapp.com",
        databaseURL: "https://bingodo-123.firebaseio.com",
        projectId: "bingodo-123",
        storageBucket: "bingodo-123.firebasestorage.app",
        messagingSenderId: "1234567890",
        appId: "1:1234567890:web:abc123def"
      };
    `;
    const parsed = parseFirebaseConfigSnippet(snippet);
    expect(parsed).toEqual({
      apiKey: 'AIzaSnippetKey',
      authDomain: 'bingodo-123.firebaseapp.com',
      databaseURL: 'https://bingodo-123.firebaseio.com',
      projectId: 'bingodo-123',
      storageBucket: 'bingodo-123.firebasestorage.app',
      messagingSenderId: '1234567890',
      appId: '1:1234567890:web:abc123def',
      measurementId: undefined,
    });
  });

  it('returns null for incomplete or malformed snippets', () => {
    expect(parseFirebaseConfigSnippet('')).toBeNull();
    expect(parseFirebaseConfigSnippet('not a config')).toBeNull();
    expect(parseFirebaseConfigSnippet('{ apiKey: "only-key" }')).toBeNull();
  });
});
