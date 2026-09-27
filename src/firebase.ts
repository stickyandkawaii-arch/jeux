import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getFirestore, 
  Firestore, 
  collection, 
  doc, 
  setDoc as originalSetDoc, 
  getDocs, 
  getDoc, 
  deleteDoc,
  addDoc as originalAddDoc,
  updateDoc as originalUpdateDoc,
  onSnapshot, 
  query, 
  orderBy, 
  limit,
  where 
} from 'firebase/firestore';
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut as firebaseSignOut, 
  onAuthStateChanged,
  type User as FirebaseUser
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

/**
 * Recursively removes any keys with `undefined` values from an object or array,
 * preventing Firestore errors ("Unsupported field value: undefined").
 */
export function sanitizeForFirestore<T>(obj: T): T {
  if (obj === null || obj === undefined) {
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeForFirestore(item)) as unknown as T;
  }
  if (typeof obj === 'object' && !(obj instanceof Date)) {
    const cleaned: any = {};
    for (const key of Object.keys(obj)) {
      const val = (obj as any)[key];
      if (val !== undefined) {
        cleaned[key] = sanitizeForFirestore(val);
      }
    }
    return cleaned as T;
  }
  return obj;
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
console.log("Initializing Firebase for project:", firebaseConfig.projectId);
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Initialize Firestore with custom database ID if defined in firebase-applet-config
export const db: Firestore = (firebaseConfig as any).firestoreDatabaseId
  ? getFirestore(app, (firebaseConfig as any).firestoreDatabaseId)
  : getFirestore(app);

// Initialize Firebase Authentication
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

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
  signInWithPopup,
  firebaseSignOut,
  onAuthStateChanged,
  FirebaseUser
};

export default app;

