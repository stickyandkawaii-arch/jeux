import {
  auth,
  db,
  doc,
  getDoc,
  setDoc,
  deserializeFromFirestore,
} from '../firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import { DEFAULT_VALBRUME_MAP } from '../data/defaultValbrumeMap';
import type {
  ValbrumeMapAdminPayload,
  ValbrumeMapData,
  ValbrumePoint,
  ValbrumeStreet,
} from '../types/valbrumeMap';
import {
  isSafeImageUrl,
  sanitizeValbrumeMapData,
  stripHiddenValbrumeEntities,
} from './valbrumeMapGeometry';
import { isAdminEmail } from './categoriesAndUrls';
import { buildSvgRoutePath, type ValbrumeRouteResult } from './valbrumeRouting';

const COLLECTION = 'valbrume_map';
const LOCAL_CACHE_KEY = 'sk_valbrume_map_live_cache_v4';
const FIRESTORE_DB_ID =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId || '(default)';

export interface ValbrumeSyncResult extends ValbrumeMapAdminPayload {
  cloudSynced: boolean;
  cloudWarning?: string;
}

async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Connexion administrateur Google requise.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

function formatFirestorePermissionError(err: unknown): string {
  const user = auth.currentUser;
  const rawMsg = err instanceof Error ? err.message : String(err || '');
  const lower = rawMsg.toLowerCase();

  if (!user) {
    return 'Session Google Admin non active : clique sur « Connecter Google Admin » ci-dessus pour enregistrer sur le site (le mot de passe seul ne connecte pas Firebase).';
  }

  const email = (user.email || '').trim();
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    if (!isAdminEmail(email)) {
      return `Compte Google connecté (${email || 'inconnu'}) non autorisé pour Firestore. Connecte-toi avec stickyandkawaii@gmail.com ou gruyere59@gmail.com.`;
    }
    return `Accès refusé par Firestore (compte ${email}). Vérifie dans la console Firebase que tes règles sont bien publiées sur la base « ${FIRESTORE_DB_ID} » (et non sur « (default) »).`;
  }

  return rawMsg || 'Erreur lors de la synchronisation Firestore.';
}

function readLocalCache(): ValbrumeMapData | null {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return null;
    return sanitizeValbrumeMapData(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeLocalCache(map: ValbrumeMapData): void {
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

function pickNewestMap(...candidates: Array<ValbrumeMapData | null | undefined>): ValbrumeMapData | null {
  let best: ValbrumeMapData | null = null;
  for (const c of candidates) {
    if (!c) continue;
    if (!best || (c.updatedAt || 0) > (best.updatedAt || 0)) {
      best = c;
    }
  }
  return best;
}

export async function fetchPublicValbrumeMap(): Promise<ValbrumeMapData> {
  const bundledPublic = stripHiddenValbrumeEntities(sanitizeValbrumeMapData(DEFAULT_VALBRUME_MAP));

  // 1. Try Firestore live document (global cloud source of truth across deployments)
  let firestoreMap: ValbrumeMapData | null = null;
  try {
    const snap = await getDoc(doc(db, COLLECTION, 'live'));
    if (snap.exists()) {
      const data = deserializeFromFirestore(snap.data()) as { payload?: unknown; updatedAt?: number };
      if (data?.payload) {
        firestoreMap = stripHiddenValbrumeEntities(sanitizeValbrumeMapData(data.payload));
      }
    }
  } catch {
    // Fall back to server API or bundled snapshot silently
  }

  // 2. Also query Express API (serves shared_valbrume_map.json in Node/dev environments)
  let serverMap: ValbrumeMapData | null = null;
  try {
    const res = await fetch('/api/valbrume-map', { cache: 'no-store' });
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const json = (await res.json()) as { success?: boolean; map?: unknown };
        if (json?.success && json.map) {
          serverMap = stripHiddenValbrumeEntities(sanitizeValbrumeMapData(json.map));
        }
      }
    }
  } catch {
    // ignore network errors (e.g. static Cloudflare hosting without /api/valbrume-map)
  }

  // Always pick the newest timestamp among Firestore, local Express server, and the bundled saved baseline
  const cached = readLocalCache();
  const chosen =
    pickNewestMap(
      firestoreMap,
      serverMap,
      bundledPublic,
      cached && cached.updatedAt >= bundledPublic.updatedAt ? cached : null
    ) || bundledPublic;

  writeLocalCache(chosen);
  return chosen;
}

export async function fetchAdminValbrumeMap(): Promise<ValbrumeMapAdminPayload> {
  const bundledBaseline = sanitizeValbrumeMapData(DEFAULT_VALBRUME_MAP);

  let serverPayload: ValbrumeMapAdminPayload | null = null;
  try {
    const headers = await getAdminAuthHeaders();
    const res = await fetch('/api/valbrume-map/admin', { headers, cache: 'no-store' });
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const json = (await res.json()) as {
          success?: boolean;
          live?: unknown;
          draft?: unknown;
          hasUnpublishedChanges?: boolean;
        };
        if (json?.success && json.live) {
          serverPayload = {
            live: sanitizeValbrumeMapData(json.live),
            draft: sanitizeValbrumeMapData(json.draft || json.live),
            hasUnpublishedChanges: Boolean(json.hasUnpublishedChanges),
          };
        }
      }
    }
  } catch {
    // continue to Firestore fallback
  }

  let fsDraft: ValbrumeMapData | null = null;
  let fsLive: ValbrumeMapData | null = null;
  let fsHasUnpublished = false;
  try {
    const [draftSnap, liveSnap] = await Promise.all([
      getDoc(doc(db, COLLECTION, 'draft')),
      getDoc(doc(db, COLLECTION, 'live')),
    ]);
    if (draftSnap.exists()) {
      const d = deserializeFromFirestore(draftSnap.data()) as {
        payload?: unknown;
        hasUnpublishedChanges?: boolean;
      };
      if (d?.payload) {
        fsDraft = sanitizeValbrumeMapData(d.payload);
        fsHasUnpublished = Boolean(d.hasUnpublishedChanges);
      }
    }
    if (liveSnap.exists()) {
      const l = deserializeFromFirestore(liveSnap.data()) as { payload?: unknown };
      if (l?.payload) {
        fsLive = sanitizeValbrumeMapData(l.payload);
      }
    }
  } catch {
    // ignore if rules not yet deployed or not signed in to Firebase Auth
  }

  // Pick the newest live & draft across Express server, Firestore, and bundled saved snapshot
  const live = pickNewestMap(serverPayload?.live, fsLive, bundledBaseline) || bundledBaseline;
  const draft = pickNewestMap(serverPayload?.draft, fsDraft, live) || structuredClone(live);

  let hasUnpublishedChanges = false;
  if (fsDraft && draft.updatedAt === fsDraft.updatedAt && fsHasUnpublished) {
    hasUnpublishedChanges = true;
  } else if (
    serverPayload &&
    draft.updatedAt === serverPayload.draft.updatedAt &&
    serverPayload.hasUnpublishedChanges
  ) {
    hasUnpublishedChanges = true;
  }

  // If the admin is signed in to Google Auth and our local/bundled snapshot is newer than Firestore,
  // automatically seed Firestore in the background so the live site stays 100% synchronized.
  const currentEmail = auth.currentUser?.email;
  if (
    currentEmail &&
    isAdminEmail(currentEmail) &&
    (!fsLive || live.updatedAt > fsLive.updatedAt || !fsDraft || draft.updatedAt > fsDraft.updatedAt)
  ) {
    const publicLive = stripHiddenValbrumeEntities(live);
    const pubAt = live.publishedAt && live.publishedAt > 0 ? live.publishedAt : live.updatedAt;
    void Promise.all([
      setDoc(doc(db, COLLECTION, 'live'), {
        id: 'live',
        schemaVersion: publicLive.schemaVersion,
        updatedAt: live.updatedAt,
        publishedAt: pubAt,
        payload: publicLive,
      }),
      setDoc(doc(db, COLLECTION, 'draft'), {
        id: 'draft',
        schemaVersion: draft.schemaVersion,
        updatedAt: draft.updatedAt,
        publishedAt: pubAt,
        hasUnpublishedChanges,
        payload: draft,
      }),
    ]).catch(() => {
      // Non-blocking background seed
    });
  }

  return {
    live,
    draft,
    hasUnpublishedChanges,
  };
}

export async function saveValbrumeDraft(draftMap: ValbrumeMapData): Promise<ValbrumeSyncResult> {
  const sanitized = sanitizeValbrumeMapData({ ...draftMap, updatedAt: Date.now() });
  let serverResult: ValbrumeMapAdminPayload | null = null;

  try {
    const headers = await getAdminAuthHeaders();
    const res = await fetch('/api/valbrume-map/draft', {
      method: 'POST',
      headers,
      body: JSON.stringify({ map: sanitized }),
    });
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const json = (await res.json()) as {
          success?: boolean;
          live?: unknown;
          draft?: unknown;
          hasUnpublishedChanges?: boolean;
        };
        if (json?.success && json.draft) {
          serverResult = {
            live: sanitizeValbrumeMapData(json.live || DEFAULT_VALBRUME_MAP),
            draft: sanitizeValbrumeMapData(json.draft),
            hasUnpublishedChanges: Boolean(json.hasUnpublishedChanges),
          };
        }
      }
    }
  } catch {
    // continue to Firestore sync
  }

  let cloudSynced = false;
  let cloudWarning: string | undefined;
  try {
    if (!auth.currentUser) {
      throw new Error('auth/not-signed-in');
    }
    await setDoc(doc(db, COLLECTION, 'draft'), {
      id: 'draft',
      schemaVersion: sanitized.schemaVersion,
      updatedAt: sanitized.updatedAt,
      hasUnpublishedChanges: true,
      payload: sanitized,
    });
    cloudSynced = true;
  } catch (err) {
    cloudWarning = formatFirestorePermissionError(err);
    if (!serverResult) {
      throw new Error(cloudWarning);
    }
  }

  return {
    ...(serverResult || {
      live: sanitized,
      draft: sanitized,
      hasUnpublishedChanges: true,
    }),
    cloudSynced,
    ...(cloudWarning ? { cloudWarning } : {}),
  };
}

