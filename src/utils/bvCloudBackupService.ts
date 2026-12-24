import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
} from 'firebase/firestore';
import { auth, db, sanitizeForFirestore } from '../firebase';
import {
  ContactPageSettings,
  HomePageSettings,
  MailClubPageSettings,
  ShopCustomerProfile,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopProduct,
  ShopReturnCase,
  ShopStoreSettings,
  ShopSubscription,
  ShopSupportTicket,
} from '../types';
import { saveHomeSettingsToCloud } from './homeSettingsCloud';
import { deepCompressEmbeddedImages } from './imageUpload';

export interface BVCloudBackupSnapshotData {
  schemaVersion: number;
  exportedAt: number;
  homeSettings: HomePageSettings;
  shopSettings: ShopStoreSettings;
  mailClubSettings: MailClubPageSettings;
  contactSettings: ContactPageSettings;
  products: ShopProduct[];
  orders: ShopOrder[];
  customers: ShopCustomerProfile[];
  newsletterSubscribers: ShopNewsletterSubscriber[];
  subscriptions: ShopSubscription[];
  supportTickets: ShopSupportTicket[];
  returnCases: ShopReturnCase[];
}

export interface BVCloudBackupCounts {
  products: number;
  orders: number;
  customers: number;
  subscriptions: number;
  newsletter: number;
  tickets: number;
  returns: number;
  hiddenHomeBlocks: number;
}

export interface BVCloudBackupRecord {
  id: string;
  createdAt: number;
  createdBy?: string;
  note?: string;
  chunkCount: number;
  totalBytes: number;
  counts: BVCloudBackupCounts;
  schemaVersion: number;
  storageMode: 'bv_cloud_backups' | 'blog_backups_compat';
}

const CHUNK_CHAR_SIZE = 380_000; // Safely below Firestore 1 MB doc limit even with multibyte UTF-8
const BV_COMPAT_META_PREFIX = 'bv_snap_';
const BV_COMPAT_CHUNK_PREFIX = 'bv_chunk_';

const isPermissionDenied = (err: unknown): boolean => {
  const msg = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string })?.code || '';
  return code === 'permission-denied' || msg.toLowerCase().includes('permission');
};

const utf8Bytes = (text: string): number => {
  try {
    return new TextEncoder().encode(text).length;
  } catch {
    return text.length * 2;
  }
};

const splitStringIntoChunks = (raw: string, maxChars = CHUNK_CHAR_SIZE): string[] => {
  const chunks: string[] = [];
  for (let i = 0; i < raw.length; i += maxChars) {
    chunks.push(raw.slice(i, i + maxChars));
  }
  return chunks.length > 0 ? chunks : ['{}'];
};

export const buildBVSnapshotCounts = (
  data: BVCloudBackupSnapshotData
): BVCloudBackupCounts => ({
  products: Array.isArray(data.products) ? data.products.length : 0,
  orders: Array.isArray(data.orders) ? data.orders.length : 0,
  customers: Array.isArray(data.customers) ? data.customers.length : 0,
  subscriptions: Array.isArray(data.subscriptions) ? data.subscriptions.length : 0,
  newsletter: Array.isArray(data.newsletterSubscribers)
    ? data.newsletterSubscribers.length
    : 0,
  tickets: Array.isArray(data.supportTickets) ? data.supportTickets.length : 0,
  returns: Array.isArray(data.returnCases) ? data.returnCases.length : 0,
  hiddenHomeBlocks: Array.isArray(data.homeSettings?.hiddenSections)
    ? data.homeSettings.hiddenSections.length
    : 0,
});

/**
 * Saves a manual full BV + Site snapshot to Firebase Cloud.
 * Uses `bv_cloud_backups` when deployed, with automatic admin-only fallback
 * to `blog_backups` (prefixed `bv_snap_` / `bv_chunk_`) so it works immediately.
 */
