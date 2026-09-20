import { signInWithPopup, UserCredential } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

/**
 * Executes Google Sign-In with Firebase popup.
 * Avoids FedCM iframe restriction errors (identity-credentials-get).
 */
export async function signInWithGoogleSecure(): Promise<UserCredential> {
  return signInWithPopup(auth, googleProvider);
}
