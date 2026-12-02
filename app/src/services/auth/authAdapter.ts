import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  OAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { getFirebaseServices } from '../firebase/config';

export interface AuthUserSnapshot {
  uid: string;
  displayName: string | null;
  email: string | null;
  isAnonymous: boolean;
  provider: 'local' | 'firebase';
}

export interface AuthLinkResult {
  user: AuthUserSnapshot;
  mergedFromCollision: boolean;
}

export interface AuthAdapter {
  readonly mode: 'local' | 'firebase';
  subscribe(listener: (user: AuthUserSnapshot | null) => void): () => void;
  ensureGuestSession(): Promise<AuthUserSnapshot | null>;
  linkOrCreateEmailAccount(
    displayName: string,
    email: string,
    password: string
  ): Promise<AuthLinkResult>;
  signInEmailAccount(email: string, password: string): Promise<AuthUserSnapshot>;
  linkOrSignInGoogle(): Promise<AuthLinkResult>;
  linkOrSignInApple(): Promise<AuthLinkResult>;
  signOut(): Promise<void>;
}

function mapFirebaseUser(user: User): AuthUserSnapshot {
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    isAnonymous: user.isAnonymous,
    provider: 'firebase',
  };
}

function getAuthErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code ?? '');
  }
  return '';
}

export function createLocalAuthAdapter(): AuthAdapter {
  return {
    mode: 'local',
    subscribe(listener) {
      listener(null);
      return () => {};
    },
    async ensureGuestSession() {
      return null;
    },
    async linkOrCreateEmailAccount() {
      throw new Error('Firebase Auth is not configured in this environment yet.');
    },
    async signInEmailAccount() {
      throw new Error('Firebase Auth is not configured in this environment yet.');
    },
    async linkOrSignInGoogle() {
      throw new Error('Firebase Auth is not configured in this environment yet.');
    },
    async linkOrSignInApple() {
      throw new Error('Firebase Auth is not configured in this environment yet.');
    },
    async signOut() {
      // No-op in local mode
    },
  };
}

export function createFirebaseAuthAdapter(): AuthAdapter {
  const services = getFirebaseServices();
  if (!services) {
    return createLocalAuthAdapter();
  }
  const { auth } = services;

  return {
    mode: 'firebase',
    subscribe(listener) {
      return onAuthStateChanged(auth, (user) => {
        listener(user ? mapFirebaseUser(user) : null);
      });
    },
    async ensureGuestSession() {
      if (auth.currentUser) {
        return mapFirebaseUser(auth.currentUser);
      }
      const cred = await signInAnonymously(auth);
      return mapFirebaseUser(cred.user);
    },
    async linkOrCreateEmailAccount(displayName, email, password) {
      const cleanName = displayName.trim().slice(0, 40);
      const current = auth.currentUser;

      if (current && current.isAnonymous) {
        const credential = EmailAuthProvider.credential(email.trim(), password);
        try {
          const linked = await linkWithCredential(current, credential);
          if (cleanName) {
            await updateProfile(linked.user, { displayName: cleanName });
          }
          return {
            user: { ...mapFirebaseUser(linked.user), displayName: cleanName || linked.user.displayName },
            mergedFromCollision: false,
          };
        } catch (err) {
          // Existing account collision: sign into the existing account and let caller merge guest progress
          if (getAuthErrorCode(err) === 'auth/credential-already-in-use') {
            const signedIn = await signInWithEmailAndPassword(auth, email.trim(), password);
            return {
              user: mapFirebaseUser(signedIn.user),
              mergedFromCollision: true,
            };
          }
          throw err;
        }
      }

      const created = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (cleanName) {
        await updateProfile(created.user, { displayName: cleanName });
      }
      return {
        user: { ...mapFirebaseUser(created.user), displayName: cleanName || created.user.displayName },
        mergedFromCollision: false,
      };
    },
    async signInEmailAccount(email, password) {
      const signedIn = await signInWithEmailAndPassword(auth, email.trim(), password);
      return mapFirebaseUser(signedIn.user);
    },
    async linkOrSignInGoogle() {
      const provider = new GoogleAuthProvider();
      const current = auth.currentUser;

      if (current && current.isAnonymous) {
        try {
          const linked = await linkWithPopup(current, provider);
          return {
            user: mapFirebaseUser(linked.user),
            mergedFromCollision: false,
          };
        } catch (err) {
          if (getAuthErrorCode(err) === 'auth/credential-already-in-use') {
            const signedIn = await signInWithPopup(auth, provider);
            return {
              user: mapFirebaseUser(signedIn.user),
              mergedFromCollision: true,
            };
          }
          throw err;
        }
      }

      const signedIn = await signInWithPopup(auth, provider);
      return {
        user: mapFirebaseUser(signedIn.user),
        mergedFromCollision: false,
      };
    },
    async linkOrSignInApple() {
      const provider = new OAuthProvider('apple.com');
      provider.addScope('email');
      provider.addScope('name');
      const current = auth.currentUser;

      if (current && current.isAnonymous) {
        try {
          const linked = await linkWithPopup(current, provider);
          return {
            user: mapFirebaseUser(linked.user),
            mergedFromCollision: false,
          };
        } catch (err) {
          if (getAuthErrorCode(err) === 'auth/credential-already-in-use') {
            const signedIn = await signInWithPopup(auth, provider);
            return {
              user: mapFirebaseUser(signedIn.user),
              mergedFromCollision: true,
            };
          }
          throw err;
        }
      }

      const signedIn = await signInWithPopup(auth, provider);
      return {
        user: mapFirebaseUser(signedIn.user),
        mergedFromCollision: false,
      };
    },
    async signOut() {
      await firebaseSignOut(auth);
    },
  };
}