export const createBVCloudBackup = async (
  snapshot: BVCloudBackupSnapshotData,
  note: string,
  adminEmail: string,
  onProgress?: (percent: number, label: string) => void
): Promise<BVCloudBackupRecord> => {
  if (!auth.currentUser) {
    throw new Error(
      'Veuillez vous connecter avec votre compte Google Admin avant de créer une sauvegarde Cloud.'
    );
  }

  onProgress?.(5, 'Compression & préparation des données du BV et de la page d’accueil…');

  const now = Date.now();
  const baseId = `bv_${now}`;
  const { data: slimSnapshot } = await deepCompressEmbeddedImages(snapshot, {
    maxDimension: 720,
    quality: 0.7,
    targetMaxBytes: 58 * 1024,
  });
  const serialized = JSON.stringify(slimSnapshot);
  const totalBytes = utf8Bytes(serialized);
  const chunks = splitStringIntoChunks(serialized, CHUNK_CHAR_SIZE);
  const counts = buildBVSnapshotCounts(slimSnapshot);
  const cleanNote = (note || '').trim().slice(0, 480);

  // Also ensure live home_settings/default is pushed in sync!
  onProgress?.(12, 'Synchronisation de la page d’accueil dans le Cloud…');
  await saveHomeSettingsToCloud(snapshot.homeSettings).catch(() => null);

  // Attempt native bv_cloud_backups collection first
  try {
    const metaPayload = {
      id: baseId,
      createdAt: now,
      createdBy: adminEmail || auth.currentUser.email || 'admin',
      note: cleanNote,
      chunkCount: chunks.length,
      totalBytes,
      counts,
      schemaVersion: 1,
    };

    onProgress?.(20, `Envoi de la sauvegarde (${chunks.length} bloc${chunks.length > 1 ? 's' : ''})…`);
    await setDoc(doc(db, 'bv_cloud_backups', baseId), metaPayload);

    for (let i = 0; i < chunks.length; i++) {
      const pct = 20 + Math.round(((i + 1) / chunks.length) * 75);
      onProgress?.(pct, `Envoi du bloc ${i + 1}/${chunks.length} vers le Cloud…`);
      await setDoc(doc(db, 'bv_cloud_backups', baseId, 'chunks', `chunk_${i}`), {
        backupId: baseId,
        index: i,
        data: chunks[i],
        createdAt: now,
      });
    }

    onProgress?.(100, 'Sauvegarde Cloud terminée !');
    return {
      ...metaPayload,
      storageMode: 'bv_cloud_backups',
    };
  } catch (err) {
    if (!isPermissionDenied(err)) {
      throw err;
    }

    // Automatic fallback to already-deployed admin-only `blog_backups` collection
    const compatSnapId = `${BV_COMPAT_META_PREFIX}${now}`;
    const isoDate = new Date(now).toISOString();

    for (let i = 0; i < chunks.length; i++) {
      const pct = 20 + Math.round(((i + 1) / (chunks.length + 1)) * 75);
      onProgress?.(pct, `Envoi du bloc ${i + 1}/${chunks.length} vers le Cloud…`);
      const chunkDocId = `${BV_COMPAT_CHUNK_PREFIX}${now}_${i}`;
      await setDoc(doc(db, 'blog_backups', chunkDocId), {
        id: chunkDocId,
        createdAt: isoDate,
        timestamp: isoDate,
        articlesCount: 0,
        categoriesCount: 0,
        commentsCount: 0,
        subscribersCount: 0,
        note: `BV chunk ${i + 1}/${chunks.length}`,
        data: {
          kind: 'bv_snapshot_chunk',
          backupId: compatSnapId,
          index: i,
          chunk: chunks[i],
        },
      });
    }

    onProgress?.(96, 'Finalisation de l’index de sauvegarde…');
    await setDoc(doc(db, 'blog_backups', compatSnapId), {
      id: compatSnapId,
      createdAt: isoDate,
      timestamp: isoDate,
      articlesCount: counts.products,
      categoriesCount: counts.orders,
      commentsCount: counts.customers,
      subscribersCount: counts.newsletter,
      note: cleanNote,
      data: {
        kind: 'bv_snapshot_meta',
        createdAtMs: now,
        createdBy: adminEmail || auth.currentUser.email || 'admin',
        chunkCount: chunks.length,
        chunkPrefix: `${BV_COMPAT_CHUNK_PREFIX}${now}_`,
        totalBytes,
        counts,
        schemaVersion: 1,
      },
    });

    onProgress?.(100, 'Sauvegarde Cloud terminée !');
    return {
      id: compatSnapId,
      createdAt: now,
      createdBy: adminEmail || auth.currentUser.email || 'admin',
      note: cleanNote,
      chunkCount: chunks.length,
      totalBytes,
      counts,
      schemaVersion: 1,
      storageMode: 'blog_backups_compat',
    };
  }
};