export async function publishValbrumeMap(mapToPublish: ValbrumeMapData): Promise<ValbrumeSyncResult> {
  const now = Date.now();
  const fullSanitized = sanitizeValbrumeMapData({
    ...mapToPublish,
    updatedAt: now,
    publishedAt: now,
  });
  const publicSanitized = stripHiddenValbrumeEntities(fullSanitized);

  let serverResult: ValbrumeMapAdminPayload | null = null;
  try {
    const headers = await getAdminAuthHeaders();
    const res = await fetch('/api/valbrume-map/publish', {
      method: 'POST',
      headers,
      body: JSON.stringify({ map: fullSanitized }),
    });
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const json = (await res.json()) as {
          success?: boolean;
          live?: unknown;
          draft?: unknown;
          hasUnpublishedChanges?: boolean;
        };
        if (json?.success && json.live) {
          serverResult = {
            live: sanitizeValbrumeMapData(json.live),
            draft: sanitizeValbrumeMapData(json.draft || json.live),
            hasUnpublishedChanges: false,
          };
        }
      }
    }
  } catch {
    // continue to Firestore sync
  }

  let cloudSynced = false;
  let cloudWarning: string | undefined;
  try {
    if (!auth.currentUser) {
      throw new Error('auth/not-signed-in');
    }
    // Public doc strictly receives stripped public data (no hidden/provisional places leaked to Firestore public read)
    await Promise.all([
      setDoc(doc(db, COLLECTION, 'live'), {
        id: 'live',
        schemaVersion: publicSanitized.schemaVersion,
        updatedAt: now,
        publishedAt: now,
        payload: publicSanitized,
      }),
      setDoc(doc(db, COLLECTION, 'draft'), {
        id: 'draft',
        schemaVersion: fullSanitized.schemaVersion,
        updatedAt: now,
        publishedAt: now,
        hasUnpublishedChanges: false,
        payload: fullSanitized,
      }),
    ]);
    cloudSynced = true;
  } catch (err) {
    cloudWarning = formatFirestorePermissionError(err);
    if (!serverResult) {
      throw new Error(cloudWarning);
    }
  }

  writeLocalCache(publicSanitized);

  return {
    ...(serverResult || {
      live: fullSanitized,
      draft: fullSanitized,
      hasUnpublishedChanges: false,
    }),
    cloudSynced,
    ...(cloudWarning ? { cloudWarning } : {}),
  };
}

export async function revertValbrumeDraft(): Promise<ValbrumeMapAdminPayload> {
  let live: ValbrumeMapData | null = null;
  let draft: ValbrumeMapData | null = null;

  try {
    const headers = await getAdminAuthHeaders();
    const res = await fetch('/api/valbrume-map/revert-draft', {
      method: 'POST',
      headers,
    });
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const json = (await res.json()) as {
          live?: unknown;
          draft?: unknown;
        };
        if (json.live) {
          live = sanitizeValbrumeMapData(json.live);
          draft = sanitizeValbrumeMapData(json.draft || json.live);
        }
      }
    }
  } catch {
    // Fall back to Firestore live document (production / Cloudflare)
  }

  if (!live) {
    try {
      const liveSnap = await getDoc(doc(db, COLLECTION, 'live'));
      if (liveSnap.exists()) {
        const l = deserializeFromFirestore(liveSnap.data()) as { payload?: unknown };
        if (l?.payload) {
          live = sanitizeValbrumeMapData(l.payload);
        }
      }
    } catch {
      // fallback below
    }
  }

  const finalLive = live || sanitizeValbrumeMapData(DEFAULT_VALBRUME_MAP);
  const finalDraft = draft || structuredClone(finalLive);

  try {
    if (auth.currentUser) {
      await setDoc(doc(db, COLLECTION, 'draft'), {
        id: 'draft',
        schemaVersion: finalDraft.schemaVersion,
        updatedAt: finalDraft.updatedAt,
        hasUnpublishedChanges: false,
        payload: finalDraft,
      });
    }
  } catch {
    // ignore secondary Firestore error
  }

  return {
    live: finalLive,
    draft: finalDraft,
    hasUnpublishedChanges: false,
  };
}

