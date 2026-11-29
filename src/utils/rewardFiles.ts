import {
  db,
  doc,
  getDoc,
  setDoc,
  OperationType,
  handleFirestoreError,
} from '../firebase';
import { PostResultPage } from '../types';

const CHUNK_SIZE = 500_000; // ~500 KB base64 per Firestore document (< 1 MiB doc limit)

const EXT_TO_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  zip: 'application/zip',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  txt: 'text/plain; charset=utf-8',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export function inferMimeType(fileName?: string, fallback?: string): string {
  const cleanName = (fileName || '').split('?')[0].trim().toLowerCase();
  const ext = cleanName.includes('.') ? cleanName.split('.').pop() || '' : '';
  if (ext && EXT_TO_MIME[ext]) return EXT_TO_MIME[ext];
  if (fallback && fallback !== 'application/octet-stream') return fallback;
  return 'application/octet-stream';
}

export function isSafeHttpOrRelativeUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (trimmed.startsWith('data:')) {
    return !/^data:\s*text\/html/i.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function isUnexpectedHtmlResponse(
  bytes: Uint8Array,
  contentType: string | null,
  fileName?: string
): boolean {
  const lowerExt = (fileName || '').toLowerCase();
  if (lowerExt.endsWith('.html') || lowerExt.endsWith('.htm')) return false;

  if (contentType && contentType.toLowerCase().includes('text/html')) {
    return true;
  }

  const headLen = Math.min(bytes.length, 160);
  if (headLen === 0) return false;
  const headText = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, headLen))
    .trimStart()
    .toLowerCase();

  return (
    headText.startsWith('<!doctype html') ||
    headText.startsWith('<html') ||
    headText.startsWith('<!--')
  );
}

export async function saveRewardFileToFirestore(
  fileName: string,
  mimeType: string,
  base64Data: string,
  sizeBytes: number
): Promise<string> {
  const fileId = `rf_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const cleanBase64 = base64Data.includes('base64,')
    ? base64Data.split('base64,')[1]
    : base64Data;

  const chunks: string[] = [];
  for (let i = 0; i < cleanBase64.length; i += CHUNK_SIZE) {
    chunks.push(cleanBase64.slice(i, i + CHUNK_SIZE));
  }
  if (chunks.length === 0) chunks.push('');

  const createdAt = Date.now();
  const metaPath = `post_reward_files/${fileId}`;

  try {
    if (chunks.length === 1) {
      await setDoc(doc(db, 'post_reward_files', fileId), {
        id: fileId,
        fileName,
        mimeType,
        sizeBytes,
        chunkCount: 1,
        inlineBase64: chunks[0],
        createdAt,
      });
    } else {
      await setDoc(doc(db, 'post_reward_files', fileId), {
        id: fileId,
        fileName,
        mimeType,
        sizeBytes,
        chunkCount: chunks.length,
        createdAt,
      });

      await Promise.all(
        chunks.map((chunkData, index) => {
          const chunkDocId = `${fileId}__c${index}`;
          return setDoc(doc(db, 'post_reward_files', chunkDocId), {
            id: chunkDocId,
            fileId,
            index,
            data: chunkData,
            createdAt,
          });
        })
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, metaPath);
  }

  return fileId;
}

export async function loadRewardFileFromFirestore(
  fileId: string,
  fallbackName?: string,
  fallbackMime?: string
): Promise<{ blob: Blob; fileName: string; mimeType: string }> {
  const path = `post_reward_files/${fileId}`;
  let snap;
  try {
    snap = await getDoc(doc(db, 'post_reward_files', fileId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap || !snap.exists()) {
    throw new Error('Fichier récompense introuvable dans la base.');
  }

  const meta = snap.data() as {
    fileName?: string;
    mimeType?: string;
    chunkCount?: number;
    inlineBase64?: string;
  };

  let fullBase64 = meta.inlineBase64 || '';
  const chunkCount = meta.chunkCount || 1;

  if (!fullBase64 && chunkCount > 0) {
    const chunkPromises = Array.from({ length: chunkCount }, (_, index) =>
      getDoc(doc(db, 'post_reward_files', `${fileId}__c${index}`))
    );
    const chunkSnaps = await Promise.all(chunkPromises);
    fullBase64 = chunkSnaps
      .map((s) => (s.exists() ? String((s.data() as any).data || '') : ''))
      .join('');
  }

  if (!fullBase64) {
    throw new Error('Contenu du fichier vide.');
  }

  const fileName = meta.fileName || fallbackName || 'recompense-mail-club';
  const mimeType = inferMimeType(fileName, meta.mimeType || fallbackMime);
  const bytes = base64ToUint8Array(fullBase64);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  return { blob, fileName, mimeType };
}

export interface ResolvedRewardFile {
  blob?: Blob;
  externalUrl?: string;
  fileName: string;
  mimeType: string;
}

export async function resolveRewardFile(
  resultPage: PostResultPage
): Promise<ResolvedRewardFile> {
  const fileName = resultPage.rewardFileName?.trim() || 'recompense-mail-club';
  const mimeType = inferMimeType(fileName, resultPage.rewardFileMimeType);
  const url = resultPage.rewardFileUrl?.trim() || '';

  // 1. Direct data: URI
  if (url.startsWith('data:')) {
    const match = url.match(/^data:([^;,]*)(?:;base64)?,(.*)$/s);
    if (!match) {
      throw new Error('Format de fichier intégré invalide.');
    }
    const detectedMime = match[1] || mimeType;
    const isBase64 = url.includes(';base64,');
    const bytes = isBase64
      ? base64ToUint8Array(match[2])
      : new TextEncoder().encode(decodeURIComponent(match[2]));
    const resolvedMime = inferMimeType(fileName, detectedMime);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return {
      blob: new Blob([copy.buffer], { type: resolvedMime }),
      fileName,
      mimeType: resolvedMime,
    };
  }

  // 2. Try fetching URL (with strict anti-HTML-corruption validation)
  if (url && isSafeHttpOrRelativeUrl(url)) {
    const isSameOrigin = url.startsWith('/');
    try {
      const res = await fetch(url, {
        credentials: isSameOrigin ? 'include' : 'omit',
      });
      if (res.ok) {
        const contentType = res.headers.get('content-type');
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        if (!isUnexpectedHtmlResponse(bytes, contentType, fileName)) {
          const resolvedMime = inferMimeType(fileName, contentType || mimeType);
          return {
            blob: new Blob([buf], { type: resolvedMime }),
            fileName,
            mimeType: resolvedMime,
          };
        }
        console.warn('[RewardFile] Réponse HTML détectée à la place du fichier, bascule sur la copie sécurisée.');
      }
    } catch (err) {
      // If external URL failed due to CORS and no Firestore backup exists, return externalUrl
      if (!isSameOrigin && !resultPage.rewardFileId) {
        return { externalUrl: url, fileName, mimeType };
      }
    }
  }

  // 3. Fallback (or primary across containers/domains): Firestore post_reward_files
  if (resultPage.rewardFileId) {
    const loaded = await loadRewardFileFromFirestore(
      resultPage.rewardFileId,
      fileName,
      mimeType
    );
    return loaded;
  }

  if (url && !url.startsWith('/') && isSafeHttpOrRelativeUrl(url)) {
    return { externalUrl: url, fileName, mimeType };
  }

  throw new Error(
    'Ce fichier n’est pas encore synchronisé sur ce serveur. Ouvrez l’éditeur depuis votre espace admin pour le ré-enregistrer.'
  );
}

export function triggerBlobDownload(blob: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15_000);
}