/**
 * Lists all manual BV cloud backups ordered newest first.
 */
export const listBVCloudBackups = async (): Promise<BVCloudBackupRecord[]> => {
  if (!auth.currentUser) return [];

  const results: BVCloudBackupRecord[] = [];
  const seenIds = new Set<string>();

  // 1. Check native bv_cloud_backups (bounded)
  try {
    const snap = await getDocs(query(collection(db, 'bv_cloud_backups'), limit(30)));
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      if (!data || !data.id) return;
      const id = String(data.id);
      if (seenIds.has(id)) return;
      seenIds.add(id);
      results.push({
        id,
        createdAt: Number(data.createdAt || 0),
        createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
        note: typeof data.note === 'string' ? data.note : undefined,
        chunkCount: Number(data.chunkCount || 1),
        totalBytes: Number(data.totalBytes || 0),
        counts: (data.counts || {}) as BVCloudBackupCounts,
        schemaVersion: Number(data.schemaVersion || 1),
        storageMode: 'bv_cloud_backups',
      });
    });
  } catch {
    // Ignore if rules not deployed yet
  }

  // 2. Check compat snapshots in blog_backups (admin-only, bounded)
  try {
    const snap = await getDocs(query(collection(db, 'blog_backups'), limit(30)));
    snap.forEach((d) => {
      const docData = d.data() as Record<string, unknown>;
      const inner = (docData?.data || {}) as Record<string, unknown>;
      if (inner.kind !== 'bv_snapshot_meta') return;
      const id = String(docData.id || d.id);
      if (seenIds.has(id)) return;
      seenIds.add(id);
      results.push({
        id,
        createdAt:
          Number(inner.createdAtMs) ||
          (typeof docData.createdAt === 'string' ? Date.parse(docData.createdAt) : 0) ||
          0,
        createdBy: typeof inner.createdBy === 'string' ? inner.createdBy : undefined,
        note: typeof docData.note === 'string' ? docData.note : undefined,
        chunkCount: Number(inner.chunkCount || 1),
        totalBytes: Number(inner.totalBytes || 0),
        counts: (inner.counts || {}) as BVCloudBackupCounts,
        schemaVersion: Number(inner.schemaVersion || 1),
        storageMode: 'blog_backups_compat',
      });
    });
  } catch (err) {
    console.warn('[bvCloudBackupService] Unable to read compat backups:', err);
  }

  return results.sort((a, b) => b.createdAt - a.createdAt);
};

/**
 * Downloads and reassembles a specific BV cloud backup snapshot.
 */
export const loadBVCloudBackupPayload = async (
  record: BVCloudBackupRecord,
  onProgress?: (percent: number, label: string) => void
): Promise<BVCloudBackupSnapshotData> => {
  if (!auth.currentUser) {
    throw new Error('Connexion Google Admin requise pour charger cette sauvegarde.');
  }

  const parts: string[] = [];

  if (record.storageMode === 'bv_cloud_backups') {
    for (let i = 0; i < record.chunkCount; i++) {
      onProgress?.(
        Math.round(((i + 1) / record.chunkCount) * 80),
        `Téléchargement du bloc ${i + 1}/${record.chunkCount}…`
      );
      const snap = await getDoc(
        doc(db, 'bv_cloud_backups', record.id, 'chunks', `chunk_${i}`)
      );
      if (!snap.exists()) {
        throw new Error(`Bloc manquant (${i + 1}/${record.chunkCount}) dans la sauvegarde.`);
      }
      const d = snap.data() as { data?: string };
      parts.push(String(d.data || ''));
    }
  } else {
    const metaSnap = await getDoc(doc(db, 'blog_backups', record.id));
    if (!metaSnap.exists()) {
      throw new Error('Sauvegarde introuvable dans le Cloud.');
    }
    const metaInner = (metaSnap.data()?.data || {}) as { chunkPrefix?: string };
    const tsSuffix = record.id.replace(BV_COMPAT_META_PREFIX, '');
    const chunkPrefix = metaInner.chunkPrefix || `${BV_COMPAT_CHUNK_PREFIX}${tsSuffix}_`;

    for (let i = 0; i < record.chunkCount; i++) {
      onProgress?.(
        Math.round(((i + 1) / record.chunkCount) * 80),
        `Téléchargement du bloc ${i + 1}/${record.chunkCount}…`
      );
      const snap = await getDoc(doc(db, 'blog_backups', `${chunkPrefix}${i}`));
      if (!snap.exists()) {
        throw new Error(`Bloc manquant (${i + 1}/${record.chunkCount}) dans la sauvegarde.`);
      }
      const inner = (snap.data()?.data || {}) as { chunk?: string };
      parts.push(String(inner.chunk || ''));
    }
  }

  onProgress?.(90, 'Reconstruction des données…');
  const parsed = JSON.parse(parts.join('')) as BVCloudBackupSnapshotData;
  onProgress?.(100, 'Sauvegarde chargée !');
  return parsed;
};

