import type express from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import type {
  MailClubDigitalPerk,
  MailClubDigitalPerkAudience,
  MailClubDigitalPerkCategory,
  MailClubDigitalPerkFile,
  MailClubDigitalPerkType,
  MailClubEdition,
  MailClubEditionSeries,
  MailClubMemberEditionActivityLink,
  MailClubMemberEditionEntry,
  ShopSubscription,
} from "../types";
import {
  DIGITAL_PERK_TYPE_META,
  addMonthsToEditionMonthKey,
  canEntitlementAccessPerk,
  computeEffectiveEditionStatus,
  computeMemberEditionEntitlements,
  computeSinglePurchaseAvailability,
  formatEditionMonthLabel,
  getDefaultEnrollmentDeadlineIso,
  getParisCurrentMonthKey,
  getParisNextMonthKey,
  getPermanentEditionId,
  isPerkNew,
  parseEditionMonthKey,
  resolveFormulaKeyFromText,
  toEditionPublicView,
} from "../utils/mailClubEditionRules";

export interface MailClubServerDeps {
  verifyFirebaseAuthRequest: (req: express.Request) => Promise<{
    uid: string;
    email: string;
    isAdmin: boolean;
  } | null>;
  loadSubscriptions: () => ShopSubscription[];
  loadPostInteractions: () => any[];
  loadPassportStampDefs: () => any[];
  loadMemberPassportStamps: () => any[];
  loadArchiveRewards: () => any[];
  loadMailClubSettings?: () => any;
}

const EDITIONS_FILE = path.join(process.cwd(), "shared_mail_club_editions.json");
const PERKS_FILE = path.join(process.cwd(), "shared_mail_club_digital_perks.json");
const PRIVATE_PERKS_DIR = path.resolve(process.cwd(), "private_mailclub_perks");

const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".pdf",
  ".zip",
  ".svg",
  ".mp4",
  ".mp3",
  ".txt",
]);

const ALLOWED_UPLOAD_MIME_PREFIXES = [
  "image/",
  "application/pdf",
  "application/zip",
  "application/x-zip-compressed",
  "text/plain",
  "audio/",
  "video/",
];

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

function readJsonArray<T>(filePath: string): T[] {
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(filePath: string, data: T[]): void {
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tmpPath, filePath);
}

function sanitizeSafeUrl(raw?: string): string | undefined {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed.slice(0, 600);
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
    return trimmed.length <= 1_800_000 ? trimmed : undefined;
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol === "https:" || u.protocol === "http:") {
      return u.toString().slice(0, 800);
    }
  } catch {
    // invalid URL
  }
  return undefined;
}

function sanitizeFileName(raw: string): string {
  const base = path.basename(String(raw || "fichier").replace(/\\/g, "/"));
  const cleaned = base.replace(/[^a-zA-Z0-9._\- ()àâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]/g, "_").trim();
  return (cleaned || "fichier").slice(0, 140);
}

function buildSeedEditions(nowMs: number, mailClubSettings?: any): MailClubEdition[] {
  const currentKey = getParisCurrentMonthKey(nowMs);
  const nextKey = getParisNextMonthKey(nowMs);
  const curParsed = parseEditionMonthKey(currentKey) || { year: 2027, month: 1 };
  const nextParsed = parseEditionMonthKey(nextKey) || { year: 2027, month: 2 };

  const formulas = Array.isArray(mailClubSettings?.formulas) ? mailClubSettings.formulas : [];
  const f1 = formulas[0];
  const f2 = formulas[1];

  const defaultVoyageurContents =
    Array.isArray(f1?.contents) && f1.contents.length > 0
      ? f1.contents.map((s: any) => String(s)).filter(Boolean)
      : [
          "3 autocollants illustrés",
          "1 petite planche d’autocollants",
          "1 planche d’autocollants alphabet",
          "1 carte postale illustrée",
        ];

  const defaultResidentExtras = [
    "1 carte à colorier exclusive",
    "2 papiers de motifs",
    "Le journal le Valbrume Post",
    "1 carte de membre le 1er mois + son autocollant mensuel",
    "Des bonus numériques : fonds d’écran, jeux en ligne...",
  ];
  const f2Contents =
    Array.isArray(f2?.contents) && f2.contents.length > 0
      ? f2.contents
          .map((s: any) => String(s))
          .filter(
            (s: string) =>
              s &&
              !defaultVoyageurContents.some(
                (v: string) => v.toLowerCase() === s.toLowerCase()
              ) &&
              !/^tout le contenu/i.test(s)
          )
      : defaultResidentExtras;

  const currentLabel = formatEditionMonthLabel(currentKey, false);
  const nextLabel = formatEditionMonthLabel(nextKey, false);

  return [
    {
      id: getPermanentEditionId("valbrume", currentKey),
      monthKey: currentKey,
      year: curParsed.year,
      month: curParsed.month,
      series: "valbrume",
      themeTitle: `Valbrume — Édition de ${formatEditionMonthLabel(currentKey, true)}`,
      description: `L’édition papier de ${currentLabel} dans le village de Valbrume. Disponible à l’unité uniquement pendant ce mois en cours, dans la limite du stock dédié.`,
      coverImageUrl: sanitizeSafeUrl(f2?.imageUrl) || sanitizeSafeUrl(f1?.imageUrl) || "",
      galleryUrls: [],
      voyageurContents: defaultVoyageurContents,
      residentExtraContents: f2Contents.length > 0 ? f2Contents : defaultResidentExtras,
      enrollmentOpenDate: `${addMonthsToEditionMonthKey(currentKey, -1)}-01`,
      enrollmentDeadlineDate: getDefaultEnrollmentDeadlineIso(addMonthsToEditionMonthKey(currentKey, -1)),
      shippingPeriodLabel: `Expédié en ${currentLabel}`,
      singleStockVoyageur: 0,
      singleStockResident: 0,
      singleSoldVoyageur: 0,
      singleSoldResident: 0,
      allowSinglePurchase: true,
      publicVisible: true,
      status: "current",
      digitalPerksSummary: ["Fonds d’écran", "Activités du Bureau de Poste", "Archives de Valbrume"],
      linkedActivityIds: currentKey === "2027-01" ? ["post-valbrume-coffre-2027-01"] : [],
      createdAt: nowMs,
      updatedAt: nowMs,
    },
    {
      id: getPermanentEditionId("valbrume", nextKey),
      monthKey: nextKey,
      year: nextParsed.year,
      month: nextParsed.month,
      series: "valbrume",
      themeTitle: `Valbrume — Édition de ${formatEditionMonthLabel(nextKey, true)}`,
      description: `Rejoins le Mail Club avant la fin du mois pour recevoir chez toi l’enveloppe illustrée de ${nextLabel}.`,
      coverImageUrl: "",
      galleryUrls: [],
      voyageurContents: defaultVoyageurContents,
      residentExtraContents: f2Contents.length > 0 ? f2Contents : defaultResidentExtras,
      enrollmentOpenDate: `${currentKey}-01`,
      enrollmentDeadlineDate: getDefaultEnrollmentDeadlineIso(currentKey),
      shippingPeriodLabel: `Expédié entre le 1er et le 10 ${nextLabel}`,
      singleStockVoyageur: 0,
      singleStockResident: 0,
      singleSoldVoyageur: 0,
      singleSoldResident: 0,
      allowSinglePurchase: false,
      publicVisible: true,
      status: "upcoming",
      digitalPerksSummary: ["Fonds d’écran", "Enquête du mois", "Bonus numériques"],
      linkedActivityIds: nextKey === "2027-02" ? ["post-valbrume-moulin-2027-02"] : [],
      createdAt: nowMs,
      updatedAt: nowMs,
    },
  ];
}

