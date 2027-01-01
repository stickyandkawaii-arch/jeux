import {
  PassportStampDefinition,
  PassportStampViewItem,
} from '../types';
import { getAuthHeaders } from './archiveRewardsClient';

export type AccountPreviewMode = 'actual' | 'non_subscriber' | 'voyageur' | 'resident';

export interface MyStampBookletResponse {
  hasAccess: boolean;
  isAdmin: boolean;
  isResident: boolean;
  isVoyageur: boolean;
  stamps: PassportStampViewItem[];
  reason?: string;
}

export interface AdminPassportActivityOption {
  id: string;
  title: string;
  monthLabel?: string;
  shortCode?: string;
  interactionType?: string;
  accessType?: string;
  accessTier?: string;
  isDraft?: boolean;
}

export interface AdminPassportStampsResponse {
  stamps: (PassportStampDefinition & { activityIsDraft?: boolean })[];
  activities: AdminPassportActivityOption[];
}

export async function fetchMyStampBooklet(
  previewMode: AccountPreviewMode = 'actual'
): Promise<MyStampBookletResponse> {
  const headers = await getAuthHeaders();
  if (!headers.Authorization) {
    return {
      hasAccess: false,
      isAdmin: false,
      isResident: false,
      isVoyageur: false,
      stamps: [],
      reason: 'unauthenticated',
    };
  }
  const query =
    previewMode && previewMode !== 'actual'
      ? `?previewAs=${encodeURIComponent(previewMode)}`
      : '';
  const res = await fetch(`/api/passport-stamps/my-booklet${query}`, {
    headers,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.hasAccess) {
    return {
      hasAccess: false,
      isAdmin: Boolean(data?.isAdmin),
      isResident: false,
      isVoyageur: false,
      stamps: [],
      reason: data?.reason || (res.status === 403 ? 'not_mail_club_subscriber' : 'error'),
    };
  }
  return {
    hasAccess: true,
    isAdmin: Boolean(data.isAdmin),
    isResident: Boolean(data.isResident),
    isVoyageur: Boolean(data.isVoyageur),
    stamps: Array.isArray(data.stamps) ? data.stamps : [],
  };
}

export async function fetchAdminPassportStamps(): Promise<AdminPassportStampsResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/passport-stamps/admin', {
    headers,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Impossible de charger la liste des tampons.');
  }
  return {
    stamps: Array.isArray(data.stamps) ? data.stamps : [],
    activities: Array.isArray(data.activities) ? data.activities : [],
  };
}

export async function saveAdminPassportStamp(
  stamp: Partial<PassportStampDefinition>
): Promise<(PassportStampDefinition & { activityIsDraft?: boolean })[]> {
  const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
  const res = await fetch('/api/passport-stamps/admin', {
    method: 'POST',
    headers,
    body: JSON.stringify({ stamp }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Impossible d’enregistrer ce tampon.');
  }
  return Array.isArray(data.stamps) ? data.stamps : [];
}

export async function deleteAdminPassportStamp(
  stampId: string
): Promise<(PassportStampDefinition & { activityIsDraft?: boolean })[]> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/passport-stamps/admin/${encodeURIComponent(stampId)}`, {
    method: 'DELETE',
    headers,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Impossible de supprimer ce tampon.');
  }
  return Array.isArray(data.stamps) ? data.stamps : [];
}