/**
 * Deletes a manual BV cloud backup and all its chunk documents.
 */
export const deleteBVCloudBackup = async (
  record: BVCloudBackupRecord
): Promise<void> => {
  if (!auth.currentUser) {
    throw new Error('Connexion Google Admin requise pour supprimer une sauvegarde.');
  }

  if (record.storageMode === 'bv_cloud_backups') {
    for (let i = 0; i < record.chunkCount; i++) {
      await deleteDoc(
        doc(db, 'bv_cloud_backups', record.id, 'chunks', `chunk_${i}`)
      ).catch(() => null);
    }
    await deleteDoc(doc(db, 'bv_cloud_backups', record.id));
  } else {
    const tsSuffix = record.id.replace(BV_COMPAT_META_PREFIX, '');
    const chunkPrefix = `${BV_COMPAT_CHUNK_PREFIX}${tsSuffix}_`;
    for (let i = 0; i < record.chunkCount; i++) {
      await deleteDoc(doc(db, 'blog_backups', `${chunkPrefix}${i}`)).catch(() => null);
    }
    await deleteDoc(doc(db, 'blog_backups', record.id));
  }
};

/**
 * Immediately pushes live site settings (Home, Shop, Mail Club, Contact) to Firestore.
 */
export const pushLiveSiteSettingsToCloud = async (params: {
  homeSettings: HomePageSettings;
  shopSettings: ShopStoreSettings;
  mailClubSettings: MailClubPageSettings;
  contactSettings: ContactPageSettings;
}): Promise<{ ok: boolean; errors: string[] }> => {
  const errors: string[] = [];
  if (!auth.currentUser) {
    return {
      ok: false,
      errors: ['Connectez-vous avec votre compte Google Admin pour publier vers le Cloud.'],
    };
  }

  const homeRes = await saveHomeSettingsToCloud(params.homeSettings);
  if (!homeRes.cloudSaved && homeRes.error) {
    errors.push(`Page d’accueil : ${homeRes.error}`);
  }

  try {
    const { data: slimShop } = await deepCompressEmbeddedImages(params.shopSettings, {
      maxDimension: 720,
      quality: 0.72,
    });
    await setDoc(
      doc(db, 'shop_settings', 'default'),
      sanitizeForFirestore({ ...slimShop, updatedAt: Date.now() })
    );
  } catch (err) {
    errors.push(`Paramètres boutique : ${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    const { data: slimMailClub } = await deepCompressEmbeddedImages(params.mailClubSettings, {
      maxDimension: 760,
      quality: 0.72,
    });
    await setDoc(
      doc(db, 'mail_club_settings', 'default'),
      sanitizeForFirestore({ ...slimMailClub, updatedAt: Date.now() })
    );
  } catch (err) {
    errors.push(`Mail Club : ${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    const { data: slimContact } = await deepCompressEmbeddedImages(params.contactSettings, {
      maxDimension: 760,
      quality: 0.72,
    });
    await setDoc(
      doc(db, 'contact_settings', 'default'),
      sanitizeForFirestore({ ...slimContact, updatedAt: Date.now() })
    );
  } catch (err) {
    errors.push(`Page Contact : ${err instanceof Error ? err.message : String(err)}`);
  }

  return { ok: errors.length === 0, errors };
};
