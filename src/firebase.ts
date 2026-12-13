import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getFirestore, 
  Firestore, 
  collection, 
  doc, 
  setDoc as originalSetDoc, 
  getDocs, 
  getDoc, 
  getDocFromServer,
  deleteDoc,
  addDoc as originalAddDoc,
  updateDoc as originalUpdateDoc,
  onSnapshot, 
  query, 
  orderBy, 
  limit,
  where,
  increment 
} from 'firebase/firestore';
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut as firebaseSignOut, 
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  type User as FirebaseUser
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

/**
 * Recursively removes any keys with `undefined` values and serializes nested arrays,
 * preventing Firestore errors ("Unsupported field value: undefined", "Nested arrays are not supported").
 */
export function sanitizeForFirestore<T>(obj: T, inArray: boolean = false): T {
  if (obj === null || obj === undefined) {
    return obj;
  }
  if (Array.isArray(obj)) {
    const hasInnerArray = obj.some(item => Array.isArray(item));
    if (inArray || hasInnerArray) {
      return { _fs_nested_array_: JSON.stringify(obj) } as unknown as T;
    }
    return obj.map(item => sanitizeForFirestore(item, true)) as unknown as T;
  }
  if (typeof obj === 'object' && !(obj instanceof Date)) {
    const cleaned: any = {};
    for (const key of Object.keys(obj)) {
      const val = (obj as any)[key];
      if (val !== undefined) {
        cleaned[key] = sanitizeForFirestore(val, false);
      }
    }
    return cleaned as T;
  }
  return obj;
}

/**
 * Recursively unpacks any Firestore-serialized nested arrays back to normal JavaScript arrays.
 */
export function deserializeFromFirestore<T>(obj: T): T {
  if (obj === null || obj === undefined || typeof obj !== 'object') {
    return obj;
  }

  if (typeof (obj as any)._fs_nested_array_ === 'string') {
    try {
      const parsed = JSON.parse((obj as any)._fs_nested_array_);
      return deserializeFromFirestore(parsed);
    } catch (e) {
      return (obj as any)._fs_nested_array_;
    }
  }

  if (Array.isArray(obj)) {
    return obj.map(item => deserializeFromFirestore(item)) as unknown as T;
  }

  const cleaned: any = {};
  for (const [key, val] of Object.entries(obj)) {
    cleaned[key] = deserializeFromFirestore(val);
  }
  return cleaned as T;
}

// Wrapped setDoc to automatically sanitize data before sending to Firestore
const safeSetDoc = (reference: any, data: any, options?: any) => {
  const cleanData = sanitizeForFirestore(data);
  return options ? originalSetDoc(reference, cleanData, options) : originalSetDoc(reference, cleanData);
};

// Wrapped addDoc to automatically sanitize data before sending to Firestore
const safeAddDoc = (reference: any, data: any) => {
  const cleanData = sanitizeForFirestore(data);
  return originalAddDoc(reference, cleanData);
};

// Wrapped updateDoc to automatically sanitize data before sending to Firestore
const safeUpdateDoc = (reference: any, data: any) => {
  const cleanData = sanitizeForFirestore(data);
  return originalUpdateDoc(reference, cleanData);
};

// Initialize Firebase App safely
const isCustomAuthHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'stickyandkawaii.eu' ||
    window.location.hostname === 'www.stickyandkawaii.eu' ||
    window.location.hostname === 'jeux.stickyandkawaii.eu' ||
    window.location.hostname === 'www.jeux.stickyandkawaii.eu');

const effectiveFirebaseConfig = isCustomAuthHost
  ? { ...firebaseConfig, authDomain: window.location.hostname }
  : firebaseConfig;

console.log("Initializing Firebase for project:", effectiveFirebaseConfig.projectId);
const app = getApps().length === 0 ? initializeApp(effectiveFirebaseConfig) : getApp();

// Initialize Firestore with custom database ID if defined in firebase-applet-config
export const db: Firestore = (firebaseConfig as any).firestoreDatabaseId
  ? getFirestore(app, (firebaseConfig as any).firestoreDatabaseId)
  : getFirestore(app);

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
testConnection();

// Initialize Firebase Authentication
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export { 
  collection, 
  doc, 
  safeSetDoc as setDoc, 
  getDocs, 
  getDoc, 
  deleteDoc,
  safeAddDoc as addDoc,
  safeUpdateDoc as updateDoc,
  onSnapshot, 
  query, 
  orderBy, 
  limit,
  where,
  increment,
  signInWithPopup,
  firebaseSignOut,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  FirebaseUser
};

export default app;