function loadEditionsAndRollover(nowMs: number, mailClubSettings?: any): MailClubEdition[] {
  let editions = readJsonArray<MailClubEdition>(EDITIONS_FILE);
  let dirty = false;

  if (editions.length === 0) {
    editions = buildSeedEditions(nowMs, mailClubSettings);
    writeJsonArray(EDITIONS_FILE, editions);
    return editions;
  }

  // Automatically roll over statuses whenever calendar month changes in Europe/Paris
  editions = editions.map((ed) => {
    const computed = computeEffectiveEditionStatus(ed, nowMs);
    let next = ed;
    if (ed.series === "valbrume" && ed.status !== "draft" && ed.status !== computed) {
      dirty = true;
      next = {
        ...next,
        status: computed,
        // Permanently close single-unit sale on rollover to past edition
        allowSinglePurchase: computed === "past" ? false : next.allowSinglePurchase,
        updatedAt: nowMs,
      };
    }
    return next;
  });

  if (dirty) {
    writeJsonArray(EDITIONS_FILE, editions);
  }
  return editions;
}

function loadPerks(): MailClubDigitalPerk[] {
  return readJsonArray<MailClubDigitalPerk>(PERKS_FILE);
}

function stripInternalFileFields(perk: MailClubDigitalPerk): MailClubDigitalPerk {
  return {
    ...perk,
    files: Array.isArray(perk.files)
      ? perk.files.map(({ storageName: _ignore, ...rest }) => rest)
      : [],
  };
}

/**
 * Server-side checkout validation for Mail Club purchases (Europe/Paris strict rules):
 * - fixed_1_month: ONLY current calendar month, Valbrume series, allowSinglePurchase=true, stock > 0
 * - recurring_monthly & fixed_3_months: ALWAYS start strictly on next calendar month (M+1)
 */
