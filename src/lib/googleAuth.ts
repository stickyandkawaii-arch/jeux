import { signInWithPopup, UserCredential } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

/**
 * Standard secure Google Sign-In using Firebase Auth popup.
 * No custom account list or pre-filled personal accounts are shown to visitors.
 */
export async function signInWithGoogleSecure(): Promise<UserCredential> {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  if (user && user.email) {
    try {
      const cleanEmail = user.email.trim().toLowerCase();
      localStorage.setItem('gazette_user_email', cleanEmail);
      localStorage.setItem('gazette_last_google_email', cleanEmail);
      if (user.displayName) {
        localStorage.setItem('gazette_last_google_name', user.displayName);
      }
    } catch (e) {}
  }
  return result;
}
