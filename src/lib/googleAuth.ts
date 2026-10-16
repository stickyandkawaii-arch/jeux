import { signInWithPopup, UserCredential } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

/**
 * Exécute la connexion Google avec la popup native Firebase / Google.
 * Ouvre la fenêtre officielle de sélection de compte Google.
 */
export async function signInWithGoogleSecure(): Promise<UserCredential> {
  return signInWithPopup(auth, googleProvider);
}