export function validateMailClubCheckoutServer(params: {
  planType?: string;
  formulaId?: string;
  formulaName?: string;
  editionId?: string;
  editionMonthKey?: string;
  nowMs?: number;
  mailClubSettings?: any;
}): {
  ok: boolean;
  error?: string;
  statusCode?: number;
  editionId?: string;
  editionMonthKey: string;
  editionMonthKeys: string[];
  formulaKey: "voyageur" | "resident";
} {
  const nowMs = params.nowMs ?? Date.now();
  const planType = String(params.planType || "recurring_monthly").trim();
  const currentKey = getParisCurrentMonthKey(nowMs);
  const nextKey = getParisNextMonthKey(nowMs);
  const formulaKey = resolveFormulaKeyFromText(`${params.formulaId || ""} ${params.formulaName || ""}`);
  const editions = loadEditionsAndRollover(nowMs, params.mailClubSettings);

  if (planType === "fixed_1_month") {
    const requestedKey = String(params.editionMonthKey || "").trim() || currentKey;
    const targetEdition =
      (params.editionId
        ? editions.find((e) => e.id === params.editionId)
        : undefined) ||
      editions.find((e) => e.series === "valbrume" && e.monthKey === requestedKey);

    if (requestedKey < currentKey || (targetEdition && targetEdition.monthKey < currentKey)) {
      return {
        ok: false,
        statusCode: 400,
        error: "Cette édition passée n’est plus disponible à la commande.",
        editionMonthKey: currentKey,
        editionMonthKeys: [],
        formulaKey,
      };
    }

    if (requestedKey > currentKey || (targetEdition && targetEdition.monthKey > currentKey)) {
      return {
        ok: false,
        statusCode: 400,
        error: `Impossible de précommander une édition future à l’unité. L’édition de ${formatEditionMonthLabel(requestedKey, false)} sera disponible à l’achat ponctuel à partir du 1er du mois.`,
        editionMonthKey: currentKey,
        editionMonthKeys: [],
        formulaKey,
      };
    }

    if (!targetEdition) {
      return {
        ok: false,
        statusCode: 400,
        error: "L’édition du mois en cours n’est pas encore disponible à l’achat ponctuel.",
        editionMonthKey: currentKey,
        editionMonthKeys: [],
        formulaKey,
      };
    }

    const avail = computeSinglePurchaseAvailability(targetEdition, formulaKey, nowMs);
    if (!avail.canPurchase) {
      return {
        ok: false,
        statusCode: 400,
        error:
          avail.reason === "sold_out"
            ? `Épuisé : le stock ponctuel de la formule ${formulaKey === "resident" ? "Résident" : "Voyageur"} pour ${formatEditionMonthLabel(currentKey, false)} est complet.`
            : `La vente ponctuelle de l’édition de ${formatEditionMonthLabel(currentKey, false)} est actuellement indisponible.`,
        editionMonthKey: currentKey,
        editionMonthKeys: [],
        formulaKey,
      };
    }

    return {
      ok: true,
      editionId: targetEdition.id,
      editionMonthKey: targetEdition.monthKey,
      editionMonthKeys: [targetEdition.monthKey],
      formulaKey,
    };
  }

  if (planType === "fixed_3_months") {
    return {
      ok: false,
      statusCode: 400,
      error: "Le pack de 3 mois n’est plus proposé. Choisis l’abonnement mensuel ou l’achat à l’unité du mois en cours.",
      editionMonthKey: nextKey,
      editionMonthKeys: [],
      formulaKey,
    };
  }

  // Recurring monthly: ALWAYS starts strictly M+1 (next month in Europe/Paris)
  const duration = 1;
  const monthKeys: string[] = [];
  for (let i = 0; i < duration; i++) {
    monthKeys.push(addMonthsToEditionMonthKey(nextKey, i));
  }
  const nextEdition = editions.find((e) => e.series === "valbrume" && e.monthKey === nextKey);

  return {
    ok: true,
    editionId: nextEdition?.id || getPermanentEditionId("valbrume", nextKey),
    editionMonthKey: nextKey,
    editionMonthKeys: monthKeys,
    formulaKey,
  };
}

/**
 * Increments single-purchase sold counter on verified payment for a current-month 1-month purchase.
 * Never deducts from recurring subscriber / 3-month pack inventory.
 */
export function recordSingleEditionSaleServer(params: {
  editionId?: string;
  editionMonthKey?: string;
  formulaKey: "voyageur" | "resident";
  nowMs?: number;
}): boolean {
  const nowMs = params.nowMs ?? Date.now();
  const currentKey = getParisCurrentMonthKey(nowMs);
  const editions = loadEditionsAndRollover(nowMs);
  const targetIdx = editions.findIndex(
    (e) =>
      (params.editionId && e.id === params.editionId) ||
      (!params.editionId && e.series === "valbrume" && e.monthKey === (params.editionMonthKey || currentKey))
  );
  if (targetIdx < 0) return false;
  const ed = editions[targetIdx];
  if (ed.series !== "valbrume" || ed.monthKey !== currentKey) return false;

  const updated: MailClubEdition = {
    ...ed,
    singleSoldVoyageur:
      params.formulaKey === "voyageur"
        ? Math.max(0, Number(ed.singleSoldVoyageur || 0)) + 1
        : ed.singleSoldVoyageur,
    singleSoldResident:
      params.formulaKey === "resident"
        ? Math.max(0, Number(ed.singleSoldResident || 0)) + 1
        : ed.singleSoldResident,
    updatedAt: nowMs,
  };
  editions[targetIdx] = updated;
  writeJsonArray(EDITIONS_FILE, editions);
  return true;
}

