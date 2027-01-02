import { auth } from '../firebase';
import type {
  MailClubDigitalPerk,
  MailClubEdition,
  MailClubEditionPublicView,
  MailClubMemberEditionEntry,
} from '../types';

async function getBearerHeaders(): Promise<Record<string, string>> {
  try {
    const user = auth.currentUser;
    if (!user) return {};
    const token = await user.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export interface PublicMailClubEditionsResponse {
  success: boolean;
  serverTimeMs: number;
  timezone: string;
  currentMonthKey: string;
  nextMonthKey: string;
  nextEdition: MailClubEditionPublicView | null;
  currentEdition: MailClubEditionPublicView | null;
  pastValbrumeEditions: MailClubEditionPublicView[];
  pastGazetteEditions: MailClubEditionPublicView[];
}

export async function fetchPublicMailClubEditions(): Promise<PublicMailClubEditionsResponse | null> {
  try {
    const res = await fetch('/api/mail-club/editions/public');
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success) return null;
    return data as PublicMailClubEditionsResponse;
  } catch {
    return null;
  }
}

export async function fetchAdminMailClubEditions(): Promise<{
  currentMonthKey: string;
  nextMonthKey: string;
  editions: MailClubEditionPublicView[];
}> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/mail-club/editions/admin', { headers });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Impossible de charger les éditions.');
  }
  return {
    currentMonthKey: data.currentMonthKey,
    nextMonthKey: data.nextMonthKey,
    editions: Array.isArray(data.editions) ? data.editions : [],
  };
}

export async function saveAdminMailClubEdition(
  edition: Partial<MailClubEdition> & { monthKey: string; resetSoldCounters?: boolean }
): Promise<MailClubEditionPublicView> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/mail-club/editions/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ edition }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success || !data.edition) {
    throw new Error(data?.error || 'Erreur lors de la sauvegarde de l’édition.');
  }
  return data.edition as MailClubEditionPublicView;
}

export async function deleteAdminMailClubEdition(id: string): Promise<void> {
  const headers = await getBearerHeaders();
  const res = await fetch(`/api/mail-club/editions/admin/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Erreur suppression édition.');
  }
}

export async function fetchAdminDigitalPerks(): Promise<MailClubDigitalPerk[]> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/mail-club/digital-perks/admin', { headers });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Impossible de charger les avantages numériques.');
  }
  return Array.isArray(data.perks) ? data.perks : [];
}

export async function saveAdminDigitalPerk(
  perk: Partial<MailClubDigitalPerk> & { monthKey: string; title: string }
): Promise<MailClubDigitalPerk> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/mail-club/digital-perks/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ perk }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success || !data.perk) {
    throw new Error(data?.error || 'Erreur enregistrement avantage numérique.');
  }
  return data.perk as MailClubDigitalPerk;
}

export async function deleteAdminDigitalPerk(id: string): Promise<void> {
  const headers = await getBearerHeaders();
  const res = await fetch(`/api/mail-club/digital-perks/admin/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Erreur suppression avantage numérique.');
  }
}

export async function uploadAdminDigitalPerkFile(params: {
  perkId: string;
  file: File;
  replaceFileId?: string;
}): Promise<MailClubDigitalPerk> {
  const headers = await getBearerHeaders();
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Impossible de lire ce fichier.'));
    reader.readAsDataURL(params.file);
  });

  const res = await fetch('/api/mail-club/digital-perks/admin/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({
      perkId: params.perkId,
      replaceFileId: params.replaceFileId,
      fileName: params.file.name,
      mimeType: params.file.type || 'application/octet-stream',
      contentBase64: base64,
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success || !data.perk) {
    throw new Error(data?.error || 'Erreur téléversement du fichier.');
  }
  return data.perk as MailClubDigitalPerk;
}

export async function deleteAdminDigitalPerkFile(
  perkId: string,
  fileId: string
): Promise<MailClubDigitalPerk> {
  const headers = await getBearerHeaders();
  const res = await fetch(
    `/api/mail-club/digital-perks/admin/${encodeURIComponent(perkId)}/file/${encodeURIComponent(fileId)}`,
    { method: 'DELETE', headers }
  );
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success || !data.perk) {
    throw new Error(data?.error || 'Erreur suppression du fichier.');
  }
  return data.perk as MailClubDigitalPerk;
}

export async function fetchMyMailClubEditions(
  previewAs?: 'actual' | 'non_subscriber' | 'voyageur' | 'resident'
): Promise<{ hasAccess: boolean; editions: MailClubMemberEditionEntry[] }> {
  const headers = await getBearerHeaders();
  if (!headers.Authorization) return { hasAccess: false, editions: [] };
  const qs = previewAs && previewAs !== 'actual' ? `?previewAs=${encodeURIComponent(previewAs)}` : '';
  const res = await fetch(`/api/mail-club/my-editions${qs}`, { headers });
  if (!res.ok) return { hasAccess: false, editions: [] };
  const data = await res.json().catch(() => null);
  if (!data?.success) return { hasAccess: false, editions: [] };
  return {
    hasAccess: Boolean(data.hasAccess),
    editions: Array.isArray(data.editions) ? data.editions : [],
  };
}

export async function downloadDigitalPerkFile(
  perkId: string,
  fileId: string,
  fileName: string,
  inline = false
): Promise<void> {
  const headers = await getBearerHeaders();
  if (!headers.Authorization) {
    throw new Error('Connexion requise pour accéder à ce fichier.');
  }
  const url = `/api/mail-club/digital-perks/${encodeURIComponent(perkId)}/file/${encodeURIComponent(fileId)}${inline ? '?inline=1' : ''}`;
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.error || 'Accès refusé à ce fichier.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  if (inline) {
    const win = window.open(objectUrl, '_blank', 'noopener,noreferrer');
    if (!win) {
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = fileName;
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    return;
  }
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
}
