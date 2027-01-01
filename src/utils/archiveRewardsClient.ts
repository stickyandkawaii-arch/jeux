import { auth } from '../firebase';
import { MemberArchiveReward } from '../types';

export const MOULIN_REWARD_ID = 'valbrume-moulin-plans-2027-02';

export async function getFirebaseBearerToken(): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
}

export async function getAuthHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const token = await getFirebaseBearerToken();
  const headers: Record<string, string> = { ...extra };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchMyArchiveRewards(
  previewMode: string = 'actual'
): Promise<MemberArchiveReward[]> {
  const headers = await getAuthHeaders();
  if (!headers.Authorization) return [];
  const query =
    previewMode && previewMode !== 'actual'
      ? `?previewAs=${encodeURIComponent(previewMode)}`
      : '';
  const res = await fetch(`/api/archives/my-collection${query}`, {
    headers,
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const data = await res.json().catch(() => null);
  return Array.isArray(data?.rewards) ? data.rewards : [];
}

export async function fetchProtectedArchiveBlob(
  rewardId: string,
  format: 'png' | 'pdf'
): Promise<Blob> {
  const headers = await getAuthHeaders();
  if (!headers.Authorization) {
    throw new Error('Connexion requise pour accéder à ce document d’archive.');
  }
  const res = await fetch(
    `/api/archives/${encodeURIComponent(rewardId)}/file/${format}`,
    { headers, cache: 'no-store' }
  );
  if (res.status === 401) {
    throw new Error('Session expirée : reconnecte-toi pour consulter ce document.');
  }
  if (res.status === 403) {
    throw new Error('Ce document est réservé aux membres ayant résolu cette enquête.');
  }
  if (res.status === 404) {
    throw new Error('Ce fichier d’archive n’a pas encore été déposé par la mairie.');
  }
  if (!res.ok) {
    throw new Error('Impossible de charger ce document pour le moment.');
  }
  return await res.blob();
}

export async function uploadProtectedArchiveFile(
  rewardId: string,
  format: 'png' | 'pdf',
  file: File
): Promise<{ hasPng: boolean; hasPdf: boolean }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Impossible de lire ce fichier.'));
    reader.readAsDataURL(file);
  });

  const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
  const res = await fetch(
    `/api/archives/${encodeURIComponent(rewardId)}/upload/${format}`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ fileName: file.name, dataUrl }),
    }
  );
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Échec du dépôt sécurisé du fichier.');
  }
  return {
    hasPng: Boolean(data.hasPng),
    hasPdf: Boolean(data.hasPdf),
  };
}
