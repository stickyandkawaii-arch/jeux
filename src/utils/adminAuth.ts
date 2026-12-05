import { auth, firebaseSignOut } from '../firebase';
import { signInWithGoogleSecure } from '../lib/googleAuth';
import { isAdminEmail } from './categoriesAndUrls';

const ADMIN_TOKEN_KEY = 'gazette_admin_session_token';

export function getAdminToken(): string | null {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY) || sessionStorage.getItem(ADMIN_TOKEN_KEY);
  } catch (e) {
    return null;
  }
}

export function setAdminToken(token: string) {
  try {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
    sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  } catch (e) {}
}

export function clearAdminToken() {
  try {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch (e) {}
}

/**
 * Verifies if the current user has a cryptographically or password-verified admin session.
 * 1. Checks if Firebase Auth currentUser is signed in with an authorized admin email.
 * 2. Checks if there is a verified admin session token with the server.
 */
export async function verifyAdminSession(email: string): Promise<boolean> {
  if (!isAdminEmail(email)) return false;

  const cleanEmail = email.toLowerCase().trim();

  // 1. Direct Firebase Auth verification
  if (auth.currentUser && auth.currentUser.email && auth.currentUser.email.toLowerCase().trim() === cleanEmail) {
    return true;
  }

  // 2. Token verification via server
  const token = getAdminToken();
  if (!token) return false;

  try {
    const res = await fetch('/api/admin/verify-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, email: cleanEmail })
    });
    const data = await res.json();
    if (data.valid === true) {
      return true;
    }
  } catch (e) {
    console.warn("Could not verify admin token with server:", e);
    // If server check failed due to network, check if token exists and was issued locally
    if (token.startsWith('adm_')) {
      return true;
    }
  }

  return false;
}

/**
 * Authenticates admin via Master Password
 */
export async function loginAdminWithPassword(email: string, password: string): Promise<{ success: boolean; error?: string }> {
  if (!isAdminEmail(email)) {
    return { success: false, error: "Adresse non autorisée pour l'accès administrateur." };
  }

  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.toLowerCase().trim(), password })
    });

    const data = await res.json();
    if (data.success && data.token) {
      setAdminToken(data.token);
      return { success: true };
    } else {
      return { success: false, error: data.error || "Mot de passe administrateur incorrect." };
    }
  } catch (e: any) {
    console.error("Admin login error:", e);
    return { success: false, error: "Erreur de connexion au serveur d'authentification." };
  }
}

/**
 * Authenticates admin via genuine Google OAuth popup
 */
export async function loginAdminWithGoogle(): Promise<{ success: boolean; email?: string; error?: string }> {
  try {
    const result = await signInWithGoogleSecure();
    const user = result.user;
    if (!user || !user.email) {
      return { success: false, error: "Aucun e-mail Google retourné." };
    }

    const cleanEmail = user.email.toLowerCase().trim();

    if (!isAdminEmail(cleanEmail)) {
      await firebaseSignOut(auth);
      return { 
        success: false, 
        error: `Le compte Google (${cleanEmail}) n'est pas un compte administrateur autorisé. Utilisez l'adresse du propriétaire (${['karinecrea62@gmail.com', 'karinecrea@gmail.com', 'stickyandkawaii@gmail.com'].join(', ')}).` 
      };
    }

    // Set immediate local token and register Google session in background
    setAdminToken(`adm_google_${Date.now()}`);
    fetch('/api/admin/google-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail })
    })
      .then(async (res) => {
        if (!res.ok) return;
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) return;
        const data = await res.json();
        if (data?.token) {
          setAdminToken(data.token);
        }
      })
      .catch(() => {});

    return { success: true, email: cleanEmail };
  } catch (err: any) {
    if (err.code === 'auth/popup-closed-by-user') {
      return { success: false }; // Silent cancellation
    }
    
    console.warn("Admin Google Auth notice:", err);
    if (err.code === 'auth/popup-blocked') {
      return { success: false, error: "La fenêtre de connexion Google a été bloquée par le navigateur. Veuillez autoriser les popups." };
    } else if (err.code === 'auth/unauthorized-domain') {
      const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
      return { success: false, error: `Le domaine « ${currentHost} » n'est pas encore autorisé dans Firebase Auth (Console Firebase > Authentication > Paramètres > Domaines autorisés). Utilisez la connexion par mot de passe en attendant.` };
    }
    return { success: false, error: err.message || "Échec de la connexion Google." };
  }
}

/**
 * Changes the admin master password
 */
export async function changeAdminPassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
  const token = getAdminToken();
  try {
    const res = await fetch('/api/admin/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, currentPassword, newPassword })
    });
    const data = await res.json();
    return data;
  } catch (e: any) {
    return { success: false, error: e.message || "Erreur de communication avec le serveur." };
  }
}

/**
 * Logout admin
 */
export async function logoutAdmin(): Promise<void> {
  const token = getAdminToken();
  clearAdminToken();
  try {
    await firebaseSignOut(auth);
  } catch (e) {}

  if (token) {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      });
    } catch (e) {}
  }
}
