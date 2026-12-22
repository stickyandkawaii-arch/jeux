import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';
import { DEFAULT_VALBRUME_MAP } from '../data/defaultValbrumeMap';
import type { ValbrumeMapAdminPayload, ValbrumeMapData } from '../types/valbrumeMap';
import { sanitizeValbrumeMapData, stripHiddenValbrumeEntities } from '../utils/valbrumeMapGeometry';

interface VerifiedUser {
  uid: string;
  email: string;
  isAdmin: boolean;
}

interface RegisterValbrumeMapDeps {
  verifyFirebaseAuthRequest: (req: Request) => Promise<VerifiedUser>;
}

interface StoredValbrumeFile {
  live: ValbrumeMapData;
  draft: ValbrumeMapData;
  hasUnpublishedChanges: boolean;
}

const STORAGE_PATH = path.join(process.cwd(), 'shared_valbrume_map.json');

function loadStoredValbrumeMap(): StoredValbrumeFile {
  try {
    if (fs.existsSync(STORAGE_PATH)) {
      const raw = fs.readFileSync(STORAGE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoredValbrumeFile>;
      const live = sanitizeValbrumeMapData(parsed.live || DEFAULT_VALBRUME_MAP);
      const draft = sanitizeValbrumeMapData(parsed.draft || live);
      return {
        live,
        draft,
        hasUnpublishedChanges: Boolean(parsed.hasUnpublishedChanges),
      };
    }
  } catch (err) {
    console.warn('[valbrume-map] Failed to read shared_valbrume_map.json, falling back to defaults:', err);
  }
  const initial = sanitizeValbrumeMapData(DEFAULT_VALBRUME_MAP);
  return {
    live: initial,
    draft: structuredClone(initial),
    hasUnpublishedChanges: false,
  };
}

function saveStoredValbrumeMap(payload: StoredValbrumeFile): void {
  const tempPath = `${STORAGE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tempPath, STORAGE_PATH);
}

export function registerValbrumeMapRoutes(app: Express, deps: RegisterValbrumeMapDeps): void {
  const { verifyFirebaseAuthRequest } = deps;

  // Public endpoint: strictly returns live map with all hidden future Club places stripped server-side
  app.get('/api/valbrume-map', (_req: Request, res: Response) => {
    try {
      const stored = loadStoredValbrumeMap();
      const publicLive = stripHiddenValbrumeEntities(stored.live);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, map: publicLive });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Impossible de charger le plan.' });
    }
  });

  // Admin endpoint: returns both live & draft (including hidden places)
  app.get('/api/valbrume-map/admin', async (req: Request, res: Response) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser?.isAdmin) {
        res.status(403).json({ success: false, error: 'Accès réservé aux administrateurs.' });
        return;
      }
      const stored = loadStoredValbrumeMap();
      const payload: ValbrumeMapAdminPayload = {
        live: stored.live,
        draft: stored.draft,
        hasUnpublishedChanges: stored.hasUnpublishedChanges,
      };
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, ...payload });
    } catch {
      res.status(401).json({ success: false, error: 'Authentification administrateur requise.' });
    }
  });

  // Admin endpoint: save changes into draft without publishing
  app.post('/api/valbrume-map/draft', async (req: Request, res: Response) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser?.isAdmin) {
        res.status(403).json({ success: false, error: 'Accès réservé aux administrateurs.' });
        return;
      }
      const incoming = req.body?.map ?? req.body;
      const sanitizedDraft = sanitizeValbrumeMapData(incoming);
      sanitizedDraft.updatedAt = Date.now();

      const stored = loadStoredValbrumeMap();
      const next: StoredValbrumeFile = {
        live: stored.live,
        draft: sanitizedDraft,
        hasUnpublishedChanges: true,
      };
      saveStoredValbrumeMap(next);
      res.json({ success: true, ...next });
    } catch (err: any) {
      const status = err?.message?.toLowerCase().includes('token') ? 401 : 400;
      res.status(status).json({ success: false, error: err?.message || 'Erreur lors de la sauvegarde du brouillon.' });
    }
  });

  // Admin endpoint: publish draft to live
  app.post('/api/valbrume-map/publish', async (req: Request, res: Response) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser?.isAdmin) {
        res.status(403).json({ success: false, error: 'Accès réservé aux administrateurs.' });
        return;
      }
      const stored = loadStoredValbrumeMap();
      const source = req.body?.map ? sanitizeValbrumeMapData(req.body.map) : stored.draft;
      const now = Date.now();
      source.updatedAt = now;
      source.publishedAt = now;

      const next: StoredValbrumeFile = {
        live: structuredClone(source),
        draft: structuredClone(source),
        hasUnpublishedChanges: false,
      };
      saveStoredValbrumeMap(next);
      res.json({ success: true, ...next });
    } catch (err: any) {
      const status = err?.message?.toLowerCase().includes('token') ? 401 : 400;
      res.status(status).json({ success: false, error: err?.message || 'Erreur lors de la publication du plan.' });
    }
  });

  // Admin endpoint: discard draft changes & revert draft to live
  app.post('/api/valbrume-map/revert-draft', async (req: Request, res: Response) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser?.isAdmin) {
        res.status(403).json({ success: false, error: 'Accès réservé aux administrateurs.' });
        return;
      }
      const stored = loadStoredValbrumeMap();
      const next: StoredValbrumeFile = {
        live: stored.live,
        draft: structuredClone(stored.live),
        hasUnpublishedChanges: false,
      };
      saveStoredValbrumeMap(next);
      res.json({ success: true, ...next });
    } catch {
      res.status(401).json({ success: false, error: 'Authentification administrateur requise.' });
    }
  });
}