export function exportValbrumeMapJson(mapData: ValbrumeMapData): void {
  const sanitized = sanitizeValbrumeMapData(mapData);
  const blob = new Blob([JSON.stringify(sanitized, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `plan-valbrume-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedValbrumeJson(rawText: string): ValbrumeMapData {
  const parsed = JSON.parse(rawText) as unknown;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Le fichier JSON ne contient pas un objet de plan valide.');
  }
  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.buildings) && !Array.isArray(obj.streets) && !Array.isArray(obj.zones)) {
    throw new Error('Format JSON non reconnu : bâtiments, rues ou zones manquants.');
  }
  return sanitizeValbrumeMapData(parsed);
}

function sanitizeFilenameSlug(input: string): string {
  return (
    input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'plan-de-valbrume'
  );
}

async function inlineSvgExternalImages(svgClone: SVGSVGElement): Promise<void> {
  const imageEls = Array.from(svgClone.querySelectorAll('image'));
  await Promise.all(
    imageEls.map(async (imgEl) => {
      const href = imgEl.getAttribute('href') || imgEl.getAttribute('xlink:href') || '';
      if (!href || href.startsWith('data:')) return;
      try {
        const res = await fetch(href);
        if (!res.ok) return;
        const blob = await res.blob();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('read error'));
          reader.readAsDataURL(blob);
        });
        if (dataUrl) {
          imgEl.setAttribute('href', dataUrl);
          imgEl.removeAttribute('xlink:href');
        }
      } catch {
        // Keep original href if image cannot be fetched
      }
    })
  );
}

function namespaceSvgIds(svgEl: SVGSVGElement, prefix: string): void {
  const idMap = new Map<string, string>();
  svgEl.querySelectorAll('[id]').forEach((el) => {
    const oldId = el.getAttribute('id');
    if (oldId) {
      const nextId = `${prefix}${oldId}`;
      idMap.set(oldId, nextId);
      el.setAttribute('id', nextId);
    }
  });
  if (idMap.size === 0) return;

  const replaceUrlRefs = (val: string): string =>
    val.replace(/url\(#([^)]+)\)/g, (_m, id: string) => {
      const mapped = idMap.get(id);
      return mapped ? `url(#${mapped})` : `url(#${id})`;
    });

  const attrsToScan = ['clip-path', 'fill', 'stroke', 'filter', 'mask', 'style'];
  svgEl.querySelectorAll('*').forEach((el) => {
    for (const attr of attrsToScan) {
      const v = el.getAttribute(attr);
      if (v && v.includes('url(#')) {
        el.setAttribute(attr, replaceUrlRefs(v));
      }
    }
    const href = el.getAttribute('href');
    if (href && href.startsWith('#')) {
      const mapped = idMap.get(href.slice(1));
      if (mapped) {
        el.setAttribute('href', `#${mapped}`);
        el.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', `#${mapped}`);
      }
    }
    const xhref = el.getAttribute('xlink:href');
    if (xhref && xhref.startsWith('#')) {
      const mapped = idMap.get(xhref.slice(1));
      if (mapped) {
        el.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', `#${mapped}`);
      }
    }
  });
}

function prepareCleanPrintableSvgClone(
  svgElement: SVGSVGElement,
  options?: { includeRouteOverlay?: boolean }
): SVGSVGElement {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  const selector = options?.includeRouteOverlay
    ? '[data-print-exclude="true"]:not([data-route-overlay="true"])'
    : '[data-print-exclude="true"]';
  clone.querySelectorAll(selector).forEach((el) => el.remove());
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  clone.removeAttribute('class');
  clone.removeAttribute('style');

  // Mirror href to xlink:href on <textPath> so standalone SVG images render curved street names across all browsers
  clone.querySelectorAll('textPath').forEach((tp) => {
    const href = tp.getAttribute('href');
    if (href && !tp.getAttribute('xlink:href')) {
      tp.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', href);
    }
  });

  const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  styleEl.textContent = `
    text { font-family: 'Plus Jakarta Sans', 'Jost', 'Helvetica Neue', Arial, sans-serif; }
    .valbrume-serif { font-family: 'Fraunces', Georgia, 'Times New Roman', serif; }
  `;
  clone.insertBefore(styleEl, clone.firstChild);
  return clone;
}

/**
 * Exports a crisp 300-DPI ISO A5 landscape PDF file (210mm x 148mm)
 * directly from the rendered vector SVG (without interactive buttons or editor handles).
 */
export async function downloadPrintableA5Pdf(
  svgElement: SVGSVGElement,
  title = 'plan-de-valbrume'
): Promise<void> {
  const { jsPDF } = await import('jspdf');

  const clone = prepareCleanPrintableSvgClone(svgElement);
  await inlineSvgExternalImages(clone);

  // 300 DPI pixel canvas matching ISO A5 landscape (210mm x 148.5mm)
  const vb = svgElement.viewBox?.baseVal;
  const srcW = vb && vb.width > 0 ? vb.width : 1200;
  const srcH = vb && vb.height > 0 ? vb.height : 848;
  const targetW = 2480;
  const targetH = Math.round((targetW * srcH) / srcW);

  clone.setAttribute('width', String(targetW));
  clone.setAttribute('height', String(targetH));

  const serializer = new XMLSerializer();
  const svgString = `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(clone)}`;
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Impossible de générer le rendu du plan en PDF.'));
      image.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Contexte graphique indisponible pour l’export PDF.');
    }

    ctx.fillStyle = '#F6F1E5';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const pngDataUrl = canvas.toDataURL('image/png');

    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a5',
      compress: true,
    });

    const pageW = pdf.internal.pageSize.getWidth(); // 210mm
    const pageH = pdf.internal.pageSize.getHeight(); // 148mm

    pdf.setFillColor(246, 241, 229);
    pdf.rect(0, 0, pageW, pageH, 'F');

    const marginSideMm = 2;
    const marginTopMm = 2;
    const footerBandMm = 6;
    const availW = pageW - marginSideMm * 2;
    const availH = pageH - marginTopMm - footerBandMm;
    const aspect = targetW / targetH;
    let drawW = availW;
    let drawH = drawW / aspect;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * aspect;
    }
    const offsetX = (pageW - drawW) / 2;
    const offsetY = marginTopMm + (availH - drawH) / 2;

    pdf.addImage(pngDataUrl, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');

    // Bottom copyright footer (outside map frame)
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(111, 98, 85);
    pdf.text('© Sticky & Kawaii — Tous droits réservés', pageW / 2, pageH - 2.4, {
      align: 'center',
    });

    pdf.setProperties({
      title: `Plan de Valbrume — Format A5`,
      subject: 'Plan touristique et communal de Valbrume',
      creator: 'Sticky & Kawaii — Plan municipal de Valbrume',
    });

    const safeName = sanitizeFilenameSlug(title);
    pdf.save(`${safeName}-A5.pdf`);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

/**
 * Exports a crisp 300-DPI ISO A5 landscape PNG file (2480 x 1748 px)
 * directly from the rendered vector SVG (preserving exact visible map elements).
 */
export async function downloadPrintableA5Png(
  svgElement: SVGSVGElement,
  title = 'plan-de-valbrume'
): Promise<void> {
  const clone = prepareCleanPrintableSvgClone(svgElement);
  namespaceSvgIds(clone, 'vmap-png-');
  await inlineSvgExternalImages(clone);

  const vb = svgElement.viewBox?.baseVal;
  const srcW = vb && vb.width > 0 ? vb.width : 1200;
  const srcH = vb && vb.height > 0 ? vb.height : 848;

  // 300 DPI pixel canvas matching ISO A5 landscape (210mm x 148mm)
  const PAGE_W = 2480;
  const PAGE_H = 1748;
  const MM = PAGE_W / 210;
  const marginSide = Math.round(2 * MM);
  const marginTop = Math.round(2 * MM);
  const footerBand = Math.round(6 * MM);
  const availW = PAGE_W - marginSide * 2;
  const availH = PAGE_H - marginTop - footerBand;

  const renderW = PAGE_W;
  const renderH = Math.round((renderW * srcH) / srcW);
  clone.setAttribute('width', String(renderW));
  clone.setAttribute('height', String(renderH));

  const serializer = new XMLSerializer();
  const svgString = `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(clone)}`;
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Impossible de générer le rendu PNG du plan.'));
      image.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Contexte graphique indisponible pour l’export PNG.');
    }

    ctx.fillStyle = '#F6F1E5';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    const aspect = srcW / srcH;
    let drawW = availW;
    let drawH = drawW / aspect;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * aspect;
    }
    const offsetX = Math.round((PAGE_W - drawW) / 2);
    const offsetY = Math.round(marginTop + (availH - drawH) / 2);

    ctx.drawImage(img, offsetX, offsetY, Math.round(drawW), Math.round(drawH));

    // Bottom copyright footer (outside map frame)
    ctx.fillStyle = '#6F6255';
    ctx.font = `500 ${Math.round(2.45 * MM)}px 'Plus Jakarta Sans', 'Jost', 'Helvetica Neue', Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '© Sticky & Kawaii — Tous droits réservés',
      PAGE_W / 2,
      PAGE_H - Math.round(2.9 * MM)
    );

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('Échec de la création du fichier PNG.'));
        },
        'image/png',
        1
      );
    });

    const safeName = sanitizeFilenameSlug(title);
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `${safeName}-A5.png`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      if (link.parentNode) link.parentNode.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
    }, 2000);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

/**
 * Prints the clean ISO A5 landscape vector map directly via the main window
 * using an isolated @media print container with uniquely namespaced SVG IDs.
 */
export function printValbrumeA5Sheet(
  svgElement: SVGSVGElement,
  documentTitle = 'Plan de Valbrume — Format A5'
): void {
  const existingRoot = document.getElementById('valbrume-print-root');
  if (existingRoot) existingRoot.remove();
  const existingStyle = document.getElementById('valbrume-print-style');
  if (existingStyle) existingStyle.remove();

  const clone = prepareCleanPrintableSvgClone(svgElement);
  namespaceSvgIds(clone, 'vprint-');
  clone.setAttribute('width', '100%');
  clone.setAttribute('height', '100%');
  clone.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  clone.setAttribute(
    'style',
    'flex: 1 1 auto; min-height: 0; width: 100%; max-width: 202mm; max-height: 134mm; display: block;'
  );

  const printStyle = document.createElement('style');
  printStyle.id = 'valbrume-print-style';
  printStyle.textContent = `
    @page {
      size: A5 landscape;
      margin: 4mm;
    }
    #valbrume-print-root {
      display: none;
    }
    @media print {
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        height: 100% !important;
        background: #F6F1E5 !important;
        overflow: hidden !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      body > *:not(#valbrume-print-root) {
        display: none !important;
      }
      #valbrume-print-root {
        display: flex !important;
        flex-direction: column !important;
        position: fixed !important;
        inset: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        padding: 1mm 2mm 1.5mm !important;
        box-sizing: border-box !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 1.5mm !important;
        background: #F6F1E5 !important;
        z-index: 2147483647 !important;
      }
      #valbrume-print-root .valbrume-print-footer {
        flex-shrink: 0 !important;
        font-family: 'Plus Jakarta Sans', 'Jost', 'Helvetica Neue', Arial, sans-serif !important;
        font-size: 7.5pt !important;
        letter-spacing: 0.05em !important;
        color: #6F6255 !important;
        text-align: center !important;
        line-height: 1.2 !important;
      }
    }
  `;

  const printRoot = document.createElement('div');
  printRoot.id = 'valbrume-print-root';
  printRoot.setAttribute('aria-hidden', 'true');
  printRoot.appendChild(clone);

  const footerEl = document.createElement('div');
  footerEl.className = 'valbrume-print-footer';
  footerEl.textContent = '© Sticky & Kawaii — Tous droits réservés';
  printRoot.appendChild(footerEl);

  const previousTitle = document.title;
  document.title = documentTitle.replace(/[<>&"]/g, '');
  document.head.appendChild(printStyle);
  document.body.appendChild(printRoot);

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    window.removeEventListener('afterprint', cleanup);
    document.title = previousTitle;
    if (printRoot.parentNode) printRoot.parentNode.removeChild(printRoot);
    if (printStyle.parentNode) printStyle.parentNode.removeChild(printStyle);
  };

  window.addEventListener('afterprint', cleanup);
  window.print();
  // Safety cleanup for browsers where afterprint does not fire
  window.setTimeout(cleanup, 60_000);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];

  const ellipsize = (str: string): string => {
    let out = str;
    if (ctx.measureText(out).width > maxWidth) {
      while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
        out = out.slice(0, -1).trimEnd();
      }
      return `${out}…`;
    }
    return out;
  };

  if (maxLines <= 1) {
    return [ellipsize(words.join(' '))];
  }

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        current = words.slice(i).join(' ');
        break;
      }
      current = words[i];
    }
  }
  lines.push(current);

  // Ellipsize last line if still wider than maxWidth
  const lastIdx = lines.length - 1;
  lines[lastIdx] = ellipsize(lines[lastIdx]);
  return lines;
}

/**
 * Generates and downloads a 300-DPI ISO A5 landscape PNG (2480 × 1748 px)
 * containing the clean vector Valbrume map with the traced route & A/B markers,
 * distance/duration summary, step-by-step street list, and site copyright.
 */
export async function downloadValbrumeItineraryPng(
  svgElement: SVGSVGElement,
  route: ValbrumeRouteResult,
  mapTitle = 'Valbrume'
): Promise<void> {
  // Exact ISO A5 landscape at 300 DPI (210mm × 148mm)
  const CANVAS_W = 2480;
  const CANVAS_H = 1748;
  const PAD = 56;
  const FOOTER_H = 54;
  const GAP = 42;
  const SIDEBAR_W = 680;

  const mapAreaX = PAD;
  const mapAreaY = PAD;
  const mapAreaW = CANVAS_W - PAD * 2 - GAP - SIDEBAR_W;
  const mapAreaH = CANVAS_H - PAD - FOOTER_H;

  const sideX = mapAreaX + mapAreaW + GAP;
  const sideY = PAD;
  const sideW = SIDEBAR_W;
  const sideH = mapAreaH;

  const cleanTitle = (mapTitle || 'Valbrume').trim();
  const formattedDistance =
    route.distanceMeters >= 1000
      ? `${(route.distanceMeters / 1000).toFixed(2).replace('.', ',')} km`
      : `${route.distanceMeters} m`;
  const formattedDuration = `~${route.walkingMinutes} min`;

  // Prepare clean SVG clone keeping the route overlay and A/B markers
  const clone = prepareCleanPrintableSvgClone(svgElement, { includeRouteOverlay: true });
  namespaceSvgIds(clone, 'vroute-png-');
  await inlineSvgExternalImages(clone);

  const vb = svgElement.viewBox?.baseVal;
  const srcW = vb && vb.width > 0 ? vb.width : 1200;
  const srcH = vb && vb.height > 0 ? vb.height : 848;
  const mapRenderW = 1920;
  const mapRenderH = Math.round((mapRenderW * srcH) / srcW);

  clone.setAttribute('width', String(mapRenderW));
  clone.setAttribute('height', String(mapRenderH));

  const serializer = new XMLSerializer();
  const svgString = `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(clone)}`;
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Impossible de générer le rendu PNG du plan.'));
      image.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Contexte graphique indisponible pour la génération PNG.');
    }

    const FONT = "'Plus Jakarta Sans', 'Jost', 'Helvetica Neue', Arial, sans-serif";

    // Page background (warm Valbrume cream)
    ctx.fillStyle = '#F6F1E5';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle outer hairline border
    ctx.strokeStyle = 'rgba(201, 154, 59, 0.45)';
    ctx.lineWidth = 3;
    drawRoundedRectPath(ctx, 20, 20, CANVAS_W - 40, CANVAS_H - 40, 24);
    ctx.stroke();

    // Left panel: Map frame
    drawRoundedRectPath(ctx, mapAreaX, mapAreaY, mapAreaW, mapAreaH, 26);
    ctx.fillStyle = '#F6F1E5';
    ctx.fill();
    ctx.save();
    drawRoundedRectPath(ctx, mapAreaX, mapAreaY, mapAreaW, mapAreaH, 26);
    ctx.clip();

    const innerPad = 14;
    const availW = mapAreaW - innerPad * 2;
    const availH = mapAreaH - innerPad * 2;
    const aspect = srcW / srcH;
    let drawW = availW;
    let drawH = drawW / aspect;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * aspect;
    }
    const drawX = mapAreaX + (mapAreaW - drawW) / 2;
    const drawY = mapAreaY + (mapAreaH - drawH) / 2;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();

    drawRoundedRectPath(ctx, mapAreaX, mapAreaY, mapAreaW, mapAreaH, 26);
    ctx.strokeStyle = '#C99A3B';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Right panel: Itinerary sheet card
    drawRoundedRectPath(ctx, sideX, sideY, sideW, sideH, 26);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = 'rgba(201, 154, 59, 0.65)';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Sidebar header band
    ctx.save();
    drawRoundedRectPath(ctx, sideX, sideY, sideW, sideH, 26);
    ctx.clip();
    ctx.fillStyle = '#FAF6EE';
    ctx.fillRect(sideX, sideY, sideW, 200);
    ctx.strokeStyle = '#E5DDD0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sideX, sideY + 200);
    ctx.lineTo(sideX + sideW, sideY + 200);
    ctx.stroke();
    ctx.restore();

    const sx = sideX + 42;
    const innerSideW = sideW - 84;
    let y = sideY + 58;

    // Kicker
    ctx.fillStyle = '#8C641D';
    ctx.font = `700 21px ${FONT}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('ITINÉRAIRE À PIED', sx, y);
    y += 50;

    // Title
    ctx.fillStyle = '#1D3B31';
    ctx.font = `800 38px ${FONT}`;
    const titleLines = wrapCanvasText(ctx, cleanTitle, innerSideW, 2);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, sx, y + idx * 44);
    });

    // KPI boxes
    y = sideY + 236;
    const kpiGap = 20;
    const kpiW = (innerSideW - kpiGap) / 2;
    const kpiH = 104;

    const drawKpi = (bx: number, bg: string, border: string, labelColor: string, label: string, val: string) => {
      drawRoundedRectPath(ctx, bx, y, kpiW, kpiH, 16);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = labelColor;
      ctx.font = `700 18px ${FONT}`;
      ctx.fillText(label, bx + 22, y + 36);
      ctx.fillStyle = '#1D3B31';
      ctx.font = `800 34px ${FONT}`;
      ctx.fillText(val, bx + 22, y + 80);
    };

    drawKpi(sx, '#EEF6F3', '#C5DDD4', '#21463A', 'DURÉE ESTIMÉE', formattedDuration);
    drawKpi(sx + kpiW + kpiGap, '#FAF6EE', '#E5DDD0', '#8C641D', 'DISTANCE', formattedDistance);
    y += kpiH + 34;

    // Endpoints (A & B)
    const drawEndpoint = (badge: 'A' | 'B', color: string, roleLabel: string, value: string) => {
      const r = 20;
      const cx = sx + r;
      ctx.font = `700 22px ${FONT}`;
      const textLines = wrapCanvasText(ctx, value, innerSideW - 58, 2);
      const boxH = Math.max(76, 36 + textLines.length * 28 + 16);

      drawRoundedRectPath(ctx, sx, y, innerSideW, boxH, 16);
      ctx.fillStyle = badge === 'A' ? '#F3F8F6' : '#FDF4F5';
      ctx.fill();
      ctx.strokeStyle = badge === 'A' ? '#C5DDD4' : '#EBC6CA';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, y + boxH / 2, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 22px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, cx, y + boxH / 2 + 1);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      ctx.fillStyle = color;
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText(roleLabel, sx + 56, y + 28);

      ctx.fillStyle = '#1D3B31';
      ctx.font = `700 22px ${FONT}`;
      textLines.forEach((line, idx) => {
        ctx.fillText(line, sx + 56, y + 57 + idx * 27);
      });

      y += boxH + 14;
    };

    drawEndpoint('A', '#21463A', 'DÉPART', route.origin.label);
    drawEndpoint('B', '#B82E3D', 'ARRIVÉE', route.destination.label);
    y += 18;

    // Steps heading
    ctx.fillStyle = '#5C534A';
    ctx.font = `800 19px ${FONT}`;
    ctx.fillText('ÉTAPES DU PARCOURS', sx, y + 10);
    y += 30;

    // Compute available height for step rows
    const bottomLimit = sideY + sideH - 28;
    const availStepsH = Math.max(120, bottomLimit - y);
    const totalSteps = route.steps.length;

    if (totalSteps === 0) {
      ctx.fillStyle = '#6B6259';
      ctx.font = `500 21px ${FONT}`;
      ctx.fillText('Trajet direct entre les deux points.', sx, y + 36);
    } else {
      const gapY = 10;
      const desiredRowH = 54;
      const maxRowsFit = Math.max(1, Math.floor((availStepsH + gapY) / (desiredRowH + gapY)));
      const useTwoRowsCompact = totalSteps > maxRowsFit;
      const rowH = useTwoRowsCompact
        ? Math.max(36, Math.min(48, Math.floor((availStepsH - gapY * (Math.min(totalSteps, 16) - 1)) / Math.min(totalSteps, 16))))
        : desiredRowH;
      const stepFontSize = rowH < 44 ? 18 : 21;
      const distFontSize = rowH < 44 ? 17 : 20;

      let shownCount = 0;
      for (let i = 0; i < totalSteps; i += 1) {
        const remainingH = bottomLimit - y;
        const needReserveForMore = i < totalSteps - 1 ? 40 : 0;
        if (remainingH < rowH + needReserveForMore) {
          const leftCount = totalSteps - shownCount;
          ctx.fillStyle = '#6B6259';
          ctx.font = `600 19px ${FONT}`;
          ctx.fillText(`+ ${leftCount} autre${leftCount > 1 ? 's' : ''} étape${leftCount > 1 ? 's' : ''} sur le plan`, sx + 12, y + 24);
          break;
        }

        const step = route.steps[i];
        const label = step.isConnector ? 'Passage piéton' : step.streetName;
        const distStr = `${step.distanceMeters} m`;

        drawRoundedRectPath(ctx, sx, y, innerSideW, rowH, 12);
        ctx.fillStyle = '#FAF9F6';
        ctx.fill();
        ctx.strokeStyle = '#EFEAE1';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.font = `700 ${distFontSize}px ${FONT}`;
        const distW = ctx.measureText(distStr).width;
        const maxLabelW = innerSideW - 72 - distW;

        ctx.fillStyle = '#5C534A';
        ctx.font = `700 ${stepFontSize - 2}px ${FONT}`;
        ctx.textBaseline = 'middle';
        ctx.fillText(`${i + 1}.`, sx + 16, y + rowH / 2 + 1);

        ctx.fillStyle = '#2E2620';
        ctx.font = `600 ${stepFontSize}px ${FONT}`;
        const [clipped] = wrapCanvasText(ctx, label, maxLabelW, 1);
        ctx.fillText(clipped, sx + 50, y + rowH / 2 + 1);

        ctx.fillStyle = '#5C534A';
        ctx.font = `700 ${distFontSize}px ${FONT}`;
        ctx.textAlign = 'right';
        ctx.fillText(distStr, sx + innerSideW - 18, y + rowH / 2 + 1);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        y += rowH + gapY;
        shownCount += 1;
      }
    }

    // Bottom copyright footer with website URL
    ctx.fillStyle = '#6F6255';
    ctx.font = `600 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '© Sticky & Kawaii — stickyandkawaii.eu — Tous droits réservés',
      CANVAS_W / 2,
      CANVAS_H - FOOTER_H / 2 - 4
    );

    // Export as PNG and trigger reliable browser download
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('Échec de la création du fichier PNG.'));
        },
        'image/png',
        1
      );
    });

    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `itineraire-${sanitizeFilenameSlug(cleanTitle)}-A5.png`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      if (link.parentNode) link.parentNode.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
    }, 2000);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

function normalizeRouteStreetKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[,'’".;:!?()\-_/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatItineraryOriginLabel(label: string): string {
  const clean = (label || '').trim();
  if (!clean) return 'Gare de Valbrume';
  if (/^gare(\s+de\s+valbrume)?$/i.test(clean)) return 'Gare de Valbrume';
  return clean;
}

function formatItineraryDestinationLabel(label: string): string {
  const clean = (label || '').trim();
  const homeMatch = clean.match(/^ma\s+maison\s*\((.+)\)$/i);
  if (homeMatch && homeMatch[1]?.trim()) {
    return homeMatch[1].trim();
  }
  return clean || 'Destination à Valbrume';
}

function extractStreetCandidateFromAddress(label: string): string {
  const clean = formatItineraryDestinationLabel(label);
  const commaIdx = clean.indexOf(',');
  if (commaIdx !== -1 && commaIdx < clean.length - 2) {
    return clean.slice(commaIdx + 1).trim();
  }
  return clean.replace(/^\d+\s+/, '').trim();
}

function clipSegmentToRect(
  a: ValbrumePoint,
  b: ValbrumePoint,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number
): [ValbrumePoint, ValbrumePoint] | null {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;

  const clipTest = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-8) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };

  if (
    clipTest(-dx, a.x - minX) &&
    clipTest(dx, maxX - a.x) &&
    clipTest(-dy, a.y - minY) &&
    clipTest(dy, maxY - a.y)
  ) {
    return [
      { x: a.x + t0 * dx, y: a.y + t0 * dy },
      { x: a.x + t1 * dx, y: a.y + t1 * dy },
    ];
  }
  return null;
}

function minDistancePointToPolyline(pt: ValbrumePoint, poly: ValbrumePoint[]): number {
  if (poly.length === 0) return Infinity;
  let best = Infinity;
  for (let i = 0; i < poly.length - 1; i += 1) {
    const a = poly[i];
    const b = poly[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    const t =
      lenSq > 0 ? Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq)) : 0;
    const px = a.x + t * dx;
    const py = a.y + t * dy;
    const d = Math.hypot(pt.x - px, pt.y - py);
    if (d < best) best = d;
  }
  return best;
}

interface ViewBoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function computeItineraryPrintViewBox(
  route: ValbrumeRouteResult,
  vw: number,
  vh: number,
  targetAspectRatio: number
): ViewBoxRect {
  const allPts: ValbrumePoint[] = [
    ...route.points,
    { x: route.origin.x, y: route.origin.y },
    { x: route.destination.x, y: route.destination.y },
  ];

  let rawMinX = Infinity;
  let rawMinY = Infinity;
  let rawMaxX = -Infinity;
  let rawMaxY = -Infinity;
  for (const p of allPts) {
    if (p.x < rawMinX) rawMinX = p.x;
    if (p.y < rawMinY) rawMinY = p.y;
    if (p.x > rawMaxX) rawMaxX = p.x;
    if (p.y > rawMaxY) rawMaxY = p.y;
  }

  // Clearance so A/B markers, turns, and start/end buildings are NEVER clipped
  const safetyPad = 42;
  const safeMinX = Math.max(0, rawMinX - safetyPad);
  const safeMaxX = Math.min(vw, rawMaxX + safetyPad);
  const safeMinY = Math.max(0, rawMinY - safetyPad);
  const safeMaxY = Math.min(vh, rawMaxY + safetyPad);

  const safeSpanX = Math.max(40, safeMaxX - safeMinX);
  const safeSpanY = Math.max(40, safeMaxY - safeMinY);

  // Geographical context around the route
  const ctxPadX = Math.max(75, safeSpanX * 0.22);
  const ctxPadY = Math.max(52, safeSpanY * 0.22);

  const minCropW = Math.min(vw, 460);
  const minCropH = Math.min(vh, minCropW / targetAspectRatio);

  let vbW = Math.max(minCropW, safeSpanX + ctxPadX * 2);
  let vbH = Math.max(minCropH, safeSpanY + ctxPadY * 2);

  if (vbW / vbH < targetAspectRatio) {
    vbW = vbH * targetAspectRatio;
  } else {
    vbH = vbW / targetAspectRatio;
  }

  if (vbW > vw) {
    vbW = vw;
    vbH = Math.max(safeSpanY, Math.min(vh, vw / targetAspectRatio));
  }
  if (vbH > vh) {
    vbH = vh;
    vbW = Math.max(safeSpanX, Math.min(vw, vh * targetAspectRatio));
  }

  const cx = (safeMinX + safeMaxX) / 2;
  const cy = (safeMinY + safeMaxY) / 2;
  let vbX = Math.max(0, Math.min(vw - vbW, cx - vbW / 2));
  let vbY = Math.max(0, Math.min(vh - vbH, cy - vbH / 2));

  // Hard invariant: never crop out safeMin..safeMax
  if (vbX > safeMinX) vbX = Math.max(0, safeMinX);
  if (vbX + vbW < safeMaxX) {
    vbX = Math.max(0, Math.min(safeMinX, safeMaxX - vbW));
  }
  if (vbY > safeMinY) vbY = Math.max(0, safeMinY);
  if (vbY + vbH < safeMaxY) {
    vbY = Math.max(0, Math.min(safeMinY, safeMaxY - vbH));
  }

  return {
    x: Math.round(vbX * 10) / 10,
    y: Math.round(vbY * 10) / 10,
    w: Math.round(vbW * 10) / 10,
    h: Math.round(vbH * 10) / 10,
  };
}

interface LabelBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function boxesOverlap(a: LabelBox, b: LabelBox): boolean {
  return a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
}

function buildEnhancedItinerarySvgClone(
  svgElement: SVGSVGElement,
  route: ValbrumeRouteResult,
  mapData: ValbrumeMapData,
  options: { targetMapAspect: number; idPrefix: string }
): { clone: SVGSVGElement; vb: ViewBoxRect } {
  const vw = mapData.meta.viewBoxWidth || 1200;
  const vh = mapData.meta.viewBoxHeight || 848;
  const vb = computeItineraryPrintViewBox(route, vw, vh, options.targetMapAspect);

  // Convert desired print sizes (in physical mm on 195mm wide A5 print) to SVG units
  const mmToSvg = (mm: number): number => mm * (vb.w / 195);

  const clone = prepareCleanPrintableSvgClone(svgElement, { includeRouteOverlay: true });
  // Remove outer frame, margin index letters, top-left village cartouche, general legend, and compass box
  clone.querySelectorAll('[data-itinerary-hide="true"]').forEach((el) => el.remove());

  // Widen inner clip rect so zoomed road segments near map edges are never clipped artificially
  const innerClipRect = clone.querySelector('#valbrume-map-inner-clip rect');
  if (innerClipRect) {
    innerClipRect.setAttribute('x', '0');
    innerClipRect.setAttribute('y', '0');
    innerClipRect.setAttribute('width', String(vw));
    innerClipRect.setAttribute('height', String(vh));
  }

  const ns = 'http://www.w3.org/2000/svg';

  // Enhance route path overlay inside clone (keeps buildings crisp over road edges, below A/B pins)
  const routePathGroup = clone.querySelector('[data-route-path-group="true"]');
  const routePathD = buildSvgRoutePath(route.points);
  if (routePathGroup && routePathD) {
    while (routePathGroup.firstChild) routePathGroup.removeChild(routePathGroup.firstChild);

    const halo = document.createElementNS(ns, 'path');
    halo.setAttribute('d', routePathD);
    halo.setAttribute('fill', 'none');
    halo.setAttribute('stroke', '#FFFFFF');
    halo.setAttribute('stroke-width', mmToSvg(2.85).toFixed(2));
    halo.setAttribute('stroke-linecap', 'round');
    halo.setAttribute('stroke-linejoin', 'round');
    halo.setAttribute('stroke-opacity', '0.96');
    routePathGroup.appendChild(halo);

    const mainLine = document.createElementNS(ns, 'path');
    mainLine.setAttribute('d', routePathD);
    mainLine.setAttribute('fill', 'none');
    mainLine.setAttribute('stroke', '#1B493B');
    mainLine.setAttribute('stroke-width', mmToSvg(1.48).toFixed(2));
    mainLine.setAttribute('stroke-linecap', 'round');
    mainLine.setAttribute('stroke-linejoin', 'round');
    routePathGroup.appendChild(mainLine);

    const centerDash = document.createElementNS(ns, 'path');
    centerDash.setAttribute('d', routePathD);
    centerDash.setAttribute('fill', 'none');
    centerDash.setAttribute('stroke', '#FFFDF8');
    centerDash.setAttribute('stroke-width', mmToSvg(0.42).toFixed(2));
    centerDash.setAttribute('stroke-linecap', 'round');
    centerDash.setAttribute('stroke-dasharray', `${mmToSvg(2.1).toFixed(2)} ${mmToSvg(1.5).toFixed(2)}`);
    centerDash.setAttribute('stroke-opacity', '0.9');
    routePathGroup.appendChild(centerDash);

    // Subtle directional chevrons along longer route segments
    const minSegForArrow = mmToSvg(16);
    for (let i = 0; i < route.points.length - 1; i += 1) {
      const a = route.points[i];
      const b = route.points[i + 1];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (segLen < minSegForArrow) continue;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      const s = mmToSvg(1.05);
      const chevron = document.createElementNS(ns, 'path');
      chevron.setAttribute('d', `M ${(-s * 0.7).toFixed(2)} ${(-s * 0.7).toFixed(2)} L ${(s * 0.8).toFixed(2)} 0 L ${(-s * 0.7).toFixed(2)} ${(s * 0.7).toFixed(2)}`);
      chevron.setAttribute('fill', 'none');
      chevron.setAttribute('stroke', '#F6D782');
      chevron.setAttribute('stroke-width', mmToSvg(0.45).toFixed(2));
      chevron.setAttribute('stroke-linecap', 'round');
      chevron.setAttribute('stroke-linejoin', 'round');
      chevron.setAttribute('transform', `translate(${mx.toFixed(1)}, ${my.toFixed(1)}) rotate(${deg.toFixed(1)})`);
      routePathGroup.appendChild(chevron);
    }
  }

  // Upgrade A / B start & destination pins for crisp scaled print contrast
  const startPt = route.points[0] || { x: route.origin.x, y: route.origin.y };
  const endPt = route.points[route.points.length - 1] || { x: route.destination.x, y: route.destination.y };
  const markersGroup = clone.querySelector('[data-route-markers-group="true"]');
  if (markersGroup) {
    while (markersGroup.firstChild) markersGroup.removeChild(markersGroup.firstChild);

    const drawPin = (pt: ValbrumePoint, letter: 'A' | 'B', fill: string) => {
      const g = document.createElementNS(ns, 'g');
      g.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);

      const pulse = document.createElementNS(ns, 'circle');
      pulse.setAttribute('cx', '0');
      pulse.setAttribute('cy', '0');
      pulse.setAttribute('r', mmToSvg(4.3).toFixed(2));
      pulse.setAttribute('fill', fill);
      pulse.setAttribute('fill-opacity', '0.22');
      g.appendChild(pulse);

      const badge = document.createElementNS(ns, 'circle');
      badge.setAttribute('cx', '0');
      badge.setAttribute('cy', '0');
      badge.setAttribute('r', mmToSvg(3.05).toFixed(2));
      badge.setAttribute('fill', fill);
      badge.setAttribute('stroke', '#FFFDF8');
      badge.setAttribute('stroke-width', mmToSvg(0.85).toFixed(2));
      g.appendChild(badge);

      const txt = document.createElementNS(ns, 'text');
      txt.setAttribute('x', '0');
      txt.setAttribute('y', mmToSvg(1.1).toFixed(2));
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('font-size', mmToSvg(3.3).toFixed(2));
      txt.setAttribute('font-weight', '800');
      txt.setAttribute('fill', '#FFFFFF');
      txt.textContent = letter;
      g.appendChild(txt);

      return g;
    };

    markersGroup.appendChild(drawPin(startPt, 'A', '#21463A'));
    markersGroup.appendChild(drawPin(endPt, 'B', '#B82E3D'));
  }

  // Dedicated top-layer group for guaranteed legible route street labels + landmark labels
  const printAnnotationsGroup = document.createElementNS(ns, 'g');
  printAnnotationsGroup.setAttribute('pointer-events', 'none');
  clone.appendChild(printAnnotationsGroup);

  const placedBoxes: LabelBox[] = [
    // Reserve space around A & B pins so labels don't collide with pins
    {
      minX: startPt.x - mmToSvg(5.2),
      minY: startPt.y - mmToSvg(5.2),
      maxX: startPt.x + mmToSvg(5.2),
      maxY: startPt.y + mmToSvg(5.2),
    },
    {
      minX: endPt.x - mmToSvg(5.4),
      minY: endPt.y - mmToSvg(5.4),
      maxX: endPt.x + mmToSvg(5.4),
      maxY: endPt.y + mmToSvg(5.4),
    },
  ];

  // Collect street names relevant to the route
  const routeStreetKeys = new Set<string>();
  route.steps.forEach((step) => {
    if (!step.isConnector && step.streetName.trim()) {
      routeStreetKeys.add(normalizeRouteStreetKey(step.streetName));
    }
  });
  const originStreetCand = extractStreetCandidateFromAddress(route.origin.label);
  const destStreetCand = extractStreetCandidateFromAddress(route.destination.label);
  if (originStreetCand) routeStreetKeys.add(normalizeRouteStreetKey(originStreetCand));
  if (destStreetCand) routeStreetKeys.add(normalizeRouteStreetKey(destStreetCand));

  const safeInnerPadX = mmToSvg(12);
  const safeInnerPadY = mmToSvg(6.5);
  const innerMinX = vb.x + safeInnerPadX;
  const innerMaxX = vb.x + vb.w - safeInnerPadX;
  const innerMinY = vb.y + safeInnerPadY;
  const innerMaxY = vb.y + vb.h - safeInnerPadY;

  const matchingStreets: ValbrumeStreet[] = mapData.streets.filter((st) => {
    if (st.isHidden || st.isProvisional || !st.showLabel || !st.name?.trim()) return false;
    return routeStreetKeys.has(normalizeRouteStreetKey(st.name));
  });

  // Remove original textPath labels for route streets safely (without CSS selector escaping risks)
  const streetLabelsInClone = Array.from(clone.querySelectorAll('[data-street-id]'));
  matchingStreets.forEach((st) => {
    streetLabelsInClone.forEach((el) => {
      if (el.getAttribute('data-street-id') === st.id) el.remove();
    });

    let bestScore = -1;
    let bestMid: ValbrumePoint | null = null;
    let bestAngle = 0;
    let bestNormal: ValbrumePoint = { x: 0, y: -1 };

    for (let i = 0; i < st.points.length - 1; i += 1) {
      const clipped = clipSegmentToRect(
        st.points[i],
        st.points[i + 1],
        innerMinX,
        innerMinY,
        innerMaxX,
        innerMaxY
      );
      if (!clipped) continue;
      const [ca, cb] = clipped;
      const len = Math.hypot(cb.x - ca.x, cb.y - ca.y);
      if (len < 6) continue;
      const mid = { x: (ca.x + cb.x) / 2, y: (ca.y + cb.y) / 2 };
      const distRoute = minDistancePointToPolyline(mid, route.points);
      const weight = distRoute < 24 ? 3.2 : distRoute < 60 ? 1.5 : 0.7;
      const score = len * weight;
      if (score > bestScore) {
        bestScore = score;
        bestMid = mid;
        let deg = (Math.atan2(cb.y - ca.y, cb.x - ca.x) * 180) / Math.PI;
        if (deg > 85) deg -= 180;
        if (deg < -85) deg += 180;
        bestAngle = deg;
        const dx = cb.x - ca.x;
        const dy = cb.y - ca.y;
        const normLen = Math.hypot(dx, dy) || 1;
        let nx = -dy / normLen;
        let ny = dx / normLen;
        if (ny > 0) {
          nx = -nx;
          ny = -ny;
        }
        bestNormal = { x: nx, y: ny };
      }
    }

    if (bestMid) {
      const labelText = st.name.trim().toUpperCase();
      const fontSizeSvg = mmToSvg(2.45);
      const approxW = Math.max(mmToSvg(14), labelText.length * fontSizeSvg * 0.62);
      const approxH = fontSizeSvg * 1.4;
      const offsetCandidates = [mmToSvg(2.5), -mmToSvg(2.5), 0];
      let chosenPt = bestMid;
      for (const off of offsetCandidates) {
        const candPt = {
          x: Math.max(innerMinX, Math.min(innerMaxX, bestMid.x + bestNormal.x * off)),
          y: Math.max(innerMinY, Math.min(innerMaxY, bestMid.y + bestNormal.y * off)),
        };
        const candBox: LabelBox = {
          minX: candPt.x - approxW / 2,
          minY: candPt.y - approxH / 2,
          maxX: candPt.x + approxW / 2,
          maxY: candPt.y + approxH / 2,
        };
        if (!placedBoxes.some((b) => boxesOverlap(b, candBox))) {
          chosenPt = candPt;
          placedBoxes.push(candBox);
          break;
        }
      }

      const txt = document.createElementNS(ns, 'text');
      txt.setAttribute(
        'transform',
        `translate(${chosenPt.x.toFixed(1)}, ${chosenPt.y.toFixed(1)}) rotate(${bestAngle.toFixed(1)})`
      );
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('dominant-baseline', 'central');
      txt.setAttribute('font-size', fontSizeSvg.toFixed(2));
      txt.setAttribute('font-weight', '700');
      txt.setAttribute('letter-spacing', '0.07em');
      txt.setAttribute('fill', '#1D3B31');
      txt.setAttribute('paint-order', 'stroke');
      txt.setAttribute('stroke', '#FFFDF8');
      txt.setAttribute('stroke-width', mmToSvg(1.35).toFixed(2));
      txt.setAttribute('stroke-linejoin', 'round');
      txt.textContent = labelText;
      printAnnotationsGroup.appendChild(txt);
    }
  });

  // Namespace all IDs so printed SVG never collides with on-screen SVG
  namespaceSvgIds(clone, options.idPrefix);

  // Apply dynamically cropped viewBox preserving exact 1:1 original proportions
  clone.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  clone.setAttribute('width', '100%');
  clone.setAttribute('height', '100%');
  clone.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  clone.setAttribute('style', 'width: 100%; height: 100%; display: block;');

  return { clone, vb };
}

/**
 * Dedicated ISO A5 landscape (@page A5 landscape, 5mm margins) vector print layout
 * designed like a tourist-office / municipal welcome kit handout.
 * Returns `false` if called inside an iframe and `beforeprint` never fired (blocked by sandbox).
 */
export function printValbrumeItineraryA5Sheet(
  svgElement: SVGSVGElement,
  route: ValbrumeRouteResult,
  mapData: ValbrumeMapData
): boolean {
  const existingRoot = document.getElementById('valbrume-route-print-root');
  if (existingRoot) existingRoot.remove();
  const existingStyle = document.getElementById('valbrume-route-print-style');
  if (existingStyle) existingStyle.remove();

  // Estimate compact steps band budget so the center map exploits maximum A5 height
  const stepCount = route.steps.length;
  const useUltraCompactSteps = stepCount > 8;
  // Printable area is 200mm x 138mm (210x148 - 2*5mm). Map spans ~195mm wide by ~86-92mm tall -> ratio ~2.18
  const targetMapAspect = useUltraCompactSteps ? 2.26 : 2.15;
  const { clone } = buildEnhancedItinerarySvgClone(svgElement, route, mapData, {
    targetMapAspect,
    idPrefix: 'vroute-a5-',
  });

  const formattedDistance =
    route.distanceMeters >= 1000
      ? `${(route.distanceMeters / 1000).toFixed(2).replace('.', ',')} km`
      : `${route.distanceMeters} m`;
  const formattedDuration = `~${route.walkingMinutes} min`;
  const originDisplay = formatItineraryOriginLabel(route.origin.label);
  const destinationDisplay = formatItineraryDestinationLabel(route.destination.label);

  const printStyle = document.createElement('style');
  printStyle.id = 'valbrume-route-print-style';
  printStyle.textContent = `
    @page {
      size: A5 landscape;
      margin: 5mm;
    }
    #valbrume-route-print-root {
      display: none;
    }
    @media print {
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        height: 100% !important;
        max-height: 138mm !important;
        background: #F6F1E5 !important;
        overflow: hidden !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      body > *:not(#valbrume-route-print-root) {
        display: none !important;
      }
      #valbrume-route-print-root {
        display: flex !important;
        flex-direction: column !important;
        position: fixed !important;
        inset: 0 !important;
        width: 100% !important;
        height: 100% !important;
        max-height: 138mm !important;
        padding: 2mm 2.5mm 1.5mm !important;
        box-sizing: border-box !important;
        background: #F6F1E5 !important;
        border: 0.45mm solid #B5A387 !important;
        gap: 1.6mm !important;
        font-family: 'Plus Jakarta Sans', 'Jost', 'Helvetica Neue', Arial, sans-serif !important;
        color: #2E2620 !important;
        overflow: hidden !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
        page-break-after: avoid !important;
        break-after: avoid !important;
        z-index: 2147483647 !important;
      }
      #valbrume-route-print-root .valbrume-rprint-header {
        flex-shrink: 0 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 3mm !important;
        padding: 1.4mm 2.4mm !important;
        background: #FAF6EC !important;
        border: 0.35mm solid #CBBBA0 !important;
        border-radius: 1.6mm !important;
      }
      #valbrume-route-print-root .valbrume-rprint-brand {
        display: flex !important;
        align-items: center !important;
        gap: 2.4mm !important;
        min-width: 0 !important;
        flex: 1 1 auto !important;
      }
      #valbrume-route-print-root .valbrume-rprint-crest {
        width: 9.2mm !important;
        height: 10mm !important;
        flex-shrink: 0 !important;
        object-fit: contain !important;
        display: block !important;
      }
      #valbrume-route-print-root .valbrume-rprint-title-col {
        min-width: 0 !important;
        flex: 1 1 auto !important;
      }
      #valbrume-route-print-root .valbrume-rprint-kicker {
        font-size: 6pt !important;
        font-weight: 700 !important;
        letter-spacing: 0.14em !important;
        text-transform: uppercase !important;
        color: #7A2334 !important;
        line-height: 1.1 !important;
        margin: 0 !important;
      }
      #valbrume-route-print-root .valbrume-rprint-h1 {
        font-family: 'Fraunces', Georgia, 'Times New Roman', serif !important;
        font-size: 13pt !important;
        font-weight: 800 !important;
        color: #1D3B31 !important;
        line-height: 1.1 !important;
        margin: 0.3mm 0 0.7mm !important;
      }
      #valbrume-route-print-root .valbrume-rprint-endpoints {
        display: flex !important;
        flex-wrap: wrap !important;
        align-items: center !important;
        gap: 1mm 2.8mm !important;
        font-size: 7.4pt !important;
        line-height: 1.15 !important;
        color: #2E2620 !important;
      }
      #valbrume-route-print-root .valbrume-rprint-ep {
        display: inline-flex !important;
        align-items: center !important;
        gap: 1.1mm !important;
        max-width: 68mm !important;
      }
      #valbrume-route-print-root .valbrume-rprint-pin {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 3.4mm !important;
        height: 3.4mm !important;
        border-radius: 50% !important;
        color: #FFFFFF !important;
        font-size: 6.2pt !important;
        font-weight: 800 !important;
        flex-shrink: 0 !important;
      }
      #valbrume-route-print-root .valbrume-rprint-ep-text {
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
      }
      #valbrume-route-print-root .valbrume-rprint-kpis {
        flex-shrink: 0 !important;
        display: flex !important;
        align-items: stretch !important;
        gap: 1.8mm !important;
      }
      #valbrume-route-print-root .valbrume-rprint-kpi {
        padding: 1.1mm 2.6mm !important;
        border-radius: 1.4mm !important;
        text-align: right !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: center !important;
      }
      #valbrume-route-print-root .valbrume-rprint-kpi--dur {
        background: #EEF6F3 !important;
        border: 0.35mm solid #B4C8BE !important;
      }
      #valbrume-route-print-root .valbrume-rprint-kpi--dist {
        background: #FAF6EE !important;
        border: 0.35mm solid #D5C6AA !important;
      }
      #valbrume-route-print-root .valbrume-rprint-kpi-label {
        font-size: 5.5pt !important;
        font-weight: 700 !important;
        text-transform: uppercase !important;
        letter-spacing: 0.08em !important;
        color: #5F5347 !important;
        line-height: 1.1 !important;
      }
      #valbrume-route-print-root .valbrume-rprint-kpi-val {
        font-size: 10.5pt !important;
        font-weight: 800 !important;
        color: #1D3B31 !important;
        line-height: 1.15 !important;
        font-variant-numeric: tabular-nums !important;
      }
      #valbrume-route-print-root .valbrume-rprint-map-wrap {
        flex: 1 1 auto !important;
        min-height: 0 !important;
        width: 100% !important;
        position: relative !important;
        background: #F6F1E5 !important;
        border: 0.4mm solid #B5A387 !important;
        border-radius: 1.6mm !important;
        overflow: hidden !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      #valbrume-route-print-root .valbrume-rprint-map-badge {
        position: absolute !important;
        right: 1.8mm !important;
        bottom: 1.6mm !important;
        display: inline-flex !important;
        align-items: center !important;
        gap: 1.6mm !important;
        padding: 0.7mm 1.7mm !important;
        background: rgba(250, 246, 236, 0.92) !important;
        border: 0.3mm solid #B8A689 !important;
        border-radius: 1mm !important;
        font-size: 5.8pt !important;
        font-weight: 700 !important;
        color: #5F5347 !important;
      }
      #valbrume-route-print-root .valbrume-rprint-steps {
        flex-shrink: 0 !important;
        padding: 1.3mm 2.2mm !important;
        background: #FFFFFF !important;
        border: 0.35mm solid #CBBBA0 !important;
        border-radius: 1.6mm !important;
      }
      #valbrume-route-print-root .valbrume-rprint-steps-head {
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        margin-bottom: 0.8mm !important;
      }
      #valbrume-route-print-root .valbrume-rprint-steps-title {
        font-size: 6pt !important;
        font-weight: 800 !important;
        text-transform: uppercase !important;
        letter-spacing: 0.11em !important;
        color: #21463A !important;
      }
      #valbrume-route-print-root .valbrume-rprint-steps-list {
        display: flex !important;
        flex-wrap: wrap !important;
        align-items: center !important;
        gap: 0.8mm 2.2mm !important;
        font-size: ${useUltraCompactSteps ? '6.4pt' : '7pt'} !important;
        line-height: 1.2 !important;
      }
      #valbrume-route-print-root .valbrume-rprint-step-chip {
        display: inline-flex !important;
        align-items: baseline !important;
        gap: 0.8mm !important;
        padding: ${useUltraCompactSteps ? '0.35mm 1.2mm' : '0.45mm 1.4mm'} !important;
        background: #FAF6EE !important;
        border: 0.25mm solid #DFD4BE !important;
        border-radius: 0.9mm !important;
        white-space: nowrap !important;
      }
      #valbrume-route-print-root .valbrume-rprint-step-num {
        font-weight: 800 !important;
        color: #7A2334 !important;
      }
      #valbrume-route-print-root .valbrume-rprint-step-name {
        font-weight: 600 !important;
        color: #2E2620 !important;
      }
      #valbrume-route-print-root .valbrume-rprint-step-dist {
        font-weight: 700 !important;
        color: #5F5347 !important;
        font-variant-numeric: tabular-nums !important;
      }
      #valbrume-route-print-root .valbrume-rprint-step-arrow {
        color: #B5A387 !important;
        font-weight: 700 !important;
        font-size: 6.5pt !important;
      }
      #valbrume-route-print-root .valbrume-rprint-footer {
        flex-shrink: 0 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        font-size: 6pt !important;
        color: #6F6255 !important;
        letter-spacing: 0.03em !important;
        line-height: 1.1 !important;
        padding: 0 0.5mm !important;
      }
    }
  `;

  const printRoot = document.createElement('div');
  printRoot.id = 'valbrume-route-print-root';
  printRoot.setAttribute('aria-hidden', 'true');

  // 1. Header Band
  const headerEl = document.createElement('header');
  headerEl.className = 'valbrume-rprint-header';

  const brandEl = document.createElement('div');
  brandEl.className = 'valbrume-rprint-brand';

  if (isSafeImageUrl(mapData.meta.coatOfArmsUrl)) {
    const crestImg = document.createElement('img');
    crestImg.src = mapData.meta.coatOfArmsUrl;
    crestImg.alt = 'Armoiries de Valbrume';
    crestImg.className = 'valbrume-rprint-crest';
    brandEl.appendChild(crestImg);
  }

  const titleCol = document.createElement('div');
  titleCol.className = 'valbrume-rprint-title-col';

  const kickerEl = document.createElement('p');
  kickerEl.className = 'valbrume-rprint-kicker';
  kickerEl.textContent = 'Bureau du Tourisme · Commune de Valbrume';
  titleCol.appendChild(kickerEl);

  const h1El = document.createElement('h1');
  h1El.className = 'valbrume-rprint-h1';
  h1El.textContent = 'Votre itinéraire';
  titleCol.appendChild(h1El);

  const endpointsEl = document.createElement('div');
  endpointsEl.className = 'valbrume-rprint-endpoints';

  const buildEndpointSpan = (letter: 'A' | 'B', bg: string, prefix: string, value: string) => {
    const ep = document.createElement('span');
    ep.className = 'valbrume-rprint-ep';
    const pin = document.createElement('span');
    pin.className = 'valbrume-rprint-pin';
    pin.style.background = bg;
    pin.textContent = letter;
    ep.appendChild(pin);

    const textSpan = document.createElement('span');
    textSpan.className = 'valbrume-rprint-ep-text';
    const strong = document.createElement('strong');
    strong.textContent = `${prefix} `;
    textSpan.appendChild(strong);
    textSpan.appendChild(document.createTextNode(value));
    ep.appendChild(textSpan);
    return ep;
  };

  endpointsEl.appendChild(buildEndpointSpan('A', '#21463A', 'Départ :', originDisplay));
  endpointsEl.appendChild(buildEndpointSpan('B', '#B82E3D', 'Arrivée :', destinationDisplay));
  titleCol.appendChild(endpointsEl);
  brandEl.appendChild(titleCol);
  headerEl.appendChild(brandEl);

  const kpisEl = document.createElement('div');
  kpisEl.className = 'valbrume-rprint-kpis';

  const buildKpiBox = (cls: string, label: string, val: string) => {
    const box = document.createElement('div');
    box.className = `valbrume-rprint-kpi ${cls}`;
    const lbl = document.createElement('span');
    lbl.className = 'valbrume-rprint-kpi-label';
    lbl.textContent = label;
    const v = document.createElement('span');
    v.className = 'valbrume-rprint-kpi-val';
    v.textContent = val;
    box.appendChild(lbl);
    box.appendChild(v);
    return box;
  };

  kpisEl.appendChild(buildKpiBox('valbrume-rprint-kpi--dur', 'Durée estimée', formattedDuration));
  kpisEl.appendChild(buildKpiBox('valbrume-rprint-kpi--dist', 'Distance totale', formattedDistance));
  headerEl.appendChild(kpisEl);
  printRoot.appendChild(headerEl);

  // 2. Centered Full-Width Vector Map Area
  const mapWrap = document.createElement('div');
  mapWrap.className = 'valbrume-rprint-map-wrap';
  mapWrap.appendChild(clone);

  const mapBadge = document.createElement('div');
  mapBadge.className = 'valbrume-rprint-map-badge';
  mapBadge.textContent = `↑ Nord · Échelle ${mapData.meta.scaleLabel || '100 m'}`;
  mapWrap.appendChild(mapBadge);
  printRoot.appendChild(mapWrap);

  // 3. Compact Steps Strip Below Map
  const stepsBox = document.createElement('section');
  stepsBox.className = 'valbrume-rprint-steps';

  const stepsHead = document.createElement('div');
  stepsHead.className = 'valbrume-rprint-steps-head';
  const stepsTitle = document.createElement('span');
  stepsTitle.className = 'valbrume-rprint-steps-title';
  stepsTitle.textContent = 'Étapes de votre parcours à pied';
  stepsHead.appendChild(stepsTitle);
  stepsBox.appendChild(stepsHead);

  const stepsList = document.createElement('div');
  stepsList.className = 'valbrume-rprint-steps-list';

  if (route.steps.length === 0) {
    const directSpan = document.createElement('span');
    directSpan.className = 'valbrume-rprint-step-name';
    directSpan.textContent = `Trajet direct entre ${originDisplay} et ${destinationDisplay}.`;
    stepsList.appendChild(directSpan);
  } else {
    const maxVisibleSteps = 16;
    const shownSteps = route.steps.slice(0, maxVisibleSteps);
    shownSteps.forEach((step, idx) => {
      if (idx > 0) {
        const arrow = document.createElement('span');
        arrow.className = 'valbrume-rprint-step-arrow';
        arrow.textContent = '→';
        stepsList.appendChild(arrow);
      }
      const chip = document.createElement('span');
      chip.className = 'valbrume-rprint-step-chip';

      const num = document.createElement('span');
      num.className = 'valbrume-rprint-step-num';
      num.textContent = `${idx + 1}.`;
      chip.appendChild(num);

      const sName = document.createElement('span');
      sName.className = 'valbrume-rprint-step-name';
      sName.textContent = step.isConnector ? 'Passage piéton' : step.streetName;
      chip.appendChild(sName);

      const sDist = document.createElement('span');
      sDist.className = 'valbrume-rprint-step-dist';
      sDist.textContent = `(${step.distanceMeters} m)`;
      chip.appendChild(sDist);

      stepsList.appendChild(chip);
    });
    if (route.steps.length > maxVisibleSteps) {
      const more = document.createElement('span');
      more.className = 'valbrume-rprint-step-dist';
      more.textContent = `+ ${route.steps.length - maxVisibleSteps} étape(s)`;
      stepsList.appendChild(more);
    }
  }
  stepsBox.appendChild(stepsList);
  printRoot.appendChild(stepsBox);

  // 4. Compact Municipal Footer
  const footerEl = document.createElement('footer');
  footerEl.className = 'valbrume-rprint-footer';
  const footLeft = document.createElement('span');
  footLeft.textContent = 'Kit de bienvenue des résidents — Commune de Valbrume';
  const footRight = document.createElement('span');
  footRight.textContent = '© Sticky & Kawaii — stickyandkawaii.eu';
  footerEl.appendChild(footLeft);
  footerEl.appendChild(footRight);
  printRoot.appendChild(footerEl);

  const previousTitle = document.title;
  document.title = `Votre itinéraire à Valbrume — ${destinationDisplay}`.replace(/[<>&"]/g, '');
  document.head.appendChild(printStyle);
  document.body.appendChild(printRoot);

  let cleaned = false;
  let beforePrintFired = false;
  const onBeforePrint = () => {
    beforePrintFired = true;
  };
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    window.removeEventListener('beforeprint', onBeforePrint);
    window.removeEventListener('afterprint', cleanup);
    document.title = previousTitle;
    if (printRoot.parentNode) printRoot.parentNode.removeChild(printRoot);
    if (printStyle.parentNode) printStyle.parentNode.removeChild(printStyle);
  };

  window.addEventListener('beforeprint', onBeforePrint);
  window.addEventListener('afterprint', cleanup);

  let inIframe = false;
  try {
    inIframe = window.self !== window.top;
  } catch {
    inIframe = true;
  }

  window.print();

  // In sandboxed iframes where window.print() is silently suppressed, beforeprint never fires synchronously
  if (inIframe && !beforePrintFired) {
    window.setTimeout(cleanup, 300);
    return false;
  }

  window.setTimeout(cleanup, 60_000);
  return true;
}

/**
 * Generates and downloads a crisp 300-DPI ISO A5 landscape welcome-kit PNG (2480 × 1748 px,
 * exact 5 mm margins) mirroring the tourist-office print layout — reliable even inside
 * embedded previews/webviews where window.print() is suppressed.
 */
export async function downloadValbrumeItineraryA5WelcomePng(
  svgElement: SVGSVGElement,
  route: ValbrumeRouteResult,
  mapData: ValbrumeMapData
): Promise<void> {
  // Exact ISO A5 landscape at 300 DPI (210 mm × 148 mm)
  const CANVAS_W = 2480;
  const CANVAS_H = 1748;
  const MM = CANVAS_W / 210; // ~11.81 px/mm
  const MARGIN = Math.round(5 * MM); // 5 mm
  const INNER_X = MARGIN;
  const INNER_Y = MARGIN;
  const INNER_W = CANVAS_W - MARGIN * 2;
  const INNER_H = CANVAS_H - MARGIN * 2;

  const formattedDistance =
    route.distanceMeters >= 1000
      ? `${(route.distanceMeters / 1000).toFixed(2).replace('.', ',')} km`
      : `${route.distanceMeters} m`;
  const formattedDuration = `~${route.walkingMinutes} min`;
  const originDisplay = formatItineraryOriginLabel(route.origin.label);
  const destinationDisplay = formatItineraryDestinationLabel(route.destination.label);

  const HEADER_H = Math.round(18.5 * MM);
  const FOOTER_H = Math.round(5 * MM);
  const GAP = Math.round(1.9 * MM);
  const useUltraCompactSteps = route.steps.length > 8;
  const STEPS_MIN_H = Math.round((useUltraCompactSteps ? 21 : 17.5) * MM);

  const mapBoxX = INNER_X + Math.round(2 * MM);
  const mapBoxW = INNER_W - Math.round(4 * MM);
  const mapBoxY = INNER_Y + Math.round(2 * MM) + HEADER_H + GAP;
  const mapBoxH = INNER_H - Math.round(3.5 * MM) - HEADER_H - GAP - GAP - STEPS_MIN_H - GAP - FOOTER_H;
  const targetMapAspect = mapBoxW / Math.max(1, mapBoxH);

  const { clone, vb } = buildEnhancedItinerarySvgClone(svgElement, route, mapData, {
    targetMapAspect,
    idPrefix: 'vroute-a5png-',
  });
  await inlineSvgExternalImages(clone);

  const mapRenderW = Math.max(1800, Math.round(mapBoxW));
  const mapRenderH = Math.round((mapRenderW * vb.h) / vb.w);
  clone.setAttribute('width', String(mapRenderW));
  clone.setAttribute('height', String(mapRenderH));

  const serializer = new XMLSerializer();
  const svgString = `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(clone)}`;
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  // Optional coat of arms image (only shown if explicitly published by the user)
  let crestImg: HTMLImageElement | null = null;
  if (isSafeImageUrl(mapData.meta.coatOfArmsUrl)) {
    crestImg = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = mapData.meta.coatOfArmsUrl!;
    });
  }

  try {
    const mapImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Impossible de générer le rendu du plan en PNG.'));
      image.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Contexte graphique indisponible pour la génération PNG.');
    }

    const SANS = "'Plus Jakarta Sans', 'Jost', 'Helvetica Neue', Arial, sans-serif";
    const SERIF = "'Fraunces', Georgia, 'Times New Roman', serif";

    // Outer white sheet & Valbrume parchment card with exact 5 mm margin
    ctx.fillStyle = '#F6F1E5';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.fillStyle = '#F6F1E5';
    ctx.fillRect(INNER_X, INNER_Y, INNER_W, INNER_H);
    ctx.strokeStyle = '#B5A387';
    ctx.lineWidth = Math.max(2, Math.round(0.45 * MM));
    ctx.strokeRect(INNER_X, INNER_Y, INNER_W, INNER_H);

    // 1. Header Band
    const hx = mapBoxX;
    const hy = INNER_Y + Math.round(2 * MM);
    const hw = mapBoxW;
    const hh = HEADER_H;
    drawRoundedRectPath(ctx, hx, hy, hw, hh, Math.round(1.6 * MM));
    ctx.fillStyle = '#FAF6EC';
    ctx.fill();
    ctx.strokeStyle = '#CBBBA0';
    ctx.lineWidth = Math.max(2, Math.round(0.35 * MM));
    ctx.stroke();

    // Coat of arms / crest (only when published)
    const crestH = Math.round(11.6 * MM);
    const crestW = Math.round(10.6 * MM);
    const crestX = hx + Math.round(3 * MM);
    const crestY = hy + Math.round((hh - crestH) / 2);
    if (crestImg) {
      ctx.drawImage(crestImg, crestX, crestY, crestW, crestH);
    }

    // KPI boxes (right side)
    const kpiH = Math.round(12.2 * MM);
    const kpiY = hy + Math.round((hh - kpiH) / 2);
    const kpiGap = Math.round(2.2 * MM);
    const kpiDurW = Math.round(29 * MM);
    const kpiDistW = Math.round(29 * MM);
    const distX = hx + hw - Math.round(2.8 * MM) - kpiDistW;
    const durX = distX - kpiGap - kpiDurW;

    const drawKpi = (bx: number, bw: number, bg: string, border: string, lbl: string, val: string) => {
      drawRoundedRectPath(ctx, bx, kpiY, bw, kpiH, Math.round(1.4 * MM));
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = Math.max(1.5, Math.round(0.35 * MM));
      ctx.stroke();

      ctx.fillStyle = '#5F5347';
      ctx.font = `700 ${Math.round(2.0 * MM)}px ${SANS}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(lbl, bx + bw - Math.round(2.6 * MM), kpiY + Math.round(4.6 * MM));

      ctx.fillStyle = '#1D3B31';
      ctx.font = `800 ${Math.round(3.85 * MM)}px ${SANS}`;
      ctx.fillText(val, bx + bw - Math.round(2.6 * MM), kpiY + Math.round(9.8 * MM));
      ctx.textAlign = 'left';
    };

    drawKpi(durX, kpiDurW, '#EEF6F3', '#B4C8BE', 'DURÉE ESTIMÉE', formattedDuration);
    drawKpi(distX, kpiDistW, '#FAF6EE', '#D5C6AA', 'DISTANCE TOTALE', formattedDistance);

    // Title & Endpoints
    const tx = crestImg ? crestX + crestW + Math.round(2.8 * MM) : hx + Math.round(3.2 * MM);
    const maxTitleW = Math.max(200, durX - tx - Math.round(3.5 * MM));

    ctx.fillStyle = '#7A2334';
    ctx.font = `700 ${Math.round(2.15 * MM)}px ${SANS}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('BUREAU DU TOURISME · COMMUNE DE VALBRUME', tx, hy + Math.round(4.7 * MM));

    ctx.fillStyle = '#1D3B31';
    ctx.font = `800 ${Math.round(4.7 * MM)}px ${SERIF}`;
    ctx.fillText('Votre itinéraire', tx, hy + Math.round(10.1 * MM));

    // Endpoints line: A Départ · B Arrivée
    const epY = hy + Math.round(14.8 * MM);
    const epR = Math.round(1.9 * MM);
    const drawEndpointInline = (startX: number, letter: 'A' | 'B', bg: string, label: string, val: string, maxW: number): number => {
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(startX + epR, epY - Math.round(0.9 * MM), epR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round(2.1 * MM)}px ${SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(letter, startX + epR, epY - Math.round(0.8 * MM));
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      const curX = startX + epR * 2 + Math.round(1.2 * MM);
      ctx.font = `700 ${Math.round(2.6 * MM)}px ${SANS}`;
      ctx.fillStyle = '#2E2620';
      const lblW = ctx.measureText(`${label} `).width;
      ctx.fillText(`${label} `, curX, epY);

      ctx.font = `500 ${Math.round(2.6 * MM)}px ${SANS}`;
      const [clippedVal] = wrapCanvasText(ctx, val, Math.max(80, maxW - epR * 2 - Math.round(1.2 * MM) - lblW), 1);
      ctx.fillText(clippedVal, curX + lblW, epY);
      return curX + lblW + ctx.measureText(clippedVal).width;
    };

    const afterA = drawEndpointInline(tx, 'A', '#21463A', 'Départ :', originDisplay, maxTitleW * 0.44);
    const startB = afterA + Math.round(3.6 * MM);
    drawEndpointInline(startB, 'B', '#B82E3D', 'Arrivée :', destinationDisplay, Math.max(120, tx + maxTitleW - startB));

    // 2. Centered Full-Width Vector Map Frame (1:1 aspect ratio, zero distortion)
    drawRoundedRectPath(ctx, mapBoxX, mapBoxY, mapBoxW, mapBoxH, Math.round(1.6 * MM));
    ctx.fillStyle = '#F6F1E5';
    ctx.fill();

    ctx.save();
    drawRoundedRectPath(ctx, mapBoxX, mapBoxY, mapBoxW, mapBoxH, Math.round(1.6 * MM));
    ctx.clip();

    const aspect = vb.w / vb.h;
    let drawW = mapBoxW;
    let drawH = drawW / aspect;
    if (drawH > mapBoxH) {
      drawH = mapBoxH;
      drawW = drawH * aspect;
    }
    const drawX = mapBoxX + (mapBoxW - drawW) / 2;
    const drawY = mapBoxY + (mapBoxH - drawH) / 2;
    ctx.drawImage(mapImg, drawX, drawY, drawW, drawH);

    // Subtle North + Scale badge inside bottom-right of map
    const badgeText = `↑ Nord · Échelle ${mapData.meta.scaleLabel || '100 m'}`;
    ctx.font = `700 ${Math.round(2.1 * MM)}px ${SANS}`;
    const bTextW = ctx.measureText(badgeText).width;
    const bPadX = Math.round(2 * MM);
    const bH = Math.round(4.6 * MM);
    const bW = bTextW + bPadX * 2;
    const bX = mapBoxX + mapBoxW - bW - Math.round(1.9 * MM);
    const bY = mapBoxY + mapBoxH - bH - Math.round(1.7 * MM);
    drawRoundedRectPath(ctx, bX, bY, bW, bH, Math.round(1.0 * MM));
    ctx.fillStyle = 'rgba(250, 246, 236, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#B8A689';
    ctx.lineWidth = Math.max(1.5, Math.round(0.3 * MM));
    ctx.stroke();
    ctx.fillStyle = '#5F5347';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, bX + bPadX, bY + bH / 2 + 1);
    ctx.restore();

    drawRoundedRectPath(ctx, mapBoxX, mapBoxY, mapBoxW, mapBoxH, Math.round(1.6 * MM));
    ctx.strokeStyle = '#B5A387';
    ctx.lineWidth = Math.max(2, Math.round(0.4 * MM));
    ctx.stroke();

    // 3. Compact Steps Strip Below Map
    const sx = mapBoxX;
    const sy = mapBoxY + mapBoxH + GAP;
    const sw = mapBoxW;
    const sh = STEPS_MIN_H;
    drawRoundedRectPath(ctx, sx, sy, sw, sh, Math.round(1.6 * MM));
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBBBA0';
    ctx.lineWidth = Math.max(2, Math.round(0.35 * MM));
    ctx.stroke();

    ctx.fillStyle = '#21463A';
    ctx.font = `800 ${Math.round(2.1 * MM)}px ${SANS}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('ÉTAPES DE VOTRE PARCOURS À PIED', sx + Math.round(2.6 * MM), sy + Math.round(4.6 * MM));

    const chipFont = Math.round((useUltraCompactSteps ? 2.25 : 2.45) * MM);
    const chipH = Math.round((useUltraCompactSteps ? 4.9 : 5.5) * MM);
    const chipGapX = Math.round(1.8 * MM);
    const chipGapY = Math.round(1.2 * MM);
    const arrowW = Math.round(2.6 * MM);
    let cx = sx + Math.round(2.6 * MM);
    let cy = sy + Math.round(6.6 * MM);
    const maxRight = sx + sw - Math.round(2.6 * MM);
    const maxBottom = sy + sh - Math.round(1.4 * MM);

    if (route.steps.length === 0) {
      ctx.fillStyle = '#2E2620';
      ctx.font = `600 ${chipFont}px ${SANS}`;
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `Trajet direct entre ${originDisplay} et ${destinationDisplay}.`,
        cx,
        cy + chipH / 2
      );
    } else {
      const shownSteps = route.steps.slice(0, 16);
      for (let i = 0; i < shownSteps.length; i += 1) {
        const step = shownSteps[i];
        const numTxt = `${i + 1}. `;
        const nameTxt = step.isConnector ? 'Passage piéton' : step.streetName;
        const distTxt = ` (${step.distanceMeters} m)`;

        ctx.font = `800 ${chipFont}px ${SANS}`;
        const wNum = ctx.measureText(numTxt).width;
        ctx.font = `600 ${chipFont}px ${SANS}`;
        const wName = ctx.measureText(nameTxt).width;
        ctx.font = `700 ${chipFont}px ${SANS}`;
        const wDist = ctx.measureText(distTxt).width;
        const pad = Math.round(1.6 * MM);
        const chipW = wNum + wName + wDist + pad * 2;
        const neededArrow = i > 0 ? arrowW + chipGapX : 0;

        if (cx + neededArrow + chipW > maxRight) {
          cx = sx + Math.round(2.6 * MM);
          cy += chipH + chipGapY;
          if (cy + chipH > maxBottom) {
            const leftCount = route.steps.length - i;
            ctx.fillStyle = '#5F5347';
            ctx.font = `700 ${chipFont}px ${SANS}`;
            ctx.textBaseline = 'middle';
            ctx.fillText(`+ ${leftCount} étape(s)`, cx, cy - chipGapY / 2);
            break;
          }
        } else if (i > 0) {
          ctx.fillStyle = '#B5A387';
          ctx.font = `700 ${chipFont}px ${SANS}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('→', cx + arrowW / 2, cy + chipH / 2);
          ctx.textAlign = 'left';
          cx += arrowW + chipGapX;
        }

        drawRoundedRectPath(ctx, cx, cy, chipW, chipH, Math.round(0.9 * MM));
        ctx.fillStyle = '#FAF6EE';
        ctx.fill();
        ctx.strokeStyle = '#DFD4BE';
        ctx.lineWidth = Math.max(1, Math.round(0.25 * MM));
        ctx.stroke();

        ctx.textBaseline = 'middle';
        const textY = cy + chipH / 2 + 1;
        let txChip = cx + pad;
        ctx.font = `800 ${chipFont}px ${SANS}`;
        ctx.fillStyle = '#7A2334';
        ctx.fillText(numTxt, txChip, textY);
        txChip += wNum;

        ctx.font = `600 ${chipFont}px ${SANS}`;
        ctx.fillStyle = '#2E2620';
        ctx.fillText(nameTxt, txChip, textY);
        txChip += wName;

        ctx.font = `700 ${chipFont}px ${SANS}`;
        ctx.fillStyle = '#5F5347';
        ctx.fillText(distTxt, txChip, textY);

        cx += chipW + chipGapX;
      }
    }

    // 4. Footer
    const fy = INNER_Y + INNER_H - Math.round(2.4 * MM);
    ctx.font = `600 ${Math.round(2.1 * MM)}px ${SANS}`;
    ctx.fillStyle = '#6F6255';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('Kit de bienvenue des résidents — Commune de Valbrume', mapBoxX, fy);
    ctx.textAlign = 'right';
    ctx.fillText('© Sticky & Kawaii — stickyandkawaii.eu', mapBoxX + mapBoxW, fy);
    ctx.textAlign = 'left';

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('Échec de la création du fichier PNG.'));
        },
        'image/png',
        1
      );
    });

    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `itineraire-${sanitizeFilenameSlug(destinationDisplay)}-A5.png`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      if (link.parentNode) link.parentNode.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
    }, 2000);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

