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
import type { ValbrumeMapAdminPayload, ValbrumeMapData } from '../types/valbrumeMap';
import { sanitizeValbrumeMapData, stripHiddenValbrumeEntities } from './valbrumeMapGeometry';
import { isAdminEmail } from './categoriesAndUrls';
import type { ValbrumeRouteResult } from './valbrumeRouting';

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
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        // Append remaining words onto the last allowed line and ellipsize if needed
        const rest = words.slice(i).join(' ');
        current = rest;
        break;
      }
    }
  }
  lines.push(current);

  // Ellipsize last line if still wider than maxWidth
  const lastIdx = lines.length - 1;
  let last = lines[lastIdx];
  if (ctx.measureText(last).width > maxWidth) {
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lastIdx] = `${last}…`;
  }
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