export function registerMailClubEditionRoutes(
  app: express.Express,
  deps: MailClubServerDeps
): void {
  // 1. PUBLIC EDITIONS OVERVIEW (auto-rollover by Europe/Paris calendar)
  app.get("/api/mail-club/editions/public", (_req, res) => {
    try {
      const nowMs = Date.now();
      const currentMonthKey = getParisCurrentMonthKey(nowMs);
      const nextMonthKey = getParisNextMonthKey(nowMs);
      const all = loadEditionsAndRollover(nowMs, deps.loadMailClubSettings?.());

      const publicViews = all
        .filter((e) => e.publicVisible !== false)
        .map((e) => toEditionPublicView(e, nowMs));

      const nextEdition =
        publicViews.find(
          (e) => e.series === "valbrume" && e.monthKey === nextMonthKey && e.effectiveStatus === "upcoming"
        ) || null;

      const currentEdition =
        publicViews.find(
          (e) => e.series === "valbrume" && e.monthKey === currentMonthKey && e.effectiveStatus === "current"
        ) || null;

      const pastValbrumeEditions = publicViews
        .filter((e) => e.series === "valbrume" && e.monthKey < currentMonthKey)
        .sort((a, b) => b.monthKey.localeCompare(a.monthKey));

      const pastGazetteEditions = publicViews
        .filter((e) => e.series === "snails_gazette")
        .sort((a, b) => b.monthKey.localeCompare(a.monthKey));

      res.json({
        success: true,
        serverTimeMs: nowMs,
        timezone: "Europe/Paris",
        currentMonthKey,
        nextMonthKey,
        nextEdition,
        currentEdition,
        pastValbrumeEditions,
        pastGazetteEditions,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur chargement éditions." });
    }
  });

  // 2. ADMIN EDITIONS CRUD
  app.get("/api/mail-club/editions/admin", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({ success: false, error: "Accès administrateur requis." });
      }
      const nowMs = Date.now();
      const editions = loadEditionsAndRollover(nowMs, deps.loadMailClubSettings?.())
        .map((e) => toEditionPublicView(e, nowMs))
        .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
      res.json({
        success: true,
        currentMonthKey: getParisCurrentMonthKey(nowMs),
        nextMonthKey: getParisNextMonthKey(nowMs),
        editions,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur chargement éditions admin." });
    }
  });

  app.post("/api/mail-club/editions/admin", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({ success: false, error: "Accès administrateur requis." });
      }
      const body = req.body?.edition || req.body || {};
      const series: MailClubEditionSeries =
        body.series === "snails_gazette" ? "snails_gazette" : "valbrume";
      const monthKey = String(body.monthKey || "").trim();
      const parsed = parseEditionMonthKey(monthKey);
      if (!parsed) {
        return res.status(400).json({ success: false, error: "Mois invalide (format attendu : AAAA-MM)." });
      }

      const nowMs = Date.now();
      const currentKey = getParisCurrentMonthKey(nowMs);
      const editions = loadEditionsAndRollover(nowMs, deps.loadMailClubSettings?.());

      const requestedId = String(body.id || "").trim();
      const existingIdx = editions.findIndex(
        (e) =>
          (requestedId && e.id === requestedId) ||
          (e.series === series && e.monthKey === monthKey)
      );
      const existing = existingIdx >= 0 ? editions[existingIdx] : undefined;
      const permanentId = existing?.id || getPermanentEditionId(series, monthKey);

      const rawStatus = String(body.status || "").trim();
      let status: MailClubEdition["status"] =
        rawStatus === "draft" || rawStatus === "upcoming" || rawStatus === "current" || rawStatus === "past"
          ? rawStatus
          : computeEffectiveEditionStatus({ monthKey, status: "upcoming", series }, nowMs);
      if (series === "snails_gazette" || monthKey < currentKey) {
        status = "past";
      }

      const allowSinglePurchase =
        series === "valbrume" && monthKey === currentKey && status !== "draft"
          ? Boolean(body.allowSinglePurchase)
          : false;

      const galleryUrls = (Array.isArray(body.galleryUrls) ? body.galleryUrls : [])
        .map((u: any) => sanitizeSafeUrl(String(u || "")))
        .filter((u): u is string => Boolean(u))
        .slice(0, 12);

      const saved: MailClubEdition = {
        id: permanentId,
        monthKey,
        year: parsed.year,
        month: parsed.month,
        series,
        themeTitle: String(body.themeTitle || `Édition de ${formatEditionMonthLabel(monthKey, true)}`)
          .trim()
          .slice(0, 180),
        description: String(body.description || "").trim().slice(0, 3000),
        coverImageUrl: sanitizeSafeUrl(body.coverImageUrl) || "",
        galleryUrls,
        voyageurContents: (Array.isArray(body.voyageurContents) ? body.voyageurContents : [])
          .map((s: any) => String(s || "").trim())
          .filter(Boolean)
          .slice(0, 24),
        residentExtraContents: (Array.isArray(body.residentExtraContents) ? body.residentExtraContents : [])
          .map((s: any) => String(s || "").trim())
          .filter(Boolean)
          .slice(0, 24),
        enrollmentOpenDate: String(body.enrollmentOpenDate || "").trim().slice(0, 20) || undefined,
        enrollmentDeadlineDate: String(body.enrollmentDeadlineDate || "").trim().slice(0, 20) || undefined,
        shippingPeriodLabel: String(body.shippingPeriodLabel || "").trim().slice(0, 160) || undefined,
        singleStockVoyageur: Math.max(0, Math.floor(Number(body.singleStockVoyageur) || 0)),
        singleStockResident: Math.max(0, Math.floor(Number(body.singleStockResident) || 0)),
        // Preserve already recorded single sales counter so edits never accidentally oversell
        singleSoldVoyageur: Math.max(
          0,
          Math.floor(
            body.resetSoldCounters === true
              ? 0
              : Number(existing?.singleSoldVoyageur ?? body.singleSoldVoyageur ?? 0) || 0
          )
        ),
        singleSoldResident: Math.max(
          0,
          Math.floor(
            body.resetSoldCounters === true
              ? 0
              : Number(existing?.singleSoldResident ?? body.singleSoldResident ?? 0) || 0
          )
        ),
        allowSinglePurchase,
        publicVisible: body.publicVisible !== false,
        status,
        digitalPerksSummary: (Array.isArray(body.digitalPerksSummary) ? body.digitalPerksSummary : [])
          .map((s: any) => String(s || "").trim())
          .filter(Boolean)
          .slice(0, 16),
        linkedActivityIds: (Array.isArray(body.linkedActivityIds) ? body.linkedActivityIds : [])
          .map((s: any) => String(s || "").trim())
          .filter(Boolean)
          .slice(0, 16),
        createdAt: existing?.createdAt || nowMs,
        updatedAt: nowMs,
      };

      if (existingIdx >= 0) editions[existingIdx] = saved;
      else editions.push(saved);
      writeJsonArray(EDITIONS_FILE, editions);

      res.json({ success: true, edition: toEditionPublicView(saved, nowMs) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur enregistrement édition." });
    }
  });

  app.delete("/api/mail-club/editions/admin/:id", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({ success: false, error: "Accès administrateur requis." });
      }
      const id = decodeURIComponent(req.params.id || "").trim();
      const editions = readJsonArray<MailClubEdition>(EDITIONS_FILE);
      writeJsonArray(
        EDITIONS_FILE,
        editions.filter((e) => e.id !== id)
      );
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur suppression édition." });
    }
  });

  // 3. ADMIN DIGITAL PERKS CRUD + DIRECT FILE UPLOAD
  app.get("/api/mail-club/digital-perks/admin", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({ success: false, error: "Accès administrateur requis." });
      }
      const perks = loadPerks()
        .map(stripInternalFileFields)
        .sort((a, b) => {
          if (a.monthKey !== b.monthKey) return b.monthKey.localeCompare(a.monthKey);
          return (a.displayOrder || 0) - (b.displayOrder || 0);
        });
      res.json({ success: true, perks });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur chargement avantages numériques." });
    }
  });

  app.post("/api/mail-club/digital-perks/admin", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({ success: false, error: "Accès administrateur requis." });
      }
      const body = req.body?.perk || req.body || {};
      const monthKey = String(body.monthKey || "").trim();
      if (!parseEditionMonthKey(monthKey)) {
        return res.status(400).json({ success: false, error: "Mois invalide (format AAAA-MM)." });
      }
      const title = String(body.title || "").trim().slice(0, 180);
      if (!title) {
        return res.status(400).json({ success: false, error: "Le titre de l’avantage est requis." });
      }

      const nowMs = Date.now();
      const perks = loadPerks();
      const existingId = String(body.id || "").trim();
      const existingIdx = existingId ? perks.findIndex((p) => p.id === existingId) : -1;
      const existing = existingIdx >= 0 ? perks[existingIdx] : undefined;

      const rawType = String(body.type || "custom") as MailClubDigitalPerkType;
      const type: MailClubDigitalPerkType = rawType in DIGITAL_PERK_TYPE_META ? rawType : "custom";
      const validCats: MailClubDigitalPerkCategory[] = [
        "wallpapers",
        "creative_downloads",
        "games_activities",
        "monthly_investigation",
        "rewards",
        "behind_the_scenes",
      ];
      const category: MailClubDigitalPerkCategory = validCats.includes(body.category)
        ? body.category
        : DIGITAL_PERK_TYPE_META[type].defaultCategory;

      const validAudiences: MailClubDigitalPerkAudience[] = [
        "subscribers_all",
        "subscribers_voyageur",
        "subscribers_resident",
        "buyers_all",
        "buyers_voyageur",
        "buyers_resident",
      ];
      const audience: MailClubDigitalPerkAudience = validAudiences.includes(body.audience)
        ? body.audience
        : "buyers_all";

      const status: "draft" | "published" = body.status === "published" ? "published" : "draft";
      const publishedAt =
        body.publishedAt && Number(body.publishedAt) > 0
          ? Number(body.publishedAt)
          : status === "published"
          ? existing?.publishedAt || nowMs
          : existing?.publishedAt;
      const expiresAt =
        body.expiresAt && Number(body.expiresAt) > 0 ? Number(body.expiresAt) : undefined;

      const existingFilesMap = new Map((existing?.files || []).map((f) => [f.id, f]));
      // Keep only files that genuinely exist on server (preserving storageName)
      const incomingFileIds = Array.isArray(body.files)
        ? new Set(body.files.map((f: any) => String(f?.id || "")))
        : null;
      const files: MailClubDigitalPerkFile[] = existing
        ? existing.files.filter((f) => (incomingFileIds ? incomingFileIds.has(f.id) : true))
        : [];
      if (Array.isArray(body.files)) {
        for (const f of body.files) {
          const fid = String(f?.id || "");
          if (fid && !files.some((x) => x.id === fid) && existingFilesMap.has(fid)) {
            files.push(existingFilesMap.get(fid)!);
          }
        }
      }

      const id = existing?.id || `perk_${monthKey}_${crypto.randomBytes(4).toString("hex")}`;
      const saved: MailClubDigitalPerk = {
        id,
        monthKey,
        editionId: String(body.editionId || existing?.editionId || getPermanentEditionId("valbrume", monthKey)),
        title,
        description: String(body.description || "").trim().slice(0, 3000) || undefined,
        type,
        category,
        previewImageUrl: sanitizeSafeUrl(body.previewImageUrl) || undefined,
        files,
        linkUrl: sanitizeSafeUrl(body.linkUrl) || undefined,
        linkLabel: String(body.linkLabel || "").trim().slice(0, 80) || undefined,
        audience,
        publishedAt,
        expiresAt,
        displayOrder: Number.isFinite(Number(body.displayOrder)) ? Math.round(Number(body.displayOrder)) : 0,
        status,
        createdAt: existing?.createdAt || nowMs,
        updatedAt: nowMs,
      };

      if (existingIdx >= 0) perks[existingIdx] = saved;
      else perks.push(saved);
      writeJsonArray(PERKS_FILE, perks);

      res.json({ success: true, perk: stripInternalFileFields(saved) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur enregistrement avantage." });
    }
  });

  app.delete("/api/mail-club/digital-perks/admin/:id", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({ success: false, error: "Accès administrateur requis." });
      }
      const id = decodeURIComponent(req.params.id || "").trim();
      const perks = loadPerks();
      const target = perks.find((p) => p.id === id);
      if (target) {
        for (const f of target.files || []) {
          if (f.storageName) {
            const p = path.resolve(PRIVATE_PERKS_DIR, path.basename(f.storageName));
            if (p.startsWith(PRIVATE_PERKS_DIR + path.sep) && fs.existsSync(p)) {
              try { fs.unlinkSync(p); } catch {}
            }
          }
        }
      }
      writeJsonArray(
        PERKS_FILE,
        perks.filter((p) => p.id !== id)
      );
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur suppression avantage." });
    }
  });

  // Upload or replace a downloadable file inside a digital perk (supports computer & mobile upload)
  app.post("/api/mail-club/digital-perks/admin/upload", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({ success: false, error: "Accès administrateur requis." });
      }
      const perkId = String(req.body?.perkId || "").trim();
      const replaceFileId = String(req.body?.replaceFileId || "").trim();
      const rawFileName = sanitizeFileName(String(req.body?.fileName || "fichier"));
      const rawMime = String(req.body?.mimeType || "application/octet-stream").trim().toLowerCase();
      const rawBase64 = String(req.body?.contentBase64 || "").trim();

      if (!perkId || !rawBase64) {
        return res.status(400).json({ success: false, error: "Fichier ou avantage manquant." });
      }
      const ext = path.extname(rawFileName).toLowerCase();
      if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
        return res.status(400).json({
          success: false,
          error: `Format de fichier non autorisé (${ext || "inconnu"}). Formats acceptés : PNG, JPG, WEBP, GIF, PDF, ZIP, SVG, MP4, MP3, TXT.`,
        });
      }
      const mimeOk = ALLOWED_UPLOAD_MIME_PREFIXES.some((prefix) => rawMime.startsWith(prefix));
      if (!mimeOk) {
        return res.status(400).json({ success: false, error: "Type MIME non autorisé." });
      }

      const cleanedBase64 = rawBase64.includes(",") ? rawBase64.split(",").pop() || "" : rawBase64;
      const buffer = Buffer.from(cleanedBase64, "base64");
      if (!buffer.length || buffer.length > MAX_UPLOAD_BYTES) {
        return res.status(400).json({
          success: false,
          error: "Le fichier doit faire entre 1 octet et 15 Mo.",
        });
      }

      const perks = loadPerks();
      const idx = perks.findIndex((p) => p.id === perkId);
      if (idx < 0) {
        return res.status(404).json({ success: false, error: "Avantage numérique introuvable. Enregistre-le d’abord." });
      }

      if (!fs.existsSync(PRIVATE_PERKS_DIR)) {
        fs.mkdirSync(PRIVATE_PERKS_DIR, { recursive: true });
      }

      const fileId = replaceFileId || `file_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
      const storageName = `${fileId}${ext}`;
      const resolvedPath = path.resolve(PRIVATE_PERKS_DIR, storageName);
      if (!resolvedPath.startsWith(PRIVATE_PERKS_DIR + path.sep)) {
        return res.status(403).json({ success: false, error: "Chemin invalide." });
      }

      // Clean old file if replacing
      const existingPerk = perks[idx];
      const existingFiles = Array.isArray(existingPerk.files) ? [...existingPerk.files] : [];
      if (replaceFileId) {
        const oldIdx = existingFiles.findIndex((f) => f.id === replaceFileId);
        if (oldIdx >= 0 && existingFiles[oldIdx].storageName) {
          const oldPath = path.resolve(PRIVATE_PERKS_DIR, path.basename(existingFiles[oldIdx].storageName!));
          if (oldPath.startsWith(PRIVATE_PERKS_DIR + path.sep) && fs.existsSync(oldPath)) {
            try { fs.unlinkSync(oldPath); } catch {}
          }
        }
      }

      fs.writeFileSync(resolvedPath, buffer);
      const fileEntry: MailClubDigitalPerkFile = {
        id: fileId,
        fileName: rawFileName,
        mimeType: rawMime,
        sizeBytes: buffer.length,
        uploadedAt: Date.now(),
        storageName,
      };

      const replaceIdx = replaceFileId ? existingFiles.findIndex((f) => f.id === replaceFileId) : -1;
      if (replaceIdx >= 0) existingFiles[replaceIdx] = fileEntry;
      else existingFiles.push(fileEntry);

      perks[idx] = { ...existingPerk, files: existingFiles, updatedAt: Date.now() };
      writeJsonArray(PERKS_FILE, perks);

      res.json({ success: true, perk: stripInternalFileFields(perks[idx]) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur téléversement fichier." });
    }
  });

  app.delete("/api/mail-club/digital-perks/admin/:perkId/file/:fileId", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({ success: false, error: "Accès administrateur requis." });
      }
      const perkId = decodeURIComponent(req.params.perkId || "").trim();
      const fileId = decodeURIComponent(req.params.fileId || "").trim();
      const perks = loadPerks();
      const idx = perks.findIndex((p) => p.id === perkId);
      if (idx < 0) return res.status(404).json({ success: false, error: "Avantage introuvable." });

      const targetFile = (perks[idx].files || []).find((f) => f.id === fileId);
      if (targetFile?.storageName) {
        const p = path.resolve(PRIVATE_PERKS_DIR, path.basename(targetFile.storageName));
        if (p.startsWith(PRIVATE_PERKS_DIR + path.sep) && fs.existsSync(p)) {
          try { fs.unlinkSync(p); } catch {}
        }
      }
      perks[idx] = {
        ...perks[idx],
        files: (perks[idx].files || []).filter((f) => f.id !== fileId),
        updatedAt: Date.now(),
      };
      writeJsonArray(PERKS_FILE, perks);
      res.json({ success: true, perk: stripInternalFileFields(perks[idx]) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur suppression fichier." });
    }
  });

  // 4. PROTECTED MEMBER FILE DOWNLOAD (strict server-side auth + edition entitlement check)
  app.get("/api/mail-club/digital-perks/:perkId/file/:fileId", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      if (!authUser) {
        return res.status(401).json({ success: false, error: "Connexion requise pour télécharger ce fichier." });
      }
      const perkId = decodeURIComponent(req.params.perkId || "").trim();
      const fileId = decodeURIComponent(req.params.fileId || "").trim();
      const perks = loadPerks();
      const perk = perks.find((p) => p.id === perkId);
      if (!perk) {
        return res.status(404).json({ success: false, error: "Contenu introuvable." });
      }

      const fileMeta = (perk.files || []).find((f) => f.id === fileId);
      if (!fileMeta || !fileMeta.storageName) {
        return res.status(404).json({ success: false, error: "Fichier introuvable." });
      }

      const cleanEmail = authUser.email.toLowerCase();
      const userSubs = deps
        .loadSubscriptions()
        .filter((s: any) => String(s?.customerEmail || s?.customer?.email || "").trim().toLowerCase() === cleanEmail);
      const entitlements = computeMemberEditionEntitlements(userSubs, Date.now());
      const allowed = canEntitlementAccessPerk(perk, entitlements, Date.now(), authUser.isAdmin);
      if (!allowed) {
        return res.status(403).json({
          success: false,
          error: "Tu ne disposes pas des droits d’accès pour cet avantage numérique.",
        });
      }

      const resolvedPath = path.resolve(PRIVATE_PERKS_DIR, path.basename(fileMeta.storageName));
      if (!resolvedPath.startsWith(PRIVATE_PERKS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
        return res.status(404).json({ success: false, error: "Fichier indisponible sur le serveur." });
      }

      const isInline = String(req.query?.inline || "") === "1" && (fileMeta.mimeType.startsWith("image/") || fileMeta.mimeType === "application/pdf");
      res.setHeader("Content-Type", fileMeta.mimeType || "application/octet-stream");
      res.setHeader("Cache-Control", "private, no-store, max-age=0");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader(
        "Content-Disposition",
        `${isInline ? "inline" : "attachment"}; filename="${sanitizeFileName(fileMeta.fileName).replace(/"/g, "")}"`
      );
      fs.createReadStream(resolvedPath).pipe(res);
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur téléchargement." });
    }
  });

  // 5. MEMBER "MES ÉDITIONS DU MAIL CLUB" (grouped newest first, strictly owned editions only)
  app.get("/api/mail-club/my-editions", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      if (!authUser) {
        return res.status(401).json({ success: false, error: "Connexion requise." });
      }
      const nowMs = Date.now();
      const cleanEmail = authUser.email.toLowerCase();
      const rawPreview = String(req.query?.previewAs || "").trim().toLowerCase();
      const previewAs =
        authUser.isAdmin &&
        (rawPreview === "non_subscriber" || rawPreview === "voyageur" || rawPreview === "resident")
          ? rawPreview
          : "actual";

      if (previewAs === "non_subscriber") {
        return res.json({ success: true, hasAccess: false, editions: [] });
      }

      const userSubs = deps
        .loadSubscriptions()
        .filter((s: any) => String(s?.customerEmail || s?.customer?.email || "").trim().toLowerCase() === cleanEmail);
      const entitlements = computeMemberEditionEntitlements(userSubs, nowMs);

      const editionsAll = loadEditionsAndRollover(nowMs, deps.loadMailClubSettings?.());
      const perksAll = loadPerks();
      const interactions = deps.loadPostInteractions();
      const stampDefs = deps.loadPassportStampDefs();
      const memberStamps = deps
        .loadMemberPassportStamps()
        .filter((r: any) => String(r?.userEmail || "").trim().toLowerCase() === cleanEmail);
      const archiveRewards = deps
        .loadArchiveRewards()
        .filter((r: any) => String(r?.userEmail || "").trim().toLowerCase() === cleanEmail);

      // Strictly show only editions opened up to the current calendar month (Europe/Paris)
      const currentMonthKey = getParisCurrentMonthKey(nowMs);
      const todayParisISO = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Paris",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(nowMs));

      const hasActiveSub = userSubs.some(
        (s: any) =>
          s?.status === "active" ||
          s?.status === "paused" ||
          (s?.status === "cancelled" && Number(s?.nextBillingAt || 0) > nowMs)
      );
      const activeSubFormula: "resident" | "voyageur" = userSubs.some((s: any) => {
        if (s?.status !== "active" && s?.status !== "paused") return false;
        const txt = `${s?.formulaId || ""} ${s?.formulaName || ""}`.toLowerCase();
        return txt.includes("mousquetaire") || txt.includes("resident") || txt.includes("résident");
      })
        ? "resident"
        : "voyageur";

      // For admins in actual mode, also show editions that have published/draft perks so they can review easily
      const monthKeysSet = new Set<string>(Array.from(entitlements.keys()));
      if (authUser.isAdmin && previewAs === "actual") {
        for (const p of perksAll) monthKeysSet.add(p.monthKey);
      }

      // Include any current/past month for which the member already earned a stamp or archive reward
      const unlockedMonthKeys = new Set<string>();
      for (const s of memberStamps) {
        const def = stampDefs.find((d: any) => d?.id === s?.stampId);
        if (def?.editionKey && def.editionKey <= currentMonthKey) {
          unlockedMonthKeys.add(def.editionKey);
          monthKeysSet.add(def.editionKey);
        }
      }
      for (const ar of archiveRewards) {
        const linkedStamp = stampDefs.find((d: any) => d?.archiveRewardId === ar?.id);
        const mkMatch =
          linkedStamp?.editionKey ||
          String(ar?.editionMonthKey || "").match(/^\d{4}-\d{2}$/)?.[0] ||
          String(ar?.id || "").match(/(\d{4}-\d{2})/)?.[1];
        if (mkMatch && mkMatch <= currentMonthKey) {
          unlockedMonthKeys.add(mkMatch);
          monthKeysSet.add(mkMatch);
        }
      }
      // Active subscribers (including M+1 subscriptions started during the current month) see the current edition
      if (hasActiveSub || (authUser.isAdmin && previewAs === "actual")) {
        monthKeysSet.add(currentMonthKey);
      }

      // Remove editions with zero genuine entitlements/unlocks for non-admins, and never show future months before the 1st
      const entries: MailClubMemberEditionEntry[] = [];
      for (const mk of Array.from(monthKeysSet).sort((a, b) => b.localeCompare(a))) {
        if (mk > currentMonthKey) continue;
        const parsed = parseEditionMonthKey(mk);
        if (!parsed) continue;
        const ent = entitlements.get(mk);
        const allowCurrentOrUnlocked =
          unlockedMonthKeys.has(mk) || (mk === currentMonthKey && hasActiveSub);
        if (!ent && !allowCurrentOrUnlocked && !(authUser.isAdmin && previewAs === "actual")) continue;

        const edition = editionsAll.find((e) => e.series === "valbrume" && e.monthKey === mk);
        const monthPerks = perksAll
          .filter((p) => p.monthKey === mk)
          .filter((p) =>
            canEntitlementAccessPerk(
              p,
              entitlements,
              nowMs,
              authUser.isAdmin && previewAs === "actual"
            )
          )
          .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
          .map(stripInternalFileFields);

        // Link existing activities / stamps / archives for this month without duplicating them
        const activityLinks: MailClubMemberEditionActivityLink[] = [];
        for (const def of stampDefs) {
          if (def?.editionKey !== mk) continue;
          if (def?.publishDate && def.publishDate > todayParisISO) continue;
          const linkedInt = def.activityId
            ? interactions.find((i: any) => i.id === def.activityId)
            : null;
          if (linkedInt && Boolean(linkedInt.isDraft)) continue;
          const earnedStamp = memberStamps.find((s: any) => s.stampId === def.id);
          const shortCode = linkedInt?.shortCode || def.activityShortCode || "";
          const requiredTier = String(def.accessTier || "all").toLowerCase();
          const hasResident =
            Boolean(ent?.acquiredFormulas.has("resident")) ||
            (hasActiveSub && activeSubFormula === "resident") ||
            (authUser.isAdmin && previewAs === "actual");
          const hasAny =
            Boolean(ent && ent.acquiredFormulas.size > 0) ||
            hasActiveSub ||
            (authUser.isAdmin && previewAs === "actual");
          if (requiredTier === "resident" && !hasResident && !earnedStamp) continue;
          if (!hasAny && !earnedStamp) continue;
          activityLinks.push({
            id: def.id,
            label: def.activityLabel || linkedInt?.title || def.title || `Activité de ${formatEditionMonthLabel(mk, false)}`,
            kind: "stamp",
            shortCode,
            url: shortCode ? `/poste/${encodeURIComponent(shortCode)}` : "/poste",
            unlocked: Boolean(earnedStamp),
            unlockedAt: earnedStamp ? Number(earnedStamp.unlockedAt) : undefined,
            accessTier: requiredTier === "resident" ? "resident" : requiredTier === "voyageur" ? "voyageur" : "all",
          });
        }

        // Also include earned archives for this month (never leak unearned archive titles!)
        for (const ar of archiveRewards) {
          const linkedStamp = stampDefs.find((d: any) => d?.archiveRewardId === ar?.id);
          const arMonthKey =
            linkedStamp?.editionKey ||
            String(ar?.editionMonthKey || "").match(/^\d{4}-\d{2}$/)?.[0] ||
            String(ar?.id || "").match(/(\d{4}-\d{2})/)?.[1];
          if (arMonthKey !== mk) continue;
          if (activityLinks.some((l) => l.id === ar.id)) continue;
          activityLinks.push({
            id: ar.id,
            label: ar.title || "Document d’archive",
            kind: "archive",
            url: "#compte-archives-valbrume",
            unlocked: true,
            unlockedAt: Number(ar.awardedAt || 0) || undefined,
          });
        }

        const acquiredFormulas = ent
          ? Array.from(ent.acquiredFormulas)
          : hasActiveSub
          ? ([activeSubFormula] as const).slice()
          : authUser.isAdmin
          ? (["resident"] as const).slice()
          : [];
        const purchaseModes = ent
          ? Array.from(ent.purchaseModes)
          : hasActiveSub || authUser.isAdmin
          ? (["recurring"] as const).slice()
          : [];

        entries.push({
          monthKey: mk,
          year: parsed.year,
          month: parsed.month,
          monthLabel: formatEditionMonthLabel(mk, true),
          editionId: edition?.id,
          themeTitle: edition?.themeTitle || `Édition de ${formatEditionMonthLabel(mk, true)}`,
          coverImageUrl: edition?.coverImageUrl || undefined,
          acquiredFormulas,
          purchaseModes,
          perks: monthPerks,
          activityLinks,
          hasNewPerk: monthPerks.some((p) => isPerkNew(p, nowMs)),
        });
      }

      res.json({
        success: true,
        hasAccess: entries.length > 0,
        editions: entries,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur chargement de tes éditions." });
    }
  });
}
