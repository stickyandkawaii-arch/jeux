import express from "express";
import path from "path";
import fs from "fs";
import https from "https";
import crypto from "crypto";
import zlib from "zlib";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import {
  canCompleteBox,
  diagnoseBoxAvailability,
  filterCompatibleCandidates,
  flattenEligibleBoxCandidates,
  generateSurpriseBoxComposition,
  makeBoxVariantKey,
  toPublicCandidate,
  toSelectedBoxItem,
} from "./src/utils/customBoxEngine";
import { syncProductFormatsRegistry } from "./src/utils/illustrationVariants";
import {
  consumePersonalTreasurePromoCode,
  registerTreasureHuntRoutes,
  resolvePersonalTreasurePromoCode,
} from "./src/server/treasureHuntServer";
import { registerValbrumeMapRoutes } from "./src/server/valbrumeMapServer";
import {
  recordSingleEditionSaleServer,
  registerMailClubEditionRoutes,
  validateMailClubCheckoutServer,
} from "./src/server/mailClubEditionsServer";

dotenv.config();
if (fs.existsSync(path.join(process.cwd(), ".env.local"))) {
  dotenv.config({ path: path.join(process.cwd(), ".env.local"), override: true });
}

process.on("unhandledRejection", (reason) => {
  console.error("[Server] Unhandled promise rejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("[Server] Uncaught exception:", err);
});

const GAMES_FILE = path.join(process.cwd(), "shared_games.json");
const SCORES_FILE = path.join(process.cwd(), "shared_scores.json");
const SUBSCRIBERS_FILE = path.join(process.cwd(), "shared_subscribers.json");
const DELETED_GAMES_FILE = path.join(process.cwd(), "deleted_games.json");
const POST_INTERACTIONS_FILE = path.join(process.cwd(), "shared_post_interactions.json");
const POST_LOGS_FILE = path.join(process.cwd(), "shared_post_logs.json");
const POST_SETTINGS_FILE = path.join(process.cwd(), "shared_post_settings.json");
const DELETED_POST_FILE = path.join(process.cwd(), "deleted_post_interactions.json");
const ADVENT_DAYS_FILE = path.join(process.cwd(), "shared_advent_days.json");
const ADVENT_LOGS_FILE = path.join(process.cwd(), "shared_advent_logs.json");
const ADVENT_SETTINGS_FILE = path.join(process.cwd(), "shared_advent_settings.json");
const MAIL_CLUB_SETTINGS_FILE = path.join(process.cwd(), "shared_mail_club_settings.json");
const HOME_SETTINGS_FILE = path.join(process.cwd(), "shared_home_settings.json");
const HOME_DRAFT_SETTINGS_FILE = path.join(process.cwd(), "shared_home_draft_settings.json");
const CONTACT_MESSAGES_FILE = path.join(process.cwd(), "shared_contact_messages.json");
const CONTACT_SETTINGS_FILE = path.join(process.cwd(), "shared_contact_settings.json");
const SHOP_PRODUCTS_FILE = path.join(process.cwd(), "shared_shop_products.json");
const SHOP_SETTINGS_FILE = path.join(process.cwd(), "shared_shop_settings.json");
const SHOP_ORDERS_FILE = path.join(process.cwd(), "shared_shop_orders.json");
const SHOP_BOX_PRIVATE_FILE = path.join(process.cwd(), "shared_shop_box_private.json");
const SHOP_BOX_SURPRISE_SECRETS_FILE = path.join(process.cwd(), "shared_shop_box_surprise_secrets.json");
const SHOP_BOX_RESERVATIONS_FILE = path.join(process.cwd(), "shared_shop_box_reservations.json");
const SHOP_ORDER_SECRETS_FILE = path.join(process.cwd(), "shared_shop_order_secrets.json");
const SHOP_SEEDS_FILE = path.join(process.cwd(), "shared_shop_seeds.json");
const SHOP_DELETED_PRODUCTS_FILE = path.join(process.cwd(), "shared_shop_deleted_products.json");
const PUBLIC_SNAPSHOT_FILE = path.join(process.cwd(), "shared_public_snapshot.json");
const REWARD_FILES_DIR = path.join(process.cwd(), "uploaded_rewards");
const BACKUPS_DIR = path.join(process.cwd(), "backups");

const DEFAULT_POST_SETTINGS = {
  eyebrow: "Mail Club · Sticky & Kawaii",
  heroTitle: "Le Bureau de Poste Virtuel du Mail Club",
  heroSubtitle:
    "Prolongez l’expérience de votre courrier papier : ouvrez les coffres à code du mois, décachetez vos plis secrets et accédez aux résultats réservés aux abonnés.",
  heroImageUrl: "",
  hideHeroImage: false,
};

function loadSharedPostSettings() {
  try {
    if (fs.existsSync(POST_SETTINGS_FILE)) {
      const content = fs.readFileSync(POST_SETTINGS_FILE, "utf-8");
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === "object") {
        return { ...DEFAULT_POST_SETTINGS, ...parsed };
      }
    }
  } catch (e) {}
  return { ...DEFAULT_POST_SETTINGS };
}

function saveSharedPostSettings(settings: any) {
  try {
    const merged = { ...DEFAULT_POST_SETTINGS, ...(settings || {}), updatedAt: Date.now() };
    fs.writeFileSync(POST_SETTINGS_FILE, JSON.stringify(merged, null, 2), "utf-8");
    return merged;
  } catch (e) {
    console.error("Error writing shared_post_settings.json:", e);
    return settings;
  }
}

function loadSharedMailClubSettings() {
  try {
    if (fs.existsSync(MAIL_CLUB_SETTINGS_FILE)) {
      const content = fs.readFileSync(MAIL_CLUB_SETTINGS_FILE, "utf-8");
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    }
  } catch (e) {}
  return null;
}

function saveSharedMailClubSettings(settings: any) {
  try {
    const merged = { ...(settings || {}), updatedAt: Date.now() };
    fs.writeFileSync(MAIL_CLUB_SETTINGS_FILE, JSON.stringify(merged, null, 2), "utf-8");
    return merged;
  } catch (e) {
    console.error("Error writing shared_mail_club_settings.json:", e);
    return settings;
  }
}

function loadSharedHomeSettings() {
  try {
    if (fs.existsSync(HOME_SETTINGS_FILE)) {
      const content = fs.readFileSync(HOME_SETTINGS_FILE, "utf-8");
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    }
  } catch (e) {}
  return null;
}

function saveSharedHomeSettings(settings: any) {
  try {
    const merged = { ...(settings || {}), updatedAt: Date.now() };
    fs.writeFileSync(HOME_SETTINGS_FILE, JSON.stringify(merged, null, 2), "utf-8");
    return merged;
  } catch (e) {
    console.error("Error writing shared_home_settings.json:", e);
    return settings;
  }
}

function loadSharedHomeDraftSettings() {
  try {
    if (fs.existsSync(HOME_DRAFT_SETTINGS_FILE)) {
      const content = fs.readFileSync(HOME_DRAFT_SETTINGS_FILE, "utf-8");
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    }
  } catch (e) {}
  return null;
}

function saveSharedHomeDraftSettings(settings: any) {
  try {
    const merged = { ...(settings || {}), updatedAt: Date.now() };
    fs.writeFileSync(HOME_DRAFT_SETTINGS_FILE, JSON.stringify(merged, null, 2), "utf-8");
    return merged;
  } catch (e) {
    console.error("Error writing shared_home_draft_settings.json:", e);
    return settings;
  }
}

function loadSharedContactSettings() {
  try {
    if (fs.existsSync(CONTACT_SETTINGS_FILE)) {
      const content = fs.readFileSync(CONTACT_SETTINGS_FILE, "utf-8");
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    }
  } catch (e) {}
  return null;
}

function saveSharedContactSettings(settings: any) {
  try {
    const merged = { ...(settings || {}), updatedAt: Date.now() };
    fs.writeFileSync(CONTACT_SETTINGS_FILE, JSON.stringify(merged, null, 2), "utf-8");
    return merged;
  } catch (e) {
    console.error("Error writing shared_contact_settings.json:", e);
    return settings;
  }
}

const DEFAULT_CANONICAL_POST_INTERACTIONS = [
  {
    id: "post-janvier-coffre",
    shortCode: "JANVIER",
    title: "Le Coffre de Janvier 2027",
    monthLabel: "Janvier 2027",
    description:
      "Saisissez le code secret à 4 chiffres décrypté dans votre courrier de Janvier 2027 pour déverrouiller le coffre et vérifier votre résultat.",
    interactionType: "vault_code",
    accessType: "subscribers",
    accessTier: "resident",
    isDraft: false,
    createdAt: 1767225600000,
    updatedAt: 1767225600000,
    config: {
      codeLength: 4,
      secretCode: "2026",
      maxAttempts: 0,
      wrongCodeMessage: "Ce code ne correspond pas au coffre de Janvier 2027. Vérifiez votre décryptage et réessayez.",
      soundEnabled: true,
    },
    resultPage: {
      headline: "Le coffre de Janvier 2027 est ouvert !",
      subtitle: "Courrier du Mail Club · Édition de Janvier 2027",
      body: "Félicitations ! Vous avez trouvé la bonne combinaison du coffre postal.\n\nVoici votre contenu exclusif réservé aux lecteurs attentifs du Mail Club.",
      ctaLabel: "Visiter la boutique Sticky & Kawaii",
      ctaUrl: "https://stickyandkawaii.eu",
      stampTitle: "Bureau de Poste Sticky & Kawaii · Janvier 2027",
    },
    stats: {
      visitsCount: 0,
      unlocksCount: 0,
    },
  },
  {
    id: "post-fevrier-enveloppe",
    shortCode: "FEVRIER",
    title: "La Lettre Cachetée de Février",
    monthLabel: "Février",
    description:
      "Brisez le sceau de cire pour ouvrir l’enveloppe confidentielle déposée au guichet de Février.",
    interactionType: "envelope_reveal",
    accessType: "subscribers",
    isDraft: true,
    createdAt: 1769904000000,
    updatedAt: 1769904000000,
    config: {
      sealColor: "crimson",
      envelopePrompt: "Cliquez sur le cachet de cire rouge pour décacheter votre lettre du mois.",
      requireCodeForEnvelope: false,
      secretCode: "",
      soundEnabled: true,
    },
    resultPage: {
      headline: "Votre pli confidentiel est décacheté",
      subtitle: "Courrier du Mail Club · Édition de Février",
      body: "Bienvenue dans les coulisses du mois de Février ! Vous pouvez personnaliser ce message, ajouter une illustration ou un lien de téléchargement depuis votre espace créateur.",
      stampTitle: "Cachet Officiel · Février",
    },
    stats: {
      visitsCount: 0,
      unlocksCount: 0,
    },
  },
];

function loadDeletedPostIds(): string[] {
  try {
    if (fs.existsSync(DELETED_POST_FILE)) {
      const content = fs.readFileSync(DELETED_POST_FILE, "utf-8");
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) return parsed.map((s) => String(s).toLowerCase().trim());
    }
  } catch (e) {}
  return [];
}

function saveDeletedPostIds(ids: string[]) {
  try {
    fs.writeFileSync(DELETED_POST_FILE, JSON.stringify(Array.from(new Set(ids)), null, 2), "utf-8");
  } catch (e) {}
}

function loadSharedPostInteractions(): any[] {
  const deletedIds = new Set(loadDeletedPostIds());
  const map = new Map<string, any>();

  for (const def of DEFAULT_CANONICAL_POST_INTERACTIONS) {
    if (!deletedIds.has(def.id.toLowerCase()) && !deletedIds.has(def.shortCode.toLowerCase())) {
      map.set(def.id, def);
    }
  }

  try {
    if (fs.existsSync(POST_INTERACTIONS_FILE)) {
      const content = fs.readFileSync(POST_INTERACTIONS_FILE, "utf-8");
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (!item || !item.id) continue;
          const idLow = String(item.id).toLowerCase().trim();
          const codeLow = String(item.shortCode || "").toLowerCase().trim();
          if (deletedIds.has(idLow) || (codeLow && deletedIds.has(codeLow))) continue;
          const existing = map.get(item.id);
          if (!existing || (item.updatedAt || item.createdAt || 0) >= (existing.updatedAt || existing.createdAt || 0)) {
            map.set(item.id, item);
          }
        }
      }
    }
  } catch (e) {}

  return Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

function saveSharedPostInteractions(items: any[]) {
  try {
    const clean = Array.isArray(items) ? items : [];
    fs.writeFileSync(POST_INTERACTIONS_FILE, JSON.stringify(clean, null, 2), "utf-8");
  } catch (e) {
    console.error("Error writing shared_post_interactions.json:", e);
  }
}

function loadSharedPostLogs(): any[] {
  try {
    if (fs.existsSync(POST_LOGS_FILE)) {
      const content = fs.readFileSync(POST_LOGS_FILE, "utf-8");
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [];
}

function saveSharedPostLogs(logs: any[]) {
  try {
    const clean = Array.isArray(logs) ? logs.slice(0, 1000) : [];
    fs.writeFileSync(POST_LOGS_FILE, JSON.stringify(clean, null, 2), "utf-8");
  } catch (e) {
    console.error("Error writing shared_post_logs.json:", e);
  }
}

const DEFAULT_ADVENT_SETTINGS_SERVER = {
  eyebrow: "Édition d’Hiver · Sticky & Kawaii",
  heroTitle: "Le Calendrier de l’Avent de l’Atelier",
  heroSubtitle:
    "Chaque jour de décembre jusqu’au 24, cliquez sur la case du jour pour ouvrir votre pli d’hiver et découvrir une surprise imaginée pour vous.",
  heroImageUrl: "",
  year: 2026,
  month: 12,
  unlockMode: "allow_past_days",
  soundEnabled: true,
  doorOrder: [14, 3, 21, 8, 17, 1, 24, 11, 5, 19, 12, 6, 22, 2, 15, 9, 20, 4, 16, 10, 23, 7, 18, 13],
};

function loadSharedAdventDays(): any[] {
  try {
    if (fs.existsSync(ADVENT_DAYS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ADVENT_DAYS_FILE, "utf-8"));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [];
}

function saveSharedAdventDays(days: any[]) {
  try {
    const clean = Array.isArray(days) ? days : [];
    fs.writeFileSync(ADVENT_DAYS_FILE, JSON.stringify(clean, null, 2), "utf-8");
  } catch (e) {
    console.error("Error writing shared_advent_days.json:", e);
  }
}

function loadSharedAdventSettings() {
  try {
    if (fs.existsSync(ADVENT_SETTINGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ADVENT_SETTINGS_FILE, "utf-8"));
      if (parsed && typeof parsed === "object") {
        return { ...DEFAULT_ADVENT_SETTINGS_SERVER, ...parsed };
      }
    }
  } catch (e) {}
  return { ...DEFAULT_ADVENT_SETTINGS_SERVER };
}

function saveSharedAdventSettings(settings: any) {
  try {
    const merged = { ...DEFAULT_ADVENT_SETTINGS_SERVER, ...(settings || {}), updatedAt: Date.now() };
    fs.writeFileSync(ADVENT_SETTINGS_FILE, JSON.stringify(merged, null, 2), "utf-8");
    return merged;
  } catch (e) {
    console.error("Error writing shared_advent_settings.json:", e);
    return settings;
  }
}

function loadSharedAdventLogs(): any[] {
  try {
    if (fs.existsSync(ADVENT_LOGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ADVENT_LOGS_FILE, "utf-8"));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [];
}

function saveSharedAdventLogs(logs: any[]) {
  try {
    const clean = Array.isArray(logs) ? logs.slice(0, 1500) : [];
    fs.writeFileSync(ADVENT_LOGS_FILE, JSON.stringify(clean, null, 2), "utf-8");
  } catch (e) {
    console.error("Error writing shared_advent_logs.json:", e);
  }
}

function loadDeletedGameIds(): string[] {
  try {
    if (fs.existsSync(DELETED_GAMES_FILE)) {
      const content = fs.readFileSync(DELETED_GAMES_FILE, "utf-8");
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) return parsed.map(s => String(s).toLowerCase().trim());
    }
  } catch (e) {}
  return [];
}

function saveDeletedGameIds(ids: string[]) {
  try {
    fs.writeFileSync(DELETED_GAMES_FILE, JSON.stringify(Array.from(new Set(ids)), null, 2), "utf-8");
  } catch (e) {}
}

function unmarkDeletedGameIdsServer(gamesList: Array<{ id?: string; shortCode?: string }>) {
  try {
    const toRemove = new Set<string>();
    const addVariants = (val?: string) => {
      const clean = String(val || '').trim().toLowerCase();
      if (!clean) return;
      const raw = clean.replace(/^game-/, '');
      toRemove.add(clean);
      if (raw) {
        toRemove.add(raw);
        toRemove.add(`game-${raw}`);
      }
    };
    for (const g of gamesList) {
      if (!g) continue;
      addVariants(g.id);
      addVariants(g.shortCode);
    }
    if (toRemove.size === 0) return;
    const existing = loadDeletedGameIds();
    const filtered = existing.filter(x => !toRemove.has(x));
    if (filtered.length !== existing.length) {
      saveDeletedGameIds(filtered);
    }
  } catch (e) {}
}

function isDeletedGameServer(g: any): boolean {
  if (!g) return false;
  const deletedIds = loadDeletedGameIds();
  if (deletedIds.length === 0) return false;
  const id = String(g.id || '').toLowerCase().trim();
  const shortCode = String(g.shortCode || '').toLowerCase().trim();
  const rawId = id.replace(/^game-/, '');
  return (
    (Boolean(id) && deletedIds.includes(id)) ||
    (Boolean(shortCode) && deletedIds.includes(shortCode)) ||
    (Boolean(rawId) && deletedIds.includes(rawId)) ||
    (Boolean(rawId) && deletedIds.includes(`game-${rawId}`))
  );
}

if (!fs.existsSync(BACKUPS_DIR)) {
  try { fs.mkdirSync(BACKUPS_DIR, { recursive: true }); } catch (e) {}
}

function isSampleGameServer(g: any): boolean {
  if (!g) return false;
  const id = String(g.id || '').toLowerCase();
  const code = String(g.shortCode || '').toLowerCase();

  if (id === 'game-178868' || code === '178868') return false;
  if (id === 'game-phrase01' || code === 'code01') return false;
  if (id === 'game-valbrume01' || code === 'valbru' || code === 'valbrume') return false;
  if (id === 'game-344015' || code === '344015') return false;
  if (id === 'game-maze01' || code === 'laby01') return false;
  if (id === 'sample' || id.startsWith('sample-') || code === 'sample') return true;

  return false;
}

const DEFAULT_CANONICAL_GAMES = [
  {
    id: "game-344015",
    shortCode: "344015",
    title: "Mots mêlés de la grande récolte de Maelle",
    description: "Jeu interactif en ligne pour nos abonnés.",
    gameType: "wordsearch",
    category: "Mots",
    creatorName: "Créateur",
    themeColor: "sky",
    createdAt: 1790411131612,
    updatedAt: 1791475435337,
    accessType: "public",
    isDraft: true,
    featuredInHome: true,
    data: {
      words: ["SEPTEMBRE", "RÉCOLTE", "MAËLLE", "HÉRISSON", "CHAMPIGNON", "AUTOMNE", "POMME", "PANIER", "FEUILLE", "SABLÉS"],
      wordMedia: {},
      clueMode: "words",
      hiddenWord: "MILADY",
      hiddenWordClue: "",
      minGridSize: 12,
      allowedDirections: ["NW", "N", "NE", "E", "SW", "S", "SE"],
      shape: "circle",
      definitionsPosition: "right",
      showFirstLetterClue: false,
      letterCase: "upper",
      removeAccents: true,
      highlightTheme: "pastel",
      regenerateOnEachVisit: true,
      emptyCellsMode: "colored_empty",
      emptyCellColor: "amber"
    },
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  {
    id: "game-valbrume01",
    shortCode: "VALBRU",
    title: "Phrase Codée : Valbrume, le village caché",
    description: "Déchiffrez les symboles mystérieux pour découvrir Valbrume, le village caché entre montagne et forêt !",
    gameType: "coded_phrase",
    category: "Mots",
    creatorName: "Sticky & Kawaii",
    themeColor: "emerald",
    createdAt: 1726507000000,
    updatedAt: 1726507000000,
    accessType: "public",
    isDraft: false,
    featuredInHome: true,
    data: {
      text: "VALBRUME, LE VILLAGE CACHÉ ENTRE MONTAGNE ET FORÊT",
      author: "Les Chroniques de Valbrume",
      codedLetters: ['A', 'B', 'C', 'E', 'F', 'G', 'H', 'I', 'L', 'M', 'N', 'O', 'R', 'T', 'U', 'V'],
      symbolMap: {
        'A': '🌸', 'B': '🌫️', 'C': '🌰', 'E': '🍄', 'F': '🌲', 'G': '🍀',
        'H': '🌿', 'I': '⭐', 'L': '🍃', 'M': '⛰️', 'N': '🌙', 'O': '💎',
        'R': '🦊', 'T': '🏕️', 'U': '🦉', 'V': '🏡'
      },
      showHiddenLettersClue: true
    },
    settings: { allowRetry: true, showLeaderboard: true, allowPngDownload: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  {
    id: "game-178868",
    shortCode: "178868",
    title: "Gazette Septembre 2026",
    description: "Édition spéciale de la Gazette de Septembre 2026 ! Reconstitue le puzzle coulissant interactif en déplaçant les pièces.",
    gameType: "slidingpuzzle",
    category: "Logique",
    creatorName: "Sticky & Kawaii",
    themeColor: "rose",
    createdAt: 1726488000000,
    updatedAt: 1726488000000,
    accessType: "members",
    isDraft: false,
    data: {
      gridSize: 3,
      imageUrl: "/assets/logo.png",
      items: ["1", "2", "3", "4", "5", "6", "7", "8"]
    },
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  }
];

function loadSharedGames(): any[] {
  let games: any[] = [];
  try {
    if (fs.existsSync(GAMES_FILE)) {
      const content = fs.readFileSync(GAMES_FILE, "utf-8");
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) {
        games = parsed.filter(g => !isSampleGameServer(g) && !isDeletedGameServer(g));
      }
    }
  } catch (e) {
    console.error("Error reading shared_games.json:", e);
  }

  const map = new Map<string, any>();
  for (const def of DEFAULT_CANONICAL_GAMES) {
    if (!isDeletedGameServer(def)) {
      map.set(def.id, { ...def });
    }
  }
  for (const g of games) {
    if (g && g.id && !isDeletedGameServer(g)) {
      const existing = map.get(g.id);
      if (existing) {
        map.set(g.id, { ...existing, ...g });
      } else {
        map.set(g.id, g);
      }
    }
  }

  const finalGames = Array.from(map.values())
    .filter(g => !isDeletedGameServer(g) && !isSampleGameServer(g))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  saveSharedGames(finalGames);
  return finalGames;
}

function saveSharedGames(games: any[]) {
  try {
    fs.writeFileSync(GAMES_FILE, JSON.stringify(games, null, 2), "utf-8");
  } catch (e) {
    console.error("Error writing shared_games.json:", e);
  }
}

function loadSharedScores(): any[] {
  try {
    if (fs.existsSync(SCORES_FILE)) {
      const content = fs.readFileSync(SCORES_FILE, "utf-8");
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [];
}

function saveSharedScores(scores: any[]) {
  try {
    fs.writeFileSync(SCORES_FILE, JSON.stringify(scores, null, 2), "utf-8");
  } catch (e) {}
}

function loadSharedSubscribers(): any[] {
  let subscribers: any[] = [];
  try {
    if (fs.existsSync(SUBSCRIBERS_FILE)) {
      const content = fs.readFileSync(SUBSCRIBERS_FILE, "utf-8");
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) {
        subscribers = parsed;
      }
    }
  } catch (e) {
    console.error("Error reading shared_subscribers.json:", e);
  }

  // Ensure default known members & admins are always present
  const defaultAccounts = [
    { email: "talaetleschats07@gmail.com", firstName: "Tala", role: "subscriber", isSubscriber: true, unlockedGameIds: ["game-178868"] },
    { email: "stickyandkawaii@gmail.com", firstName: "Sticky & Kawaii", role: "admin", isSubscriber: true, unlockedGameIds: ["game-178868"] },
    { email: "karinecrea@gmail.com", firstName: "Karine", role: "admin", isSubscriber: true, unlockedGameIds: [] },
    { email: "karinecrea62@gmail.com", firstName: "Karine Créa", role: "admin", isSubscriber: true, unlockedGameIds: [] }
  ];

  for (const acc of defaultAccounts) {
    const existing = subscribers.find(s => s.email && s.email.trim().toLowerCase() === acc.email);
    if (!existing) {
      subscribers.push({ ...acc, lastActive: Date.now(), createdAt: Date.now() });
    } else {
      if (!existing.role && acc.role) existing.role = acc.role;
      if (existing.isSubscriber === undefined && acc.isSubscriber !== undefined) existing.isSubscriber = acc.isSubscriber;
    }
  }

  // Also auto-infer any players who played games from shared_scores.json
  try {
    const scores = loadSharedScores();
    for (const score of scores) {
      if (score.playerName && score.playerName.includes('@')) {
        const cleanEmail = score.playerName.trim().toLowerCase();
        if (!subscribers.some(s => s.email && s.email.trim().toLowerCase() === cleanEmail)) {
          subscribers.push({
            email: cleanEmail,
            role: 'subscriber',
            isSubscriber: true,
            unlockedGameIds: score.gameId ? [score.gameId] : [],
            lastActive: score.completedAt || Date.now(),
            createdAt: score.completedAt || Date.now()
          });
        }
      }
    }
  } catch (e) {}

  return subscribers;
}

function saveSharedSubscribers(subscribers: any[]) {
  try {
    const clean = Array.isArray(subscribers) ? subscribers : [];
    fs.writeFileSync(SUBSCRIBERS_FILE, JSON.stringify(clean, null, 2), "utf-8");
  } catch (e) {
    console.error("Error writing shared_subscribers.json:", e);
  }
}

function createServerBackupSnapshot(games: any[], scores: any[], subscribers?: any[], origin: string = 'manual') {
  try {
    if (!fs.existsSync(BACKUPS_DIR)) {
      fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    }
    const cleanGames = Array.isArray(games) ? games.filter(g => !isSampleGameServer(g)) : loadSharedGames();
    const cleanScores = Array.isArray(scores) ? scores : loadSharedScores();
    const cleanSubscribers = Array.isArray(subscribers) ? subscribers : loadSharedSubscribers();
    const now = new Date();
    const isoString = now.toISOString().replace(/[:.]/g, '-');
    const backupData = {
      version: 2,
      createdAt: Date.now(),
      createdDate: now.toISOString(),
      origin,
      gamesCount: cleanGames.length,
      scoresCount: cleanScores.length,
      subscribersCount: cleanSubscribers.length,
      games: cleanGames,
      scores: cleanScores,
      subscribers: cleanSubscribers
    };

    // Save latest
    fs.writeFileSync(path.join(BACKUPS_DIR, "backup_latest.json"), JSON.stringify(backupData, null, 2), "utf-8");

    // Save timestamped history
    fs.writeFileSync(path.join(BACKUPS_DIR, `backup_${origin}_${isoString}.json`), JSON.stringify(backupData, null, 2), "utf-8");

    // Clean old backups keeping last 20
    const files = fs.readdirSync(BACKUPS_DIR).filter(f => f.startsWith('backup_') && f.endsWith('.json') && f !== 'backup_latest.json');
    if (files.length > 20) {
      files.sort().slice(0, files.length - 20).forEach(oldFile => {
        try { fs.unlinkSync(path.join(BACKUPS_DIR, oldFile)); } catch (e) {}
      });
    }

    return backupData;
  } catch (e) {
    console.error("Error creating server backup snapshot:", e);
    return null;
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Reverse proxy for Firebase Auth handlers
  app.use("/__/auth", (req, res) => {
    let authDomainHost = "gen-lang-client-0395852773.firebaseapp.com";
    try {
      const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
      if (fs.existsSync(cfgPath)) {
        const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf-8"));
        if (cfg?.authDomain) authDomainHost = cfg.authDomain;
      }
    } catch (e) {}

    const targetUrl = new URL(`https://${authDomainHost}/__/auth${req.url}`);
    const proxyReq = https.request(
      targetUrl,
      {
        method: req.method,
        headers: {
          ...req.headers,
          host: authDomainHost,
        },
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
        proxyRes.pipe(res, { end: true });
      }
    );

    proxyReq.on("error", (err) => {
      console.error("Firebase auth proxy error:", err);
      res.status(500).send("Auth proxy error");
    });

    req.pipe(proxyReq, { end: true });
  });

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));

  // Built-in gzip compression for JS, CSS, HTML, JSON and SVG responses (cuts transfer size ~70-80%)
  const COMPRESSIBLE_CONTENT_TYPE =
    /^(text\/|application\/(javascript|x-javascript|json|xml|wasm|manifest\+json)|image\/svg\+xml)/i;
  app.use((req, res, next) => {
    const acceptEncoding = String(req.headers["accept-encoding"] || "");
    if (!/\bgzip\b/i.test(acceptEncoding) || req.method === "HEAD") {
      return next();
    }
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    let gzipStream: zlib.Gzip | null = null;
    let compressionDecided = false;
    let shouldCompress = false;

    const decideCompression = () => {
      if (compressionDecided) return shouldCompress;
      compressionDecided = true;
      if (res.headersSent) return false;
      const status = res.statusCode;
      if (status === 204 || status === 206 || status === 304) return false;
      if (res.getHeader("Content-Encoding")) return false;
      const ct = String(res.getHeader("Content-Type") || "");
      if (!COMPRESSIBLE_CONTENT_TYPE.test(ct) || /text\/event-stream/i.test(ct)) return false;
      const contentLen = Number(res.getHeader("Content-Length") || 0);
      if (contentLen > 0 && contentLen < 1024) return false;

      shouldCompress = true;
      res.removeHeader("Content-Length");
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Vary", "Accept-Encoding");
      gzipStream = zlib.createGzip({ level: 6 });
      gzipStream.on("data", (chunk: Buffer) => {
        origWrite(chunk);
      });
      gzipStream.on("end", () => {
        origEnd();
      });
      gzipStream.on("error", () => {
        if (!res.writableEnded) origEnd();
      });
      res.on("close", () => {
        if (gzipStream && !gzipStream.destroyed) gzipStream.destroy();
      });
      return true;
    };

    res.write = ((chunk: any, encoding?: any, cb?: any): boolean => {
      if (!decideCompression() || !gzipStream) {
        return origWrite(chunk, encoding, cb);
      }
      if (typeof encoding === "function") {
        return gzipStream.write(chunk, encoding);
      }
      return gzipStream.write(chunk, encoding, cb);
    }) as typeof res.write;

    res.end = ((chunk?: any, encoding?: any, cb?: any): typeof res => {
      if (chunk !== undefined && chunk !== null && typeof chunk !== "function") {
        const chunkLen = Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(String(chunk));
        if (!compressionDecided && chunkLen < 1024 && !res.getHeader("Content-Length")) {
          compressionDecided = true;
          shouldCompress = false;
        }
      }
      if (!decideCompression() || !gzipStream) {
        return origEnd(chunk, encoding, cb);
      }
      if (typeof chunk === "function") {
        gzipStream.end(chunk);
      } else if (typeof encoding === "function") {
        gzipStream.end(chunk, encoding);
      } else if (chunk !== undefined && chunk !== null) {
        gzipStream.end(chunk, encoding, cb);
      } else {
        gzipStream.end(cb);
      }
      return res;
    }) as typeof res.end;

    next();
  });

  // Cache content-hashed Vite bundles immutably; keep HTML & dynamic API responses always fresh
  app.use((req, res, next) => {
    if (
      /^\/assets\/.+-[A-Za-z0-9_-]{6,}\.(js|mjs|css|woff2?|ttf|otf|eot|webp|png|jpe?g|gif|svg)$/i.test(
        req.path
      )
    ) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      return next();
    }
    if (/\.(woff2?|ttf|otf|eot)(\?.*)?$/i.test(req.path)) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      return next();
    }
    if (/\.(jpe?g|png|webp|gif|svg|ico)(\?.*)?$/i.test(req.path)) {
      res.setHeader("Cache-Control", "public, max-age=86400");
      return next();
    }
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0, s-maxage=0");
    res.setHeader("CDN-Cache-Control", "no-store, no-cache");
    res.setHeader("Cloudflare-CDN-Cache-Control", "no-store, no-cache");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("Surrogate-Control", "no-store");
    next();
  });

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // =========================================================================
  // ADMIN AUTHENTICATION & SECURITY ENDPOINTS
  // =========================================================================
  const ADMIN_AUTH_FILE = path.join(process.cwd(), "admin_auth.json");
  const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "GazetteAdmin2026!";

  function getAdminPassword(): string {
    try {
      if (fs.existsSync(ADMIN_AUTH_FILE)) {
        const data = JSON.parse(fs.readFileSync(ADMIN_AUTH_FILE, "utf-8"));
        if (data.adminPassword) return data.adminPassword;
      }
    } catch (e) {
      console.error("Error reading admin_auth.json:", e);
    }
    return DEFAULT_ADMIN_PASSWORD;
  }

  function setAdminPassword(newPassword: string) {
    try {
      fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify({ adminPassword: newPassword, updatedAt: Date.now() }, null, 2), "utf-8");
    } catch (e) {
      console.error("Error writing admin_auth.json:", e);
    }
  }

  const activeAdminTokens = new Map<string, { email: string; expiresAt: number; authenticatedVia: 'google' | 'password' }>();

  function isAuthorizedAdminEmail(email?: string): boolean {
    if (!email) return false;
    const clean = email.toLowerCase().trim();
    return clean === 'stickyandkawaii@gmail.com' || clean === 'karinecrea@gmail.com' || clean === 'karinecrea62@gmail.com';
  }

  app.post("/api/admin/login", (req, res) => {
    try {
      const { email, password } = req.body;
      const cleanEmail = (email || '').toLowerCase().trim();

      if (!isAuthorizedAdminEmail(cleanEmail)) {
        return res.status(403).json({ success: false, error: "Adresse e-mail non autorisée pour le studio d'administration." });
      }

      const masterPassword = getAdminPassword();
      if (!password || password.trim() !== masterPassword.trim()) {
        return res.status(401).json({ success: false, error: "Mot de passe administrateur incorrect." });
      }

      const token = `adm_${Math.random().toString(36).substring(2)}_${Date.now()}`;
      activeAdminTokens.set(token, {
        email: cleanEmail,
        expiresAt: Date.now() + 7 * 24 * 3600 * 1000,
        authenticatedVia: 'password'
      });

      return res.json({ success: true, token, email: cleanEmail });
    } catch (e: any) {
      console.error("Admin login error:", e);
      return res.status(500).json({ success: false, error: "Erreur serveur lors de la connexion admin." });
    }
  });

  app.post("/api/admin/google-session", (req, res) => {
    try {
      const { email } = req.body;
      const cleanEmail = (email || '').toLowerCase().trim();

      if (!isAuthorizedAdminEmail(cleanEmail)) {
        return res.status(403).json({ success: false, error: "Adresse non autorisée pour l'accès administrateur." });
      }

      const token = `adm_goog_${Math.random().toString(36).substring(2)}_${Date.now()}`;
      activeAdminTokens.set(token, {
        email: cleanEmail,
        expiresAt: Date.now() + 7 * 24 * 3600 * 1000,
        authenticatedVia: 'google'
      });

      return res.json({ success: true, token, email: cleanEmail });
    } catch (e: any) {
      console.error("Google admin session error:", e);
      return res.status(500).json({ success: false, error: "Erreur lors de la validation Google admin." });
    }
  });

  app.post("/api/admin/verify-token", (req, res) => {
    try {
      const { token, email } = req.body;
      if (!token) return res.json({ valid: false });

      const session = activeAdminTokens.get(token);
      if (!session) {
        // If server restarted, accept valid prefix if email matches
        if (token.startsWith('adm_') && isAuthorizedAdminEmail(email)) {
          return res.json({ valid: true });
        }
        return res.json({ valid: false });
      }

      if (Date.now() > session.expiresAt) {
        activeAdminTokens.delete(token);
        return res.json({ valid: false, error: "Session expirée" });
      }

      if (email && session.email !== email.toLowerCase().trim()) {
        return res.json({ valid: false, error: "Email non correspondant" });
      }

      return res.json({ valid: true });
    } catch (e) {
      return res.json({ valid: false });
    }
  });

  app.post("/api/admin/change-password", (req, res) => {
    try {
      const { token, currentPassword, newPassword } = req.body;
      if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({ success: false, error: "Le nouveau mot de passe doit comporter au moins 6 caractères." });
      }

      const masterPassword = getAdminPassword();
      const isTokenValid = token && activeAdminTokens.has(token);
      const isCurrentPasswordValid = currentPassword && currentPassword.trim() === masterPassword.trim();

      if (!isTokenValid && !isCurrentPasswordValid) {
        return res.status(401).json({ success: false, error: "Non autorisé. Mot de passe actuel incorrect." });
      }

      setAdminPassword(newPassword.trim());
      return res.json({ success: true, message: "Mot de passe administrateur mis à jour avec succès !" });
    } catch (e: any) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  app.post("/api/admin/logout", (req, res) => {
    try {
      const { token } = req.body;
      if (token) activeAdminTokens.delete(token);
      return res.json({ success: true });
    } catch (e) {
      return res.json({ success: true });
    }
  });


  // GET all shared games
  app.get("/api/games", (req, res) => {
    const games = loadSharedGames();
    res.json({ success: true, games });
  });

  // Verify access before launching a reserved game
  app.post("/api/verify-game-access", (req, res) => {
    try {
      const { gameId, shortCode, userEmail, code, unlockedGameIds, isSubscriber } = req.body;
      const cleanEmail = (userEmail || '').trim().toLowerCase();
      const isAdmin = cleanEmail === 'stickyandkawaii@gmail.com' || cleanEmail === 'karinecrea@gmail.com' || cleanEmail === 'karinecrea62@gmail.com';

      const games = loadSharedGames();
      const game = games.find(g => 
        (gameId && g.id === gameId) || 
        (shortCode && g.shortCode === shortCode) || 
        (gameId && g.id === `game-${gameId}`)
      );

      // If game is not found or is explicitly public, access is granted
      if (!game || game.accessType === 'public') {
        return res.json({ allowed: true, accessType: 'public' });
      }

      // If user is admin, access is granted
      if (isAdmin) {
        return res.json({ allowed: true, accessType: 'members', reason: 'admin' });
      }

      // If a valid code is provided that matches the game
      if (code) {
        const cleanCode = String(code).trim().toLowerCase();
        if (
          cleanCode === String(game.shortCode || '').toLowerCase() ||
          cleanCode === String(game.id || '').replace('game-', '').toLowerCase() ||
          (cleanCode === '178868' && (game.id === 'game-178868' || game.shortCode === '178868'))
        ) {
          return res.json({ allowed: true, accessType: 'members', reason: 'valid_code' });
        }
      }

      // Check subscriber status or unlocked games list
      if (isSubscriber === true) {
        return res.json({ allowed: true, accessType: 'members', reason: 'subscriber' });
      }
      if (Array.isArray(unlockedGameIds) && (unlockedGameIds.includes(game.id) || (game.shortCode && unlockedGameIds.includes(game.shortCode)))) {
        return res.json({ allowed: true, accessType: 'members', reason: 'unlocked_by_code' });
      }

      return res.status(403).json({
        allowed: false,
        accessType: 'members',
        error: "Ce jeu est réservé aux abonnés du Club des Mousquetaires."
      });
    } catch (err: any) {
      return res.status(500).json({ allowed: false, error: err.message });
    }
  });

  // GET single game by ID or shortCode
  app.get("/api/games/:codeOrId", (req, res) => {
    const { codeOrId } = req.params;
    const games = loadSharedGames();
    const found = games.find(g => 
      g.id === codeOrId || 
      g.shortCode === codeOrId || 
      (g.id && g.id.replace('game-', '').slice(0, 6) === codeOrId) ||
      (g.id && g.id.slice(0, 6) === codeOrId)
    );
    if (found) {
      return res.json({ success: true, game: found });
    }
    return res.status(404).json({ success: false, error: "Jeu non trouvé" });
  });

  // POST save or update a game (supports large base64 image data)
  app.post("/api/games", (req, res) => {
    try {
      const incomingGame = req.body;
      if (!incomingGame || !incomingGame.title) {
        return res.status(400).json({ success: false, error: "Données de jeu invalides" });
      }

      // If this game ID / shortCode was previously deleted and is now being re-imported or re-created, unmark it!
      unmarkDeletedGameIdsServer([incomingGame]);

      const games = loadSharedGames();
      const normId = (v: any) => String(v || '').trim().toLowerCase().replace(/^game-/, '');
      const normCode = (v: any) => String(v || '').trim().toLowerCase();
      const incomingIdKey = normId(incomingGame.id);
      const incomingCodeKey = normCode(incomingGame.shortCode);
      const existingIdx = games.findIndex(g => {
        const gIdKey = normId(g?.id);
        const gCodeKey = normCode(g?.shortCode);
        return (
          (incomingIdKey && gIdKey && gIdKey === incomingIdKey) ||
          (incomingCodeKey && gCodeKey && gCodeKey === incomingCodeKey)
        );
      });

      if (existingIdx >= 0) {
        games[existingIdx] = {
          ...games[existingIdx],
          ...incomingGame,
          id: games[existingIdx].id || incomingGame.id,
        };
      } else {
        games.unshift(incomingGame);
      }

      saveSharedGames(games);
      res.json({ success: true, game: incomingGame });
    } catch (err: any) {
      console.error("Error saving game:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur sauvegarde jeu" });
    }
  });

  // DELETE a game
  app.delete("/api/games/:id", (req, res) => {
    try {
      const { id } = req.params;
      const cleanId = decodeURIComponent(id).trim();
      const shortCode = cleanId.replace('game-', '');

      let deletedIds = loadDeletedGameIds();
      deletedIds.push(cleanId.toLowerCase(), shortCode.toLowerCase(), `game-${shortCode.toLowerCase()}`);
      saveDeletedGameIds(deletedIds);

      let games = loadSharedGames();
      games = games.filter(g => !isDeletedGameServer(g) && g.id !== cleanId && g.id !== `game-${cleanId}` && g.shortCode !== cleanId && g.shortCode !== shortCode);
      saveSharedGames(games);
      res.json({ success: true });
    } catch (err: any) {
      console.error("Error deleting game:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur suppression jeu" });
    }
  });

  // =========================================================================
  // BUREAU DE POSTE VIRTUEL (MAIL CLUB INTERACTIONS & LOGS) ENDPOINTS
  // =========================================================================

  // Server-only answer keys for municipal investigation reports (NEVER exposed to the client)
  const normalizeReportText = (val: unknown): string =>
    String(val || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const normalizeReportArchiveCode = (val: unknown): string =>
    String(val || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");

  const FRENCH_MONTH_MAP: Record<string, string> = {
    janvier: "01",
    janv: "01",
    fevrier: "02",
    fevr: "02",
    fev: "02",
    mars: "03",
    avril: "04",
    avr: "04",
    mai: "05",
    juin: "06",
    juillet: "07",
    juil: "07",
    aout: "08",
    septembre: "09",
    sept: "09",
    sep: "09",
    octobre: "10",
    oct: "10",
    novembre: "11",
    nov: "11",
    decembre: "12",
    dec: "12",
  };

  const normalizeFrenchMonth = (rawMonth: unknown): string => {
    const clean = normalizeReportText(rawMonth);
    if (!clean) return "";
    if (/^\d{1,2}$/.test(clean)) {
      const n = Number(clean);
      if (n >= 1 && n <= 12) return String(n).padStart(2, "0");
    }
    return FRENCH_MONTH_MAP[clean] || clean;
  };

  const normalizeReportDate = (val: unknown): string => {
    // Support structured { day, month, year } 3-field date inputs
    if (val && typeof val === "object" && !Array.isArray(val)) {
      const obj = val as Record<string, unknown>;
      const d = String(obj.day || "").replace(/\D/g, "");
      const m = normalizeFrenchMonth(obj.month);
      const y = String(obj.year || "").replace(/\D/g, "");
      if (!d || !m || !y) return "";
      const dn = Number(d);
      if (dn < 1 || dn > 31 || !/^\d{2}$/.test(m) || y.length !== 4) return "";
      return `${y}-${m}-${String(dn).padStart(2, "0")}`;
    }

    const raw = String(val || "").trim();
    if (!raw) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

    const frNum = raw.match(/^(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{4})$/);
    if (frNum) {
      return `${frNum[3]}-${frNum[2].padStart(2, "0")}-${frNum[1].padStart(2, "0")}`;
    }

    // e.g. "24 octobre 1958"
    const frWord = normalizeReportText(raw).match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/);
    if (frWord) {
      const mm = normalizeFrenchMonth(frWord[2]);
      if (/^\d{2}$/.test(mm)) {
        return `${frWord[3]}-${mm}-${frWord[1].padStart(2, "0")}`;
      }
    }
    return raw;
  };

  const normalizeBoxNumber = (val: unknown): string =>
    String(val || "")
      .toLowerCase()
      .replace(/caisse|numero|num|n°|no|#/g, "")
      .replace(/\D/g, "")
      .replace(/^0+(?=\d)/, "");

  // Tolerant 4-group synonym validation for Q2 (causes of closure + reason it never reopened)
  const validateMoulinCauses = (raw: unknown): boolean => {
    const text = normalizeReportText(raw);
    if (text.length < 15) return false;

    const hasSecurity =
      /(securit|proteg|protect|mecanism|non securis|insuffisamment securis|danger|rouage|engrenage|accident)/.test(
        text
      );
    const hasElectricity =
      /(electri|cablage|circuit|branchement|installation.*vetust|reseau.*vetust|fils?.*vetust)/.test(
        text
      );
    const hasSanitary =
      /(sanitair|hygien|salubrit|insalubr|stockage|cereal|farine|grain|exigence)/.test(
        text
      );
    const hasCost =
      /(cout|cher|financier|argent|budget|depense|fonds|moyens?|prix|onereux|trop elev|trop important|ruineu|rentab|inabordab|somme|reparation|frais|investiss)/.test(
        text
      );

    return hasSecurity && hasElectricity && hasSanitary && hasCost;
  };

  const MUNICIPAL_REPORT_VALIDATORS: Record<
    string,
    {
      validate: (answers: Record<string, any>) => Record<string, boolean>;
      defaultResultPage: Record<string, any>;
    }
  > = {
    "post-valbrume-moulin-2027-02": {
      validate: (answers: Record<string, any>) => {
        const q1Date = normalizeReportDate(answers?.q1);
        const q2Ok = validateMoulinCauses(answers?.q2);
        const q3Date = normalizeReportDate(answers?.q3);
        const q4Date = normalizeReportDate(answers?.q4);

        // Q5: two box numbers (14 and 19) in any order
        let b1 = "";
        let b2 = "";
        if (answers?.q5 && typeof answers.q5 === "object" && !Array.isArray(answers.q5)) {
          b1 = normalizeBoxNumber(answers.q5.box1);
          b2 = normalizeBoxNumber(answers.q5.box2);
        } else if (Array.isArray(answers?.q5)) {
          b1 = normalizeBoxNumber(answers.q5[0]);
          b2 = normalizeBoxNumber(answers.q5[1]);
        } else if (typeof answers?.q5 === "string") {
          const nums = answers.q5.match(/\d+/g) || [];
          b1 = normalizeBoxNumber(nums[0] || "");
          b2 = normalizeBoxNumber(nums[1] || "");
        }
        const q5Ok =
          (b1 === "14" && b2 === "19") || (b1 === "19" && b2 === "14");

        // Q6: É. Lambert / E. Lambert / E Lambert / Lambert
        const q6Norm = normalizeReportText(answers?.q6);
        const q6Ok = q6Norm === "e lambert" || q6Norm === "lambert";

        // Q7: D-178 (spaces & dashes optional)
        const q7Code = normalizeReportArchiveCode(answers?.q7);

        // Q8: B-3-T12 (spaces & dashes optional)
        const q8Code = normalizeReportArchiveCode(answers?.q8);

        // Q9: 15 septembre 1998
        const q9Date = normalizeReportDate(answers?.q9);

        return {
          q1: q1Date === "1958-10-24",
          q2: q2Ok,
          q3: q3Date === "1958-10-22",
          q4: q4Date === "1958-10-23",
          q5: q5Ok,
          q6: q6Ok,
          q7: q7Code === "D178",
          q8: q8Code === "B3T12",
          q9: q9Date === "1998-09-15",
        };
      },
      defaultResultPage: {
        headline: "Mission accomplie — Les plans du moulin ont été retrouvés",
        subtitle: "MAIRIE DE VALBRUME",
        body: "Madame, Monsieur,\n\nGrâce à votre rapport, les archives municipales ont pu retrouver les plans du mécanisme de l’ancien moulin de Valbrume. Ces documents nous permettront de mieux comprendre son fonctionnement et d’étudier les possibilités de préserver ce précieux patrimoine.\n\nEn remerciement de votre aide, j’ai demandé aux archives municipales de vous transmettre une reproduction du document retrouvé. Vous pourrez désormais la conserver dans votre collection personnelle.\n\nJe vous remercie pour votre contribution à la mémoire de notre village.",
        stampTitle: "Archives municipales · Mairie de Valbrume",
        bodyFontStyle: "standard",
        signatureName: "Henri Delcourt",
        signatureTitle: "Maire de Valbrume",
      },
    },
  };

  // =========================================================================
  // PROTECTED MUNICIPAL ARCHIVES & REWARD COLLECTION (OUTSIDE public/)
  // =========================================================================
  const PRIVATE_ARCHIVES_DIR = path.join(process.cwd(), "private_archives");
  const SHARED_ARCHIVE_REWARDS_FILE = path.join(
    process.cwd(),
    "shared_archive_rewards.json"
  );

  const ARCHIVE_REWARD_CATALOG: Record<
    string,
    {
      id: string;
      interactionId: string;
      title: string;
      editionLabel: string;
      files: {
        png: { fileName: string; mimeType: string };
        pdf: { fileName: string; mimeType: string };
      };
    }
  > = {
    "valbrume-janvier-rapport-1932": {
      id: "valbrume-janvier-rapport-1932",
      interactionId: "post-janvier-coffre",
      title: "Le rapport confidentiel d’Auguste",
      editionLabel: "Janvier 2027",
      files: {
        png: {
          fileName: "rapport-enquete-1932-valbrume.png",
          mimeType: "image/png",
        },
        pdf: {
          fileName: "Valbrume_Rapport_enquete_1932.pdf",
          mimeType: "application/pdf",
        },
      },
    },
    "valbrume-moulin-plans-2027-02": {
      id: "valbrume-moulin-plans-2027-02",
      interactionId: "post-valbrume-moulin-2027-02",
      title: "Les plans retrouvés du moulin",
      editionLabel: "Février 2027",
      files: {
        png: {
          fileName: "plans-retrouves-moulin-valbrume.png",
          mimeType: "image/png",
        },
        pdf: {
          fileName: "plans-retrouves-moulin-valbrume.pdf",
          mimeType: "application/pdf",
        },
      },
    },
  };

  function getArchiveRewardIdForInteraction(interactionId: string): string | null {
    const entry = Object.values(ARCHIVE_REWARD_CATALOG).find(
      (r) => r.interactionId === interactionId
    );
    return entry?.id || null;
  }

  function loadSharedArchiveRewards(): any[] {
    try {
      if (fs.existsSync(SHARED_ARCHIVE_REWARDS_FILE)) {
        const parsed = JSON.parse(
          fs.readFileSync(SHARED_ARCHIVE_REWARDS_FILE, "utf-8")
        );
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.error("Failed to read shared_archive_rewards.json:", e);
    }
    return [];
  }

  function saveSharedArchiveRewards(rewards: any[]) {
    fs.writeFileSync(
      SHARED_ARCHIVE_REWARDS_FILE,
      JSON.stringify(rewards, null, 2),
      "utf-8"
    );
  }

  function getArchiveFilePresence(rewardId: string): {
    hasPng: boolean;
    hasPdf: boolean;
  } {
    const def = ARCHIVE_REWARD_CATALOG[rewardId];
    if (!def) return { hasPng: false, hasPdf: false };
    const pngPath = path.join(PRIVATE_ARCHIVES_DIR, def.files.png.fileName);
    const pdfPath = path.join(PRIVATE_ARCHIVES_DIR, def.files.pdf.fileName);
    return {
      hasPng: fs.existsSync(pngPath),
      hasPdf: fs.existsSync(pdfPath),
    };
  }

  function decorateArchiveReward(record: any) {
    const presence = getArchiveFilePresence(record.id);
    return {
      id: record.id,
      interactionId: record.interactionId,
      userEmail: record.userEmail,
      title: record.title,
      editionLabel: record.editionLabel,
      awardedAt: record.awardedAt,
      hasPng: presence.hasPng,
      hasPdf: presence.hasPdf,
    };
  }

  async function queryFirestoreEqualsServer(
    collectionName: string,
    fieldPath: string,
    stringValue: string,
    bearerToken?: string
  ): Promise<any[]> {
    const fbCfg = getFirebaseProjectConfig();
    if (!fbCfg || !stringValue) return [];
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      fbCfg.projectId
    )}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents:runQuery${
      fbCfg.apiKey ? `?key=${encodeURIComponent(fbCfg.apiKey)}` : ""
    }`;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (bearerToken) {
      headers.Authorization = `Bearer ${bearerToken}`;
    }
    try {
      const resp = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: collectionName }],
            where: {
              fieldFilter: {
                field: { fieldPath },
                op: "EQUAL",
                value: { stringValue },
              },
            },
            limit: 50,
          },
        }),
      });
      if (!resp.ok) return [];
      const rows: any = await resp.json().catch(() => []);
      if (!Array.isArray(rows)) return [];
      const out: any[] = [];
      for (const row of rows) {
        const fields = row?.document?.fields;
        if (!fields || typeof fields !== "object") continue;
        const decoded: Record<string, any> = {};
        for (const [k, v] of Object.entries(fields)) {
          decoded[k] = decodeFirestoreRestValueServer(v);
        }
        out.push(decoded);
      }
      return out;
    } catch {
      return [];
    }
  }

  function evaluateMailClubSubscriptions(
    subs: any[],
    cleanEmail: string
  ): { hasActiveSub: boolean; isResident: boolean } {
    let hasActiveSub = false;
    let isResident = false;
    for (const s of subs) {
      const subEmail = String(s?.customerEmail || s?.customer?.email || "")
        .trim()
        .toLowerCase();
      if (subEmail !== cleanEmail) continue;
      if (s?.status !== "active") continue;
      hasActiveSub = true;
      const hay = `${s?.formulaId || ""} ${s?.formulaName || ""}`.toLowerCase();
      if (
        hay.includes("résident") ||
        hay.includes("resident") ||
        hay.includes("mousquetaire") ||
        hay.includes("2")
      ) {
        isResident = true;
      }
    }
    return { hasActiveSub, isResident };
  }

  function getServerMailClubTier(email: string): {
    hasAccess: boolean;
    isAdmin: boolean;
    isResident: boolean;
    isVoyageur: boolean;
  } {
    const clean = String(email || "").trim().toLowerCase();
    if (!clean) {
      return { hasAccess: false, isAdmin: false, isResident: false, isVoyageur: false };
    }
    if (MAIL_CLUB_ADMIN_EMAILS.has(clean)) {
      return { hasAccess: true, isAdmin: true, isResident: true, isVoyageur: true };
    }
    const localSubs = loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE);
    const evaluated = evaluateMailClubSubscriptions(localSubs, clean);
    return {
      hasAccess: evaluated.hasActiveSub,
      isAdmin: false,
      isResident: evaluated.isResident,
      isVoyageur: evaluated.hasActiveSub,
    };
  }

  async function getServerMailClubTierAsync(
    email: string,
    bearerToken?: string,
    uid?: string
  ): Promise<{
    hasAccess: boolean;
    isAdmin: boolean;
    isResident: boolean;
    isVoyageur: boolean;
  }> {
    const clean = String(email || "").trim().toLowerCase();
    if (!clean) {
      return { hasAccess: false, isAdmin: false, isResident: false, isVoyageur: false };
    }
    if (MAIL_CLUB_ADMIN_EMAILS.has(clean)) {
      return { hasAccess: true, isAdmin: true, isResident: true, isVoyageur: true };
    }

    const localSubs = loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE);
    const fsByEmail = await queryFirestoreEqualsServer(
      "shop_subscriptions",
      "customerEmail",
      clean,
      bearerToken
    );
    const fsByUid = uid
      ? await queryFirestoreEqualsServer("shop_subscriptions", "customerUid", uid, bearerToken)
      : [];

    // Deduplicate subscriptions preferring Firestore live status when same id exists
    const byId = new Map<string, any>();
    for (const s of localSubs) {
      const id = String(s?.id || "");
      if (id) byId.set(id, s);
    }
    for (const s of [...fsByEmail, ...fsByUid]) {
      const id = String(s?.id || `${s?.customerEmail || ""}-${s?.formulaId || ""}`);
      byId.set(id, s);
    }
    const evaluated = evaluateMailClubSubscriptions(Array.from(byId.values()), clean);
    return {
      hasAccess: evaluated.hasActiveSub,
      isAdmin: false,
      isResident: evaluated.isResident,
      isVoyageur: evaluated.hasActiveSub,
    };
  }

  function hasServerResidentAccess(email: string): boolean {
    return getServerMailClubTier(email).isResident;
  }

  async function hasServerResidentAccessAsync(
    email: string,
    bearerToken?: string,
    uid?: string
  ): Promise<boolean> {
    const tier = await getServerMailClubTierAsync(email, bearerToken, uid);
    return tier.isResident;
  }

  // ======================================================
  // MON CARNET DE TAMPONS (REWARD STAMPS — SERVER-VERIFIED)
  // ======================================================
  const SHARED_PASSPORT_STAMPS_FILE = path.join(process.cwd(), "shared_passport_stamps.json");
  const SHARED_MEMBER_STAMPS_FILE = path.join(process.cwd(), "shared_member_stamps.json");
  const SHARED_DELETED_PASSPORT_STAMPS_FILE = path.join(
    process.cwd(),
    "shared_deleted_passport_stamps.json"
  );
  const SHARED_STAMP_RESETS_FILE = path.join(process.cwd(), "shared_stamp_resets.json");

  function getResetCutoffTimestamp(
    userEmail: string,
    opts: { stampId?: string; rewardId?: string; interactionId?: string }
  ): number {
    const cleanEmail = String(userEmail || "").trim().toLowerCase();
    if (!cleanEmail) return 0;
    const resets = loadJsonArrayFile(SHARED_STAMP_RESETS_FILE);
    let maxReset = 0;
    for (const r of resets) {
      if (String(r?.userEmail || "").trim().toLowerCase() !== cleanEmail) continue;
      const matches =
        (opts.stampId && r?.stampId === opts.stampId) ||
        (opts.rewardId && r?.rewardId === opts.rewardId) ||
        (opts.interactionId && r?.interactionId === opts.interactionId);
      if (matches) {
        const ts = Number(r?.resetAt) || 0;
        if (ts > maxReset) maxReset = ts;
      }
    }
    return maxReset;
  }

  const DEFAULT_PASSPORT_STAMPS: any[] = [
    {
      id: "stamp-2027-01-coffre-cle",
      editionKey: "2027-01",
      monthLabel: "Janvier 2027",
      title: "Le Coffre et la Clé",
      defaultImageKey: "janvier_coffre_cle",
      inkColor: "navy",
      activityType: "post_interaction",
      activityId: "post-janvier-coffre",
      activityLabel: "Le Coffre de Janvier 2027",
      activityShortCode: "JANVIER",
      unlockCondition: "Ouvrir le coffre final de Janvier 2027 au Bureau de Poste de Valbrume.",
      accessTier: "resident",
      archiveRewardId: "valbrume-janvier-rapport-1932",
      publishDate: "2027-01-01",
      createdAt: 1767225600000,
      updatedAt: 1767225600000,
    },
    {
      id: "stamp-2027-02-roue-moulin",
      editionKey: "2027-02",
      monthLabel: "Février 2027",
      title: "La Roue du Moulin",
      defaultImageKey: "fevrier_roue_moulin",
      inkColor: "burgundy",
      activityType: "post_interaction",
      activityId: "post-valbrume-moulin-2027-02",
      activityLabel: "Les plans disparus du moulin",
      activityShortCode: "MOULIN2027",
      unlockCondition:
        "Transmettre et faire valider l’ensemble des réponses du rapport d’enquête du moulin.",
      accessTier: "resident",
      archiveRewardId: "valbrume-moulin-plans-2027-02",
      publishDate: "2027-02-01",
      createdAt: 1769904000000,
      updatedAt: 1769904000000,
    },
  ];

  function loadDeletedPassportStampIds(): Set<string> {
    return new Set(
      loadJsonArrayFile(SHARED_DELETED_PASSPORT_STAMPS_FILE)
        .map((id: any) => String(id || "").trim())
        .filter(Boolean)
    );
  }

  function saveDeletedPassportStampIds(ids: Set<string>) {
    saveJsonArrayFile(SHARED_DELETED_PASSPORT_STAMPS_FILE, Array.from(ids));
  }

  function loadPassportStampDefinitions(): any[] {
    const deleted = loadDeletedPassportStampIds();
    const saved = loadJsonArrayFile(SHARED_PASSPORT_STAMPS_FILE);
    const byId = new Map<string, any>();

    for (const def of DEFAULT_PASSPORT_STAMPS) {
      if (!deleted.has(def.id)) {
        byId.set(def.id, { ...def });
      }
    }
    for (const item of saved) {
      if (!item || !item.id || deleted.has(String(item.id))) continue;
      const base = byId.get(item.id) || {};
      byId.set(item.id, { ...base, ...item });
    }

    return Array.from(byId.values()).sort((a, b) =>
      String(a.editionKey || "").localeCompare(String(b.editionKey || ""))
    );
  }

  function savePassportStampDefinitions(defs: any[]) {
    saveJsonArrayFile(SHARED_PASSPORT_STAMPS_FILE, defs);
  }

  function loadMemberPassportStamps(): any[] {
    return loadJsonArrayFile(SHARED_MEMBER_STAMPS_FILE);
  }

  function saveMemberPassportStamps(records: any[]) {
    saveJsonArrayFile(SHARED_MEMBER_STAMPS_FILE, records);
  }

  function canTierAccessStamp(
    tier: { hasAccess: boolean; isAdmin: boolean; isResident: boolean; isVoyageur: boolean },
    accessTier: string
  ): boolean {
    if (tier.isAdmin) return true;
    if (!tier.hasAccess) return false;
    if (accessTier === "resident") return tier.isResident;
    if (accessTier === "voyageur") return tier.isVoyageur;
    return true;
  }

  function grantPassportStampIfMissing(
    userEmail: string,
    stampId: string,
    unlockedAt?: number,
    source?: string
  ) {
    const cleanEmail = String(userEmail || "").trim().toLowerCase();
    const cleanStampId = String(stampId || "").trim();
    if (!cleanEmail || !cleanStampId) return null;

    const defs = loadPassportStampDefinitions();
    if (!defs.some((d) => d.id === cleanStampId)) return null;

    const records = loadMemberPassportStamps();
    const existing = records.find(
      (r: any) =>
        String(r?.userEmail || "").trim().toLowerCase() === cleanEmail &&
        String(r?.stampId || "").trim() === cleanStampId
    );
    // Preserve first completion date permanently (never overwrite or duplicate)
    if (existing) return existing;

    const validTs =
      typeof unlockedAt === "number" && Number.isFinite(unlockedAt) && unlockedAt > 0
        ? unlockedAt
        : Date.now();
    const nextRecord = {
      userEmail: cleanEmail,
      stampId: cleanStampId,
      unlockedAt: validTs,
      source: source || "verified",
    };
    records.push(nextRecord);
    saveMemberPassportStamps(records);
    return nextRecord;
  }

  async function resolveFreshPostInteractionServer(
    interactionId: string,
    localInteraction: any,
    bearerToken?: string
  ): Promise<any> {
    if (!interactionId) return localInteraction;
    try {
      const fsDoc = await fetchFirestoreDocServer("post_interactions", interactionId, bearerToken, 10_000);
      if (fsDoc && (fsDoc.id || fsDoc.interactionType || fsDoc.config)) {
        const localTs = Number(localInteraction?.updatedAt || localInteraction?.createdAt || 0);
        const fsTs = Number(fsDoc.updatedAt || fsDoc.createdAt || 0);
        if (!localInteraction || fsTs >= localTs) {
          return { ...(localInteraction || {}), ...fsDoc, id: fsDoc.id || interactionId };
        }
      }
    } catch {
      // Fallback to local interaction if Firestore lookup fails
    }
    return localInteraction;
  }

  function doesLogVerifyPostInteraction(log: any, interaction: any): boolean {
    if (!log || !interaction) return false;
    if (interaction.interactionType === "municipal_report") {
      return true;
    }
    const matchesCode = (rawEntered: any, rawExpected: any): boolean => {
      const expected = String(rawExpected || "").trim();
      if (!expected) return false;
      const entered = String(rawEntered || "").trim();
      const caseSensitive = Boolean(interaction.config?.caseSensitive);
      return caseSensitive
        ? entered === expected
        : entered.toLowerCase() === expected.toLowerCase();
    };
    const matchesAnyAllowedCode = (rawEntered: any): boolean => {
      if (matchesCode(rawEntered, interaction.config?.secretCode)) return true;
      if (Array.isArray(interaction.alternateResults)) {
        for (const alt of interaction.alternateResults) {
          if (alt?.code && matchesCode(rawEntered, alt.code)) return true;
        }
      }
      return false;
    };
    if (interaction.interactionType === "vault_code") {
      const expected = String(interaction.config?.secretCode || "").trim();
      const hasAlt = Array.isArray(interaction.alternateResults) && interaction.alternateResults.some((a: any) => Boolean(String(a?.code || "").trim()));
      if (!expected && !hasAlt) return true;
      return matchesAnyAllowedCode(log.enteredCode);
    }
    if (interaction.interactionType === "envelope_reveal") {
      if (interaction.config?.requireCodeForEnvelope) {
        const expected = String(interaction.config?.secretCode || "").trim();
        const hasAlt = Array.isArray(interaction.alternateResults) && interaction.alternateResults.some((a: any) => Boolean(String(a?.code || "").trim()));
        if (expected || hasAlt) {
          return matchesAnyAllowedCode(log.enteredCode);
        }
      }
      return true;
    }
    return true;
  }

  async function backfillPassportStampsForUser(userEmail: string, bearerToken?: string) {
    const cleanEmail = String(userEmail || "").trim().toLowerCase();
    if (!cleanEmail) return;

    const defs = loadPassportStampDefinitions();
    const interactions = loadSharedPostInteractions();
    const localLogs = loadSharedPostLogs();
    const fsLogs = await queryFirestoreEqualsServer(
      "post_logs",
      "visitorEmail",
      cleanEmail,
      bearerToken
    );
    const logs = [...localLogs, ...fsLogs];
    const archiveRewards = loadSharedArchiveRewards();

    for (const def of defs) {
      const candidateTimestamps: number[] = [];
      const resetCutoff = getResetCutoffTimestamp(cleanEmail, {
        stampId: def.id,
        rewardId: def.archiveRewardId,
        interactionId: def.activityType === "post_interaction" ? def.activityId : undefined,
      });

      // 1. Authoritative archive rewards (e.g. verified Valbrume Moulin report)
      if (def.archiveRewardId) {
        for (const reward of archiveRewards) {
          if (
            String(reward?.userEmail || "").trim().toLowerCase() === cleanEmail &&
            reward?.id === def.archiveRewardId
          ) {
            const ts = Number(reward?.awardedAt);
            if (Number.isFinite(ts) && ts > 0 && ts > resetCutoff) {
              candidateTimestamps.push(ts);
            }
          }
        }
      }

      // 2. Historical verified post_logs (local + Firestore) for matching post_interaction
      if (def.activityType === "post_interaction" && def.activityId) {
        const localInteraction = interactions.find((i: any) => i.id === def.activityId);
        const interaction = await resolveFreshPostInteractionServer(
          def.activityId,
          localInteraction,
          bearerToken
        );
        if (interaction) {
          for (const log of logs) {
            if (log?.interactionId !== def.activityId) continue;
            if (String(log?.visitorEmail || "").trim().toLowerCase() !== cleanEmail) continue;
            if (!doesLogVerifyPostInteraction(log, interaction)) continue;
            const ts = Number(log?.completedAt);
            if (Number.isFinite(ts) && ts > 0 && ts > resetCutoff) {
              candidateTimestamps.push(ts);
            }
          }
        }
      }

      if (candidateTimestamps.length > 0) {
        const earliestTs = Math.min(...candidateTimestamps);
        grantPassportStampIfMissing(cleanEmail, def.id, earliestTs, "backfill");
      }
    }
  }

  function isSafeStampImageUrl(raw: any): boolean {
    const val = String(raw || "").trim();
    if (!val) return true;
    if (val.startsWith("/")) return !val.startsWith("//");
    if (/^https:\/\//i.test(val)) return true;
    if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(val)) return true;
    return false;
  }

  function normalizeStampDefinitionInput(body: any, existing?: any) {
    const idRaw = String(body?.id || existing?.id || "").trim();
    const safeId = (idRaw || `stamp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`)
      .replace(/[^a-zA-Z0-9_-]/g, "-")
      .slice(0, 80);

    const editionKey = String(body?.editionKey || existing?.editionKey || "").trim();
    if (!/^\d{4}-\d{2}$/.test(editionKey)) {
      throw new Error("Format de mois invalide (attendu : AAAA-MM, ex. 2027-03).");
    }

    const monthLabel = String(body?.monthLabel || existing?.monthLabel || "").trim().slice(0, 60);
    const title = String(body?.title || existing?.title || "").trim().slice(0, 120);
    if (!monthLabel || !title) {
      throw new Error("Le mois/année et le nom du tampon sont obligatoires.");
    }

    const publishDate = String(body?.publishDate || existing?.publishDate || `${editionKey}-01`).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(publishDate)) {
      throw new Error("Date de publication invalide (attendu : AAAA-MM-JJ).");
    }

    const imageUrl = String(body?.imageUrl ?? existing?.imageUrl ?? "").trim();
    if (imageUrl && !isSafeStampImageUrl(imageUrl)) {
      throw new Error("Illustration invalide (URL HTTPS, chemin local ou image PNG/JPG/WEBP).");
    }
    if (imageUrl.length > 4 * 1024 * 1024) {
      throw new Error("L’illustration est trop lourde (max 3 Mo).");
    }

    const allowedInk = new Set(["navy", "burgundy", "forest", "gold", "sepia"]);
    const rawInk = String(body?.inkColor || existing?.inkColor || "navy").trim();
    const inkColor = allowedInk.has(rawInk) ? rawInk : "navy";

    const allowedActivity = new Set(["post_interaction", "game", "manual"]);
    const rawActivity = String(body?.activityType || existing?.activityType || "post_interaction").trim();
    const activityType = allowedActivity.has(rawActivity) ? rawActivity : "post_interaction";

    const allowedTier = new Set(["all", "voyageur", "resident"]);
    const rawTier = String(body?.accessTier || existing?.accessTier || "all").trim();
    const accessTier = allowedTier.has(rawTier) ? rawTier : "all";

    const activityId = String(body?.activityId ?? existing?.activityId ?? "").trim().slice(0, 120);
    const activityLabel = String(body?.activityLabel ?? existing?.activityLabel ?? "").trim().slice(0, 140);
    const activityShortCode = String(body?.activityShortCode ?? existing?.activityShortCode ?? "")
      .trim()
      .slice(0, 60);
    const unlockCondition = String(body?.unlockCondition ?? existing?.unlockCondition ?? "")
      .trim()
      .slice(0, 320);

    const allowedDefaultKeys = new Set(["janvier_coffre_cle", "fevrier_roue_moulin", ""]);
    const rawDefaultKey = String(body?.defaultImageKey ?? existing?.defaultImageKey ?? "").trim();
    const defaultImageKey = allowedDefaultKeys.has(rawDefaultKey) ? rawDefaultKey : "";

    return {
      ...(existing || {}),
      id: safeId,
      editionKey,
      monthLabel,
      title,
      imageUrl: imageUrl || undefined,
      defaultImageKey: imageUrl ? "" : defaultImageKey,
      inkColor,
      activityType,
      activityId,
      activityLabel: activityLabel || undefined,
      activityShortCode: activityShortCode || undefined,
      unlockCondition: unlockCondition || "Réussir l’activité associée.",
      accessTier,
      publishDate,
      archiveRewardId: existing?.archiveRewardId || (String(body?.archiveRewardId || "").trim() || undefined),
      createdAt: existing?.createdAt || Date.now(),
      updatedAt: Date.now(),
    };
  }


  function grantArchiveRewardIfMissing(
    userEmail: string,
    rewardId: string,
    awardedAt?: number
  ) {
    const def = ARCHIVE_REWARD_CATALOG[rewardId];
    const cleanEmail = String(userEmail || "").trim().toLowerCase();
    if (!def || !cleanEmail) return null;

    const list = loadSharedArchiveRewards();
    const existing = list.find(
      (r: any) =>
        String(r?.userEmail || "").trim().toLowerCase() === cleanEmail &&
        r?.id === rewardId
    );
    if (existing) return decorateArchiveReward(existing);

    const record = {
      id: def.id,
      interactionId: def.interactionId,
      userEmail: cleanEmail,
      title: def.title,
      editionLabel: def.editionLabel,
      awardedAt: typeof awardedAt === "number" && awardedAt > 0 ? awardedAt : Date.now(),
    };
    list.unshift(record);
    saveSharedArchiveRewards(list);
    return decorateArchiveReward(record);
  }

  async function backfillArchiveRewardsFromLogs(userEmail: string, bearerToken?: string) {
    const cleanEmail = String(userEmail || "").trim().toLowerCase();
    if (!cleanEmail) return;
    const localLogs = loadSharedPostLogs();
    const fsLogs = bearerToken
      ? await queryFirestoreEqualsServer("post_logs", "visitorEmail", cleanEmail, bearerToken)
      : [];
    const logs = [...localLogs, ...fsLogs];
    const interactions = loadSharedPostInteractions();

    for (const def of Object.values(ARCHIVE_REWARD_CATALOG)) {
      const localInteraction = interactions.find((i: any) => i.id === def.interactionId);
      const interaction = await resolveFreshPostInteractionServer(
        def.interactionId,
        localInteraction,
        bearerToken
      );
      const resetCutoff = getResetCutoffTimestamp(cleanEmail, {
        rewardId: def.id,
        interactionId: def.interactionId,
      });
      const matchingLogs = logs.filter((l: any) => {
        if (l?.interactionId !== def.interactionId) return false;
        if (String(l?.visitorEmail || "").trim().toLowerCase() !== cleanEmail) return false;
        if (interaction && !doesLogVerifyPostInteraction(l, interaction)) return false;
        const ts = Number(l?.completedAt) || 0;
        return ts > resetCutoff;
      });
      if (matchingLogs.length > 0) {
        const earliestTs = Math.min(
          ...matchingLogs
            .map((l: any) => Number(l?.completedAt) || Date.now())
            .filter((n: number) => n > 0)
        );
        grantArchiveRewardIfMissing(cleanEmail, def.id, earliestTs);
      }
    }
  }

  function getEarnedArchiveRewardForUser(userEmail: string, rewardId: string) {
    const cleanEmail = String(userEmail || "").trim().toLowerCase();
    if (!cleanEmail) return null;
    backfillArchiveRewardsFromLogs(cleanEmail);
    const list = loadSharedArchiveRewards();
    const found = list.find(
      (r: any) =>
        String(r?.userEmail || "").trim().toLowerCase() === cleanEmail &&
        r?.id === rewardId
    );
    return found ? decorateArchiveReward(found) : null;
  }

  function resolveMunicipalValidatorKey(rawParam: string): string | null {
    const rawId = decodeURIComponent(rawParam || "").trim();
    const lowerId = rawId.toLowerCase();
    if (MUNICIPAL_REPORT_VALIDATORS[rawId]) return rawId;
    const direct = Object.keys(MUNICIPAL_REPORT_VALIDATORS).find(
      (k) => k.toLowerCase() === lowerId
    );
    if (direct) return direct;
    if (lowerId === "moulin2027") return "post-valbrume-moulin-2027-02";
    return null;
  }

  app.get("/api/post-interactions", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      const isAdminCaller = Boolean(authUser?.isAdmin);
      const interactions = loadSharedPostInteractions().map((item) => {
        if (item?.interactionType === "municipal_report") {
          const { expectedAnswers, answerKey, ...safeConfig } = (item.config || {}) as any;
          if (isAdminCaller) {
            return { ...item, config: safeConfig };
          }
          // Never expose completion letter or archive location before server-verified success
          return {
            ...item,
            config: safeConfig,
            resultPage: {
              headline: "",
              body: "",
              stampTitle: item.resultPage?.stampTitle,
              signatureName: item.resultPage?.signatureName,
              signatureTitle: item.resultPage?.signatureTitle,
              signatureImageUrl: item.resultPage?.signatureImageUrl,
            },
          };
        }
        return item;
      });
      const deletedIds = loadDeletedPostIds();
      res.json({ success: true, interactions, deletedIds });
    } catch (err: any) {
      console.error("Error in GET /api/post-interactions:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Server-side Resident access check + auto-restore already-completed mission & reward
  app.get("/api/post-interactions/:id/report-access", async (req, res) => {
    try {
      const validatorKey = resolveMunicipalValidatorKey(req.params.id);
      if (!validatorKey) {
        return res.status(404).json({ success: false, error: "Rapport municipal introuvable." });
      }
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser) {
        return res.status(401).json({
          success: false,
          allowed: false,
          reason: "unauthenticated",
          error:
            "Pour participer à cette enquête et conserver vos découvertes, vous devez être connecté à votre compte Résident.",
        });
      }
      const bearerToken = extractBearerTokenFromReq(req);
      if (!(await hasServerResidentAccessAsync(authUser.email, bearerToken, authUser.uid))) {
        return res.status(403).json({
          success: false,
          allowed: false,
          reason: "not_resident",
          error: "Cette enquête est réservée aux membres Résidents du Club Sticky.",
        });
      }

      const rewardId = getArchiveRewardIdForInteraction(validatorKey);
      const earnedReward = rewardId
        ? getEarnedArchiveRewardForUser(authUser.email, rewardId)
        : null;

      if (!earnedReward) {
        return res.json({
          success: true,
          allowed: true,
          alreadyCompleted: false,
        });
      }

      const validator = MUNICIPAL_REPORT_VALIDATORS[validatorKey];
      const savedList = loadSharedPostInteractions();
      const savedItem = savedList.find((i) => i.id === validatorKey);
      const mergedResultPage = {
        ...validator.defaultResultPage,
        ...(savedItem?.resultPage || {}),
        headline: validator.defaultResultPage.headline,
        subtitle: validator.defaultResultPage.subtitle,
        body: validator.defaultResultPage.body,
      };

      return res.json({
        success: true,
        allowed: true,
        alreadyCompleted: true,
        reward: earnedReward,
        resultPage: mergedResultPage,
      });
    } catch (err: any) {
      console.error("Error in GET /api/post-interactions/:id/report-access:", err);
      res.status(500).json({ success: false, error: "Erreur de vérification des droits d’accès." });
    }
  });

  app.post("/api/post-interactions/:id/validate-report", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser) {
        return res.status(401).json({
          success: false,
          reason: "unauthenticated",
          error:
            "Pour participer à cette enquête et conserver vos découvertes, vous devez être connecté à votre compte Résident.",
        });
      }
      const bearerToken = extractBearerTokenFromReq(req);
      if (!(await hasServerResidentAccessAsync(authUser.email, bearerToken, authUser.uid))) {
        return res.status(403).json({
          success: false,
          reason: "not_resident",
          error: "Cette enquête est réservée aux membres Résidents du Club Sticky.",
        });
      }

      const rawId = decodeURIComponent(req.params.id || "").trim();
      const lowerId = rawId.toLowerCase();
      const answers = req.body?.answers;

      if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
        return res.status(400).json({
          success: false,
          error: "Veuillez compléter le rapport avant transmission.",
        });
      }

      const validatorKey = resolveMunicipalValidatorKey(req.params.id);
      const validator = validatorKey ? MUNICIPAL_REPORT_VALIDATORS[validatorKey] : null;
      if (!validator || !validatorKey) {
        return res.status(404).json({
          success: false,
          error: "Rapport municipal introuvable.",
        });
      }

      const questionResults = validator.validate(answers);
      const resultEntries = Object.entries(questionResults);
      const incorrectIds = resultEntries
        .filter(([, ok]) => !ok)
        .map(([qId]) => qId);
      const passed = incorrectIds.length === 0;

      if (!passed) {
        return res.json({
          success: true,
          passed: false,
          questionResults,
          incorrectIds,
          incorrectCount: incorrectIds.length,
        });
      }

      // Award durable reward idempotently (no duplicates on re-validation!)
      const rewardId = getArchiveRewardIdForInteraction(validatorKey);
      const reward = rewardId
        ? grantArchiveRewardIfMissing(authUser.email, rewardId)
        : null;

      // Also unlock any associated passport stamp permanently (first date preserved)
      const matchingStamps = loadPassportStampDefinitions().filter(
        (d: any) =>
          (d.activityType === "post_interaction" && d.activityId === validatorKey) ||
          (rewardId && d.archiveRewardId === rewardId)
      );
      for (const stamp of matchingStamps) {
        grantPassportStampIfMissing(authUser.email, stamp.id, Date.now(), "municipal_report");
      }

      // Merge admin-customized signature (image/name/title) while keeping the official Mairie letter
      const savedList = loadSharedPostInteractions();
      const savedItem = savedList.find(
        (i) =>
          i.id === validatorKey ||
          String(i.shortCode || "").toLowerCase() === lowerId
      );
      const mergedResultPage = {
        ...validator.defaultResultPage,
        ...(savedItem?.resultPage || {}),
        headline: validator.defaultResultPage.headline,
        subtitle: validator.defaultResultPage.subtitle,
        body: validator.defaultResultPage.body,
      };

      return res.json({
        success: true,
        passed: true,
        questionResults,
        incorrectIds: [],
        incorrectCount: 0,
        resultPage: mergedResultPage,
        reward,
      });
    } catch (err: any) {
      console.error("Error in POST /api/post-interactions/:id/validate-report:", err);
      res.status(500).json({
        success: false,
        error: "Erreur lors de la vérification du rapport municipal.",
      });
    }
  });

  // Member personal archive collection ("Les archives retrouvées de Valbrume")
  app.get("/api/archives/my-collection", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser) {
        return res.status(401).json({
          success: false,
          error: "Connexion requise pour consulter ta collection.",
        });
      }

      const bearerToken = extractBearerTokenFromReq(req);
      const realTier = await getServerMailClubTierAsync(authUser.email, bearerToken, authUser.uid);
      const rawPreview = String(req.query?.previewAs || "").trim().toLowerCase();
      const previewAs =
        realTier.isAdmin &&
        (rawPreview === "non_subscriber" || rawPreview === "voyageur" || rawPreview === "resident")
          ? rawPreview
          : "actual";

      if (
        previewAs === "non_subscriber" ||
        previewAs === "voyageur" ||
        previewAs === "resident"
      ) {
        return res.json({ success: true, rewards: [] });
      }

      await backfillArchiveRewardsFromLogs(authUser.email, bearerToken);
      const cleanEmail = authUser.email.toLowerCase();
      const interactions = loadSharedPostInteractions();

      const todayParisISO = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Paris",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
      const currentParisMonthKey = todayParisISO.slice(0, 7);
      const stampDefs = loadPassportStampDefinitions();

      const list = loadSharedArchiveRewards()
        .filter((r: any) => {
          if (String(r?.userEmail || "").trim().toLowerCase() !== cleanEmail) return false;
          const def = ARCHIVE_REWARD_CATALOG[r?.id];
          if (!def) return false;
          const linked = interactions.find((i: any) => i.id === def.interactionId);
          // If the linked activity is in draft, hide its archive card completely
          if (linked && Boolean(linked.isDraft)) return false;
          // Hide any archive belonging to a future edition (Europe/Paris)
          const idMonthMatch = String(def.id || "").match(/(\d{4}-\d{2})/) || String(def.interactionId || "").match(/(\d{4}-\d{2})/);
          if (idMonthMatch && idMonthMatch[1] > currentParisMonthKey) return false;
          const linkedStamp = stampDefs.find((s: any) => s?.archiveRewardId === def.id);
          if (linkedStamp?.editionKey && linkedStamp.editionKey > currentParisMonthKey) return false;
          if (linkedStamp?.publishDate && linkedStamp.publishDate > todayParisISO) return false;
          return true;
        })
        .map(decorateArchiveReward)
        .sort((a, b) => (b.awardedAt || 0) - (a.awardedAt || 0));

      return res.json({ success: true, rewards: list });
    } catch (err: any) {
      console.error("Error in GET /api/archives/my-collection:", err);
      res.status(500).json({ success: false, error: "Erreur chargement collection." });
    }
  });

  // Protected archive file delivery (verifies auth + earned reward OR admin)
  app.get("/api/archives/:rewardId/file/:format", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser) {
        return res.status(401).json({
          success: false,
          error: "Connexion requise pour accéder à ce document.",
        });
      }

      const rewardId = String(req.params.rewardId || "").trim();
      const format = String(req.params.format || "").trim().toLowerCase();
      const def = ARCHIVE_REWARD_CATALOG[rewardId];
      if (!def || (format !== "png" && format !== "pdf")) {
        return res.status(404).json({ success: false, error: "Document introuvable." });
      }

      const bearerToken = extractBearerTokenFromReq(req);
      await backfillArchiveRewardsFromLogs(authUser.email, bearerToken);
      const earned = getEarnedArchiveRewardForUser(authUser.email, rewardId);
      if (!earned) {
        return res.status(403).json({
          success: false,
          error: "Tu n’as pas encore obtenu ce document d’archive.",
        });
      }

      const fileInfo = def.files[format];
      const filePath = path.resolve(PRIVATE_ARCHIVES_DIR, fileInfo.fileName);
      if (!filePath.startsWith(path.resolve(PRIVATE_ARCHIVES_DIR) + path.sep)) {
        return res.status(403).json({ success: false, error: "Accès refusé." });
      }
      if (!fs.existsSync(filePath) && format === "pdf") {
        // Fallback: restore PDF from Firestore post_reward_files if attached to the linked mission
        const linked = loadSharedPostInteractions().find((i: any) => i.id === def.interactionId);
        const fsFileId = String(linked?.resultPage?.rewardFileId || "").trim();
        if (fsFileId && /^[a-zA-Z0-9_-]+$/.test(fsFileId)) {
          const bearerToken = extractBearerTokenFromReq(req);
          const metaDoc = await fetchFirestoreDocServer("post_reward_files", fsFileId, bearerToken, 60_000);
          let b64 = String(metaDoc?.inlineBase64 || "");
          const chunkCount = Number(metaDoc?.chunkCount || 0);
          if (!b64 && chunkCount > 0 && chunkCount <= 25) {
            const parts: string[] = [];
            for (let i = 0; i < chunkCount; i++) {
              const cDoc = await fetchFirestoreDocServer("post_reward_files", `${fsFileId}__c${i}`, bearerToken, 60_000);
              parts.push(String(cDoc?.data || ""));
            }
            b64 = parts.join("");
          }
          if (b64) {
            const buf = Buffer.from(b64, "base64");
            if (buf.length >= 8 && buf.subarray(0, 5).toString("ascii") === "%PDF-") {
              if (!fs.existsSync(PRIVATE_ARCHIVES_DIR)) {
                fs.mkdirSync(PRIVATE_ARCHIVES_DIR, { recursive: true });
              }
              fs.writeFileSync(filePath, buf);
            }
          }
        }
      }
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({
          success: false,
          error: "Ce fichier d’archive n’a pas encore été déposé par la mairie.",
        });
      }

      res.setHeader("Content-Type", fileInfo.mimeType);
      res.setHeader("Cache-Control", "private, no-store, max-age=0");
      res.setHeader("X-Content-Type-Options", "nosniff");
      const forceInline = String(req.query?.inline || "").trim() === "1";
      res.setHeader(
        "Content-Disposition",
        format === "pdf" && !forceInline
          ? `attachment; filename="${fileInfo.fileName}"`
          : `inline; filename="${fileInfo.fileName}"`
      );
      return fs.createReadStream(filePath).pipe(res);
    } catch (err: any) {
      console.error("Error in GET /api/archives/:rewardId/file/:format:", err);
      res.status(500).json({ success: false, error: "Erreur lecture du document." });
    }
  });

  // Admin-only upload into private_archives/ (validates PNG/PDF magic bytes)
  app.post("/api/archives/:rewardId/upload/:format", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({
          success: false,
          error: "Action réservée à l’administrateur.",
        });
      }

      const rewardId = String(req.params.rewardId || "").trim();
      const format = String(req.params.format || "").trim().toLowerCase();
      const def = ARCHIVE_REWARD_CATALOG[rewardId];
      if (!def || (format !== "png" && format !== "pdf")) {
        return res.status(404).json({ success: false, error: "Cible d’archive invalide." });
      }

      const dataUrl = String(req.body?.dataUrl || "");
      const match = /^data:[^;]+;base64,(.+)$/.exec(dataUrl);
      if (!match) {
        return res.status(400).json({ success: false, error: "Format de fichier invalide." });
      }

      const buffer = Buffer.from(match[1], "base64");
      if (buffer.length < 8 || buffer.length > 25 * 1024 * 1024) {
        return res.status(400).json({
          success: false,
          error: "Taille de fichier invalide (max 25 Mo).",
        });
      }

      if (format === "png") {
        const isPng =
          buffer[0] === 0x89 &&
          buffer[1] === 0x50 &&
          buffer[2] === 0x4e &&
          buffer[3] === 0x47;
        if (!isPng) {
          return res.status(400).json({
            success: false,
            error: "Le fichier déposé n’est pas un PNG valide.",
          });
        }
      } else {
        const isPdf = buffer.subarray(0, 5).toString("ascii") === "%PDF-";
        if (!isPdf) {
          return res.status(400).json({
            success: false,
            error: "Le fichier déposé n’est pas un PDF valide.",
          });
        }
      }

      if (!fs.existsSync(PRIVATE_ARCHIVES_DIR)) {
        fs.mkdirSync(PRIVATE_ARCHIVES_DIR, { recursive: true });
      }
      const fileInfo = def.files[format];
      const filePath = path.resolve(PRIVATE_ARCHIVES_DIR, fileInfo.fileName);
      fs.writeFileSync(filePath, buffer);

      const presence = getArchiveFilePresence(rewardId);
      return res.json({
        success: true,
        fileName: fileInfo.fileName,
        hasPng: presence.hasPng,
        hasPdf: presence.hasPdf,
      });
    } catch (err: any) {
      console.error("Error in POST /api/archives/:rewardId/upload/:format:", err);
      res.status(500).json({ success: false, error: "Erreur lors du dépôt du fichier." });
    }
  });

  // ======================================================
  // PASSPORT STAMPS API ROUTES ("MON CARNET DE TAMPONS")
  // ======================================================
  app.get("/api/passport-stamps/my-booklet", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser) {
        return res.status(401).json({
          success: false,
          hasAccess: false,
          reason: "unauthenticated",
          error: "Connexion requise pour consulter ton carnet de tampons.",
        });
      }

      const bearerToken = extractBearerTokenFromReq(req);
      const realTier = await getServerMailClubTierAsync(authUser.email, bearerToken, authUser.uid);

      // Admin-only profile preview (strictly ignored for non-admins!)
      const rawPreview = String(req.query?.previewAs || "").trim().toLowerCase();
      const previewAs =
        realTier.isAdmin &&
        (rawPreview === "non_subscriber" || rawPreview === "voyageur" || rawPreview === "resident")
          ? rawPreview
          : "actual";

      const effectiveTier =
        previewAs === "non_subscriber"
          ? { hasAccess: false, isAdmin: false, isResident: false, isVoyageur: false }
          : previewAs === "voyageur"
            ? { hasAccess: true, isAdmin: false, isResident: false, isVoyageur: true }
            : previewAs === "resident"
              ? { hasAccess: true, isAdmin: false, isResident: true, isVoyageur: true }
              : realTier;

      // Hide completely from regular shop customers & cancelled subscribers (without deleting history!)
      if (!effectiveTier.hasAccess) {
        return res.status(403).json({
          success: false,
          hasAccess: false,
          isAdmin: realTier.isAdmin,
          reason:
            previewAs === "non_subscriber"
              ? "preview_non_subscriber"
              : "not_mail_club_subscriber",
          error: "Ce carnet est réservé aux membres actifs du Mail Club.",
        });
      }

      const cleanEmail = authUser.email.toLowerCase();
      const isFreshPreviewProfile = previewAs === "voyageur" || previewAs === "resident";

      if (!isFreshPreviewProfile) {
        await backfillArchiveRewardsFromLogs(cleanEmail, bearerToken);
        await backfillPassportStampsForUser(cleanEmail, bearerToken);
      }

      const defs = loadPassportStampDefinitions();
      const unlockedMap = new Map<string, any>();
      if (!isFreshPreviewProfile) {
        const memberRecords = loadMemberPassportStamps().filter(
          (r: any) => String(r?.userEmail || "").trim().toLowerCase() === cleanEmail
        );
        for (const rec of memberRecords) {
          const prev = unlockedMap.get(rec.stampId);
          if (!prev || Number(rec.unlockedAt) < Number(prev.unlockedAt)) {
            unlockedMap.set(rec.stampId, rec);
          }
        }
      }

      const interactions = loadSharedPostInteractions();
      const todayParisISO = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Paris",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
      const currentParisMonthKey = todayParisISO.slice(0, 7);

      const stamps = defs
        .map((def) => {
          const linkedInteraction =
            def.activityType === "post_interaction" && def.activityId
              ? interactions.find((i: any) => i.id === def.activityId)
              : null;

          // If the linked activity is in draft, the stamp MUST NOT appear in the booklet
          if (linkedInteraction && Boolean(linkedInteraction.isDraft)) {
            return null;
          }

          const earned = unlockedMap.get(def.id);
          const unlocked = Boolean(earned);
          const isFutureMonth = Boolean(def.editionKey && def.editionKey > currentParisMonthKey);
          const isPublished = (!def.publishDate || def.publishDate <= todayParisISO) && !isFutureMonth;

          // Strictly hide future/unpublished editions from the member booklet (admins manage scheduled stamps in "Gérer les tampons")
          if (!isPublished) {
            return null;
          }

          const canAccessActivity = canTierAccessStamp(effectiveTier, def.accessTier);

          let completionLetter: any = undefined;
          let reward: any = null;

          if (unlocked && def.archiveRewardId) {
            reward = getEarnedArchiveRewardForUser(cleanEmail, def.archiveRewardId);
          }

          if (
            (unlocked || false) &&
            linkedInteraction?.interactionType === "municipal_report"
          ) {
            const validator = MUNICIPAL_REPORT_VALIDATORS[linkedInteraction.id];
            if (validator) {
              completionLetter = {
                ...validator.defaultResultPage,
                ...(linkedInteraction.resultPage || {}),
                headline: validator.defaultResultPage.headline,
                subtitle: validator.defaultResultPage.subtitle,
                body: validator.defaultResultPage.body,
              };
            }
          }

          return {
            ...def,
            archiveRewardId: unlocked ? def.archiveRewardId : undefined,
            activityLabel: def.activityLabel || linkedInteraction?.title || "",
            activityShortCode: def.activityShortCode || linkedInteraction?.shortCode || "",
            unlocked,
            unlockedAt: earned ? Number(earned.unlockedAt) : undefined,
            canAccessActivity,
            isPublished,
            completionLetter,
            reward,
          };
        })
        .filter(Boolean)
        .sort((a: any, b: any) =>
          String(a.editionKey || "").localeCompare(String(b.editionKey || ""))
        );

      return res.json({
        success: true,
        hasAccess: true,
        isAdmin: realTier.isAdmin,
        isResident: effectiveTier.isResident,
        isVoyageur: effectiveTier.isVoyageur,
        previewAs,
        stamps,
      });
    } catch (err: any) {
      console.error("Error in GET /api/passport-stamps/my-booklet:", err);
      res.status(500).json({ success: false, error: "Erreur chargement du carnet de tampons." });
    }
  });

  app.get("/api/passport-stamps/admin", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({
          success: false,
          error: "Accès réservé à l’administrateur.",
        });
      }
      const rawInteractions = loadSharedPostInteractions();
      const defs = loadPassportStampDefinitions().map((d: any) => {
        const linked =
          d.activityType === "post_interaction" && d.activityId
            ? rawInteractions.find((i: any) => i.id === d.activityId)
            : null;
        return {
          ...d,
          activityIsDraft: Boolean(linked?.isDraft),
        };
      });
      const interactions = rawInteractions.map((i: any) => ({
        id: i.id,
        title: i.title,
        monthLabel: i.monthLabel,
        shortCode: i.shortCode,
        interactionType: i.interactionType,
        accessType: i.accessType,
        accessTier: i.accessTier,
        isDraft: Boolean(i.isDraft),
      }));
      return res.json({ success: true, stamps: defs, activities: interactions });
    } catch (err: any) {
      console.error("Error in GET /api/passport-stamps/admin:", err);
      res.status(500).json({ success: false, error: "Erreur lecture des tampons." });
    }
  });

  app.post("/api/passport-stamps/admin", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({
          success: false,
          error: "Accès réservé à l’administrateur.",
        });
      }
      const incoming = req.body?.stamp || req.body;
      if (!incoming || typeof incoming !== "object") {
        return res.status(400).json({ success: false, error: "Données du tampon invalides." });
      }

      const defs = loadPassportStampDefinitions();
      const existing = incoming.id ? defs.find((d) => d.id === incoming.id) : undefined;
      const normalized = normalizeStampDefinitionInput(incoming, existing);

      // Remove from deleted list if recreating with same id
      const deleted = loadDeletedPassportStampIds();
      if (deleted.has(normalized.id)) {
        deleted.delete(normalized.id);
        saveDeletedPassportStampIds(deleted);
      }

      const nextDefs = defs.filter((d) => d.id !== normalized.id);
      nextDefs.push(normalized);
      nextDefs.sort((a, b) =>
        String(a.editionKey || "").localeCompare(String(b.editionKey || ""))
      );
      savePassportStampDefinitions(nextDefs);

      return res.json({ success: true, stamp: normalized, stamps: nextDefs });
    } catch (err: any) {
      console.error("Error in POST /api/passport-stamps/admin:", err);
      res.status(400).json({
        success: false,
        error: err?.message || "Impossible d’enregistrer ce tampon.",
      });
    }
  });

  app.delete("/api/passport-stamps/admin/:id", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({
          success: false,
          error: "Accès réservé à l’administrateur.",
        });
      }
      const stampId = decodeURIComponent(req.params.id || "").trim();
      if (!stampId) {
        return res.status(400).json({ success: false, error: "Identifiant de tampon manquant." });
      }
      const deleted = loadDeletedPassportStampIds();
      deleted.add(stampId);
      saveDeletedPassportStampIds(deleted);

      const nextDefs = loadPassportStampDefinitions().filter((d) => d.id !== stampId);
      savePassportStampDefinitions(nextDefs);
      return res.json({ success: true, stamps: nextDefs });
    } catch (err: any) {
      console.error("Error in DELETE /api/passport-stamps/admin/:id:", err);
      res.status(500).json({ success: false, error: "Impossible de supprimer ce tampon." });
    }
  });

  app.post("/api/post-interactions", (req, res) => {
    try {
      const incoming = req.body?.interaction || req.body;
      if (!incoming || !incoming.id || !incoming.title) {
        return res.status(400).json({ success: false, error: "Interaction postale invalide." });
      }

      // Remove from deleted list if re-created with same id/shortCode
      const cleanIdLow = String(incoming.id).toLowerCase().trim();
      const cleanCodeLow = String(incoming.shortCode || "").toLowerCase().trim();
      const filteredDeleted = loadDeletedPostIds().filter((d) => d !== cleanIdLow && d !== cleanCodeLow);
      saveDeletedPostIds(filteredDeleted);

      const list = loadSharedPostInteractions();
      const idx = list.findIndex((i) => i.id === incoming.id);
      const savedItem = {
        ...incoming,
        updatedAt: incoming.updatedAt || Date.now(),
        createdAt: incoming.createdAt || Date.now(),
      };

      // Automatically secure uploaded PDF rewards for protected municipal archive missions
      const archiveRewardId = getArchiveRewardIdForInteraction(savedItem.id);
      const rawRewardUrl = String(savedItem?.resultPage?.rewardFileUrl || "").trim();
      if (archiveRewardId && rawRewardUrl.startsWith("/api/reward-files/")) {
        const archiveDef = ARCHIVE_REWARD_CATALOG[archiveRewardId];
        const pathPart = rawRewardUrl.split("?")[0];
        const baseName = path.basename(decodeURIComponent(pathPart));
        const srcPath = path.resolve(REWARD_FILES_DIR, baseName);
        if (
          archiveDef &&
          srcPath.startsWith(path.resolve(REWARD_FILES_DIR) + path.sep) &&
          fs.existsSync(srcPath)
        ) {
          const buf = fs.readFileSync(srcPath);
          const isPdf = buf.length >= 8 && buf.subarray(0, 5).toString("ascii") === "%PDF-";
          const isPng =
            buf.length >= 8 &&
            buf[0] === 0x89 &&
            buf[1] === 0x50 &&
            buf[2] === 0x4e &&
            buf[3] === 0x47;
          if (isPdf || isPng) {
            if (!fs.existsSync(PRIVATE_ARCHIVES_DIR)) {
              fs.mkdirSync(PRIVATE_ARCHIVES_DIR, { recursive: true });
            }
            const targetName = isPdf
              ? archiveDef.files.pdf.fileName
              : archiveDef.files.png.fileName;
            const destPath = path.resolve(PRIVATE_ARCHIVES_DIR, targetName);
            if (destPath.startsWith(path.resolve(PRIVATE_ARCHIVES_DIR) + path.sep)) {
              fs.writeFileSync(destPath, buf);
              try {
                fs.unlinkSync(srcPath);
              } catch {}
            }
            // Strip public URL so the archive file is strictly served via /api/archives/:id/file/:format
            const nextResultPage = { ...(savedItem.resultPage || {}) };
            delete nextResultPage.rewardFileUrl;
            delete nextResultPage.rewardFileId;
            delete nextResultPage.rewardFileName;
            delete nextResultPage.rewardFileLabel;
            delete nextResultPage.rewardFileMimeType;
            savedItem.resultPage = nextResultPage;
          }
        }
      }

      if (idx >= 0) {
        list[idx] = { ...list[idx], ...savedItem };
      } else {
        list.unshift(savedItem);
      }

      saveSharedPostInteractions(list);
      res.json({ success: true, interaction: savedItem });
    } catch (err: any) {
      console.error("Error in POST /api/post-interactions:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur sauvegarde interaction" });
    }
  });

  app.delete("/api/post-interactions/:id", (req, res) => {
    try {
      const cleanId = decodeURIComponent(req.params.id).trim();
      const existingList = loadSharedPostInteractions();
      const target = existingList.find((i) => i.id === cleanId || String(i.shortCode || "").toUpperCase() === cleanId.toUpperCase());

      const deletedIds = loadDeletedPostIds();
      deletedIds.push(cleanId.toLowerCase());
      if (target?.shortCode) {
        deletedIds.push(String(target.shortCode).toLowerCase().trim());
      }
      saveDeletedPostIds(deletedIds);

      const nextList = existingList.filter((i) => i.id !== cleanId && String(i.shortCode || "").toLowerCase() !== cleanId.toLowerCase());
      saveSharedPostInteractions(nextList);
      res.json({ success: true });
    } catch (err: any) {
      console.error("Error in DELETE /api/post-interactions/:id:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur suppression interaction" });
    }
  });

  app.get("/api/post-logs", (req, res) => {
    try {
      const logs = loadSharedPostLogs();
      res.json({ success: true, logs });
    } catch (err: any) {
      console.error("Error in GET /api/post-logs:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/post-logs", async (req, res) => {
    try {
      const incoming = req.body?.log || req.body;
      if (!incoming || !incoming.interactionId) {
        return res.status(400).json({ success: false, error: "Log postal invalide." });
      }

      const authUser = await verifyFirebaseAuthRequest(req);
      const list = loadSharedPostInteractions();
      const targetInteraction = list.find((i) => i.id === incoming.interactionId);

      // For municipal_report, logs & stamps are ONLY written by server-side validate-report
      if (targetInteraction?.interactionType === "municipal_report") {
        return res.status(403).json({
          success: false,
          error: "La validation de ce rapport doit passer par le serveur municipal.",
        });
      }

      const logRecord = {
        id: incoming.id || `plog-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        interactionId: incoming.interactionId,
        interactionTitle: incoming.interactionTitle || targetInteraction?.title || "Interaction Mail Club",
        visitorEmail: authUser?.email || incoming.visitorEmail || incoming.playerEmail || "Visiteur anonyme",
        enteredCode: incoming.enteredCode || "",
        completedAt: incoming.completedAt || incoming.unlockedAt || Date.now(),
      };

      const logs = loadSharedPostLogs();
      logs.unshift(logRecord);
      saveSharedPostLogs(logs);

      // Increment unlocksCount on the matching interaction
      const idx = list.findIndex((i) => i.id === incoming.interactionId);
      if (idx >= 0) {
        const currentStats = list[idx].stats || { visitsCount: 0, unlocksCount: 0 };
        list[idx] = {
          ...list[idx],
          stats: {
            ...currentStats,
            unlocksCount: (currentStats.unlocksCount || 0) + 1,
          },
        };
        saveSharedPostInteractions(list);
      }

      // Server-verified automatic stamp unlocking (NEVER trusts unauthenticated caller or spoofed email!)
      const unlockedStamps: string[] = [];
      if (authUser && incoming.interactionId) {
        const bearerToken = extractBearerTokenFromReq(req);
        const freshInteraction = await resolveFreshPostInteractionServer(
          incoming.interactionId,
          targetInteraction,
          bearerToken
        );
        if (freshInteraction && doesLogVerifyPostInteraction(logRecord, freshInteraction)) {
          const tier = await getServerMailClubTierAsync(authUser.email, bearerToken, authUser.uid);
          const matchingStamps = loadPassportStampDefinitions().filter(
            (d: any) =>
              d.activityType === "post_interaction" && d.activityId === freshInteraction.id
          );
          for (const stamp of matchingStamps) {
            if (canTierAccessStamp(tier, stamp.accessTier)) {
              const granted = grantPassportStampIfMissing(
                authUser.email,
                stamp.id,
                Number(logRecord.completedAt) || Date.now(),
                "verified_post_log"
              );
              if (granted) unlockedStamps.push(stamp.id);
            }
          }
          const linkedArchiveId = getArchiveRewardIdForInteraction(freshInteraction.id);
          if (linkedArchiveId) {
            grantArchiveRewardIfMissing(
              authUser.email,
              linkedArchiveId,
              Number(logRecord.completedAt) || Date.now()
            );
          }
        }
      }

      res.json({ success: true, log: logRecord, unlockedStamps });
    } catch (err: any) {
      console.error("Error in POST /api/post-logs:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.get("/api/post-settings", (req, res) => {
    try {
      const settings = loadSharedPostSettings();
      res.json({ success: true, settings });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/post-settings", (req, res) => {
    try {
      const incoming = req.body?.settings || req.body;
      if (!incoming || typeof incoming !== "object") {
        return res.status(400).json({ success: false, error: "Paramètres invalides." });
      }
      const saved = saveSharedPostSettings(incoming);
      res.json({ success: true, settings: saved });
    } catch (err: any) {
      console.error("Error in POST /api/post-settings:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  const handleGetMailClubSettings = (req: any, res: any) => {
    try {
      const settings = loadSharedMailClubSettings();
      res.json({ success: true, settings });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  };

  const handlePostMailClubSettings = (req: any, res: any) => {
    try {
      const incoming = req.body?.settings || req.body;
      if (!incoming || typeof incoming !== "object") {
        return res.status(400).json({ success: false, error: "Paramètres Mail Club invalides." });
      }
      const saved = saveSharedMailClubSettings(incoming);
      res.json({ success: true, settings: saved });
    } catch (err: any) {
      console.error("Error in POST /api/mail-club-settings:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  };

  app.get("/api/mail-club-settings", handleGetMailClubSettings);
  app.get("/api/mailclub-settings", handleGetMailClubSettings);
  app.post("/api/mail-club-settings", handlePostMailClubSettings);
  app.post("/api/mailclub-settings", handlePostMailClubSettings);

  const handleGetHomeSettings = (_req: any, res: any) => {
    try {
      const settings = loadSharedHomeSettings();
      res.json({ success: true, settings });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  };

  const handlePostHomeSettings = (req: any, res: any) => {
    try {
      const incoming = req.body?.settings || req.body;
      if (!incoming || typeof incoming !== "object") {
        return res.status(400).json({ success: false, error: "Paramètres d'accueil invalides." });
      }
      const saved = saveSharedHomeSettings(incoming);
      FIRESTORE_HOME_CACHE.clear();
      res.json({ success: true, settings: saved });
    } catch (err: any) {
      console.error("Error in POST /api/home-settings:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  };

  app.get("/api/home-settings", handleGetHomeSettings);
  app.post("/api/home-settings", handlePostHomeSettings);

  app.get("/api/home-draft-settings", (_req: any, res: any) => {
    try {
      const settings = loadSharedHomeDraftSettings();
      res.json({ success: true, settings });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/home-draft-settings", (req: any, res: any) => {
    try {
      const incoming = req.body?.settings || req.body;
      if (!incoming || typeof incoming !== "object") {
        return res.status(400).json({ success: false, error: "Paramètres d'accueil brouillon invalides." });
      }
      const saved = saveSharedHomeDraftSettings(incoming);
      FIRESTORE_HOME_CACHE.clear();
      res.json({ success: true, settings: saved });
    } catch (err: any) {
      console.error("Error in POST /api/home-draft-settings:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // =========================================================================
  // CALENDRIER DE L'AVENT ENDPOINTS
  // =========================================================================

  app.get("/api/advent-days", (req, res) => {
    try {
      const days = loadSharedAdventDays();
      res.json({ success: true, days });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/advent-days", (req, res) => {
    try {
      const incoming = req.body?.dayItem || req.body;
      if (!incoming || typeof incoming.day !== "number" || incoming.day < 1 || incoming.day > 24) {
        return res.status(400).json({ success: false, error: "Case du calendrier invalide." });
      }
      const id = incoming.id || `day-${incoming.day}`;
      const savedItem = {
        ...incoming,
        id,
        updatedAt: incoming.updatedAt || Date.now(),
      };

      const list = loadSharedAdventDays();
      const idx = list.findIndex((d) => d.day === savedItem.day || d.id === id);
      if (idx >= 0) {
        list[idx] = savedItem;
      } else {
        list.push(savedItem);
      }
      list.sort((a, b) => a.day - b.day);
      saveSharedAdventDays(list);
      res.json({ success: true, dayItem: savedItem });
    } catch (err: any) {
      console.error("Error in POST /api/advent-days:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/advent-days/bulk", (req, res) => {
    try {
      const incomingDays = req.body?.days;
      if (!Array.isArray(incomingDays) || incomingDays.length === 0) {
        return res.status(400).json({ success: false, error: "Liste de cases invalide." });
      }

      const list = loadSharedAdventDays();
      let importedCount = 0;

      for (const rawItem of incomingDays) {
        if (!rawItem || typeof rawItem.day !== "number" || rawItem.day < 1 || rawItem.day > 24) {
          continue;
        }
        const id = rawItem.id || `day-${rawItem.day}`;
        const savedItem = {
          ...rawItem,
          id,
          updatedAt: rawItem.updatedAt || Date.now(),
        };
        const idx = list.findIndex((d) => d.day === savedItem.day || d.id === id);
        if (idx >= 0) {
          list[idx] = savedItem;
        } else {
          list.push(savedItem);
        }
        importedCount += 1;
      }

      if (importedCount === 0) {
        return res.status(400).json({ success: false, error: "Aucune case valide à enregistrer." });
      }

      list.sort((a, b) => a.day - b.day);
      saveSharedAdventDays(list);
      res.json({ success: true, count: importedCount, days: list });
    } catch (err: any) {
      console.error("Error in POST /api/advent-days/bulk:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.get("/api/advent-settings", (req, res) => {
    try {
      const settings = loadSharedAdventSettings();
      res.json({ success: true, settings });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/advent-settings", (req, res) => {
    try {
      const incoming = req.body?.settings || req.body;
      if (!incoming || typeof incoming !== "object") {
        return res.status(400).json({ success: false, error: "Paramètres invalides." });
      }
      const saved = saveSharedAdventSettings(incoming);
      res.json({ success: true, settings: saved });
    } catch (err: any) {
      console.error("Error in POST /api/advent-settings:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.get("/api/advent-logs", (req, res) => {
    try {
      const logs = loadSharedAdventLogs();
      res.json({ success: true, logs });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/advent-logs", (req, res) => {
    try {
      const incoming = req.body?.log || req.body;
      if (!incoming || typeof incoming.day !== "number") {
        return res.status(400).json({ success: false, error: "Log invalide." });
      }
      const logRecord = {
        id: incoming.id || `alog-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        day: Number(incoming.day),
        dayTitle: incoming.dayTitle || `Case ${incoming.day}`,
        visitorEmail: incoming.visitorEmail || "Visiteur anonyme",
        openedAt: incoming.openedAt || Date.now(),
      };
      const logs = loadSharedAdventLogs();
      logs.unshift(logRecord);
      saveSharedAdventLogs(logs);
      res.json({ success: true, log: logRecord });
    } catch (err: any) {
      console.error("Error in POST /api/advent-logs:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  const MIME_BY_EXT: Record<string, string> = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
    ".zip": "application/zip",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".txt": "text/plain; charset=utf-8",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  };

  function resolveRewardMimeType(fileName: string, fallbackMime?: string): string {
    const ext = path.extname(fileName || "").toLowerCase();
    if (ext && MIME_BY_EXT[ext]) return MIME_BY_EXT[ext];
    if (fallbackMime && fallbackMime !== "application/octet-stream") return fallbackMime;
    return "application/octet-stream";
  }

  // Upload downloadable reward file (PDF, image, ZIP, etc.) for Mail Club result pages
  app.post("/api/upload-reward-file", (req, res) => {
    try {
      const { fileName, dataUrl } = req.body || {};
      if (!fileName || !dataUrl || typeof dataUrl !== "string") {
        return res.status(400).json({ success: false, error: "Fichier manquant ou invalide." });
      }

      if (!fs.existsSync(REWARD_FILES_DIR)) {
        fs.mkdirSync(REWARD_FILES_DIR, { recursive: true });
      }

      const match = dataUrl.match(/^data:([^;]*);base64,(.+)$/);
      const detectedMime = match?.[1] || "";
      const base64Data = match ? match[2] : dataUrl;
      const buffer = Buffer.from(base64Data, "base64");

      const originalName = path.basename(String(fileName));
      const originalBase = originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storedName = `${Date.now()}_${originalBase}`;
      const baseDir = path.resolve(REWARD_FILES_DIR);
      const targetPath = path.resolve(baseDir, storedName);
      if (!targetPath.startsWith(baseDir + path.sep)) {
        return res.status(403).json({ success: false, error: "Nom de fichier non autorisé." });
      }

      fs.writeFileSync(targetPath, buffer);

      const url = `/api/reward-files/${encodeURIComponent(storedName)}?name=${encodeURIComponent(originalName)}`;
      res.json({
        success: true,
        url,
        fileName: originalName,
        mimeType: resolveRewardMimeType(originalName, detectedMime),
        sizeBytes: buffer.length,
      });
    } catch (err: any) {
      console.error("Error in POST /api/upload-reward-file:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur lors de l'enregistrement du fichier." });
    }
  });

  app.get("/api/reward-files/:filename", (req, res) => {
    try {
      const safeFile = path.basename(decodeURIComponent(req.params.filename));
      const baseDir = path.resolve(REWARD_FILES_DIR);
      const fullPath = path.resolve(baseDir, safeFile);
      if (!fullPath.startsWith(baseDir + path.sep)) {
        return res.status(403).type("text/plain").send("Accès refusé.");
      }
      if (!fs.existsSync(fullPath)) {
        return res.status(404).type("text/plain").send("Fichier introuvable.");
      }
      const downloadName = typeof req.query.name === "string" && req.query.name.trim()
        ? path.basename(req.query.name.trim())
        : safeFile;

      const mimeType = resolveRewardMimeType(downloadName || safeFile);
      const isInline = req.query.inline === "1" || req.query.inline === "true";
      const asciiName = downloadName.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "");
      const utf8Name = encodeURIComponent(downloadName);

      res.setHeader("Content-Type", mimeType);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader(
        "Content-Disposition",
        `${isInline ? "inline" : "attachment"}; filename="${asciiName}"; filename*=UTF-8''${utf8Name}`
      );
      res.sendFile(fullPath);
    } catch (err: any) {
      console.error("Error in GET /api/reward-files:", err);
      res.status(500).type("text/plain").send("Erreur lors du téléchargement.");
    }
  });

  // =========================================================================
  // SCORES & GAMEPLAYS ENDPOINTS
  // =========================================================================

  // GET all shared scores (both subscribers and guests)
  app.get("/api/scores", (req, res) => {
    try {
      const scores = loadSharedScores();
      res.json({ success: true, scores });
    } catch (err: any) {
      console.error("Error in GET /api/scores:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // POST record a new score (supports guests & subscribers)
  app.post("/api/scores", (req, res) => {
    try {
      const { score } = req.body;
      const scoreRecord = score || req.body;
      if (!scoreRecord || !scoreRecord.gameId) {
        return res.status(400).json({ success: false, error: "Score invalide." });
      }

      const cleanRecord = {
        id: scoreRecord.id || `score-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        gameId: scoreRecord.gameId,
        playerName: scoreRecord.playerName || (scoreRecord.isGuest ? 'Invité' : 'Anonyme'),
        score: Number(scoreRecord.score || 0),
        maxScore: Number(scoreRecord.maxScore || 0),
        timeSpentSeconds: Number(scoreRecord.timeSpentSeconds || 0),
        completedAt: scoreRecord.completedAt || Date.now(),
        moves: scoreRecord.moves !== undefined ? Number(scoreRecord.moves) : undefined,
        isGuest: Boolean(scoreRecord.isGuest),
        isSubscriber: Boolean(scoreRecord.isSubscriber)
      };

      const scores = loadSharedScores();
      scores.unshift(cleanRecord);
      saveSharedScores(scores);

      res.json({ success: true, score: cleanRecord });
    } catch (err: any) {
      console.error("Error in POST /api/scores:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // =========================================================================
  // SUBSCRIBERS ENDPOINTS
  // =========================================================================

  // GET all subscribers
  app.get("/api/subscribers", (req, res) => {
    try {
      const subscribers = loadSharedSubscribers();
      res.json({ success: true, subscribers });
    } catch (err: any) {
      console.error("Error in GET /api/subscribers:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // POST save or update single subscriber
  app.post("/api/subscribers", (req, res) => {
    try {
      const body = req.body;
      const subData = body.subscriber || body;
      if (!subData || !subData.email) {
        return res.status(400).json({ success: false, error: "Adresse email manquante." });
      }

      const cleanEmail = subData.email.trim().toLowerCase();
      const subscribers = loadSharedSubscribers();
      const existingIdx = subscribers.findIndex(s => s.email && s.email.trim().toLowerCase() === cleanEmail);

      const updatedSubscriber = {
        email: cleanEmail,
        firstName: subData.firstName !== undefined ? subData.firstName : (existingIdx >= 0 ? subscribers[existingIdx].firstName : ''),
        role: subData.role || (existingIdx >= 0 ? subscribers[existingIdx].role : 'subscriber'),
        isSubscriber: subData.isSubscriber !== undefined ? subData.isSubscriber : (existingIdx >= 0 ? subscribers[existingIdx].isSubscriber : true),
        unlockedGameIds: Array.isArray(subData.unlockedGameIds) ? subData.unlockedGameIds : (existingIdx >= 0 && Array.isArray(subscribers[existingIdx].unlockedGameIds) ? subscribers[existingIdx].unlockedGameIds : []),
        favorites: Array.isArray(subData.favorites) ? subData.favorites : (existingIdx >= 0 && Array.isArray(subscribers[existingIdx].favorites) ? subscribers[existingIdx].favorites : []),
        lastActive: subData.lastActive || Date.now(),
        createdAt: existingIdx >= 0 && subscribers[existingIdx].createdAt ? subscribers[existingIdx].createdAt : (subData.createdAt || Date.now()),
        deleteRequested: subData.deleteRequested !== undefined ? subData.deleteRequested : (existingIdx >= 0 ? subscribers[existingIdx].deleteRequested : false),
        deleteRequestedAt: subData.deleteRequestedAt || (existingIdx >= 0 ? subscribers[existingIdx].deleteRequestedAt : undefined)
      };

      if (existingIdx >= 0) {
        subscribers[existingIdx] = { ...subscribers[existingIdx], ...updatedSubscriber };
      } else {
        subscribers.unshift(updatedSubscriber);
      }

      saveSharedSubscribers(subscribers);
      createServerBackupSnapshot(loadSharedGames(), loadSharedScores(), subscribers, 'subscriber_update');

      res.json({ success: true, subscriber: updatedSubscriber });
    } catch (err: any) {
      console.error("Error in POST /api/subscribers:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // POST bulk save subscribers
  app.post("/api/subscribers/bulk", (req, res) => {
    try {
      const { subscribers: incoming } = req.body;
      if (!Array.isArray(incoming)) {
        return res.status(400).json({ success: false, error: "Liste d'abonnés invalide." });
      }

      const current = loadSharedSubscribers();
      const map = new Map<string, any>();
      current.forEach(s => {
        if (s.email) map.set(s.email.trim().toLowerCase(), s);
      });

      incoming.forEach(s => {
        if (s && s.email) {
          const key = s.email.trim().toLowerCase();
          const existing = map.get(key);
          if (!existing) {
            map.set(key, { ...s, email: key, lastActive: s.lastActive || Date.now() });
          } else {
            map.set(key, {
              ...existing,
              ...s,
              email: key,
              firstName: s.firstName || existing.firstName || '',
              role: s.role || existing.role || 'subscriber',
              isSubscriber: s.isSubscriber !== undefined ? s.isSubscriber : (existing.isSubscriber !== undefined ? existing.isSubscriber : true),
              unlockedGameIds: Array.from(new Set([...(existing.unlockedGameIds || []), ...(s.unlockedGameIds || [])])),
              lastActive: Math.max(existing.lastActive || 0, s.lastActive || 0)
            });
          }
        }
      });

      const merged = Array.from(map.values());
      saveSharedSubscribers(merged);
      res.json({ success: true, count: merged.length, subscribers: merged });
    } catch (err: any) {
      console.error("Error in /api/subscribers/bulk:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // DELETE subscriber
  app.delete("/api/subscribers/:email", (req, res) => {
    try {
      const cleanEmail = decodeURIComponent(req.params.email).trim().toLowerCase();
      let subscribers = loadSharedSubscribers();
      subscribers = subscribers.filter(s => s.email && s.email.trim().toLowerCase() !== cleanEmail);
      saveSharedSubscribers(subscribers);
      res.json({ success: true });
    } catch (err: any) {
      console.error("Error in DELETE /api/subscribers:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // =========================================================================
  // BACKUP & CLOUD RESTORE ENDPOINTS (ADMIN ONLY)
  // =========================================================================

  // Save complete backup on server
  app.post("/api/backup/save", (req, res) => {
    try {
      const { games, scores, subscribers } = req.body;
      const incomingGames = Array.isArray(games)
        ? games.filter(g => g && g.id && !isSampleGameServer(g))
        : null;

      // Any game explicitly included in the sync payload is active — never keep it stuck in deleted_games.json
      if (incomingGames && incomingGames.length > 0) {
        unmarkDeletedGameIdsServer(incomingGames);
      }

      // Merge with existing non-deleted server games so a stale client tab can never wipe out newly imported games
      // (Explicit deletions are handled strictly by DELETE /api/games/:id)
      const previousGames = loadSharedGames();
      const mergedMap = new Map<string, any>();
      for (const prev of previousGames) {
        if (prev && prev.id && !isDeletedGameServer(prev) && !isSampleGameServer(prev)) {
          mergedMap.set(prev.id, prev);
        }
      }
      if (incomingGames) {
        for (const inc of incomingGames) {
          if (!isDeletedGameServer(inc)) {
            const existing = mergedMap.get(inc.id);
            if (!existing) {
              mergedMap.set(inc.id, inc);
            } else {
              const incTime = inc.updatedAt || inc.createdAt || 0;
              const prevTime = existing.updatedAt || existing.createdAt || 0;
              mergedMap.set(inc.id, incTime >= prevTime ? { ...existing, ...inc } : { ...inc, ...existing });
            }
          }
        }
      }

      const cleanGames = Array.from(mergedMap.values())
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      const cleanScores = Array.isArray(scores) ? scores : loadSharedScores();
      const cleanSubscribers = Array.isArray(subscribers) ? subscribers : loadSharedSubscribers();

      saveSharedGames(cleanGames);
      saveSharedScores(cleanScores);
      saveSharedSubscribers(cleanSubscribers);
      const snapshot = createServerBackupSnapshot(cleanGames, cleanScores, cleanSubscribers, 'admin_sync');

      res.json({
        success: true,
        timestamp: Date.now(),
        gamesCount: cleanGames.length,
        scoresCount: cleanScores.length,
        subscribersCount: cleanSubscribers.length,
        snapshot
      });
    } catch (err: any) {
      console.error("Error in /api/backup/save:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur sauvegarde serveur" });
    }
  });

  // Download complete JSON backup file
  app.get("/api/backup/download", (req, res) => {
    try {
      const games = loadSharedGames();
      const scores = loadSharedScores();
      const subscribers = loadSharedSubscribers();
      const backupData = {
        version: 2,
        exportedAt: Date.now(),
        exportedDate: new Date().toISOString(),
        site: "Sticky & Kawaii - Gazette",
        gamesCount: games.length,
        scoresCount: scores.length,
        subscribersCount: subscribers.length,
        games,
        scores,
        subscribers
      };
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="sticky_gazette_backup_${new Date().toISOString().slice(0, 10)}.json"`);
      res.send(JSON.stringify(backupData, null, 2));
    } catch (err: any) {
      console.error("Error in /api/backup/download:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Import JSON backup file
  app.post("/api/backup/import", (req, res) => {
    try {
      const { data } = req.body;
      if (!data) {
        return res.status(400).json({ success: false, error: "Contenu JSON vide ou invalide." });
      }

      let rawData = data;
      if (typeof rawData === 'string') {
        try {
          rawData = JSON.parse(rawData);
        } catch (e) {
          return res.status(400).json({ success: false, error: "Le fichier n'est pas un JSON valide." });
        }
      }

      let importedGames: any[] = [];
      let importedScores: any[] = [];
      let importedSubscribers: any[] = [];

      if (Array.isArray(rawData)) {
        importedGames = rawData;
      } else if (typeof rawData === 'object' && rawData !== null) {
        importedGames = Array.isArray(rawData.games) ? rawData.games : [];
        importedScores = Array.isArray(rawData.scores) ? rawData.scores : [];
        importedSubscribers = Array.isArray(rawData.subscribers) ? rawData.subscribers : [];
      }

      const rawValidGames = importedGames.filter(g => g && g.title && !isSampleGameServer(g));
      const validGames: any[] = [];
      const seenIds = new Map<string, number>();
      const seenCodes = new Map<string, number>();
      const seenTitleTypes = new Map<string, number>();
      const normIdS = (v: any) => String(v || '').trim().toLowerCase().replace(/^game-/, '');
      const normCodeS = (v: any) => String(v || '').trim().toLowerCase();
      const normTitleTypeS = (g: any) => {
        const t = String(g?.title || '')
          .trim()
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, ' ')
          .trim();
        if (!t) return '';
        const type = String(g?.gameType || '').trim().toLowerCase();
        return `${type}::${t}`;
      };
      for (const g of rawValidGames) {
        const idK = normIdS(g.id);
        const codeK = normCodeS(g.shortCode);
        const ttK = normTitleTypeS(g);
        const matchIdx =
          idK && seenIds.has(idK)
            ? seenIds.get(idK)!
            : codeK && seenCodes.has(codeK)
              ? seenCodes.get(codeK)!
              : ttK && seenTitleTypes.has(ttK)
                ? seenTitleTypes.get(ttK)!
                : -1;
        if (matchIdx >= 0) {
          const prev = validGames[matchIdx];
          if (Number(g.updatedAt || g.createdAt || 0) >= Number(prev.updatedAt || prev.createdAt || 0)) {
            validGames[matchIdx] = { ...prev, ...g, id: prev.id || g.id };
          }
          continue;
        }
        const idx = validGames.length;
        validGames.push(g);
        if (idK) seenIds.set(idK, idx);
        if (codeK) seenCodes.set(codeK, idx);
        if (ttK) seenTitleTypes.set(ttK, idx);
      }

      if (validGames.length === 0 && importedScores.length === 0 && importedSubscribers.length === 0) {
        return res.status(400).json({
          success: false,
          error: "Aucun jeu, score ou abonné valide trouvé dans ce fichier JSON."
        });
      }

      if (validGames.length > 0) {
        saveSharedGames(validGames);
      }
      if (importedScores.length > 0) {
        saveSharedScores(importedScores);
      }
      if (importedSubscribers.length > 0) {
        saveSharedSubscribers(importedSubscribers);
      }
      const finalGames = validGames.length > 0 ? validGames : loadSharedGames();
      const finalScores = importedScores.length > 0 ? importedScores : loadSharedScores();
      const finalSubscribers = importedSubscribers.length > 0 ? importedSubscribers : loadSharedSubscribers();

      createServerBackupSnapshot(finalGames, finalScores, finalSubscribers, 'json_import');

      res.json({
        success: true,
        gamesCount: finalGames.length,
        scoresCount: finalScores.length,
        subscribersCount: finalSubscribers.length,
        games: finalGames,
        scores: finalScores,
        subscribers: finalSubscribers,
        timestamp: Date.now()
      });
    } catch (err: any) {
      console.error("Error in /api/backup/import:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur lors de l'importation JSON" });
    }
  });

  // Automated 12h00 and 00h00 scheduled cloud backup runner on the server
  let lastServerBackupSlot = "";
  setInterval(() => {
    try {
      const now = new Date();
      const h = now.getHours();
      const m = now.getMinutes();
      const slot = `${now.toISOString().slice(0, 10)}_${h >= 12 ? '12h' : '00h'}`;

      if ((h === 12 && m === 0) || (h === 0 && m === 0) || (lastServerBackupSlot !== slot && (h === 12 || h === 0))) {
        if (lastServerBackupSlot !== slot) {
          lastServerBackupSlot = slot;
          const games = loadSharedGames();
          const scores = loadSharedScores();
          const subscribers = loadSharedSubscribers();
          createServerBackupSnapshot(games, scores, subscribers, `scheduled_${h}h`);
          console.log(`[Server] Sauvegarde automatique Cloud exécutée avec succès (${slot}) : ${games.length} jeux, ${scores.length} scores, ${subscribers.length} abonnés.`);
        }
      }
    } catch (e) {
      console.error("[Server] Erreur lors de la sauvegarde planifiée :", e);
    }
  }, 30000);

  // AI Game Generator endpoint using Gemini for all Wordwall-style game types
  app.post("/api/generate-game", async (req, res) => {
    try {
      const { gameType, topic, difficulty, count } = req.body;
      
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY n'est pas configurée." });
      }

      const ai = new GoogleGenAI({ apiKey });

      let promptInstruction = "";
      if (gameType === "wordsearch") {
        promptInstruction = `Génère une liste de ${count || 8} mots en français sur le thème "${topic}" (difficulté: ${difficulty || 'moyen'}). Réponds UNIQUEMENT au format JSON strict avec un tableau de chaînes de caractères en majuscules (ex: ["CHAT", "CHIEN", "OISEAU"]).`;
      } else if (gameType === "quiz") {
        promptInstruction = `Génère ${count || 5} questions de quiz en français sur le thème "${topic}" (difficulté: ${difficulty || 'moyen'}). Réponds UNIQUEMENT au format JSON strict sous forme d'un tableau d'objets avec les champs: "question" (string), "options" (tableau de 4 strings), "correctIndex" (nombre 0 à 3), et "explanation" (string).`;
      } else if (gameType === "hangman") {
        promptInstruction = `Génère ${count || 6} mots ou expressions courtes en français avec leur indice sur le thème "${topic}". Réponds UNIQUEMENT au format JSON strict avec un tableau d'objets contenant "word" (string majuscule) et "hint" (string).`;
      } else if (gameType === "crossword") {
        promptInstruction = `Génère 5 mots croisés (mots et indices) en français sur le thème "${topic}". Réponds UNIQUEMENT au format JSON strict avec un tableau d'objets contenant "word" (string majuscule) et "clue" (string).`;
      } else if (gameType === "memory") {
        promptInstruction = `Génère ${count || 6} paires (terme et correspondance) sur le thème "${topic}". Réponds UNIQUEMENT au format JSON strict avec un tableau d'objets "term" (string) et "match" (string).`;
      } else if (gameType === "flashcards") {
        promptInstruction = `Génère ${count || 6} cartes éclair (front / back) sur le thème "${topic}". Réponds UNIQUEMENT au format JSON strict avec un tableau d'objets "front" (string) et "back" (string).`;
      } else if (gameType === "association") {
        promptInstruction = `Génère 5 paires d'association (item et matchedGroup/category) sur le thème "${topic}". Réponds UNIQUEMENT au format JSON strict sous forme d'un tableau d'objets avec "item" (string) et "category" (string).`;
      } else if (gameType === "categorization") {
        promptInstruction = `Génère 2 catégories avec chacune 3 éléments sur le thème "${topic}". Réponds UNIQUEMENT au format JSON strict sous forme d'un tableau d'objets avec "categoryName" (string) et "items" (tableau de 3 strings).`;
      } else if (gameType === "sudoku") {
        promptInstruction = `Génère une grille de Sudoku 4x4 ou 9x9 valide avec quelques cellules vides sur le thème "${topic}". Réponds UNIQUEMENT au format JSON strict avec un tableau 2D de nombres (0 pour vide).`;
      } else if (gameType === "mathpuzzle") {
        promptInstruction = `Génère 5 problèmes de calcul mental ou énigmes mathématiques sur le thème "${topic}". Réponds UNIQUEMENT au format JSON strict avec un tableau d'objets "question" (string), "answer" (nombre ou string), "options" (tableau de 4 choix).`;
      } else if (gameType === "sorting") {
        promptInstruction = `Génère 5 étapes ou éléments à trier dans l'ordre chronologique ou logique sur le thème "${topic}". Réponds UNIQUEMENT au format JSON strict avec un tableau d'objets "text" (string) et "order" (nombre de 1 à 5).`;
      } else if (gameType === "cryptogram") {
        promptInstruction = `Génère une citation ou phrase secrète chiffrable en français sur le thème "${topic}" avec un indice. Réponds UNIQUEMENT au format JSON strict avec un objet contenant "phrase" (string majuscule) et "hint" (string).`;
      } else if (gameType === "decomposer") {
        promptInstruction = `Génère une phrase complexe en français sur le thème "${topic}" et décompose ses mots ou groupes. Réponds UNIQUEMENT au format JSON strict avec un objet contenant "sentence" (string) et "tokens" (tableau de strings).`;
      } else if (gameType === "bingo") {
        promptInstruction = `Génère une liste de 9 termes ou concepts en français sur le thème "${topic}" pour une grille de Bingo. Réponds UNIQUEMENT au format JSON strict avec un tableau de 9 strings.`;
      } else if (gameType === "typing") {
        promptInstruction = `Génère 3 phrases courtes et percutantes en français sur le thème "${topic}" pour un exercice de dactylographie. Réponds UNIQUEMENT au format JSON strict avec un tableau de strings.`;
      } else if (gameType === "slidingpuzzle") {
        promptInstruction = `Génère 8 mots ou concepts courts liés au thème "${topic}" pour un puzzle coulissant en français. Réponds UNIQUEMENT au format JSON strict avec un tableau de 8 chaînes de caractères courtes (ou nombres 1 à 8).`;
      } else {
        promptInstruction = `Génère 5 éléments de jeu sur le thème "${topic}" en français au format JSON strict.`;
      }

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: promptInstruction,
        config: {
          responseMimeType: "application/json"
        }
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("Réponse vide de l'IA");
      }

      const data = JSON.parse(responseText);
      res.json({ success: true, data });
    } catch (err: any) {
      console.error("Erreur génération Gemini:", err);
      res.status(500).json({ error: err.message || "Erreur lors de la génération par l'IA" });
    }
  });

  // Wheel of Fortune automated email prize delivery endpoint
  app.post("/api/send-wheel-prize", async (req, res) => {
    try {
      const { email, firstName, prizeName, prizeCode, prizeInstructions, gameTitle } = req.body;
      
      if (!email || !email.includes('@')) {
        return res.status(400).json({ success: false, error: "Adresse email requise." });
      }

      console.log(`[Wheel of Fortune] Envoi de gain pour ${firstName} <${email}>: ${prizeName} (Code: ${prizeCode || 'N/A'})`);

      // Check if SMTP credentials are provided in environment
      const smtpHost = process.env.SMTP_HOST;
      const smtpPort = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 465;
      const smtpUser = process.env.SMTP_USER || "contact@stickyandkawaii.eu";
      const smtpPass = process.env.SMTP_PASS;

      if (smtpHost && smtpPass) {
        try {
          const nodemailer = await import("nodemailer");
          const transporter = nodemailer.createTransport({
            host: smtpHost,
            port: smtpPort,
            secure: smtpPort === 465,
            auth: {
              user: smtpUser,
              pass: smtpPass
            }
          });

          const rawBody = `Félicitations ${firstName || ''} !\n\nTa participation à la Roue de la Fortune Sticky & Kawaii est un succès !\n\nGain remporté : ${prizeName}${
            prizeCode ? `\nCode avantage : ${prizeCode}` : ''
          }${prizeInstructions ? `\nInstructions : ${prizeInstructions}` : ''}`;
          const mailHtml = buildServerBrandedEmailHtml({
            subject: `Félicitations ${firstName || ''} ! Voici ton gain à la Roue de la Fortune 🎁`,
            bodyText: rawBody,
            badge: '🎡 Roue de la Fortune · Sticky & Kawaii',
            title: `Félicitations ${firstName || ''} ! Voici ton gain 🎁`,
            ctaLabel: '🌸 Utiliser mon gain sur la boutique',
            ctaUrl: 'https://stickyandkawaii.eu/boutique',
            useCidLogo: true,
          });

          await transporter.sendMail({
            from: `"Sticky & Kawaii" <${smtpUser}>`,
            to: email,
            subject: `Félicitations ${firstName || ''} ! Voici votre gain à la Roue de la Fortune 🎁`,
            html: mailHtml,
            attachments: getLogoCidAttachment(),
          });

          return res.json({ success: true, delivered: true, message: `Email envoyé avec succès à ${email}` });
        } catch (mailErr: any) {
          console.error("Erreur SMTP Nodemailer:", mailErr);
          // Return simulated success so user flow is not broken
          return res.json({ 
            success: true, 
            delivered: false, 
            simulated: true, 
            errorDetails: mailErr.message,
            message: `Lot enregistré pour ${email}. (Mode simulation car identifiants SMTP à vérifier)` 
          });
        }
      }

      // If SMTP is not yet configured, log and return graceful simulated success
      res.json({ 
        success: true, 
        delivered: false, 
        simulated: true, 
        message: `Lot enregistré avec succès pour ${email}. (En attente de configuration SMTP dans Settings)` 
      });
    } catch (err: any) {
      console.error("Erreur envoi gain roue:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur envoi lot" });
    }
  });

  // POST send subscriber notifications via SMTP
  app.post("/api/send-subscriber-notifications", async (req, res) => {
    try {
      const { subject, message, emails } = req.body;

      if (!subject || !message) {
        return res.status(400).json({ success: false, error: "Sujet et message requis." });
      }

      if (!emails || !Array.isArray(emails) || emails.length === 0) {
        return res.status(400).json({ success: false, error: "Aucun abonné à notifier." });
      }

      const smtpHost = process.env.SMTP_HOST;
      const smtpPort = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 465;
      const smtpUser = process.env.SMTP_USER || "contact@stickyandkawaii.eu";
      const smtpPass = process.env.SMTP_PASS;

      if (!smtpHost || !smtpPass) {
        return res.status(400).json({
          success: false,
          error: "Le serveur de messagerie (SMTP) n'est pas entièrement configuré dans l'application (SMTP_HOST et SMTP_PASS manquants)."
        });
      }

      const nodemailer = await import("nodemailer");
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass
        }
      });

      // Verify connection
      await transporter.verify();

      // Format message text with linebreaks to HTML
      const htmlMessage = buildServerBrandedEmailHtml({
        subject,
        bodyText: message,
        badge: '📬 Mail Club & Salon des Jeux',
        title: subject,
        ctaLabel: '🎄 Découvrir le Salon des Jeux & la Boutique',
        ctaUrl: 'https://stickyandkawaii.eu',
        useCidLogo: true,
      });

      await transporter.sendMail({
        from: `"Sticky & Kawaii" <${smtpUser}>`,
        to: smtpUser,
        bcc: emails,
        subject: subject,
        text: message,
        html: htmlMessage,
        attachments: getLogoCidAttachment(),
      });

      res.json({ success: true, message: `Notification envoyée avec succès à ${emails.length} abonnés !` });
    } catch (err: any) {
      console.error("Erreur envoi notification abonnés:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur lors de l'envoi de la notification." });
    }
  });

  // Account deletion request email alert route
  app.post("/api/request-deletion", async (req, res) => {
    try {
      const { email, firstName } = req.body;
      if (!email) {
        return res.status(400).json({ success: false, error: "Email requis." });
      }

      console.log(`[Account Deletion] Demande de suppression reçue pour: ${firstName || 'Anonyme'} <${email}>`);

      const adminEmails = ["stickyandkawaii@gmail.com", "karinecrea@gmail.com", "karinecrea62@gmail.com"];
      const smtpHost = process.env.SMTP_HOST;
      const smtpPort = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 465;
      const smtpUser = process.env.SMTP_USER || "contact@stickyandkawaii.eu";
      const smtpPass = process.env.SMTP_PASS;

      if (smtpHost && smtpPass) {
        const nodemailer = await import("nodemailer");
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: {
            user: smtpUser,
            pass: smtpPass
          }
        });

        const alertHtml = buildServerBrandedEmailHtml({
          subject: `Demande de suppression de compte : ${firstName || email}`,
          bodyText: `Un membre vient de demander la suppression définitive de son compte.\n\nPrénom : ${firstName || 'Non renseigné'}\nAdresse e-mail : ${email}\n\nTu peux supprimer définitivement ce membre et toutes ses données associées depuis ton Espace Admin.`,
          badge: '🚨 Alerte Espace Admin',
          title: 'Demande de suppression de compte',
          ctaLabel: '🛠️ Accéder à l’Espace Admin',
          ctaUrl: 'https://stickyandkawaii.eu',
          useCidLogo: true,
        });

        await transporter.sendMail({
          from: `"Sticky & Kawaii" <${smtpUser}>`,
          to: adminEmails.join(','),
          subject: `🚨 Demande de suppression de compte : ${firstName || email}`,
          html: alertHtml,
          attachments: getLogoCidAttachment(),
        });

        return res.json({ success: true, emailSent: true });
      }

      console.warn("[Account Deletion] SMTP n'est pas configuré. Notification envoyée sur la console.");
      res.json({ success: true, emailSent: false, warning: "SMTP non configuré" });
    } catch (err: any) {
      console.error("Erreur traitement demande suppression de compte:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur interne" });
    }
  });

  // Test SMTP endpoint to allow admin to verify credentials instantly
  app.post("/api/test-smtp", async (req, res) => {
    try {
      const { testEmail } = req.body;
      const target = testEmail || "stickyandkawaii@gmail.com";

      const smtpHost = process.env.SMTP_HOST;
      const smtpPort = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 465;
      const smtpUser = process.env.SMTP_USER || "contact@stickyandkawaii.eu";
      const smtpPass = process.env.SMTP_PASS;

      if (!smtpHost || !smtpPass) {
        return res.json({
          configured: false,
          success: false,
          error: "Les variables SMTP_HOST et SMTP_PASS ne sont pas encore définies dans l'environnement."
        });
      }

      const nodemailer = await import("nodemailer");
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass
        }
      });

      // Verify connection configuration
      await transporter.verify();

      // Send test email
      await transporter.sendMail({
        from: `"Sticky & Kawaii" <${smtpUser}>`,
        to: target,
        subject: "🎉 Test de connexion SMTP réussi • Sticky & Kawaii",
        html: buildServerBrandedEmailHtml({
          subject: "🎉 Test de connexion SMTP réussi • Sticky & Kawaii",
          bodyText: `Ce message confirme que les e-mails automatiques de la boutique et du Salon des Jeux partiront correctement depuis ${smtpUser} avec ton thème et ton logo.\n\nDate du test : ${new Date().toLocaleString('fr-FR')}`,
          badge: '✅ Connexion SMTP Opérationnelle',
          title: 'Tes e-mails automatiques sont prêts !',
          ctaLabel: '🌸 Ouvrir Sticky and Kawaii',
          ctaUrl: 'https://stickyandkawaii.eu',
          useCidLogo: true,
        }),
        attachments: getLogoCidAttachment(),
      });

      res.json({
        configured: true,
        success: true,
        message: `E-mail de test envoyé avec succès à ${target} !`
      });
    } catch (err: any) {
      console.error("Erreur test SMTP:", err);
      res.json({
        configured: true,
        success: false,
        error: err.message || "Erreur de connexion au serveur SMTP."
      });
    }
  });

  // =========================================================================
  // CONTACTEZ-MOI ENDPOINTS (Persistance JSON + Notification SMTP)
  // =========================================================================
  function loadSharedContactMessages(): any[] {
    try {
      if (fs.existsSync(CONTACT_MESSAGES_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(CONTACT_MESSAGES_FILE, "utf-8"));
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  }

  function saveSharedContactMessages(list: any[]) {
    try {
      const clean = Array.isArray(list) ? list.slice(0, 1000) : [];
      fs.writeFileSync(CONTACT_MESSAGES_FILE, JSON.stringify(clean, null, 2), "utf-8");
    } catch (e) {
      console.error("Error writing shared_contact_messages.json:", e);
    }
  }

  function escapeContactHtml(str: string): string {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  app.get("/api/contact-settings", (_req, res) => {
    try {
      const settings = loadSharedContactSettings();
      res.json({ success: true, settings });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/contact-settings", (req, res) => {
    try {
      const incoming = req.body?.settings || req.body;
      if (!incoming || typeof incoming !== "object") {
        return res.status(400).json({ success: false, error: "Paramètres Contact invalides." });
      }
      const saved = saveSharedContactSettings(incoming);
      res.json({ success: true, settings: saved });
    } catch (err: any) {
      console.error("Error in POST /api/contact-settings:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.get("/api/contact-messages", (_req, res) => {
    try {
      const messages = loadSharedContactMessages();
      res.json({ success: true, messages });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/contact", async (req, res) => {
    try {
      const body = req.body || {};
      const cleanName = String(body.name || "").trim().slice(0, 120);
      const cleanEmail = String(body.email || "").trim().slice(0, 200);
      const allowedTopics = new Set(["commande", "mailclub", "jeux", "pro", "autre"]);
      const cleanTopic = allowedTopics.has(body.topic) ? body.topic : "autre";
      const cleanOrder = String(body.orderNumber || "").trim().slice(0, 80);
      const cleanSubject = String(body.subject || "").trim().slice(0, 200);
      const cleanMessage = String(body.message || "").trim().slice(0, 4000);

      if (!cleanName || !cleanEmail || !cleanSubject || cleanMessage.length < 10) {
        return res.status(400).json({ success: false, error: "Champs de contact incomplets." });
      }

      const record = {
        id: String(body.id || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128),
        name: cleanName,
        email: cleanEmail,
        topic: cleanTopic,
        ...(cleanOrder ? { orderNumber: cleanOrder } : {}),
        subject: cleanSubject,
        message: cleanMessage,
        status: "new",
        createdAt: typeof body.createdAt === "number" ? body.createdAt : Date.now(),
      };

      const list = loadSharedContactMessages();
      list.unshift(record);
      saveSharedContactMessages(list);

      let emailSent = false;
      const smtpHost = process.env.SMTP_HOST;
      const smtpPort = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 465;
      const smtpUser = process.env.SMTP_USER || "contact@stickyandkawaii.eu";
      const smtpPass = process.env.SMTP_PASS;

      if (smtpHost && smtpPass) {
        try {
          const nodemailer = await import("nodemailer");
          const transporter = nodemailer.createTransport({
            host: smtpHost,
            port: smtpPort,
            secure: smtpPort === 465,
            auth: { user: smtpUser, pass: smtpPass },
          });

          const recipients = [smtpUser, "stickyandkawaii@gmail.com", "karinecrea@gmail.com", "karinecrea62@gmail.com"];
          const topicLabels: Record<string, string> = {
            commande: "Commande boutique",
            mailclub: "Mail Club Sticky",
            jeux: "Bureau de Poste & Jeux",
            pro: "Collaboration / Pro",
            autre: "Autre question",
          };

          const htmlBody = buildServerBrandedEmailHtml({
            subject: `[Contact · ${topicLabels[cleanTopic] || cleanTopic}] ${cleanSubject}`,
            bodyText: `Nouveau message reçu depuis le formulaire Contactez-moi.\n\nDe : ${cleanName} (${cleanEmail})\nSujet : ${topicLabels[cleanTopic] || cleanTopic}${
              cleanOrder ? `\nRéférence : ${cleanOrder}` : ''
            }\n\n${cleanMessage}\n\nRéponds directement à cet e-mail pour écrire à ${cleanName}.`,
            badge: '💌 Nouveau message · Contactez-moi',
            title: cleanSubject,
            ctaLabel: '🛠️ Ouvrir le Bureau de Vente (BV)',
            ctaUrl: 'https://stickyandkawaii.eu/bv',
            useCidLogo: true,
          });

          await transporter.sendMail({
            from: `"Atelier Sticky & Kawaii" <${smtpUser}>`,
            to: Array.from(new Set(recipients)).join(","),
            replyTo: cleanEmail,
            subject: `[Contact · ${topicLabels[cleanTopic] || cleanTopic}] ${cleanSubject}`,
            text: `De: ${cleanName} <${cleanEmail}>\nSujet: ${topicLabels[cleanTopic] || cleanTopic}\n${cleanOrder ? `Référence: ${cleanOrder}\n` : ""}\n${cleanMessage}`,
            html: htmlBody,
            attachments: getLogoCidAttachment(),
          });
          emailSent = true;
        } catch (smtpErr) {
          console.error("Erreur SMTP contact:", smtpErr);
        }
      }

      res.json({ success: true, message: record, emailSent });
    } catch (err: any) {
      console.error("Error in POST /api/contact:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur serveur." });
    }
  });

  app.patch("/api/contact-messages/:id", (req, res) => {
    try {
      const cleanId = decodeURIComponent(req.params.id).trim();
      const status = req.body?.status === "replied" ? "replied" : "new";
      const updatedAt = typeof req.body?.updatedAt === "number" ? req.body.updatedAt : Date.now();
      const list = loadSharedContactMessages();
      const next = list.map((m) => (m.id === cleanId ? { ...m, status, updatedAt } : m));
      saveSharedContactMessages(next);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.delete("/api/contact-messages/:id", (req, res) => {
    try {
      const cleanId = decodeURIComponent(req.params.id).trim();
      const list = loadSharedContactMessages().filter((m) => m.id !== cleanId);
      saveSharedContactMessages(list);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // =========================================================================
  // BOUTIQUE, BUREAU ADMIN (BV) & PAIEMENTS OFFICIELS SUMUP
  // =========================================================================
  function sanitizePublicProductForStorefront(prod: any): any {
    if (!prod || typeof prod !== "object") return prod;
    if (!prod.boxConfig || typeof prod.boxConfig !== "object") return prod;
    const {
      minContentValueCents: _omitMin,
      maxContentValueCents: _omitMax,
      ...safeBoxConfig
    } = prod.boxConfig;
    return { ...prod, boxConfig: safeBoxConfig };
  }

  const PUBLIC_SNAPSHOT_TTL_MS = 10 * 60 * 1000;
  let publicSnapshotMemCache: any = null;
  let publicSnapshotFetchedAt = 0;
  let publicSnapshotInFlight: Promise<any> | null = null;
  let publicSnapshotLastInvalidatedAt = 0;

  const loadDiskPublicSnapshot = (): any => {
    try {
      if (fs.existsSync(PUBLIC_SNAPSHOT_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(PUBLIC_SNAPSHOT_FILE, "utf-8"));
        if (parsed && parsed.ok) return parsed;
      }
    } catch {}
    return null;
  };

  const saveDiskPublicSnapshot = (snap: any) => {
    try {
      fs.writeFileSync(PUBLIC_SNAPSHOT_FILE, JSON.stringify(snap), "utf-8");
    } catch {}
  };

  function loadDeletedShopProductIds(): Set<string> {
    try {
      if (fs.existsSync(SHOP_DELETED_PRODUCTS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(SHOP_DELETED_PRODUCTS_FILE, "utf-8"));
        if (Array.isArray(parsed)) {
          return new Set(parsed.map((x) => String(x || "").trim()).filter(Boolean));
        }
      }
    } catch {}
    return new Set();
  }

  function saveDeletedShopProductIds(ids: Set<string>) {
    try {
      fs.writeFileSync(
        SHOP_DELETED_PRODUCTS_FILE,
        JSON.stringify(Array.from(ids), null, 2),
        "utf-8"
      );
    } catch {}
  }

  function loadLocalOnlyShopProducts(): any[] {
    try {
      if (fs.existsSync(SHOP_PRODUCTS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(SHOP_PRODUCTS_FILE, "utf-8"));
        if (Array.isArray(parsed)) return parsed.map(sanitizePublicProductForStorefront);
      }
    } catch (e) {}
    return [];
  }

  function loadSharedShopProducts(): any[] {
    const localList = loadLocalOnlyShopProducts();
    const deletedIds = loadDeletedShopProductIds();
    const snapProducts = Array.isArray(publicSnapshotMemCache?.shopProducts)
      ? publicSnapshotMemCache.shopProducts
      : loadDiskPublicSnapshot()?.shopProducts;

    const byId = new Map<string, any>();
    if (Array.isArray(snapProducts)) {
      for (const sp of snapProducts) {
        if (!sp || !sp.id || deletedIds.has(sp.id)) continue;
        byId.set(sp.id, sanitizePublicProductForStorefront(sp));
      }
    }
    for (const lp of localList) {
      if (!lp || !lp.id || deletedIds.has(lp.id)) continue;
      const existing = byId.get(lp.id);
      if (!existing) {
        byId.set(lp.id, lp);
      } else {
        const localTs = Number(lp.updatedAt || lp.createdAt || 0);
        const snapTs = Number(existing.updatedAt || existing.createdAt || 0);
        if (localTs >= snapTs) {
          byId.set(lp.id, lp);
        }
      }
    }
    return Array.from(byId.values());
  }

  function saveSharedShopProducts(list: any[]) {
    try {
      const clean = Array.isArray(list) ? list.map(sanitizePublicProductForStorefront) : [];
      fs.writeFileSync(SHOP_PRODUCTS_FILE, JSON.stringify(clean, null, 2), "utf-8");
    } catch (e) {
      console.error("Error writing shared_shop_products.json:", e);
    }
  }

  function loadSharedShopSettings(): any | null {
    try {
      if (fs.existsSync(SHOP_SETTINGS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(SHOP_SETTINGS_FILE, "utf-8"));
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (e) {}
    return null;
  }

  function saveSharedShopSettings(settings: any) {
    try {
      const merged = { ...(settings || {}), updatedAt: Date.now() };
      fs.writeFileSync(SHOP_SETTINGS_FILE, JSON.stringify(merged, null, 2), "utf-8");
      return merged;
    } catch (e) {
      console.error("Error writing shared_shop_settings.json:", e);
      return settings;
    }
  }

  function syncFormatsFromCatalogToSettings(products: any[]) {
    try {
      const currentSettings = loadSharedShopSettings() || {};
      const existingFormats = Array.isArray(currentSettings.productFormats)
        ? currentSettings.productFormats
        : [];
      const syncedFormats = syncProductFormatsRegistry(products, existingFormats, Date.now());
      const changed =
        JSON.stringify(syncedFormats) !== JSON.stringify(existingFormats);
      if (changed) {
        saveSharedShopSettings({ ...currentSettings, productFormats: syncedFormats });
      }
    } catch (e) {
      console.error("Error syncing dynamic product formats:", e);
    }
  }

  function loadSharedBoxPrivateMap(): Record<string, { productId: string; minContentValueCents: number; maxContentValueCents: number; updatedAt: number }> {
    try {
      if (fs.existsSync(SHOP_BOX_PRIVATE_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(SHOP_BOX_PRIVATE_FILE, "utf-8"));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return {};
  }

  function saveSharedBoxPrivateMap(map: Record<string, any>) {
    try {
      fs.writeFileSync(SHOP_BOX_PRIVATE_FILE, JSON.stringify(map || {}, null, 2), "utf-8");
    } catch (e) {
      console.error("Error writing shared_shop_box_private.json:", e);
    }
  }

  function loadSharedSurpriseSecretsMap(): Record<string, any> {
    try {
      if (fs.existsSync(SHOP_BOX_SURPRISE_SECRETS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(SHOP_BOX_SURPRISE_SECRETS_FILE, "utf-8"));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return {};
  }

  function saveSharedSurpriseSecretsMap(map: Record<string, any>) {
    try {
      const now = Date.now();
      const pruned: Record<string, any> = {};
      for (const [k, v] of Object.entries(map || {})) {
        if (!v || (typeof v.expiresAt === "number" && v.expiresAt < now)) continue;
        pruned[k] = v;
      }
      fs.writeFileSync(SHOP_BOX_SURPRISE_SECRETS_FILE, JSON.stringify(pruned, null, 2), "utf-8");
    } catch (e) {
      console.error("Error writing shared_shop_box_surprise_secrets.json:", e);
    }
  }

  function loadSharedBoxReservationsMap(): Record<string, any> {
    try {
      if (fs.existsSync(SHOP_BOX_RESERVATIONS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(SHOP_BOX_RESERVATIONS_FILE, "utf-8"));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const now = Date.now();
          const active: Record<string, any> = {};
          let mutated = false;
          for (const [k, v] of Object.entries(parsed)) {
            if (!v || typeof (v as any).expiresAt !== "number" || (v as any).expiresAt < now) {
              mutated = true;
              continue;
            }
            active[k] = v;
          }
          if (mutated) {
            try {
              fs.writeFileSync(SHOP_BOX_RESERVATIONS_FILE, JSON.stringify(active, null, 2), "utf-8");
            } catch {}
          }
          return active;
        }
      }
    } catch (e) {}
    return {};
  }

  function saveSharedBoxReservationsMap(map: Record<string, any>) {
    try {
      const now = Date.now();
      const active: Record<string, any> = {};
      for (const [k, v] of Object.entries(map || {})) {
        if (!v || typeof v.expiresAt !== "number" || v.expiresAt < now) continue;
        active[k] = v;
      }
      fs.writeFileSync(SHOP_BOX_RESERVATIONS_FILE, JSON.stringify(active, null, 2), "utf-8");
    } catch (e) {
      console.error("Error writing shared_shop_box_reservations.json:", e);
    }
  }

  function getActiveReservedMaps(excludeReservationToken?: string): {
    reservedCountsByVariantKey: Map<string, number>;
    reservedBoxCountByProductId: Map<string, number>;
  } {
    const reservations = loadSharedBoxReservationsMap();
    const reservedCountsByVariantKey = new Map<string, number>();
    const reservedBoxCountByProductId = new Map<string, number>();
    for (const [token, rec] of Object.entries(reservations)) {
      if (excludeReservationToken && token === excludeReservationToken) continue;
      if (!rec || !rec.boxProductId) continue;
      const boxQty = Math.max(1, Number(rec.quantity || 1));
      reservedBoxCountByProductId.set(
        rec.boxProductId,
        (reservedBoxCountByProductId.get(rec.boxProductId) || 0) + boxQty
      );
      for (const it of Array.isArray(rec.items) ? rec.items : []) {
        const vk = makeBoxVariantKey(it.productId, it.variantId);
        reservedCountsByVariantKey.set(vk, (reservedCountsByVariantKey.get(vk) || 0) + boxQty);
      }
    }
    return { reservedCountsByVariantKey, reservedBoxCountByProductId };
  }

  function loadSharedOrderSecretsMap(): Record<string, any> {
    try {
      if (fs.existsSync(SHOP_ORDER_SECRETS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(SHOP_ORDER_SECRETS_FILE, "utf-8"));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return {};
  }

  function saveSharedOrderSecretsMap(map: Record<string, any>) {
    try {
      fs.writeFileSync(SHOP_ORDER_SECRETS_FILE, JSON.stringify(map || {}, null, 2), "utf-8");
    } catch (e) {
      console.error("Error writing shared_shop_order_secrets.json:", e);
    }
  }

  function seedAfterChristmasBoxIfNeeded() {
    try {
      let seeds: Record<string, boolean> = {};
      if (fs.existsSync(SHOP_SEEDS_FILE)) {
        try {
          seeds = JSON.parse(fs.readFileSync(SHOP_SEEDS_FILE, "utf-8")) || {};
        } catch {}
      }
      if (seeds.calendrier_apres_noel_v1) return;

      const products = loadLocalOnlyShopProducts();
      const boxId = "coffret_calendrier_apres_noel";
      const boxSlug = "le-calendrier-de-l-apres-noel";
      const exists = products.some((p) => p && (p.id === boxId || p.slug === boxSlug));
      const now = Date.now();

      if (!exists) {
        const draftBox = {
          id: boxId,
          slug: boxSlug,
          name: "Le calendrier de l'après-Noël",
          collectionName: "Noël",
          shortDescription:
            "7 créations illustrées à composer toi-même ou en mode Surprends-moi pour prolonger la magie des fêtes !",
          description:
            "<p>Prolonge la magie des fêtes avec <strong>Le calendrier de l’après-Noël</strong> ! Choisis 7 créations de l’atelier (stickers, marque-pages, porte-clés, pin’s ou tatouages temporaires) en composant ton assortiment idéal ou en laissant le hasard préparer une surprise secrète.</p>",
          category: "collections_actuelles",
          status: "draft",
          priceCents: 1990,
          imageUrl: "",
          stock: 50,
          weightGrams: 35,
          isCustomizableBox: true,
          boxConfig: {
            requiredCount: 7,
            minDistinctFormats: 3,
            allowDuplicateDesigns: false,
            allowedFormats: [
              "Autocollants",
              "Marque-pages",
              "Porte-clés",
              "Pin's",
              "Tatouages temporaires",
            ],
            allowedCollections: [],
            excludedProductIds: [],
            excludedVariantKeys: [],
            packagingWeightGrams: 35,
            allowSurpriseMode: true,
            allowCustomMode: true,
          },
          createdAt: now,
          updatedAt: now,
        };
        saveSharedShopProducts([...products, draftBox]);
      }

      const privMap = loadSharedBoxPrivateMap();
      if (!privMap[boxId]) {
        privMap[boxId] = {
          productId: boxId,
          minContentValueCents: 1900,
          maxContentValueCents: 2500,
          updatedAt: now,
        };
        saveSharedBoxPrivateMap(privMap);
      }

      seeds.calendrier_apres_noel_v1 = true;
      fs.writeFileSync(SHOP_SEEDS_FILE, JSON.stringify(seeds, null, 2), "utf-8");
    } catch (e) {
      console.error("Error seeding after-Christmas box draft:", e);
    }
  }

  seedAfterChristmasBoxIfNeeded();

  function loadSharedShopOrders(): any[] {
    try {
      if (fs.existsSync(SHOP_ORDERS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(SHOP_ORDERS_FILE, "utf-8"));
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  }

  function saveSharedShopOrders(list: any[]) {
    try {
      const clean = Array.isArray(list) ? list.slice(0, 5000) : [];
      fs.writeFileSync(SHOP_ORDERS_FILE, JSON.stringify(clean, null, 2), "utf-8");
    } catch (e) {
      console.error("Error writing shared_shop_orders.json:", e);
    }
  }

  function processOrderBoxesAndDeductStock(confirmedOrder: any, isTestOrder: boolean) {
    const now = Date.now();
    const products = loadSharedShopProducts();
    const surpriseSecrets = loadSharedSurpriseSecretsMap();
    const reservations = loadSharedBoxReservationsMap();
    const orderSecrets = loadSharedOrderSecretsMap();
    const secretBoxes: any[] = [];

    const sanitizedItems = (Array.isArray(confirmedOrder.items) ? confirmedOrder.items : []).map(
      (it: any, boxIndex: number) => {
        if (!it) return it;
        const nextItem = { ...it };
        const qty = Math.max(1, Number(nextItem.quantity || 1));

        if (nextItem.boxMode === "surprise") {
          const secretRec = nextItem.surpriseToken ? surpriseSecrets[nextItem.surpriseToken] : null;
          if (secretRec && Array.isArray(secretRec.items)) {
            secretBoxes.push({
              boxIndex,
              productId: nextItem.productId,
              productName: nextItem.name,
              mode: "surprise",
              quantity: qty,
              itemCount: secretRec.items.length,
              totalWeightGrams: secretRec.totalWeightGrams || nextItem.boxWeightGrams || 0,
              internalValueCents: secretRec.internalValueCents || 0,
              items: secretRec.items,
            });
            nextItem.boxItemCount = secretRec.items.length;
            nextItem.boxWeightGrams = secretRec.totalWeightGrams || nextItem.boxWeightGrams || 0;
          } else {
            secretBoxes.push({
              boxIndex,
              productId: nextItem.productId,
              productName: nextItem.name,
              mode: "surprise",
              quantity: qty,
              itemCount: nextItem.boxItemCount || 0,
              totalWeightGrams: nextItem.boxWeightGrams || 0,
              internalValueCents: 0,
              items: [],
            });
          }
          // NEVER leak surprise items or internal values onto customer-facing order items
          delete nextItem.boxItems;
          delete nextItem.boxInternalValueCents;
          return nextItem;
        }

        if (nextItem.boxMode === "custom" && Array.isArray(nextItem.boxItems)) {
          // Strip unitPriceCents from public order item, compute internal total solely for admin secrets
          let internalVal = 0;
          const cleanPublicBoxItems = nextItem.boxItems.map((bi: any) => {
            const unitP = Number(bi?.unitPriceCents || 0);
            internalVal += unitP;
            const { unitPriceCents: _omit, ...rest } = bi || {};
            return rest;
          });
          secretBoxes.push({
            boxIndex,
            productId: nextItem.productId,
            productName: nextItem.name,
            mode: "custom",
            quantity: qty,
            itemCount: cleanPublicBoxItems.length,
            totalWeightGrams: nextItem.boxWeightGrams || 0,
            internalValueCents: internalVal,
            items: nextItem.boxItems,
          });
          nextItem.boxItems = cleanPublicBoxItems;
          delete nextItem.boxInternalValueCents;
          return nextItem;
        }

        return nextItem;
      }
    );

    if (secretBoxes.length > 0 && !isTestOrder) {
      orderSecrets[confirmedOrder.id] = {
        id: confirmedOrder.id,
        orderId: confirmedOrder.id,
        orderNumber: confirmedOrder.orderNumber,
        secretBoxes,
        updatedAt: now,
      };
      saveSharedOrderSecretsMap(orderSecrets);
    } else if (secretBoxes.length > 0 && isTestOrder) {
      orderSecrets[confirmedOrder.id] = {
        id: confirmedOrder.id,
        orderId: confirmedOrder.id,
        orderNumber: confirmedOrder.orderNumber,
        secretBoxes,
        updatedAt: now,
      };
      saveSharedOrderSecretsMap(orderSecrets);
    }

    let updatedProducts = products;
    if (!isTestOrder && products.length > 0) {
      // Accumulate deductions by (productId, variantId) across regular items AND box component items
      const variantDeductions = new Map<string, number>();
      const simpleProductDeductions = new Map<string, number>();
      const maxBoxStockDeductions = new Map<string, number>();

      sanitizedItems.forEach((it: any, idx: number) => {
        if (!it) return;
        const qty = Math.max(1, Number(it.quantity || 1));

        if (it.boxMode === "surprise" || it.boxMode === "custom") {
          maxBoxStockDeductions.set(
            it.productId,
            (maxBoxStockDeductions.get(it.productId) || 0) + qty
          );
          const secretEntry = secretBoxes.find((b) => b.boxIndex === idx);
          const componentItems = secretEntry?.items || [];
          for (const comp of componentItems) {
            if (!comp?.productId) continue;
            if (comp.variantId) {
              const vk = `${comp.productId}::${comp.variantId}`;
              variantDeductions.set(vk, (variantDeductions.get(vk) || 0) + qty);
            } else {
              simpleProductDeductions.set(
                comp.productId,
                (simpleProductDeductions.get(comp.productId) || 0) + qty
              );
            }
          }
          if (it.reservationToken && reservations[it.reservationToken]) {
            delete reservations[it.reservationToken];
          }
        } else {
          if (it.variantId) {
            const vk = `${it.productId}::${it.variantId}`;
            variantDeductions.set(vk, (variantDeductions.get(vk) || 0) + qty);
          } else {
            simpleProductDeductions.set(
              it.productId,
              (simpleProductDeductions.get(it.productId) || 0) + qty
            );
          }
        }
      });

      updatedProducts = products.map((prod) => {
        let changed = false;
        let nextProd = { ...prod };

        if (Array.isArray(nextProd.variants) && nextProd.variants.length > 0) {
          const nextVars = nextProd.variants.map((v: any) => {
            const dec = variantDeductions.get(`${prod.id}::${v.id}`) || 0;
            if (dec > 0) {
              changed = true;
              return { ...v, stock: Math.max(0, Number(v.stock || 0) - dec) };
            }
            return v;
          });
          if (changed) {
            nextProd.variants = nextVars;
            nextProd.stock = nextVars.reduce(
              (acc: number, v: any) => acc + Math.max(0, Number(v.stock || 0)),
              0
            );
          }
        } else {
          const dec = simpleProductDeductions.get(prod.id) || 0;
          if (dec > 0) {
            changed = true;
            nextProd.stock = Math.max(0, Number(nextProd.stock || 0) - dec);
          }
        }

        const boxDec = maxBoxStockDeductions.get(prod.id) || 0;
        if (boxDec > 0 && nextProd.isCustomizableBox && nextProd.boxConfig) {
          changed = true;
          if (typeof nextProd.boxConfig.maxBoxStock === "number") {
            nextProd.boxConfig = {
              ...nextProd.boxConfig,
              maxBoxStock: Math.max(0, nextProd.boxConfig.maxBoxStock - boxDec),
            };
          }
        }

        if (changed) {
          nextProd.updatedAt = now;
        }
        return nextProd;
      });

      saveSharedShopProducts(updatedProducts);
      saveSharedBoxReservationsMap(reservations);
    }

    const sanitizedOrder = {
      ...confirmedOrder,
      items: sanitizedItems,
      boxStockDeducted: !isTestOrder,
    };

    return {
      sanitizedOrder,
      updatedProducts,
      secretBoxes,
    };
  }

  function formatOrderItemsEmailSummary(order: any): string {
    return (order.items || [])
      .map((it: any) => {
        const linePrice = `${((it.lineTotalCents || 0) / 100).toFixed(2).replace(".", ",")} €`;
        if (it.boxMode === "surprise") {
          return `- ${it.name} (Mode : Surprends-moi ! · ${it.boxItemCount || "?"} créations secrètes) × ${it.quantity} — ${linePrice}`;
        }
        if (it.boxMode === "custom" && Array.isArray(it.boxItems)) {
          const inner = it.boxItems.map((bi: any) => `   • ${bi.variantLabel || bi.illustrationName}`).join("\n");
          return `- ${it.name} (Coffret personnalisé · ${it.boxItems.length} créations) × ${it.quantity} — ${linePrice}${inner ? `\n${inner}` : ""}`;
        }
        return `- ${it.name}${it.variantLabel ? ` — ${it.variantLabel}` : ""}${it.sku ? ` (Réf. ${it.sku})` : ""} × ${it.quantity} — ${linePrice}`;
      })
      .join("\n");
  }

  app.get("/api/shop/products", (_req, res) => {
    try {
      res.json({ success: true, products: loadSharedShopProducts().map(sanitizePublicProductForStorefront) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/shop/products", (req, res) => {
    try {
      const incoming = req.body?.products;
      if (Array.isArray(incoming)) {
        const clean = incoming.map(sanitizePublicProductForStorefront);
        const deleted = loadDeletedShopProductIds();
        clean.forEach((p) => {
          if (p?.id) deleted.delete(p.id);
        });
        saveDeletedShopProductIds(deleted);
        saveSharedShopProducts(clean);
        syncFormatsFromCatalogToSettings(clean);
        return res.json({ success: true, products: clean });
      }
      const single = req.body?.product;
      if (!single || !single.id) {
        return res.status(400).json({ success: false, error: "Produit invalide." });
      }
      const cleanSingle = sanitizePublicProductForStorefront(single);
      const deleted = loadDeletedShopProductIds();
      if (deleted.has(cleanSingle.id)) {
        deleted.delete(cleanSingle.id);
        saveDeletedShopProductIds(deleted);
      }
      const list = loadLocalOnlyShopProducts();
      const idx = list.findIndex((p) => p.id === cleanSingle.id);
      if (idx >= 0) list[idx] = cleanSingle;
      else list.unshift(cleanSingle);
      saveSharedShopProducts(list);
      const mergedAll = loadSharedShopProducts();
      syncFormatsFromCatalogToSettings(mergedAll);
      res.json({ success: true, product: cleanSingle });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.delete("/api/shop/products/:id", (req, res) => {
    try {
      const cleanId = decodeURIComponent(req.params.id).trim();
      const deleted = loadDeletedShopProductIds();
      if (cleanId) {
        deleted.add(cleanId);
        saveDeletedShopProductIds(deleted);
      }
      const nextLocal = loadLocalOnlyShopProducts().filter((p) => p.id !== cleanId);
      saveSharedShopProducts(nextLocal);
      if (Array.isArray(publicSnapshotMemCache?.shopProducts)) {
        publicSnapshotMemCache.shopProducts = publicSnapshotMemCache.shopProducts.filter(
          (p: any) => p?.id !== cleanId
        );
      }
      syncFormatsFromCatalogToSettings(loadSharedShopProducts());
      const privMap = loadSharedBoxPrivateMap();
      if (privMap[cleanId]) {
        delete privMap[cleanId];
        saveSharedBoxPrivateMap(privMap);
      }
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.get("/api/shop/settings", (_req, res) => {
    try {
      res.json({ success: true, settings: loadSharedShopSettings() });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/shop/settings", (req, res) => {
    try {
      const incoming = req.body?.settings || req.body;
      if (!incoming || typeof incoming !== "object") {
        return res.status(400).json({ success: false, error: "Paramètres boutique invalides." });
      }
      const saved = saveSharedShopSettings(incoming);
      res.json({ success: true, settings: saved });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.get("/api/shop/orders", (_req, res) => {
    try {
      res.json({ success: true, orders: loadSharedShopOrders() });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.patch("/api/shop/orders/:id", (req, res) => {
    try {
      const cleanId = decodeURIComponent(req.params.id).trim();
      const updates = req.body || {};
      const list = loadSharedShopOrders();
      const next = list.map((o) =>
        o.id === cleanId ? { ...o, ...updates, updatedAt: Date.now() } : o
      );
      saveSharedShopOrders(next);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.delete("/api/shop/orders/:id", (req, res) => {
    try {
      const cleanId = decodeURIComponent(req.params.id).trim();
      const list = loadSharedShopOrders();
      const next = list.filter((o) => o.id !== cleanId);
      saveSharedShopOrders(next);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // =========================================================================
  // COFFRETS PERSONNALISABLES (PUBLIC CONFIGURATOR & STRICT PRIVATE ADMIN API)
  // =========================================================================
  app.get("/api/shop/admin/box-private", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({ success: false, error: "Accès réservé à l'administration." });
      }
      res.json({ success: true, boxPrivateMap: loadSharedBoxPrivateMap() });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/shop/admin/box-private", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({ success: false, error: "Accès réservé à l'administration." });
      }
      const productId = String(req.body?.productId || "").trim();
      const minContentValueCents = Math.max(0, Math.round(Number(req.body?.minContentValueCents || 0)));
      const maxContentValueCents = Math.max(0, Math.round(Number(req.body?.maxContentValueCents || 0)));
      if (!productId) {
        return res.status(400).json({ success: false, error: "productId manquant." });
      }
      if (minContentValueCents > maxContentValueCents) {
        return res.status(400).json({
          success: false,
          error: "La valeur minimale interne ne peut pas dépasser la valeur maximale interne.",
        });
      }
      const map = loadSharedBoxPrivateMap();
      const record = {
        productId,
        minContentValueCents,
        maxContentValueCents,
        updatedAt: Date.now(),
      };
      map[productId] = record;
      saveSharedBoxPrivateMap(map);
      res.json({ success: true, privateConfig: record });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/shop/admin/box-test", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({ success: false, error: "Accès réservé à l'administration." });
      }
      const boxProduct = req.body?.boxProduct;
      const privateConfig = req.body?.privateConfig;
      if (!boxProduct || !boxProduct.boxConfig || !privateConfig) {
        return res.status(400).json({ success: false, error: "Configuration de coffret incomplète." });
      }
      const allProducts = loadSharedShopProducts();
      const settings = loadSharedShopSettings();
      const { reservedCountsByVariantKey } = getActiveReservedMaps();
      const diag = diagnoseBoxAvailability(allProducts, boxProduct, boxProduct.boxConfig, privateConfig, {
        reservedCountsByVariantKey,
        flashSales: settings?.flashSales || [],
      });

      const sampleCompositions: Array<{ items: string[]; internalValueCents: number; totalWeightGrams: number }> = [];
      if (diag.available) {
        const candidates = flattenEligibleBoxCandidates(allProducts, boxProduct, boxProduct.boxConfig, {
          reservedCountsByVariantKey,
          flashSales: settings?.flashSales || [],
        });
        for (let i = 0; i < 3; i++) {
          const gen = generateSurpriseBoxComposition(candidates, boxProduct.boxConfig, privateConfig);
          if (gen.success) {
            sampleCompositions.push({
              items: gen.items.map((x) => `${x.variantLabel} (${(x.unitPriceCents / 100).toFixed(2).replace(".", ",")} €)`),
              internalValueCents: gen.internalValueCents,
              totalWeightGrams: gen.totalWeightGrams,
            });
          }
        }
      }

      res.json({ success: true, diagnostic: diag, sampleCompositions });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/shop/admin/box-orders-secrets", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({ success: false, error: "Accès réservé à l'administration." });
      }
      const secretsMap = loadSharedOrderSecretsMap();
      const orderIds: string[] = Array.isArray(req.body?.orderIds) ? req.body.orderIds : [];
      if (orderIds.length > 0) {
        const subset: Record<string, any> = {};
        for (const id of orderIds) {
          if (secretsMap[id]) subset[id] = secretsMap[id];
        }
        return res.json({ success: true, orderSecrets: subset });
      }
      res.json({ success: true, orderSecrets: secretsMap });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/shop/orders/:id/restock", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({ success: false, error: "Accès réservé à l'administration." });
      }
      const cleanId = decodeURIComponent(req.params.id).trim();
      const orders = loadSharedShopOrders();
      const order = orders.find((o) => o.id === cleanId);
      if (!order) {
        return res.status(404).json({ success: false, error: "Commande introuvable." });
      }
      if (order.isTestOrder || order.boxStockRestockedAt) {
        return res.json({ success: true, products: loadSharedShopProducts(), alreadyRestocked: true });
      }

      const secretsMap = loadSharedOrderSecretsMap();
      const secretOrder = secretsMap[cleanId];
      const products = loadSharedShopProducts();
      const now = Date.now();

      const variantAdds = new Map<string, number>();
      const simpleAdds = new Map<string, number>();
      const maxBoxAdds = new Map<string, number>();

      (order.items || []).forEach((it: any, idx: number) => {
        if (!it) return;
        const qty = Math.max(1, Number(it.quantity || 1));
        if (it.boxMode === "surprise" || it.boxMode === "custom") {
          maxBoxAdds.set(it.productId, (maxBoxAdds.get(it.productId) || 0) + qty);
          const secretBox = secretOrder?.secretBoxes?.find((b: any) => b.boxIndex === idx);
          const compItems = secretBox?.items || it.boxItems || [];
          for (const comp of compItems) {
            if (!comp?.productId) continue;
            if (comp.variantId) {
              const vk = `${comp.productId}::${comp.variantId}`;
              variantAdds.set(vk, (variantAdds.get(vk) || 0) + qty);
            } else {
              simpleAdds.set(comp.productId, (simpleAdds.get(comp.productId) || 0) + qty);
            }
          }
        } else if (it.variantId) {
          const vk = `${it.productId}::${it.variantId}`;
          variantAdds.set(vk, (variantAdds.get(vk) || 0) + qty);
        } else {
          simpleAdds.set(it.productId, (simpleAdds.get(it.productId) || 0) + qty);
        }
      });

      const updatedProducts = products.map((prod) => {
        let changed = false;
        let nextProd = { ...prod };
        if (Array.isArray(nextProd.variants) && nextProd.variants.length > 0) {
          const nextVars = nextProd.variants.map((v: any) => {
            const add = variantAdds.get(`${prod.id}::${v.id}`) || 0;
            if (add > 0) {
              changed = true;
              return { ...v, stock: Math.max(0, Number(v.stock || 0) + add) };
            }
            return v;
          });
          if (changed) {
            nextProd.variants = nextVars;
            nextProd.stock = nextVars.reduce(
              (acc: number, v: any) => acc + Math.max(0, Number(v.stock || 0)),
              0
            );
          }
        } else {
          const add = simpleAdds.get(prod.id) || 0;
          if (add > 0) {
            changed = true;
            nextProd.stock = Math.max(0, Number(nextProd.stock || 0) + add);
          }
        }
        const boxAdd = maxBoxAdds.get(prod.id) || 0;
        if (boxAdd > 0 && nextProd.isCustomizableBox && nextProd.boxConfig) {
          if (typeof nextProd.boxConfig.maxBoxStock === "number") {
            changed = true;
            nextProd.boxConfig = {
              ...nextProd.boxConfig,
              maxBoxStock: nextProd.boxConfig.maxBoxStock + boxAdd,
            };
          }
        }
        if (changed) nextProd.updatedAt = now;
        return nextProd;
      });

      saveSharedShopProducts(updatedProducts);
      const nextOrders = orders.map((o) =>
        o.id === cleanId ? { ...o, boxStockRestockedAt: now, updatedAt: now } : o
      );
      saveSharedShopOrders(nextOrders);
      res.json({ success: true, products: updatedProducts });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  function buildVirtualProductFromHomeAdventure(
    block: any,
    ignoreVisibilityDates: boolean
  ): { virtualProduct: any; maxRerolls: number } | null {
    const cfg =
      block?.interactiveAdventureConfig && typeof block.interactiveAdventureConfig === "object"
        ? block.interactiveAdventureConfig
        : {};
    const adventureId = String(cfg.adventureId || `home_adv_${block?.id || "main"}`).trim();
    if (!adventureId) return null;
    const requiredCount = Math.max(1, Math.min(50, Math.round(Number(cfg.requiredCount || 5))));
    const minDistinctFormats = Math.max(
      1,
      Math.min(requiredCount, Math.round(Number(cfg.minDistinctFormats || 1)))
    );
    const maxPerFormat =
      typeof cfg.maxPerFormat === "number" && cfg.maxPerFormat > 0
        ? Math.round(cfg.maxPerFormat)
        : undefined;
    const priceCents = Math.max(0, Math.round(Number(cfg.priceCents ?? 1990)));
    const packagingWeightGrams = Math.max(0, Math.round(Number(cfg.packagingWeightGrams ?? 40)));
    const maxRerolls = Math.max(0, Math.min(20, Math.round(Number(cfg.maxRerolls ?? 3))));

    const boxConfig = {
      requiredCount,
      minDistinctFormats,
      ...(maxPerFormat ? { maxPerFormat } : {}),
      allowDuplicateDesigns: Boolean(cfg.allowDuplicateDesigns),
      allowedFormats: Array.isArray(cfg.allowedFormats)
        ? cfg.allowedFormats.map((s: any) => String(s || "").trim()).filter(Boolean)
        : [],
      allowedCollections: Array.isArray(cfg.allowedCollections)
        ? cfg.allowedCollections.map((s: any) => String(s || "").trim()).filter(Boolean)
        : [],
      excludedProductIds: [],
      excludedVariantKeys: [],
      ...(!ignoreVisibilityDates && typeof cfg.startsAt === "number" && cfg.startsAt > 0
        ? { saleStartsAt: cfg.startsAt }
        : {}),
      ...(!ignoreVisibilityDates && typeof cfg.endsAt === "number" && cfg.endsAt > 0
        ? { saleEndsAt: cfg.endsAt }
        : {}),
      packagingWeightGrams,
      allowSurpriseMode: cfg.allowSurpriseMode !== false,
      allowCustomMode: cfg.allowCustomMode !== false,
    };

    const virtualProduct = {
      id: adventureId,
      slug: adventureId,
      name: String(cfg.title || "Aventure interactive").trim() || "Aventure interactive",
      shortDescription: String(cfg.shortDescription || "").trim(),
      description: String(cfg.shortDescription || "").trim(),
      category: "hors_collections",
      status: "active",
      priceCents,
      imageUrl: String(cfg.imageUrl || "").trim(),
      weightGrams: packagingWeightGrams,
      stock: 999,
      isCustomizableBox: true,
      boxConfig,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    return { virtualProduct, maxRerolls };
  }

  const FIRESTORE_HOME_CACHE = new Map<string, { data: any; expiresAt: number }>();

  function getFirebaseProjectConfig(): {
    projectId: string;
    databaseId: string;
    apiKey: string;
  } | null {
    try {
      const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
      if (!fs.existsSync(cfgPath)) return null;
      const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf-8"));
      if (!cfg?.projectId) return null;
      return {
        projectId: String(cfg.projectId).trim(),
        databaseId: String(cfg.firestoreDatabaseId || "(default)").trim(),
        apiKey: String(cfg.apiKey || "").trim(),
      };
    } catch {
      return null;
    }
  }

  function decodeFirestoreRestValueServer(val: any): any {
    if (!val || typeof val !== "object") return null;
    if ("stringValue" in val) return String(val.stringValue);
    if ("booleanValue" in val) return Boolean(val.booleanValue);
    if ("integerValue" in val) return Number(val.integerValue);
    if ("doubleValue" in val) return Number(val.doubleValue);
    if ("nullValue" in val) return null;
    if ("timestampValue" in val) return String(val.timestampValue);
    if ("arrayValue" in val) {
      const items = Array.isArray(val.arrayValue?.values) ? val.arrayValue.values : [];
      return items.map((item: any) => decodeFirestoreRestValueServer(item));
    }
    if ("mapValue" in val) {
      const fields = val.mapValue?.fields || {};
      const obj: Record<string, any> = {};
      for (const [k, v] of Object.entries(fields)) {
        obj[k] = decodeFirestoreRestValueServer(v);
      }
      return obj;
    }
    return null;
  }

  async function fetchFirestoreDocServer(
    collectionName: string,
    docId: string,
    bearerToken?: string,
    cacheTtlMs: number = 12_000
  ): Promise<Record<string, any> | null> {
    const cacheKey = `${collectionName}/${docId}:${bearerToken ? "auth" : "pub"}`;
    const cached = FIRESTORE_HOME_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
    const fbCfg = getFirebaseProjectConfig();
    if (!fbCfg) return null;
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      fbCfg.projectId
    )}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents/${encodeURIComponent(
      collectionName
    )}/${encodeURIComponent(docId)}${
      fbCfg.apiKey ? `?key=${encodeURIComponent(fbCfg.apiKey)}` : ""
    }`;
    const headers: Record<string, string> = {};
    if (bearerToken) {
      headers.Authorization = `Bearer ${bearerToken}`;
    }
    try {
      const resp = await fetch(url, { headers });
      if (!resp.ok) return null;
      const json: any = await resp.json().catch(() => null);
      if (!json || typeof json !== "object" || !json.fields) return null;
      const decoded: Record<string, any> = {};
      for (const [k, v] of Object.entries(json.fields)) {
        decoded[k] = decodeFirestoreRestValueServer(v);
      }
      FIRESTORE_HOME_CACHE.set(cacheKey, { data: decoded, expiresAt: Date.now() + cacheTtlMs });
      return decoded;
    } catch {
      return null;
    }
  }

  function extractBearerTokenFromReq(req: express.Request): string | undefined {
    const authHeader = String(req.headers.authorization || "");
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    return match?.[1]?.trim() || undefined;
  }

  function findAdventureInHomeSettingsDoc(
    src: any,
    boxProductId: string,
    ignoreVisibilityDates: boolean
  ): { boxProduct: any; isStandaloneAdventure: boolean; maxRerolls: number } | null {
    const blocks = Array.isArray(src?.customBlocks) ? src.customBlocks : [];
    for (const blk of blocks) {
      if (!blk) continue;
      const isAdv =
        blk.type === "interactive_adventure" ||
        blk.id === "interactive_adventure" ||
        Boolean(blk.interactiveAdventureConfig);
      if (!isAdv) continue;
      const cfg = blk.interactiveAdventureConfig;
      const rawBlkId = String(blk.id || "interactive_adventure");
      const safeBlkId = rawBlkId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60);
      const candidateIds = new Set(
        [
          String(cfg?.adventureId || "").trim(),
          `home_adv_${rawBlkId}`,
          `home_adv_${safeBlkId}`,
        ].filter(Boolean)
      );
      if (candidateIds.has(boxProductId)) {
        const built = buildVirtualProductFromHomeAdventure(blk, ignoreVisibilityDates);
        if (built) {
          return {
            boxProduct: built.virtualProduct,
            isStandaloneAdventure: true,
            maxRerolls: built.maxRerolls,
          };
        }
      }
    }
    return null;
  }

  async function resolveBoxOrAdventureTarget(
    boxProductId: string,
    allProducts: any[],
    isAdminCaller: boolean,
    req: express.Request,
    clientAdventureConfig?: any,
    isDraftWorkspace: boolean = false
  ): Promise<{ boxProduct: any; isStandaloneAdventure: boolean; maxRerolls: number } | null> {
    const isStandaloneId = boxProductId.startsWith("home_adv_");
    const ignoreDates = isAdminCaller || isDraftWorkspace;

    // 1. Classic catalog customizable box
    const prodMatch = allProducts.find(
      (p) => p.id === boxProductId && p.isCustomizableBox && p.boxConfig
    );
    if (prodMatch) {
      return { boxProduct: prodMatch, isStandaloneAdventure: false, maxRerolls: 3 };
    }

    // 2. Local server home settings (prioritize draft when in draft workspace or admin; always allow standalone lookup)
    const localSources: Array<{ doc: any; ignoreVisibility: boolean }> = ignoreDates
      ? [
          { doc: loadSharedHomeDraftSettings(), ignoreVisibility: true },
          { doc: loadSharedHomeSettings(), ignoreVisibility: true },
        ]
      : isStandaloneId
      ? [
          { doc: loadSharedHomeSettings(), ignoreVisibility: false },
          { doc: loadSharedHomeDraftSettings(), ignoreVisibility: true },
        ]
      : [{ doc: loadSharedHomeSettings(), ignoreVisibility: false }];

    for (const src of localSources) {
      const found = findAdventureInHomeSettingsDoc(src.doc, boxProductId, src.ignoreVisibility);
      if (found) return found;
    }

    // 3. Authoritative Firestore REST fallback (handles Cloud Run cold starts & cloud-only saves)
    const bearerToken = extractBearerTokenFromReq(req);
    if (isDraftWorkspace && bearerToken) {
      const fsDraftFirst = await fetchFirestoreDocServer("home_settings", "draft_v2", bearerToken);
      const foundDraftFirst = findAdventureInHomeSettingsDoc(fsDraftFirst, boxProductId, true);
      if (foundDraftFirst) return foundDraftFirst;
    }
    const fsLive = await fetchFirestoreDocServer("home_settings", "default");
    const foundLive = findAdventureInHomeSettingsDoc(fsLive, boxProductId, ignoreDates);
    if (foundLive) return foundLive;

    if (!isDraftWorkspace && bearerToken) {
      const fsDraft = await fetchFirestoreDocServer("home_settings", "draft_v2", bearerToken);
      const foundDraft = findAdventureInHomeSettingsDoc(fsDraft, boxProductId, true);
      if (foundDraft) return foundDraft;
    }

    // 4. Standalone autonomous adventure config fallback (handles freshly created / unsaved / draft preview adventures without requiring any catalog product fiche)
    if (
      (isStandaloneId || isAdminCaller || isDraftWorkspace) &&
      clientAdventureConfig &&
      typeof clientAdventureConfig === "object"
    ) {
      const built = buildVirtualProductFromHomeAdventure(
        {
          id: boxProductId,
          type: "interactive_adventure",
          interactiveAdventureConfig: {
            ...clientAdventureConfig,
            adventureId: boxProductId,
          },
        },
        ignoreDates
      );
      if (built) {
        return {
          boxProduct: built.virtualProduct,
          isStandaloneAdventure: true,
          maxRerolls: built.maxRerolls,
        };
      }
    }

    return null;
  }

  async function resolveBoxPrivateConfig(
    boxProductId: string,
    boxProduct: any,
    isStandaloneAdventure: boolean,
    isAdminCaller: boolean,
    req: express.Request
  ): Promise<{
    productId: string;
    minContentValueCents: number;
    maxContentValueCents: number;
    updatedAt: number;
  } | null> {
    const privMap = loadSharedBoxPrivateMap();
    if (privMap[boxProductId]) {
      return privMap[boxProductId];
    }

    // Check Firestore shop_box_private when auth token is available and mirror locally
    const bearerToken = extractBearerTokenFromReq(req);
    if ((isAdminCaller || isStandaloneAdventure) && bearerToken) {
      const fsPriv = await fetchFirestoreDocServer("shop_box_private", boxProductId, bearerToken);
      if (
        fsPriv &&
        typeof fsPriv.minContentValueCents === "number" &&
        typeof fsPriv.maxContentValueCents === "number"
      ) {
        const synced = {
          productId: boxProductId,
          minContentValueCents: Math.max(0, Math.round(fsPriv.minContentValueCents)),
          maxContentValueCents: Math.max(0, Math.round(fsPriv.maxContentValueCents)),
          updatedAt: Number(fsPriv.updatedAt || Date.now()),
        };
        privMap[boxProductId] = synced;
        saveSharedBoxPrivateMap(privMap);
        return synced;
      }
    }

    // For autonomous homepage adventures whose custom min/max bounds haven't been saved yet,
    // derive safe server-side proportional bounds from authoritative adventure price.
    if (isStandaloneAdventure) {
      const basePrice = Math.max(0, Math.round(Number(boxProduct?.priceCents ?? 1990)));
      const minVal = Math.max(0, Math.round(basePrice * 0.85));
      const maxVal = Math.max(minVal + 400, Math.round(basePrice * 1.25));
      return {
        productId: boxProductId,
        minContentValueCents: minVal,
        maxContentValueCents: maxVal,
        updatedAt: Date.now(),
      };
    }

    return null;
  }

  app.post("/api/shop/box/configurator-state", async (req, res) => {
    try {
      const boxProductId = String(req.body?.boxProductId || "").trim();
      const selectedItemsRaw: Array<{ productId: string; variantId?: string }> = Array.isArray(
        req.body?.selectedItems
      )
        ? req.body.selectedItems
        : [];
      const reservationToken = String(req.body?.reservationToken || "").trim() || undefined;
      const clientAdventureConfig = req.body?.adventureConfig;
      const isDraftWorkspace = Boolean(req.body?.isDraftWorkspace);
      const authUser = await verifyFirebaseAuthRequest(req).catch(() => null);
      const isAdminCaller = Boolean(authUser?.isAdmin);

      const allProducts = loadSharedShopProducts();
      const settings = loadSharedShopSettings();
      const resolvedTarget = await resolveBoxOrAdventureTarget(
        boxProductId,
        allProducts,
        isAdminCaller,
        req,
        clientAdventureConfig,
        isDraftWorkspace
      );
      const boxProduct = resolvedTarget?.boxProduct;
      if (!boxProduct || !boxProduct.boxConfig) {
        return res.status(404).json({ success: false, error: "Coffret ou aventure introuvable." });
      }
      const priv = await resolveBoxPrivateConfig(
        boxProductId,
        boxProduct,
        Boolean(resolvedTarget?.isStandaloneAdventure),
        isAdminCaller,
        req
      );
      if (!priv) {
        return res.json({
          success: true,
          available: false,
          publicReason: "Ce coffret est momentanément indisponible.",
          candidates: [],
          compatibleVariantKeys: [],
          isSelectionCompleteAndValid: false,
          canContinueSelection: false,
          selectedItemsValidated: [],
          totalWeightGrams: Math.max(0, Number(boxProduct.boxConfig.packagingWeightGrams || 0)),
        });
      }

      const { reservedCountsByVariantKey, reservedBoxCountByProductId } =
        getActiveReservedMaps(reservationToken);

      const effectiveConfig = { ...boxProduct.boxConfig };
      if (typeof effectiveConfig.maxBoxStock === "number") {
        const resBoxQty = reservedBoxCountByProductId.get(boxProductId) || 0;
        effectiveConfig.maxBoxStock = Math.max(0, effectiveConfig.maxBoxStock - resBoxQty);
      }

      const diag = diagnoseBoxAvailability(allProducts, boxProduct, effectiveConfig, priv, {
        reservedCountsByVariantKey,
        flashSales: settings?.flashSales || [],
      });

      const candidates = flattenEligibleBoxCandidates(allProducts, boxProduct, effectiveConfig, {
        reservedCountsByVariantKey,
        flashSales: settings?.flashSales || [],
      });

      const selectedKeys = selectedItemsRaw.map((s) => makeBoxVariantKey(s.productId, s.variantId));
      const candidateByKey = new Map(candidates.map((c) => [c.variantKey, c]));
      const selectedItemsValidated = selectedKeys
        .map((k) => candidateByKey.get(k))
        .filter((c): c is NonNullable<typeof c> => Boolean(c))
        .map((c) => ({
          variantKey: c.variantKey,
          productId: c.productId,
          variantId: c.variantId,
          variantLabel: c.variantLabel,
          illustrationName: c.illustrationName,
          artworkKey: c.artworkKey,
          formatLabel: c.formatLabel,
          formatKey: c.formatKey,
          imageUrl: c.imageUrl,
          weightGrams: c.weightGrams,
          collectionName: c.collectionName,
        }));

      const validKeys = selectedItemsValidated.map((s) => s.variantKey);
      const isComplete = validKeys.length === effectiveConfig.requiredCount;
      const canFinish =
        diag.available && canCompleteBox(candidates, validKeys, effectiveConfig, priv);
      const compatible =
        diag.available && !isComplete
          ? filterCompatibleCandidates(candidates, validKeys, effectiveConfig, priv)
          : [];

      const packagingWeightGrams = Math.max(0, Math.round(effectiveConfig.packagingWeightGrams || 0));
      const itemsWeightGrams = selectedItemsValidated.reduce(
        (sum, it) => sum + Math.max(0, Number(it.weightGrams || 0)),
        0
      );

      res.json({
        success: true,
        available: diag.available,
        publicReason: diag.publicReason,
        requiredCount: effectiveConfig.requiredCount,
        minDistinctFormats: effectiveConfig.minDistinctFormats,
        maxPerFormat: effectiveConfig.maxPerFormat,
        allowDuplicateDesigns: effectiveConfig.allowDuplicateDesigns,
        allowSurpriseMode: effectiveConfig.allowSurpriseMode,
        allowCustomMode: effectiveConfig.allowCustomMode,
        maxRerolls: resolvedTarget?.maxRerolls ?? 3,
        authoritativePriceCents: boxProduct.priceCents,
        packagingWeightGrams,
        totalWeightGrams: itemsWeightGrams + packagingWeightGrams,
        candidates: candidates.map(toPublicCandidate),
        compatibleVariantKeys: compatible.map((c) => c.variantKey),
        isSelectionCompleteAndValid: isComplete && canFinish,
        canContinueSelection: canFinish,
        selectedItemsValidated,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/shop/box/surprise-compose", async (req, res) => {
    try {
      const boxProductId = String(req.body?.boxProductId || "").trim();
      const previousReservationToken = String(req.body?.reservationToken || "").trim() || undefined;
      const quantity = Math.max(1, Math.min(20, Math.floor(Number(req.body?.quantity || 1))));
      const isDraftWorkspace = Boolean(req.body?.isDraftWorkspace);
      const authUser = await verifyFirebaseAuthRequest(req).catch(() => null);
      const isAdminCaller = Boolean(authUser?.isAdmin);

      const allProducts = loadSharedShopProducts();
      const settings = loadSharedShopSettings();
      const resolvedTarget = await resolveBoxOrAdventureTarget(
        boxProductId,
        allProducts,
        isAdminCaller,
        req,
        req.body?.adventureConfig,
        isDraftWorkspace
      );
      const boxProduct = resolvedTarget?.boxProduct;
      if (!boxProduct || !boxProduct.boxConfig || !boxProduct.boxConfig.allowSurpriseMode) {
        return res.status(400).json({ success: false, error: "Le mode Surprends-moi n'est pas actif pour cette composition." });
      }
      const priv = await resolveBoxPrivateConfig(
        boxProductId,
        boxProduct,
        Boolean(resolvedTarget?.isStandaloneAdventure),
        isAdminCaller,
        req
      );
      if (!priv) {
        return res.status(503).json({ success: false, error: "Ce coffret est momentanément indisponible." });
      }

      const { reservedCountsByVariantKey, reservedBoxCountByProductId } =
        getActiveReservedMaps(previousReservationToken);
      const effectiveConfig = { ...boxProduct.boxConfig };
      if (typeof effectiveConfig.maxBoxStock === "number") {
        const resBoxQty = reservedBoxCountByProductId.get(boxProductId) || 0;
        effectiveConfig.maxBoxStock = Math.max(0, effectiveConfig.maxBoxStock - resBoxQty);
        if (effectiveConfig.maxBoxStock < quantity) {
          return res.status(409).json({ success: false, error: "Stock insuffisant pour ce coffret." });
        }
      }

      const diag = diagnoseBoxAvailability(allProducts, boxProduct, effectiveConfig, priv, {
        reservedCountsByVariantKey,
        flashSales: settings?.flashSales || [],
      });
      if (!diag.available) {
        return res.status(409).json({
          success: false,
          error: diag.publicReason || "Ce coffret est momentanément indisponible.",
        });
      }

      const candidates = flattenEligibleBoxCandidates(allProducts, boxProduct, effectiveConfig, {
        reservedCountsByVariantKey,
        flashSales: settings?.flashSales || [],
      });
      const generated = generateSurpriseBoxComposition(candidates, effectiveConfig, priv);
      if (!generated.success) {
        return res.status(409).json({ success: false, error: generated.error || "Composition impossible." });
      }

      const now = Date.now();
      const surpriseToken = `sbox_${crypto.randomBytes(16).toString("hex")}`;
      const reservationToken = `bres_${crypto.randomBytes(12).toString("hex")}`;
      const secretItems = generated.items.map((c) => toSelectedBoxItem(c, true));

      const secretsMap = loadSharedSurpriseSecretsMap();
      secretsMap[surpriseToken] = {
        token: surpriseToken,
        productId: boxProductId,
        items: secretItems,
        internalValueCents: generated.internalValueCents,
        totalWeightGrams: generated.totalWeightGrams,
        createdAt: now,
        expiresAt: now + 7 * 24 * 3600 * 1000,
      };
      saveSharedSurpriseSecretsMap(secretsMap);

      const resMap = loadSharedBoxReservationsMap();
      if (previousReservationToken && resMap[previousReservationToken]) {
        delete resMap[previousReservationToken];
      }
      resMap[reservationToken] = {
        token: reservationToken,
        boxProductId,
        quantity,
        items: secretItems.map((it) => ({ productId: it.productId, variantId: it.variantId })),
        createdAt: now,
        expiresAt: now + 15 * 60 * 1000,
      };
      saveSharedBoxReservationsMap(resMap);

      // Strictly return ONLY opaque tokens & packaging weight — NEVER leak surprise items or retail prices!
      res.json({
        success: true,
        surpriseToken,
        reservationToken,
        itemCount: secretItems.length,
        totalWeightGrams: generated.totalWeightGrams,
        packagingWeightGrams: Math.max(0, Math.round(effectiveConfig.packagingWeightGrams || 0)),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/shop/box/reserve", async (req, res) => {
    try {
      const boxProductId = String(req.body?.boxProductId || "").trim();
      const mode = req.body?.mode === "surprise" ? "surprise" : "custom";
      const surpriseToken = String(req.body?.surpriseToken || "").trim() || undefined;
      const previousReservationToken = String(req.body?.previousReservationToken || "").trim() || undefined;
      const quantity = Math.max(1, Math.min(20, Math.floor(Number(req.body?.quantity || 1))));
      const rawItems: Array<{ productId: string; variantId?: string }> = Array.isArray(req.body?.items)
        ? req.body.items
        : [];
      const isDraftWorkspace = Boolean(req.body?.isDraftWorkspace);
      const authUser = await verifyFirebaseAuthRequest(req).catch(() => null);
      const isAdminCaller = Boolean(authUser?.isAdmin);

      const allProducts = loadSharedShopProducts();
      const settings = loadSharedShopSettings();
      const resolvedTarget = await resolveBoxOrAdventureTarget(
        boxProductId,
        allProducts,
        isAdminCaller,
        req,
        req.body?.adventureConfig,
        isDraftWorkspace
      );
      const boxProduct = resolvedTarget?.boxProduct;
      if (!boxProduct || !boxProduct.boxConfig) {
        return res.status(404).json({ success: false, error: "Coffret ou aventure introuvable." });
      }
      const priv = await resolveBoxPrivateConfig(
        boxProductId,
        boxProduct,
        Boolean(resolvedTarget?.isStandaloneAdventure),
        isAdminCaller,
        req
      );
      if (!priv) {
        return res.status(503).json({ success: false, error: "Ce coffret est momentanément indisponible." });
      }

      const { reservedCountsByVariantKey, reservedBoxCountByProductId } =
        getActiveReservedMaps(previousReservationToken);

      const effectiveConfig = { ...boxProduct.boxConfig };
      if (typeof effectiveConfig.maxBoxStock === "number") {
        const resBoxQty = reservedBoxCountByProductId.get(boxProductId) || 0;
        if (effectiveConfig.maxBoxStock - resBoxQty < quantity) {
          return res.status(409).json({ success: false, error: "Stock maximum atteint pour ce coffret." });
        }
      }

      const candidates = flattenEligibleBoxCandidates(allProducts, boxProduct, effectiveConfig, {
        reservedCountsByVariantKey,
        flashSales: settings?.flashSales || [],
      });

      let targetRefs: Array<{ productId: string; variantId?: string }> = rawItems;
      if (mode === "surprise") {
        if (!surpriseToken) {
          return res.status(400).json({ success: false, error: "Jeton surprise manquant." });
        }
        const secret = loadSharedSurpriseSecretsMap()[surpriseToken];
        if (!secret || secret.productId !== boxProductId) {
          return res.status(409).json({
            success: false,
            error: "Ce tirage surprise a expiré. Relance « Surprends-moi ! ».",
          });
        }
        targetRefs = secret.items;
      }

      const targetKeys = targetRefs.map((s) => makeBoxVariantKey(s.productId, s.variantId));
      if (targetKeys.length !== effectiveConfig.requiredCount) {
        return res.status(400).json({
          success: false,
          error: `Le coffret doit contenir exactement ${effectiveConfig.requiredCount} créations.`,
        });
      }
      // Verify stock covers `quantity` copies of each chosen item!
      const candidateByKey = new Map(candidates.map((c) => [c.variantKey, c]));
      const neededCountPerKey = new Map<string, number>();
      for (const k of targetKeys) {
        neededCountPerKey.set(k, (neededCountPerKey.get(k) || 0) + quantity);
      }
      for (const [k, neededQty] of neededCountPerKey.entries()) {
        const c = candidateByKey.get(k);
        if (!c || c.availableStock < neededQty) {
          return res.status(409).json({
            success: false,
            error: "Une ou plusieurs créations choisies ne sont plus disponibles en stock suffisant.",
          });
        }
      }

      if (!canCompleteBox(candidates, targetKeys, effectiveConfig, priv)) {
        return res.status(400).json({
          success: false,
          error: "Cette composition ne respecte plus les conditions du coffret (diversité ou disponibilité).",
        });
      }

      const now = Date.now();
      const reservationToken = `bres_${crypto.randomBytes(12).toString("hex")}`;
      const resMap = loadSharedBoxReservationsMap();
      if (previousReservationToken && resMap[previousReservationToken]) {
        delete resMap[previousReservationToken];
      }
      resMap[reservationToken] = {
        token: reservationToken,
        boxProductId,
        quantity,
        items: targetRefs.map((it) => ({ productId: it.productId, variantId: it.variantId })),
        createdAt: now,
        expiresAt: now + 15 * 60 * 1000,
      };
      saveSharedBoxReservationsMap(resMap);

      const packagingWeightGrams = Math.max(0, Math.round(effectiveConfig.packagingWeightGrams || 0));
      const itemsWeightGrams = targetKeys.reduce(
        (sum, k) => sum + Math.max(0, candidateByKey.get(k)?.weightGrams || 0),
        0
      );

      res.json({
        success: true,
        reservationToken,
        expiresAt: resMap[reservationToken].expiresAt,
        totalWeightGrams: itemsWeightGrams + packagingWeightGrams,
        packagingWeightGrams,
        itemCount: targetKeys.length,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Automated & on-demand parcel tracking check (validates Terminée when delivered, alerts admin on anomaly)
  app.post("/api/shop/track-orders", async (req, res) => {
    try {
      const incomingOrders = Array.isArray(req.body?.orders) ? req.body.orders : loadSharedShopOrders();
      const laPosteKey = (process.env.LAPOSTE_API_KEY || "").trim();
      const now = Date.now();
      const updates: Array<{
        orderId: string;
        orderNumber: string;
        fulfillmentStatus?: string;
        deliveredAt?: number;
        trackingAnomaly: boolean;
        trackingAnomalyNote?: string;
        trackingLastStatusText: string;
        trackingLastCheckedAt: number;
      }> = [];
      const newAnomalies: Array<{ orderNumber: string; customerName: string; trackingNumber: string; note: string }> = [];

      const shippedWithTracking = incomingOrders.filter(
        (o: any) => o && o.fulfillmentStatus === "shipped" && String(o.trackingNumber || "").trim().length > 0
      );

      for (const ord of shippedWithTracking) {
        const trackingNum = String(ord.trackingNumber || "").trim();
        let isDelivered = false;
        let isAnomaly = false;
        let anomalyNote = "";
        let statusText = "En cours d'acheminement";

        // 1. Official La Poste Suivi v2 API if configured
        if (laPosteKey && !trackingNum.toUpperCase().startsWith("TEST")) {
          try {
            const lpRes = await fetch(
              `https://api.laposte.fr/suivi/v2/idships/${encodeURIComponent(trackingNum)}?lang=fr_FR`,
              {
                headers: {
                  Accept: "application/json",
                  "X-Okapi-Key": laPosteKey,
                },
              }
            );
            if (lpRes.ok) {
              const lpData: any = await lpRes.json().catch(() => ({}));
              const shipment = lpData?.shipment || {};
              const isFinal = Boolean(shipment.isFinal);
              const events = Array.isArray(shipment.event) ? shipment.event : [];
              const latestEvt = events[0] || {};
              const code = String(latestEvt.code || "").toUpperCase();
              const label = String(latestEvt.label || "").trim();
              if (label) statusText = label;

              if (isFinal || code.startsWith("DI1") || code.startsWith("DI2") || /livr[eé]|distribu[eé]/i.test(label)) {
                isDelivered = true;
                statusText = label || "Colis livré";
              } else if (
                code.startsWith("PB") ||
                code.startsWith("AN") ||
                code.startsWith("ND") ||
                code.startsWith("RE") ||
                /anomalie|incident|adresse|retour|endommag|bloqu|absent|instance/i.test(label)
              ) {
                isAnomaly = true;
                anomalyNote = label || `Anomalie transporteur (${code || "signalée"})`;
              }
            }
          } catch (lpErr: any) {
            console.warn("La Poste API check warning:", lpErr?.message || lpErr);
          }
        }

        // 2. Deterministic test keywords & overdue transit detection (> 10 days without delivery)
        const upperTrack = trackingNum.toUpperCase();
        if (upperTrack.includes("LIVRE") || upperTrack.includes("DELIV")) {
          isDelivered = true;
          statusText = "Colis livré au destinataire";
        } else if (upperTrack.includes("ANOMALIE") || upperTrack.includes("ERR") || upperTrack.includes("BLOQUE")) {
          isAnomaly = true;
          anomalyNote = "Colis signalé en anomalie par le transporteur (retard ou incident de livraison)";
          statusText = anomalyNote;
        } else if (!isDelivered && !isAnomaly && ord.shippedAt && now - Number(ord.shippedAt) > 10 * 24 * 3600 * 1000) {
          isAnomaly = true;
          const days = Math.floor((now - Number(ord.shippedAt)) / (24 * 3600 * 1000));
          anomalyNote = `Expédié depuis ${days} jours sans confirmation de livraison — vérifier le suivi transporteur`;
          statusText = anomalyNote;
        }

        const wasAlreadyAnomaly = Boolean(ord.trackingAnomaly);
        if (isAnomaly && !wasAlreadyAnomaly) {
          newAnomalies.push({
            orderNumber: ord.orderNumber || ord.id,
            customerName: ord.customer?.fullName || "Client",
            trackingNumber: trackingNum,
            note: anomalyNote,
          });
        }

        updates.push({
          orderId: ord.id,
          orderNumber: ord.orderNumber || ord.id,
          fulfillmentStatus: isDelivered ? "delivered" : ord.fulfillmentStatus,
          deliveredAt: isDelivered ? now : ord.deliveredAt,
          trackingAnomaly: isDeliveryResolved(isDelivered, isAnomaly),
          trackingAnomalyNote: isDelivered ? undefined : isAnomaly ? anomalyNote : undefined,
          trackingLastStatusText: statusText,
          trackingLastCheckedAt: now,
        });
      }

      function isDeliveryResolved(delivered: boolean, anomaly: boolean): boolean {
        if (delivered) return false;
        return anomaly;
      }

      // Persist updates in shared server orders store
      if (updates.length > 0) {
        const stored = loadSharedShopOrders();
        const mapById = new Map(updates.map((u) => [u.orderId, u]));
        const nextStored = stored.map((o: any) => {
          const u = mapById.get(o.id);
          if (!u) return o;
          return {
            ...o,
            fulfillmentStatus: u.fulfillmentStatus || o.fulfillmentStatus,
            deliveredAt: u.deliveredAt ?? o.deliveredAt,
            trackingAnomaly: u.trackingAnomaly,
            trackingAnomalyNote: u.trackingAnomalyNote,
            trackingLastStatusText: u.trackingLastStatusText,
            trackingLastCheckedAt: u.trackingLastCheckedAt,
            updatedAt: now,
          };
        });
        saveSharedShopOrders(nextStored);
      }

      // Send email alert to admin if new anomalies were detected
      if (newAnomalies.length > 0) {
        const savedSettings = loadSharedShopSettings();
        const adminEmail = String(
          savedSettings?.companySettings?.adminNotificationEmail || "stickyandkawaii@gmail.com"
        ).trim();
        if (adminEmail) {
          const lines = newAnomalies
            .map(
              (a) =>
                `- Commande ${a.orderNumber} (${a.customerName}) · Suivi ${a.trackingNumber} : ${a.note}`
            )
            .join("\n");
          await dispatchShopEmail({
            to: adminEmail,
            subject: `⚠️ Alerte suivi colis : ${newAnomalies.length} commande(s) en anomalie · Sticky & Kawaii`,
            text: `Coucou Karine,\n\nLa vérification automatique des suivis a détecté une anomalie sur ${newAnomalies.length} colis :\n\n${lines}\n\nConsulte ton Bureau Admin (BV) pour vérifier les détails du transporteur.`,
          }).catch(() => {});
        }
      }

      res.json({
        success: true,
        checkedCount: shippedWithTracking.length,
        deliveredCount: updates.filter((u) => u.fulfillmentStatus === "delivered").length,
        anomalyCount: updates.filter((u) => u.trackingAnomaly).length,
        laPosteApiConfigured: Boolean(laPosteKey),
        updates,
      });
    } catch (err: any) {
      console.error("Error in POST /api/shop/track-orders:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur lors de la vérification des suivis." });
    }
  });

  const SHARED_SHOP_CUSTOMERS_FILE = path.join(process.cwd(), "shared_shop_customers.json");
  const SHARED_SHOP_NEWSLETTER_FILE = path.join(process.cwd(), "shared_shop_newsletter.json");
  const SHARED_SHOP_TICKETS_FILE = path.join(process.cwd(), "shared_shop_tickets.json");
  const SHARED_SHOP_RETURNS_FILE = path.join(process.cwd(), "shared_shop_returns.json");
  const SHARED_SHOP_SUBSCRIPTIONS_FILE = path.join(process.cwd(), "shared_shop_subscriptions.json");
  const SHARED_SHOP_CARTS_FILE = path.join(process.cwd(), "shared_shop_carts.json");
  const SHARED_SHOP_REMINDERS_FILE = path.join(process.cwd(), "shared_shop_reminders.json");
  const SHARED_SHOP_LOYALTY_FILE = path.join(process.cwd(), "shared_shop_loyalty.json");
  const SHARED_SHOP_REVIEWS_FILE = path.join(process.cwd(), "shared_shop_reviews.json");
  const SHARED_SHOP_NEWSLETTER_CAMPAIGNS_FILE = path.join(process.cwd(), "shared_shop_newsletter_campaigns.json");
  const SHARED_SHOP_FLASH_SALE_ALERTS_FILE = path.join(process.cwd(), "shared_shop_flash_sale_alerts.json");

  function loadJsonArrayFile(filePath: string): any[] {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8"));
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch (e) {
      console.error(`Error reading ${path.basename(filePath)}:`, e);
    }
    return [];
  }

  function saveJsonArrayFile(filePath: string, data: any[]) {
    try {
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
    } catch (e) {
      console.error(`Error writing ${path.basename(filePath)}:`, e);
    }
  }

  function registerCrudArrayRoute(basePath: string, filePath: string, listKey: string, itemKey: string) {
    app.get(basePath, (_req, res) => {
      res.json({ success: true, [listKey]: loadJsonArrayFile(filePath) });
    });
    app.post(basePath, (req, res) => {
      try {
        const incomingList = req.body?.[listKey];
        if (Array.isArray(incomingList)) {
          saveJsonArrayFile(filePath, incomingList);
          return res.json({ success: true, [listKey]: incomingList });
        }
        const single = req.body?.[itemKey] || req.body;
        if (!single || !single.id) {
          return res.status(400).json({ success: false, error: "Élément invalide." });
        }
        const list = loadJsonArrayFile(filePath);
        const idx = list.findIndex((x) => x.id === single.id);
        if (idx >= 0) list[idx] = { ...list[idx], ...single, updatedAt: Date.now() };
        else list.unshift({ ...single, updatedAt: Date.now() });
        saveJsonArrayFile(filePath, list);
        res.json({ success: true, [itemKey]: single });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message });
      }
    });
    app.delete(`${basePath}/:id`, (req, res) => {
      try {
        const cleanId = decodeURIComponent(req.params.id).trim();
        const next = loadJsonArrayFile(filePath).filter((x) => x.id !== cleanId);
        saveJsonArrayFile(filePath, next);
        res.json({ success: true });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message });
      }
    });
  }

  registerCrudArrayRoute("/api/shop/customers", SHARED_SHOP_CUSTOMERS_FILE, "customers", "customer");
  registerCrudArrayRoute("/api/shop/newsletter", SHARED_SHOP_NEWSLETTER_FILE, "subscribers", "subscriber");
  registerCrudArrayRoute("/api/shop/tickets", SHARED_SHOP_TICKETS_FILE, "tickets", "ticket");
  registerCrudArrayRoute("/api/shop/returns", SHARED_SHOP_RETURNS_FILE, "returns", "returnCase");
  registerCrudArrayRoute("/api/shop/subscriptions", SHARED_SHOP_SUBSCRIPTIONS_FILE, "subscriptions", "subscription");
  registerCrudArrayRoute("/api/shop/carts", SHARED_SHOP_CARTS_FILE, "carts", "cart");
  registerCrudArrayRoute("/api/shop/reminders", SHARED_SHOP_REMINDERS_FILE, "reminderLogs", "reminderLog");
  registerCrudArrayRoute("/api/shop/loyalty", SHARED_SHOP_LOYALTY_FILE, "loyaltyAccounts", "loyaltyAccount");
  registerCrudArrayRoute("/api/shop/reviews", SHARED_SHOP_REVIEWS_FILE, "reviews", "review");
  registerCrudArrayRoute("/api/shop/newsletter-campaigns", SHARED_SHOP_NEWSLETTER_CAMPAIGNS_FILE, "campaigns", "campaign");
  registerCrudArrayRoute("/api/shop/flash-sale-alerts", SHARED_SHOP_FLASH_SALE_ALERTS_FILE, "alerts", "alert");

  // =========================================================================
  // FLASH SALE UPCOMING EMAIL ALERTS (Subscribe + Automatic Start Dispatcher)
  // =========================================================================
  const escapeFlashHtml = (raw: string): string =>
    String(raw || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  app.post("/api/shop/flash-sale-alerts/subscribe", async (req, res) => {
    try {
      const body = req.body || {};
      const email = String(body.email || "").trim().toLowerCase();
      const flashSaleId = String(body.flashSaleId || "").trim().slice(0, 128);
      const flashSaleName = String(body.flashSaleName || "Vente Flash").trim().slice(0, 180);
      const productId = body.productId ? String(body.productId).trim().slice(0, 128) : undefined;
      const productName = body.productName ? String(body.productName).trim().slice(0, 220) : undefined;
      const productSlug = body.productSlug ? String(body.productSlug).trim().slice(0, 160) : undefined;
      const startAt = Number(body.startAt || 0);

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
        return res.status(400).json({ success: false, error: "Adresse e-mail invalide." });
      }
      if (!flashSaleId) {
        return res.status(400).json({ success: false, error: "Vente flash introuvable." });
      }

      const list = loadJsonArrayFile(SHARED_SHOP_FLASH_SALE_ALERTS_FILE);
      const existing = list.find(
        (a: any) =>
          String(a.flashSaleId || "") === flashSaleId &&
          String(a.email || "").toLowerCase() === email &&
          String(a.productId || "") === String(productId || "")
      );

      if (existing) {
        return res.json({ success: true, alreadySubscribed: true, alert: existing });
      }

      const now = Date.now();
      const alertRecord: Record<string, any> = {
        id: `fsa_${now}_${Math.random().toString(36).slice(2, 8)}`,
        flashSaleId,
        flashSaleName,
        ...(productId ? { productId } : {}),
        ...(productName ? { productName } : {}),
        ...(productSlug ? { productSlug } : {}),
        email,
        startAt: Number.isFinite(startAt) && startAt > 0 ? startAt : now,
        createdAt: now,
        updatedAt: now,
      };
      list.unshift(alertRecord);
      saveJsonArrayFile(SHARED_SHOP_FLASH_SALE_ALERTS_FILE, list.slice(0, 5000));

      const settings = loadSharedShopSettings();
      const baseSiteUrl = (
        settings?.companySettings?.websiteUrl ||
        process.env.APP_URL ||
        "https://stickyandkawaii.eu"
      ).replace(/\/+$/, "");
      const matchedSale = Array.isArray(settings?.flashSales)
        ? settings.flashSales.find((s: any) => s && String(s.id) === flashSaleId)
        : undefined;
      const discountLabel = matchedSale
        ? matchedSale.discountType === "percent"
          ? `−${matchedSale.discountValue}%`
          : `−${(Number(matchedSale.discountValue || 0) / 100).toFixed(2).replace(".", ",")} €`
        : "offre spéciale";
      const targetLink = productSlug
        ? `${baseSiteUrl}/produit/${encodeURIComponent(productSlug)}`
        : `${baseSiteUrl}/boutique`;
      const boutiqueName =
        settings?.companySettings?.brandName || settings?.storeName || "Sticky & Kawaii";

      const startLabel =
        alertRecord.startAt > now
          ? new Intl.DateTimeFormat("fr-FR", {
              timeZone: "Europe/Paris",
              day: "2-digit",
              month: "long",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            }).format(new Date(alertRecord.startAt))
          : "très bientôt";

      const tpl1 = settings?.companySettings?.emailTemplates?.flash_sale_alert_confirmation;
      const tpl1Enabled = tpl1 ? tpl1.enabled !== false : true;
      if (tpl1Enabled) {
        const defaultSubject1 = "Alerte enregistrée · Vente Flash {nom_vente} · Sticky & Kawaii";
        const defaultBody1 = `Coucou,

Ton alerte est bien enregistrée ! Tu recevras un e-mail dès l’ouverture de la vente flash pour ne rien manquer.

Opération : {nom_vente}
Remise prévue : {remise}
Création ciblée : {produit}
Ouverture prévue : {date_debut}

En attendant le lancement, tu peux déjà préparer tes coups de cœur sur la boutique :
{lien_vente}

À très vite à l’atelier,
{boutique}`;

        const vars1: Record<string, string> = {
          nom_vente: flashSaleName,
          remise: discountLabel,
          produit: productName || "Toute la sélection de la vente flash",
          date_debut: startLabel,
          lien_vente: targetLink,
          boutique: boutiqueName,
        };
        const applyVars = (str: string) =>
          str.replace(/\{([a-zA-Z0-9_À-ÖØ-öø-ÿ]+)\}/g, (m, k) => (k in vars1 ? vars1[k] : m));

        const subject1 = applyVars(tpl1?.subject || defaultSubject1);
        const bodyText1 = applyVars(tpl1?.body || defaultBody1);
        const siteTheme1 = normalizeServerSiteTheme(settings?.siteTheme);
        const html1 = buildServerBrandedEmailHtml({
          subject: subject1,
          bodyText: bodyText1,
          badge: "Vente Flash · Alerte enregistrée",
          title: "Tu seras prévenu(e) dès l’ouverture !",
          ctaLabel: productName ? "Voir cette création sur la boutique" : "Découvrir la boutique",
          ctaUrl: targetLink,
          siteTheme: siteTheme1,
        });

        dispatchShopEmail({
          to: email,
          subject: subject1,
          html: html1,
          text: bodyText1,
          siteTheme: siteTheme1,
        }).catch(() => {});
      }

      res.json({ success: true, alreadySubscribed: false, alert: alertRecord });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur lors de l'inscription à l'alerte." });
    }
  });

  let flashSaleDispatchRunning = false;
  async function dispatchDueFlashSaleAlertEmails(): Promise<{ checked: number; sent: number }> {
    if (flashSaleDispatchRunning) return { checked: 0, sent: 0 };
    flashSaleDispatchRunning = true;
    try {
      const settings = loadSharedShopSettings();
      const sales: any[] = Array.isArray(settings?.flashSales) ? settings.flashSales : [];
      if (sales.length === 0) return { checked: 0, sent: 0 };

      const now = Date.now();
      const activeById = new Map<string, any>();
      for (const s of sales) {
        if (s && s.active && !s.cancelledAt && now >= Number(s.startAt || 0) && now <= Number(s.endAt || 0)) {
          activeById.set(String(s.id), s);
        }
      }
      if (activeById.size === 0) return { checked: 0, sent: 0 };

      const alerts = loadJsonArrayFile(SHARED_SHOP_FLASH_SALE_ALERTS_FILE);
      let checked = 0;
      let sent = 0;
      let dirty = false;
      const baseSiteUrl = (
        settings?.companySettings?.websiteUrl ||
        process.env.APP_URL ||
        "https://stickyandkawaii.eu"
      ).replace(/\/+$/, "");
      const boutiqueName =
        settings?.companySettings?.brandName || settings?.storeName || "Sticky & Kawaii";
      const siteTheme = normalizeServerSiteTheme(settings?.siteTheme);
      const tpl2 = settings?.companySettings?.emailTemplates?.flash_sale_started;
      const tpl2Enabled = tpl2 ? tpl2.enabled !== false : true;

      const defaultSubject2 = "C’est parti ! Vente Flash {nom_vente} ({remise}) · Sticky & Kawaii";
      const defaultBody2 = `Coucou,

La vente flash que tu attendais vient tout juste de démarrer dans la boutique !

Opération : {nom_vente}
Remise immédiate : {remise}
Création ciblée : {produit}
Valable jusqu’au : {date_fin}

Profite de l’offre avant la fin du compte à rebours ou épuisement du stock :
{lien_vente}

À très vite à l’atelier,
{boutique}`;

      for (const alert of alerts) {
        if (!alert || alert.notifiedAt) continue;
        const sale = activeById.get(String(alert.flashSaleId || ""));
        if (!sale) continue;
        checked += 1;

        const discountLabel =
          sale.discountType === "percent"
            ? `−${sale.discountValue}%`
            : `−${(Number(sale.discountValue || 0) / 100).toFixed(2).replace(".", ",")} €`;
        const targetLink = alert.productSlug
          ? `${baseSiteUrl}/produit/${encodeURIComponent(alert.productSlug)}`
          : `${baseSiteUrl}/boutique`;
        const endLabel = new Intl.DateTimeFormat("fr-FR", {
          timeZone: "Europe/Paris",
          day: "2-digit",
          month: "long",
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date(Number(sale.endAt)));

        if (tpl2Enabled) {
          const vars2: Record<string, string> = {
            nom_vente: String(sale.name || "Vente Flash"),
            remise: discountLabel,
            produit: alert.productName ? String(alert.productName) : "Toute la sélection de la vente flash",
            date_fin: endLabel,
            lien_vente: targetLink,
            boutique: boutiqueName,
          };
          const applyVars2 = (str: string) =>
            str.replace(/\{([a-zA-Z0-9_À-ÖØ-öø-ÿ]+)\}/g, (m, k) => (k in vars2 ? vars2[k] : m));

          const subject2 = applyVars2(tpl2?.subject || defaultSubject2);
          const bodyText2 = applyVars2(tpl2?.body || defaultBody2);
          const html2 = buildServerBrandedEmailHtml({
            subject: subject2,
            bodyText: bodyText2,
            badge: "Vente Flash en cours",
            title: "C’est parti ! Ta vente flash vient d’ouvrir !",
            ctaLabel: "Profiter de la vente flash",
            ctaUrl: targetLink,
            siteTheme,
          });

          const result = await dispatchShopEmail({
            to: String(alert.email),
            subject: subject2,
            html: html2,
            text: bodyText2,
            siteTheme,
          });
          if (result.sent) sent += 1;
        }

        alert.notifiedAt = Date.now();
        alert.updatedAt = Date.now();
        dirty = true;
      }

      if (dirty) {
        saveJsonArrayFile(SHARED_SHOP_FLASH_SALE_ALERTS_FILE, alerts);
      }
      return { checked, sent };
    } catch (e) {
      console.warn("Flash sale alert dispatch error:", e);
      return { checked: 0, sent: 0 };
    } finally {
      flashSaleDispatchRunning = false;
    }
  }

  app.post("/api/shop/flash-sale-alerts/dispatch-due", async (_req, res) => {
    const result = await dispatchDueFlashSaleAlertEmails();
    res.json({ success: true, ...result });
  });

  setInterval(() => {
    dispatchDueFlashSaleAlertEmails().catch(() => {});
  }, 60_000);

  // =========================================================================
  // INACTIVE CUSTOMER REMINDERS (After X days without a real paid order)
  // =========================================================================
  let inactiveReminderDispatchRunning = false;
  async function dispatchDueInactiveCustomerReminders(options?: {
    forceEvenIfDisabled?: boolean;
  }): Promise<{ eligible: number; sent: number; skipped: number }> {
    if (inactiveReminderDispatchRunning) return { eligible: 0, sent: 0, skipped: 0 };
    inactiveReminderDispatchRunning = true;
    try {
      const settings = loadSharedShopSettings();
      const cfg = settings?.inactiveCustomerReminderSettings;
      if (!cfg || (!cfg.enabled && !options?.forceEvenIfDisabled)) {
        return { eligible: 0, sent: 0, skipped: 0 };
      }

      const tpl = settings?.companySettings?.emailTemplates?.inactive_customer_reminder;
      if (tpl && tpl.enabled === false) {
        return { eligible: 0, sent: 0, skipped: 0 };
      }

      const rawSteps = Array.isArray(cfg.steps) && cfg.steps.length > 0
        ? cfg.steps
        : [
            {
              id: "step_1",
              label: "Relance 1",
              enabled: true,
              inactivityDays: Number(cfg.inactivityDays || 60),
              promoCode: cfg.promoCode || "",
              emailSubject: tpl?.subject,
              emailBody: tpl?.body,
            },
          ];

      const activeSteps = rawSteps
        .filter((s: any) => s && s.enabled !== false)
        .map((s: any, idx: number) => ({
          id: String(s.id || `step_${idx + 1}`).trim(),
          label: String(s.label || `Relance ${idx + 1}`).trim(),
          inactivityDays: Math.min(730, Math.max(7, Number(s.inactivityDays || 60))),
          promoCode: String(s.promoCode || "").trim().toUpperCase(),
          emailSubject: String(s.emailSubject || "").trim(),
          emailBody: String(s.emailBody || "").trim(),
        }))
        .sort((a: any, b: any) => a.inactivityDays - b.inactivityDays);

      if (activeSteps.length === 0) {
        return { eligible: 0, sent: 0, skipped: 0 };
      }

      const cooldownDays = Math.min(365, Math.max(1, Number(cfg.cooldownDays ?? 14)));
      const requireOptIn = cfg.requireMarketingOptIn !== false;
      const now = Date.now();
      const cooldownMs = cooldownDays * 24 * 3600 * 1000;

      const orders = loadJsonArrayFile(SHOP_ORDERS_FILE);
      const customers = loadJsonArrayFile(SHARED_SHOP_CUSTOMERS_FILE);
      const newsletterSubs = loadJsonArrayFile(SHARED_SHOP_NEWSLETTER_FILE);
      const reminders = loadJsonArrayFile(SHARED_SHOP_REMINDERS_FILE);
      const promoCodes = Array.isArray(settings?.promoCodes) ? settings.promoCodes : [];

      const customerByEmail = new Map<string, any>();
      for (const c of customers) {
        const em = String(c?.email || "").trim().toLowerCase();
        if (em) customerByEmail.set(em, c);
      }

      const newsletterByEmail = new Map<string, any>();
      for (const s of newsletterSubs) {
        const em = String(s?.email || "").trim().toLowerCase();
        if (em) newsletterByEmail.set(em, s);
      }

      // Compute latest real paid order per customer email
      const latestOrderByEmail = new Map<
        string,
        { email: string; name: string; lastOrderAt: number; lastOrderNumber: string }
      >();
      for (const o of orders) {
        if (!o || o.isTestOrder || o.paymentStatus !== "PAID") continue;
        if (o.fulfillmentStatus === "cancelled" || o.fulfillmentStatus === "refunded") continue;
        const em = String(o.customer?.email || "").trim().toLowerCase();
        if (!em) continue;
        const ts = Number(o.createdAt || o.updatedAt || 0);
        if (!ts) continue;
        const existing = latestOrderByEmail.get(em);
        if (!existing || ts > existing.lastOrderAt) {
          latestOrderByEmail.set(em, {
            email: em,
            name: String(o.customer?.fullName || "").trim(),
            lastOrderAt: ts,
            lastOrderNumber: String(o.orderNumber || ""),
          });
        }
      }

      const baseSiteUrl = (
        settings?.companySettings?.websiteUrl ||
        process.env.APP_URL ||
        "https://stickyandkawaii.eu"
      ).replace(/\/+$/, "");
      const boutiqueName =
        settings?.companySettings?.brandName || settings?.storeName || "Sticky & Kawaii";
      const siteTheme = normalizeServerSiteTheme(settings?.siteTheme);

      const defaultSubject =
        "Tu nous manques à l’atelier · Nouvelles créations sur {boutique}";
      const defaultBody = `Coucou {prenom},

Cela fait déjà {jours_inactivite} jours depuis ta dernière commande ({derniere_commande}), et de jolies nouveautés ont rejoint l’atelier depuis ton dernier passage !

{bloc_code_promo}Découvre les dernières créations illustrées, stickers, papeterie et petits trésors faits main sur la boutique :
{lien_boutique}

À très vite à l’atelier,
{boutique}`;

      let eligible = 0;
      let sent = 0;
      let skipped = 0;
      let dirty = false;

      for (const entry of latestOrderByEmail.values()) {
        const elapsedMs = Math.max(0, now - entry.lastOrderAt);
        const daysSince = Math.floor(elapsedMs / (24 * 3600 * 1000));

        const profile = customerByEmail.get(entry.email);
        const nlSub = newsletterByEmail.get(entry.email);
        if (profile?.deletionRequested) {
          skipped += 1;
          continue;
        }
        const isUnsubscribed =
          nlSub?.status === "unsubscribed" || Boolean(profile?.newsletterUnsubscribedAt);
        const isOptedIn =
          !isUnsubscribed &&
          Boolean(
            nlSub?.status === "subscribed" ||
              profile?.newsletterSubscribed ||
              profile?.newsletterOptIn
          );
        if (requireOptIn && !isOptedIn) {
          skipped += 1;
          continue;
        }

        const pastLogs = reminders.filter(
          (r: any) =>
            r &&
            r.templateKey === "inactive_customer_reminder" &&
            String(r.customerEmail || "").trim().toLowerCase() === entry.email
        );
        const logsSinceLastOrder = pastLogs.filter(
          (r: any) => Number(r.sentAt || 0) >= entry.lastOrderAt
        );
        const legacyLogs = logsSinceLastOrder.filter((r: any) => !r.metadata?.stepId);

        let nextStep: any = null;
        let nextStepIdx = -1;
        for (let i = 0; i < activeSteps.length; i++) {
          const st = activeSteps[i];
          const alreadySentById = logsSinceLastOrder.some(
            (r: any) => String(r.metadata?.stepId || "").trim() === st.id
          );
          const alreadySentLegacy =
            legacyLogs.length > 0 &&
            (legacyLogs.some(
              (r: any) => Number(r.metadata?.inactivityDays || 0) === st.inactivityDays
            ) ||
              i < legacyLogs.length);
          if (!alreadySentById && !alreadySentLegacy) {
            nextStep = st;
            nextStepIdx = i;
            break;
          }
        }

        if (!nextStep || daysSince < nextStep.inactivityDays) {
          continue;
        }

        const lastReminderAt = pastLogs.reduce(
          (max: number, r: any) => Math.max(max, Number(r.sentAt || 0)),
          0
        );
        if (lastReminderAt > 0 && now - lastReminderAt < cooldownMs) {
          skipped += 1;
          continue;
        }

        eligible += 1;
        const promoCode = String(nextStep.promoCode || "").trim().toUpperCase();
        const matchedPromo = promoCode
          ? promoCodes.find((p: any) => String(p?.code || "").trim().toUpperCase() === promoCode)
          : null;
        let avantagePromo = "";
        if (matchedPromo) {
          const dType = matchedPromo.discountType || matchedPromo.type || "percent";
          const baseVal =
            dType === "percent"
              ? `−${matchedPromo.value}% sur ta commande`
              : `${(Number(matchedPromo.value || 0) / 100).toFixed(2).replace(".", ",")} € offerts sur ta commande`;
          avantagePromo =
            matchedPromo.minSubtotalCents && Number(matchedPromo.minSubtotalCents) > 0
              ? `${baseVal} (dès ${(Number(matchedPromo.minSubtotalCents) / 100).toFixed(2).replace(".", ",")} € d’achats)`
              : baseVal;
        }
        const promoBlock = promoCode
          ? `Pour fêter tes retrouvailles avec l’atelier, profite du code privilège ${promoCode}${
              avantagePromo ? ` (${avantagePromo})` : ""
            } sur ta prochaine commande !\n\n`
          : "";

        const firstName =
          String(profile?.firstName || entry.name.split(/\s+/)[0] || "").trim() || "ami(e)";
        const lastOrderDateStr = new Intl.DateTimeFormat("fr-FR", {
          timeZone: "Europe/Paris",
          day: "2-digit",
          month: "long",
          year: "numeric",
        }).format(new Date(entry.lastOrderAt));

        const vars: Record<string, string> = {
          prenom: firstName,
          jours_inactivite: String(daysSince),
          derniere_commande: entry.lastOrderNumber
            ? `${entry.lastOrderNumber} du ${lastOrderDateStr}`
            : lastOrderDateStr,
          code_promo: promoCode,
          avantage_promo: avantagePromo,
          bloc_code_promo: promoBlock,
          lien_boutique: `${baseSiteUrl}/boutique`,
          boutique: boutiqueName,
        };
        const applyVars = (str: string) =>
          str.replace(/\{([a-zA-Z0-9_À-ÖØ-öø-ÿ]+)\}/g, (m, k) => (k in vars ? vars[k] : m));

        const subject = applyVars(nextStep.emailSubject || tpl?.subject || defaultSubject);
        const bodyText = applyVars(nextStep.emailBody || tpl?.body || defaultBody);
        const html = buildServerBrandedEmailHtml({
          subject,
          bodyText,
          badge: "Nouvelles de l’atelier",
          title: "Ça fait un moment ! Découvre les nouveautés",
          ctaLabel: "Découvrir les nouveautés de la boutique",
          ctaUrl: `${baseSiteUrl}/boutique`,
          siteTheme,
        });

        const result = await dispatchShopEmail({
          to: entry.email,
          subject,
          html,
          text: bodyText,
          siteTheme,
        });

        if (result.sent) {
          sent += 1;
          reminders.unshift({
            id: `rem_inact_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            orderNumber: entry.lastOrderNumber || undefined,
            customerEmail: entry.email,
            customerName: entry.name || firstName,
            templateKey: "inactive_customer_reminder",
            status: "sent",
            sentAt: Date.now(),
            metadata: {
              stepId: nextStep.id,
              stepIndex: nextStepIdx,
              stepLabel: nextStep.label,
              inactivityDays: nextStep.inactivityDays,
              daysSinceLastOrder: daysSince,
              promoCode: promoCode || undefined,
              automatic: true,
            },
          });
          dirty = true;
        }
      }

      if (dirty) {
        saveJsonArrayFile(SHARED_SHOP_REMINDERS_FILE, reminders.slice(0, 5000));
      }
      return { eligible, sent, skipped };
    } catch (e) {
      console.warn("Inactive customer reminder dispatch error:", e);
      return { eligible: 0, sent: 0, skipped: 0 };
    } finally {
      inactiveReminderDispatchRunning = false;
    }
  }

  app.post("/api/shop/inactive-reminders/dispatch-due", async (req, res) => {
    const forceEvenIfDisabled = Boolean(req.body?.forceEvenIfDisabled);
    const result = await dispatchDueInactiveCustomerReminders({ forceEvenIfDisabled });
    res.json({ success: true, ...result });
  });

  // =========================================================================
  // AUTOMATIC BIRTHDAY EMAILS (Promo code sent on customer's birthday)
  // =========================================================================
  let birthdayEmailDispatchRunning = false;

  function formatPromoBenefitServer(promo: any, customDesc?: string): string {
    if (customDesc && String(customDesc).trim()) return String(customDesc).trim();
    if (!promo) return "";
    const kind = promo.discountType || promo.type;
    if (kind === "percent" && promo.value > 0) return `−${promo.value}% sur ta commande`;
    if (kind === "fixed" && promo.value > 0) {
      return `−${(promo.value / 100).toFixed(2).replace(".", ",")} € sur ta commande`;
    }
    return "";
  }

  function getParisYearMonthDay(nowMs: number): { year: number; month: number; day: number; mmdd: string } {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Paris",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date(nowMs));
    const year = Number(parts.find((p) => p.type === "year")?.value || new Date(nowMs).getFullYear());
    const month = Number(parts.find((p) => p.type === "month")?.value || new Date(nowMs).getMonth() + 1);
    const day = Number(parts.find((p) => p.type === "day")?.value || new Date(nowMs).getDate());
    const mmdd = `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return { year, month, day, mmdd };
  }

  function isLeapYear(y: number): boolean {
    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  }

  function doesBirthDateMatchParisToday(
    birthDate: string | undefined,
    today: { year: number; mmdd: string }
  ): boolean {
    if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate.trim())) return false;
    const bMmDd = birthDate.trim().slice(5, 10);
    if (bMmDd === today.mmdd) return true;
    // Celebrate Feb 29 birthdays on Feb 28 in non-leap years
    if (bMmDd === "02-29" && !isLeapYear(today.year) && today.mmdd === "02-28") return true;
    return false;
  }

  async function dispatchDueBirthdayEmails(options?: {
    forceEvenIfDisabled?: boolean;
  }): Promise<{ eligible: number; sent: number; skipped: number }> {
    if (birthdayEmailDispatchRunning) return { eligible: 0, sent: 0, skipped: 0 };
    birthdayEmailDispatchRunning = true;
    try {
      const settings = loadSharedShopSettings() || {};
      const cfg = settings.birthdayEmailSettings;
      if (!cfg?.enabled && !options?.forceEvenIfDisabled) {
        return { eligible: 0, sent: 0, skipped: 0 };
      }

      const now = Date.now();
      const todayParis = getParisYearMonthDay(now);
      const requireMarketingOptIn = Boolean(cfg?.requireMarketingOptIn);
      const promoCode = String(cfg?.promoCode || "").trim().toUpperCase();
      const promoObj = (Array.isArray(settings.promoCodes) ? settings.promoCodes : []).find(
        (p: any) => String(p?.code || "").trim().toUpperCase() === promoCode
      );
      const promoBenefit = formatPromoBenefitServer(promoObj, cfg?.promoDescription);

      const customers = loadJsonArrayFile(SHARED_SHOP_CUSTOMERS_FILE);
      const newsletterSubs = loadJsonArrayFile(SHARED_SHOP_NEWSLETTER_FILE);
      const reminders = loadJsonArrayFile(SHARED_SHOP_REMINDERS_FILE);

      const subscribedSet = new Set<string>();
      const unsubscribedSet = new Set<string>();
      for (const n of newsletterSubs) {
        const em = String(n?.email || "").trim().toLowerCase();
        if (!em) continue;
        if (n.status === "subscribed") subscribedSet.add(em);
        if (n.status === "unsubscribed") unsubscribedSet.add(em);
      }

      const tpl = settings?.companySettings?.emailTemplates?.birthday_gift;
      if (tpl && tpl.enabled === false) {
        return { eligible: 0, sent: 0, skipped: 0 };
      }

      const siteTheme = settings?.siteTheme || "classique";
      const boutiqueName = settings?.storeName || "Sticky & Kawaii";
      const baseSiteUrl = String(
        settings?.companySettings?.websiteUrl || "https://stickyandkawaii.eu"
      ).replace(/\/$/, "");

      const defaultSubject = "Joyeux anniversaire {prenom} ! Un cadeau t’attend sur {boutique}";
      const defaultBody =
        "Coucou {prenom},\n\nToute l’équipe de l’atelier te souhaite un merveilleux anniversaire !\n\n{bloc_code_promo}Fais-toi plaisir sur nos stickers, planches illustrées, porte-clés et créations faites main sur la boutique :\n{lien_boutique}\n\nPasse une très belle journée,\n{boutique}";

      const promoBlock = promoCode
        ? promoBenefit
          ? `Pour fêter ton anniversaire, voici ton code privilège ${promoCode} (${promoBenefit}) à utiliser sur la boutique !\n\n`
          : `Pour fêter ton anniversaire, voici ton code privilège ${promoCode} à utiliser sur ta prochaine commande !\n\n`
        : "";

      let eligible = 0;
      let sent = 0;
      let skipped = 0;
      let dirty = false;
      const seenEmails = new Set<string>();

      for (const c of customers) {
        const em = String(c?.email || "").trim().toLowerCase();
        if (!em || seenEmails.has(em)) continue;
        seenEmails.add(em);

        if (!doesBirthDateMatchParisToday(c?.birthDate, todayParis)) continue;

        if (c?.deletionRequested || unsubscribedSet.has(em)) {
          skipped += 1;
          continue;
        }

        const isOptIn = Boolean(
          subscribedSet.has(em) || c?.newsletterSubscribed || c?.newsletterOptIn
        );
        if (requireMarketingOptIn && !isOptIn) {
          skipped += 1;
          continue;
        }

        // Deduplicate once per calendar year
        const alreadySentThisYear = reminders.some((r: any) => {
          if (r?.templateKey !== "birthday_gift" || r?.status !== "sent") return false;
          if (String(r?.customerEmail || "").trim().toLowerCase() !== em) return false;
          if (Number(r?.metadata?.birthdayYear) === todayParis.year) return true;
          if (r?.sentAt) {
            return getParisYearMonthDay(Number(r.sentAt)).year === todayParis.year;
          }
          return false;
        });

        if (alreadySentThisYear) {
          skipped += 1;
          continue;
        }

        eligible += 1;
        const fullName =
          String(c?.fullName || `${c?.firstName || ""} ${c?.lastName || ""}`).trim() ||
          em.split("@")[0];
        const firstName =
          String(c?.firstName || fullName.split(/\s+/)[0] || "toi").trim() || "toi";

        const vars: Record<string, string> = {
          prenom: firstName,
          code_promo: promoCode,
          avantage_promo: promoBenefit,
          bloc_code_promo: promoBlock,
          lien_boutique: `${baseSiteUrl}/boutique`,
          boutique: boutiqueName,
        };
        const applyVars = (str: string) =>
          str.replace(/\{([a-zA-Z0-9_À-ÖØ-öø-ÿ]+)\}/g, (m, k) => (k in vars ? vars[k] : m));

        const subject = applyVars(tpl?.subject || defaultSubject);
        const bodyText = applyVars(tpl?.body || defaultBody);
        const html = buildServerBrandedEmailHtml({
          subject,
          bodyText,
          badge: "Joyeux anniversaire",
          title: "Une petite attention rien que pour ton anniversaire !",
          ctaLabel: "Profiter de mon cadeau sur la boutique",
          ctaUrl: `${baseSiteUrl}/boutique`,
          siteTheme,
        });

        const result = await dispatchShopEmail({
          to: em,
          subject,
          html,
          text: bodyText,
          siteTheme,
        });

        if (result.sent) {
          sent += 1;
          reminders.unshift({
            id: `rem_bday_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            customerEmail: em,
            customerName: fullName,
            templateKey: "birthday_gift",
            status: "sent",
            sentAt: Date.now(),
            metadata: {
              birthdayYear: todayParis.year,
              birthDate: c.birthDate,
              promoCode: promoCode || undefined,
              automatic: true,
            },
          });
          dirty = true;
        }
      }

      if (dirty) {
        saveJsonArrayFile(SHARED_SHOP_REMINDERS_FILE, reminders.slice(0, 5000));
      }
      return { eligible, sent, skipped };
    } catch (e) {
      console.warn("Birthday email dispatch error:", e);
      return { eligible: 0, sent: 0, skipped: 0 };
    } finally {
      birthdayEmailDispatchRunning = false;
    }
  }

  app.post("/api/shop/birthday-emails/dispatch-due", async (req, res) => {
    const forceEvenIfDisabled = Boolean(req.body?.forceEvenIfDisabled);
    const result = await dispatchDueBirthdayEmails({ forceEvenIfDisabled });
    res.json({ success: true, ...result });
  });

  setInterval(() => {
    dispatchDueInactiveCustomerReminders().catch(() => {});
    dispatchDueBirthdayEmails().catch(() => {});
  }, 30 * 60_000);

  // =========================================================================
  // MAIL CLUB MONTHLY EXCLUSIVES (M+1 Showcase + M+2 Backup + Paid Gate)
  // =========================================================================
  const SHARED_MAIL_CLUB_EXCLUSIVES_FILE = path.join(
    process.cwd(),
    "shared_mail_club_exclusives.json"
  );
  const MAIL_CLUB_ADMIN_EMAILS = new Set([
    "stickyandkawaii@gmail.com",
    "karinecrea@gmail.com",
    "karinecrea62@gmail.com",
    "gruyere59@gmail.com",
  ]);
  const FIREBASE_TOKEN_CACHE = new Map<
    string,
    { uid: string; email: string; isAdmin: boolean; expiresAt: number }
  >();

  function getFirebaseWebApiKey(): string {
    if (process.env.FIREBASE_WEB_API_KEY) return String(process.env.FIREBASE_WEB_API_KEY).trim();
    try {
      const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
      if (fs.existsSync(cfgPath)) {
        const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf-8"));
        if (cfg?.apiKey) return String(cfg.apiKey).trim();
      }
    } catch {
      // ignore
    }
    return "";
  }

  async function verifyFirebaseAuthRequest(
    req: express.Request
  ): Promise<{ uid: string; email: string; isAdmin: boolean } | null> {
    const authHeader = String(req.headers.authorization || "");
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (!match) return null;
    const idToken = match[1].trim();
    if (!idToken || idToken.length > 4096) return null;

    const tokenHash = crypto.createHash("sha256").update(idToken).digest("hex");
    const cached = FIREBASE_TOKEN_CACHE.get(tokenHash);
    if (cached && cached.expiresAt > Date.now()) {
      return { uid: cached.uid, email: cached.email, isAdmin: cached.isAdmin };
    }

    const apiKey = getFirebaseWebApiKey();
    if (!apiKey) return null;

    try {
      const resp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        }
      );
      if (!resp.ok) return null;
      const data: any = await resp.json().catch(() => null);
      const user = Array.isArray(data?.users) ? data.users[0] : null;
      const email = String(user?.email || "").trim().toLowerCase();
      const uid = String(user?.localId || "").trim();
      if (!uid || !email) return null;
      const verified = {
        uid,
        email,
        isAdmin: MAIL_CLUB_ADMIN_EMAILS.has(email),
        expiresAt: Date.now() + 45_000,
      };
      FIREBASE_TOKEN_CACHE.set(tokenHash, verified);
      if (FIREBASE_TOKEN_CACHE.size > 300) {
        const nowTs = Date.now();
        for (const [k, v] of FIREBASE_TOKEN_CACHE.entries()) {
          if (v.expiresAt <= nowTs) FIREBASE_TOKEN_CACHE.delete(k);
        }
      }
      return { uid: verified.uid, email: verified.email, isAdmin: verified.isAdmin };
    } catch {
      return null;
    }
  }

  function parseMonthKeyServer(monthKey: string): { year: number; month: number } | null {
    const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(monthKey || "").trim());
    if (!match) return null;
    return {
      year: parseInt(match[1], 10),
      month: parseInt(match[2], 10),
    };
  }

  function formatMonthKeyFromDateServer(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function addMonthsToMonthKeyServer(monthKey: string, delta: number): string {
    const parsed = parseMonthKeyServer(monthKey);
    if (!parsed) return monthKey;
    const shifted = new Date(parsed.year, parsed.month - 1 + delta, 1);
    return formatMonthKeyFromDateServer(shifted);
  }

  function getCurrentCalendarMonthKeyServer(nowMs: number = Date.now()): string {
    return formatMonthKeyFromDateServer(new Date(nowMs));
  }

  function getActiveExclusiveMonthKeyServer(nowMs: number = Date.now()): string {
    return addMonthsToMonthKeyServer(getCurrentCalendarMonthKeyServer(nowMs), 1);
  }

  function getBackupExclusiveMonthKeyServer(nowMs: number = Date.now()): string {
    return addMonthsToMonthKeyServer(getCurrentCalendarMonthKeyServer(nowMs), 2);
  }

  function isExclusiveMonthExpiredServer(monthKey: string, nowMs: number = Date.now()): boolean {
    return String(monthKey || "") <= getCurrentCalendarMonthKeyServer(nowMs);
  }

  function getPresentationWindowEndMsServer(monthKey: string): number {
    const parsed = parseMonthKeyServer(monthKey);
    if (!parsed) return Date.now();
    // End of the preceding calendar month M (e.g. '2027-01' presentation ends Dec 31, 2026 23:59:59.999)
    return new Date(parsed.year, parsed.month - 1, 0, 23, 59, 59, 999).getTime();
  }

  function getTargetMonthStartMsServer(monthKey: string): number {
    const parsed = parseMonthKeyServer(monthKey);
    if (!parsed) return Date.now();
    return new Date(parsed.year, parsed.month - 1, 1, 0, 0, 0, 0).getTime();
  }

  function isSubscriptionEntitledForMonthServer(
    sub: any,
    targetMonthKey: string,
    nowMs: number = Date.now()
  ): boolean {
    if (!sub || sub.status !== "active") return false;

    const isAdminManual = Boolean(
      sub.isGifted || sub.paymentProvider === "gift" || sub.paymentProvider === "cash"
    );
    const paidEvents = Array.isArray(sub.billingHistory)
      ? sub.billingHistory.filter((ev: any) => ev && ev.status === "PAID")
      : [];
    const latestPaidEventAt = paidEvents.reduce(
      (maxAt: number, ev: any) => Math.max(maxAt, Number(ev?.at || 0)),
      0
    );
    const lastChargedAt = Number(sub.lastChargedAt || 0);
    const latestPaidAt = Math.max(latestPaidEventAt, lastChargedAt);
    const hasPaid = isAdminManual || paidEvents.length > 0 || lastChargedAt > 0;
    if (!hasPaid) return false;

    const isFixedPack =
      sub.interval === "one_time" ||
      sub.planType === "fixed_1_month" ||
      sub.planType === "fixed_3_months" ||
      sub.planType === "custom_duration";

    if (isFixedPack) {
      const duration = Math.max(
        1,
        Math.round(Number(sub.durationMonths || (sub.planType === "fixed_3_months" ? 3 : 1)))
      );
      let startMonthKey = "";
      if (sub.startMonthYear && parseMonthKeyServer(sub.startMonthYear)) {
        startMonthKey = String(sub.startMonthYear).trim();
      } else {
        const baseTs = Number(sub.startedAt || sub.createdAt || nowMs);
        startMonthKey = addMonthsToMonthKeyServer(getCurrentCalendarMonthKeyServer(baseTs), 1);
      }
      const endMonthKey = addMonthsToMonthKeyServer(startMonthKey, duration - 1);
      return startMonthKey <= targetMonthKey && targetMonthKey <= endMonthKey;
    }

    // Recurring monthly subscription: must not be overdue unpaid unless admin-managed gift/cash
    const nextBillingAt = Number(sub.nextBillingAt || 0);
    if (!isAdminManual && nextBillingAt > 0 && nextBillingAt < nowMs - 24 * 3600 * 1000) {
      return false;
    }

    if (sub.cancelAtPeriodEnd) {
      const currentMonthKey = getCurrentCalendarMonthKeyServer(nowMs);
      const paidInCurrentMonth =
        latestPaidAt > 0 && formatMonthKeyFromDateServer(new Date(latestPaidAt)) === currentMonthKey;
      const targetStartMs = getTargetMonthStartMsServer(targetMonthKey);
      return (
        (nextBillingAt > 0 && nextBillingAt >= targetStartMs) ||
        paidInCurrentMonth ||
        sub.startMonthYear === targetMonthKey
      );
    }

    return true;
  }

  function loadAndPurgeExclusivesServer(nowMs: number = Date.now()): {
    records: any[];
    purgedMonthKeys: string[];
  } {
    const rawList = loadJsonArrayFile(SHARED_MAIL_CLUB_EXCLUSIVES_FILE);
    const kept: any[] = [];
    const purgedMonthKeys: string[] = [];
    for (const item of rawList) {
      const mk = String(item?.monthKey || item?.id || "").trim();
      if (!parseMonthKeyServer(mk)) continue;
      if (isExclusiveMonthExpiredServer(mk, nowMs)) {
        purgedMonthKeys.push(mk);
      } else {
        kept.push({ ...item, id: mk, monthKey: mk });
      }
    }
    if (purgedMonthKeys.length > 0) {
      saveJsonArrayFile(SHARED_MAIL_CLUB_EXCLUSIVES_FILE, kept);
    }
    return { records: kept, purgedMonthKeys };
  }

  const FRENCH_MONTHS_SERVER = [
    "Janvier",
    "Février",
    "Mars",
    "Avril",
    "Mai",
    "Juin",
    "Juillet",
    "Août",
    "Septembre",
    "Octobre",
    "Novembre",
    "Décembre",
  ];

  function formatFrenchDateServer(ts: number): string {
    const d = new Date(ts);
    const formatted = d.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    return d.getDate() === 1 ? formatted.replace(/^1\b/, "1er") : formatted;
  }

  function formatMonthKeyLabelServer(monthKey: string): string {
    const parsed = parseMonthKeyServer(monthKey);
    if (!parsed) return monthKey;
    return `${FRENCH_MONTHS_SERVER[parsed.month - 1] || ""} ${parsed.year}`.trim();
  }

  function getSubscriberAllowedAudiencesServer(sub: any): Set<string> {
    const hay = `${sub?.formulaId || ""} ${sub?.formulaName || ""}`.toLowerCase();
    if (
      hay.includes("résident") ||
      hay.includes("resident") ||
      hay.includes("mousquetaire") ||
      hay.includes("2")
    ) {
      return new Set(["all", "voyageur", "resident"]);
    }
    return new Set(["all", "voyageur"]);
  }

  function getExclusiveItemKindLabelServer(kind: string): string {
    if (kind === "visual") return "Visuel exclusif";
    if (kind === "bonus") return "Bonus";
    return "News & coulisses";
  }

  async function notifyMailClubExclusiveSubscribersServer(
    record: any,
    nowMs: number = Date.now()
  ): Promise<{ recipientCount: number; sentCount: number; provider: string; updatedRecord: any }> {
    const activeMonthKey = getActiveExclusiveMonthKeyServer(nowMs);
    if (!record || !record.published || record.monthKey !== activeMonthKey) {
      return { recipientCount: 0, sentCount: 0, provider: "none", updatedRecord: record };
    }

    const items: any[] = Array.isArray(record.items) ? record.items : [];
    const newlyLiveItems = items.filter((it) => {
      if (!it || !String(it.title || "").trim()) return false;
      if (Number(it.notifiedAt || 0) > 0) return false;
      const scheduledAt = Number(it.scheduledPublishAt || 0);
      return !(Number.isFinite(scheduledAt) && scheduledAt > nowMs);
    });

    if (newlyLiveItems.length === 0) {
      return { recipientCount: 0, sentCount: 0, provider: "none", updatedRecord: record };
    }

    const allSubs = loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE);
    const subscriberMap = new Map<string, { email: string; firstName: string; audiences: Set<string> }>();
    for (const sub of allSubs) {
      if (!isSubscriptionEntitledForMonthServer(sub, record.monthKey, nowMs)) continue;
      const email = String(sub?.customerEmail || sub?.customer?.email || "")
        .trim()
        .toLowerCase();
      if (!email || !email.includes("@")) continue;
      const fullName = String(sub?.customer?.fullName || "").trim();
      const firstName = (fullName.split(/\s+/)[0] || "").trim() || "cher(ère) membre";
      const subAudiences = getSubscriberAllowedAudiencesServer(sub);
      const existing = subscriberMap.get(email);
      if (existing) {
        subAudiences.forEach((a) => existing.audiences.add(a));
      } else {
        subscriberMap.set(email, { email, firstName, audiences: subAudiences });
      }
    }

    if (subscriberMap.size === 0) {
      return { recipientCount: 0, sentCount: 0, provider: "none", updatedRecord: record };
    }

    const shopSettings = loadSharedShopSettings();
    const effectiveTheme = normalizeServerSiteTheme(shopSettings?.siteTheme);
    const customTpl = shopSettings?.companySettings?.emailTemplates?.mail_club_exclusive_notice;
    if (customTpl && customTpl.enabled === false) {
      return { recipientCount: subscriberMap.size, sentCount: 0, provider: "disabled", updatedRecord: record };
    }

    const monthLabel = String(record.monthLabel || formatMonthKeyLabelServer(record.monthKey));
    const lastVisibleDateLabel = formatFrenchDateServer(getPresentationWindowEndMsServer(record.monthKey));
    const disappearanceDateLabel = formatFrenchDateServer(getTargetMonthStartMsServer(record.monthKey));

    let recipientCount = 0;
    let sentCount = 0;
    let lastProvider = "none";
    const notifiedItemIds = new Set<string>();

    for (const subscriber of subscriberMap.values()) {
      const matchingItems = newlyLiveItems.filter((it) => {
        const aud = String(it?.audience || "all");
        return aud === "all" || subscriber.audiences.has(aud);
      });
      if (matchingItems.length === 0) continue;

      recipientCount++;
      const teaserLines = matchingItems
        .map(
          (it) =>
            `• ${String(it.title).trim()} (${getExclusiveItemKindLabelServer(String(it.kind || "info"))}) — Visible jusqu’au ${lastVisibleDateLabel}`
        )
        .join("\n");

      const vars: Record<string, string> = {
        prenom: subscriber.firstName,
        mois: monthLabel,
        titre_edition: String(record.title || `Les exclusivités de ${monthLabel}`),
        "aperçu_nouveautés": teaserLines,
        apercu_nouveautes: teaserLines,
        date_fin_visibilite: lastVisibleDateLabel,
        date_disparition: disappearanceDateLabel,
        lien_espace_prive: "https://stickyandkawaii.eu/mon-compte",
      };

      const defaultSubject = `Du nouveau dans ton espace privé Mail Club (${monthLabel}) · Sticky & Kawaii`;
      const defaultBody = `Coucou {prenom},

Une nouveauté vient d’être publiée dans ton espace privé Mail Club ({mois}) :

{aperçu_nouveautés}

Tu pourras consulter ce contenu jusqu’au {date_fin_visibilite} (disparition le {date_disparition}).

Connecte-toi à ton espace privé pour le découvrir :
https://stickyandkawaii.eu/mon-compte

À très vite,
Sticky & Kawaii`;

      const rawSubject = String(customTpl?.subject || defaultSubject);
      const rawBody = String(customTpl?.body || defaultBody);
      let subject = rawSubject;
      let bodyText = rawBody;
      for (const [k, v] of Object.entries(vars)) {
        const tokenRe = new RegExp(`\\{${k}\\}`, "g");
        subject = subject.replace(tokenRe, v);
        bodyText = bodyText.replace(tokenRe, v);
      }

      const result = await dispatchShopEmail({
        to: subscriber.email,
        subject,
        text: bodyText,
        siteTheme: effectiveTheme,
      });
      lastProvider = result.provider || lastProvider;
      if (result.sent) {
        sentCount++;
        matchingItems.forEach((it) => notifiedItemIds.add(String(it.id)));
      }
    }

    let updatedRecord = record;
    if (sentCount > 0 && notifiedItemIds.size > 0) {
      updatedRecord = {
        ...record,
        items: items.map((it) =>
          notifiedItemIds.has(String(it.id)) ? { ...it, notifiedAt: nowMs } : it
        ),
      };
    }

    return { recipientCount, sentCount, provider: lastProvider, updatedRecord };
  }

  let exclusiveSchedulerLock = false;
  async function processScheduledExclusiveNotificationsServer() {
    if (exclusiveSchedulerLock) return;
    exclusiveSchedulerLock = true;
    try {
      const nowMs = Date.now();
      const activeMonthKey = getActiveExclusiveMonthKeyServer(nowMs);
      const { records } = loadAndPurgeExclusivesServer(nowMs);
      const idx = records.findIndex((r) => r.monthKey === activeMonthKey && r.published);
      if (idx < 0) return;
      const notifRes = await notifyMailClubExclusiveSubscribersServer(records[idx], nowMs);
      if (notifRes.sentCount > 0) {
        records[idx] = notifRes.updatedRecord;
        saveJsonArrayFile(SHARED_MAIL_CLUB_EXCLUSIVES_FILE, records);
      }
    } catch (err) {
      console.warn("Scheduled mail club exclusive notification check error:", err);
    } finally {
      exclusiveSchedulerLock = false;
    }
  }

  setTimeout(() => {
    void processScheduledExclusiveNotificationsServer();
  }, 8000);
  setInterval(() => {
    void processScheduledExclusiveNotificationsServer();
  }, 60_000);

  app.get("/api/mail-club-exclusives/admin", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({
          success: false,
          error: "Accès réservé à l’administratrice du Mail Club.",
        });
      }
      const nowMs = Date.now();
      const activeMonthKey = getActiveExclusiveMonthKeyServer(nowMs);
      const backupMonthKey = getBackupExclusiveMonthKeyServer(nowMs);
      const { records, purgedMonthKeys } = loadAndPurgeExclusivesServer(nowMs);
      const current = records.find((r) => r.monthKey === activeMonthKey) || null;
      const next = records.find((r) => r.monthKey === backupMonthKey) || null;
      res.json({
        success: true,
        activeMonthKey,
        backupMonthKey,
        current,
        next,
        purgedMonthKeys,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur serveur exclusivités." });
    }
  });

  app.post("/api/mail-club-exclusives/admin", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({
          success: false,
          error: "Accès réservé à l’administratrice du Mail Club.",
        });
      }
      const draft = req.body?.exclusive || req.body || {};
      const monthKey = String(draft.monthKey || draft.id || "").trim();
      if (!parseMonthKeyServer(monthKey)) {
        return res.status(400).json({ success: false, error: "Mois invalide (format AAAA-MM)." });
      }
      if (isExclusiveMonthExpiredServer(monthKey)) {
        return res.status(400).json({
          success: false,
          error: "Ce mois est déjà expiré et ne peut plus être enregistré.",
        });
      }
      const { records } = loadAndPurgeExclusivesServer();
      const existingRecord = records.find((r) => r.monthKey === monthKey);
      const now = Date.now();
      const isPublished = Boolean(draft.published);
      const resolvedPublishedAt = isPublished
        ? Number(draft.publishedAt || existingRecord?.publishedAt || 0) || now
        : Number(draft.publishedAt || existingRecord?.publishedAt || 0) || undefined;

      const cleanItems = (Array.isArray(draft.items) ? draft.items : [])
        .slice(0, 12)
        .map((it: any, idx: number) => {
          const id = String(it?.id || `excl-${idx + 1}`).slice(0, 80);
          const existingItem = Array.isArray(existingRecord?.items)
            ? existingRecord.items.find((x: any) => x?.id === id)
            : null;
          const scheduledAt = Number(it?.scheduledPublishAt || 0);
          const validScheduledAt =
            Number.isFinite(scheduledAt) && scheduledAt > 0 ? scheduledAt : undefined;
          const existingNotifiedAt = Number(it?.notifiedAt || existingItem?.notifiedAt || 0);
          const validNotifiedAt =
            Number.isFinite(existingNotifiedAt) && existingNotifiedAt > 0
              ? existingNotifiedAt
              : undefined;
          const itemPublishedAt = validScheduledAt
            ? validScheduledAt
            : Number(it?.publishedAt || existingItem?.publishedAt || 0) ||
              (isPublished ? resolvedPublishedAt || now : undefined);
          return {
            id,
            kind: it?.kind === "visual" || it?.kind === "bonus" ? it.kind : "info",
            title: String(it?.title || "").trim().slice(0, 140),
            ...(String(it?.summary || "").trim()
              ? { summary: String(it.summary).trim().slice(0, 260) }
              : {}),
            ...(String(it?.description || "").trim()
              ? { description: String(it.description).trim().slice(0, 4000) }
              : {}),
            ...(String(it?.imageUrl || "").trim()
              ? { imageUrl: String(it.imageUrl).trim().slice(0, 350000) }
              : {}),
            ...(String(it?.linkUrl || "").trim()
              ? { linkUrl: String(it.linkUrl).trim().slice(0, 500) }
              : {}),
            ...(String(it?.linkLabel || "").trim()
              ? { linkLabel: String(it.linkLabel).trim().slice(0, 80) }
              : {}),
            audience:
              it?.audience === "voyageur" || it?.audience === "resident" ? it.audience : "all",
            ...(itemPublishedAt ? { publishedAt: itemPublishedAt } : {}),
            ...(validScheduledAt ? { scheduledPublishAt: validScheduledAt } : {}),
            ...(validNotifiedAt ? { notifiedAt: validNotifiedAt } : {}),
          };
        })
        .filter((it: any) => it.title.length > 0);

      let savedRecord: any = {
        id: monthKey,
        monthKey,
        monthLabel: String(draft.monthLabel || monthKey).trim().slice(0, 60),
        title: String(draft.title || `Les exclusivités de ${monthKey}`).trim().slice(0, 180),
        ...(String(draft.introText || "").trim()
          ? { introText: String(draft.introText).trim().slice(0, 1200) }
          : {}),
        items: cleanItems,
        published: isPublished,
        ...(resolvedPublishedAt ? { publishedAt: resolvedPublishedAt } : {}),
        expiresAt: getPresentationWindowEndMsServer(monthKey),
        updatedAt: now,
      };

      const shouldNotify = req.body?.notifySubscribers !== false;
      let notification: { recipientCount: number; sentCount: number; provider: string } | null = null;
      if (shouldNotify && savedRecord.published) {
        const notifRes = await notifyMailClubExclusiveSubscribersServer(savedRecord, now);
        savedRecord = notifRes.updatedRecord;
        notification = {
          recipientCount: notifRes.recipientCount,
          sentCount: notifRes.sentCount,
          provider: notifRes.provider,
        };
      }

      const idx = records.findIndex((r) => r.monthKey === monthKey);
      if (idx >= 0) records[idx] = savedRecord;
      else records.push(savedRecord);
      saveJsonArrayFile(SHARED_MAIL_CLUB_EXCLUSIVES_FILE, records);

      res.json({ success: true, exclusive: savedRecord, notification });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur lors de la sauvegarde." });
    }
  });

  app.delete("/api/mail-club-exclusives/admin/:monthKey", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({
          success: false,
          error: "Accès réservé à l’administratrice du Mail Club.",
        });
      }
      const mk = decodeURIComponent(req.params.monthKey || "").trim();
      const { records } = loadAndPurgeExclusivesServer();
      const next = records.filter((r) => r.monthKey !== mk);
      saveJsonArrayFile(SHARED_MAIL_CLUB_EXCLUSIVES_FILE, next);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur suppression." });
    }
  });

  app.get("/api/mail-club-exclusives/active", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser) {
        return res.status(401).json({ success: false, exclusive: null, error: "Connexion requise." });
      }
      const nowMs = Date.now();
      const activeMonthKey = getActiveExclusiveMonthKeyServer(nowMs);
      const { records } = loadAndPurgeExclusivesServer(nowMs);
      const activeDoc = records.find((r) => r.monthKey === activeMonthKey && r.published);
      if (!activeDoc) {
        return res.json({ success: true, exclusive: null, activeMonthKey });
      }

      const allSubs = loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE);
      const userSubs = allSubs.filter(
        (s: any) =>
          String(s?.customerEmail || s?.customer?.email || "")
            .trim()
            .toLowerCase() === authUser.email
      );
      const entitledSubs = userSubs.filter((s: any) =>
        isSubscriptionEntitledForMonthServer(s, activeMonthKey, nowMs)
      );

      if (entitledSubs.length === 0) {
        return res.json({
          success: true,
          exclusive: null,
          activeMonthKey,
          entitled: false,
        });
      }

      const liveItems = (Array.isArray(activeDoc.items) ? activeDoc.items : []).filter((it: any) => {
        const scheduledAt = Number(it?.scheduledPublishAt || 0);
        return !(Number.isFinite(scheduledAt) && scheduledAt > nowMs);
      });

      if (liveItems.some((it: any) => !it?.notifiedAt && String(it?.title || "").trim().length > 0)) {
        void processScheduledExclusiveNotificationsServer();
      }

      return res.json({
        success: true,
        exclusive: { ...activeDoc, items: liveItems },
        activeMonthKey,
        entitled: true,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, exclusive: null, error: err?.message });
    }
  });

  // Mail Club Editions, Single-Purchase Stock, Digital Perks & Private File Delivery
  registerMailClubEditionRoutes(app, {
    verifyFirebaseAuthRequest,
    loadSubscriptions: () => loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE),
    loadPostInteractions: () => loadSharedPostInteractions(),
    loadPassportStampDefs: () => loadPassportStampDefinitions(),
    loadMemberPassportStamps: () => loadMemberPassportStamps(),
    loadArchiveRewards: () => loadSharedArchiveRewards(),
    loadMailClubSettings: () => loadSharedMailClubSettings(),
  });


  const STICKY_LOGO_PATH = path.join(process.cwd(), "public/assets/sticky-kawaii-logo.jpg");
  const FALLBACK_LOGO_PATH = path.join(
    process.cwd(),
    "src/assets/images/sticky_kawaii_original_chibi_logo_1796849917734.jpg"
  );
  const WINTER_LOGO_PATH = path.join(
    process.cwd(),
    "public/assets/images/sticky_kawaii_winter_logo_1796897240927.jpg"
  );
  const VIOLET_LOGO_PATH = path.join(
    process.cwd(),
    "public/assets/images/sticky_kawaii_violet_logo_1796897242096.jpg"
  );

  function getLogoFilePath(siteTheme?: 'noel' | 'hiver' | 'classique'): string | null {
    const active = siteTheme || normalizeServerSiteTheme();
    if (active === "hiver" && fs.existsSync(WINTER_LOGO_PATH)) return WINTER_LOGO_PATH;
    if (active === "classique" && fs.existsSync(VIOLET_LOGO_PATH)) return VIOLET_LOGO_PATH;
    if (fs.existsSync(STICKY_LOGO_PATH)) return STICKY_LOGO_PATH;
    if (fs.existsSync(FALLBACK_LOGO_PATH)) return FALLBACK_LOGO_PATH;
    return null;
  }

  function getLogoCidAttachment(
    siteTheme?: 'noel' | 'hiver' | 'classique'
  ): Array<{ filename: string; path: string; cid: string }> | undefined {
    const p = getLogoFilePath(siteTheme);
    if (!p) return undefined;
    return [
      {
        filename: "sticky-kawaii-logo.jpg",
        path: p,
        cid: "sticky_kawaii_logo",
      },
    ];
  }

  function normalizeServerSiteTheme(raw?: unknown): 'noel' | 'hiver' | 'classique' {
    if (raw === 'hiver' || raw === 'classique' || raw === 'noel') return raw;
    try {
      const saved = loadSharedShopSettings();
      if (saved?.siteTheme === 'hiver' || saved?.siteTheme === 'classique' || saved?.siteTheme === 'noel') {
        return saved.siteTheme;
      }
    } catch {
      // ignore read errors
    }
    return 'noel';
  }

  function getServerEmailThemeTokens(siteTheme?: 'noel' | 'hiver' | 'classique') {
    const active = normalizeServerSiteTheme(siteTheme);
    if (active === 'classique') {
      return {
        pageBg: '#F6F2FB',
        cardBg: '#FFFDF9',
        borderColor: '#5D3B82',
        accentColor: '#8A5EB0',
        accentBorderColor: '#694191',
        primaryTextColor: '#5D3B82',
        bodyTextColor: '#2E233A',
        mutedTextColor: '#6C5E7E',
        trimGoldColor: '#B896D8',
        awningColors: ['#8A5EB0', '#FFFDF9', '#5D3B82', '#F4EDFA'],
        badgeBg: '#F4EDFA',
        badgeBorder: '#D8C5ED',
        badgeText: '#734998',
        bulletsBg: '#F8F4FC',
        bulletsBorder: '#E0D2F0',
        kvBg: '#F4EFFA',
        kvBorder: '#D4C2EA',
        dividerDashed: '#DFD1EF',
        signatureBg: '#F8F4FC',
        signatureBorder: '#D5C2EA',
        signatureLine: '🌸 Préparé à la main avec amour dans mon atelier 🌸',
        footerBg: '#5D3B82',
        footerAccentText: '#EFE3FA',
        footerMutedText: '#DECFF0',
      };
    }
    if (active === 'hiver') {
      return {
        pageBg: '#EDF5FA',
        cardBg: '#FFFFFF',
        borderColor: '#2B5B7A',
        accentColor: '#4E82A6',
        accentBorderColor: '#366586',
        primaryTextColor: '#2B5B7A',
        bodyTextColor: '#1E2C36',
        mutedTextColor: '#5B6F7E',
        trimGoldColor: '#8BB8D4',
        awningColors: ['#4E82A6', '#FFFFFF', '#2B5B7A', '#EBF4FA'],
        badgeBg: '#EBF4FA',
        badgeBorder: '#BDD7E8',
        badgeText: '#2B5B7A',
        bulletsBg: '#F2F8FC',
        bulletsBorder: '#CBDCE8',
        kvBg: '#ECF4FA',
        kvBorder: '#C1D8E8',
        dividerDashed: '#CBDCE8',
        signatureBg: '#F2F8FC',
        signatureBorder: '#BFD5E5',
        signatureLine: '❄️ Préparé à la main avec soin dans mon atelier ❄️',
        footerBg: '#2B5B7A',
        footerAccentText: '#DFF0FA',
        footerMutedText: '#C6DFEE',
      };
    }
    return {
      pageBg: '#FAF4EC',
      cardBg: '#FFFDF9',
      borderColor: '#1D3B31',
      accentColor: '#B82E3D',
      accentBorderColor: '#8E1F2C',
      primaryTextColor: '#1D3B31',
      bodyTextColor: '#2C221E',
      mutedTextColor: '#6E6258',
      trimGoldColor: '#D4AF37',
      awningColors: ['#B82E3D', '#FFFDF9', '#1D3B31', '#FFFDF9'],
      badgeBg: '#FDF2F3',
      badgeBorder: '#F3C6CB',
      badgeText: '#B82E3D',
      bulletsBg: '#FAF4EC',
      bulletsBorder: '#E6D7C3',
      kvBg: '#F4F8F6',
      kvBorder: '#C8DDD4',
      dividerDashed: '#E6D7C3',
      signatureBg: '#FAF4EC',
      signatureBorder: '#D8C7B2',
      signatureLine: '🎄 Préparé à la main avec amour dans mon atelier 🎄',
      footerBg: '#1D3B31',
      footerAccentText: '#F8E7B9',
      footerMutedText: '#C8DDD4',
    };
  }

  function formatServerEmailInline(rawLine: string, accentColor = '#B82E3D', primaryTextColor = '#1D3B31'): string {
    const escaped = escapeContactHtml(rawLine);
    const withLinks = escaped.replace(
      /(https?:\/\/[^\s<]+)/gi,
      (url) =>
        `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color:${accentColor};font-weight:bold;text-decoration:underline;word-break:break-all;">${url}</a>`
    );
    return withLinks.replace(
      /^([A-Za-zÀ-ÖØ-öø-ÿ0-9’'°\s-]{2,34}\s*:)\s*/,
      `<strong style="color:${primaryTextColor};">$1</strong> `
    );
  }

  function normalizeServerEmailWording(input: string): string {
    return String(input || "")
      .replace(/\b(?:la\s+|notre\s+)?boutique\s+sticky\s*(?:&amp;|&|and)\s*kawaii\b/gi, "Sticky and Kawaii")
      .replace(/\b([Nn])os\s+(créations|creations)\b/g, (_m, n, word) => `${n === "N" ? "Mes" : "mes"} ${word}`);
  }

  function buildServerBrandedEmailHtml(opts: {
    subject: string;
    bodyText: string;
    badge?: string;
    title?: string;
    ctaLabel?: string;
    ctaUrl?: string;
    isTestOrder?: boolean;
    useCidLogo?: boolean;
    siteTheme?: 'noel' | 'hiver' | 'classique';
  }): string {
    const tokens = getServerEmailThemeTokens(opts.siteTheme);
    const isTest =
      Boolean(opts.isTestOrder) ||
      /^\[TEST\]/i.test(opts.subject) ||
      /^\[COMMANDE DE TEST/i.test(opts.bodyText || "");
    const cleanBody = normalizeServerEmailWording(
      String(opts.bodyText || "")
        .replace(/^\[COMMANDE DE TEST[^\]]*\]\s*/i, "")
        .trim()
    );

    const badge = normalizeServerEmailWording(opts.badge || "✨ Atelier Sticky & Kawaii");
    const title = normalizeServerEmailWording(
      opts.title || opts.subject.replace(/^\[TEST\]\s*/i, "").replace(/\s*·\s*Sticky & Kawaii$/i, "")
    );
    const ctaUrl = opts.ctaUrl || "https://stickyandkawaii.eu/boutique";
    const ctaLabel = normalizeServerEmailWording(
      opts.ctaLabel || "🌸 Visiter Sticky and Kawaii"
    );
    const logoSrc = opts.useCidLogo
      ? "cid:sticky_kawaii_logo"
      : "https://stickyandkawaii.eu/assets/sticky-kawaii-logo.jpg";

    const blocks = cleanBody
      .split(/\n\s*\n/)
      .map((b) => b.trim())
      .filter(Boolean);

    const renderedBlocksHtml = blocks
      .map((block) => {
        const lines = block
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        if (lines.length === 0) return "";

        const hasBullets = lines.some((l) => /^[-•*]\s+/.test(l) || /^\d+\.\s+/.test(l));
        const keyValueCount = lines.filter((l) =>
          /^[A-Za-zÀ-ÖØ-öø-ÿ0-9’'°\s-]{2,34}\s*:\s*\S+/.test(l)
        ).length;

        if (hasBullets) {
          const introLines: string[] = [];
          const listLines: string[] = [];
          lines.forEach((l) => {
            if (/^[-•*]\s+/.test(l) || /^\d+\.\s+/.test(l)) {
              listLines.push(l.replace(/^[-•*]\s+/, ""));
            } else {
              introLines.push(l);
            }
          });
          return `
            <div style="margin:16px 0;background-color:${tokens.bulletsBg};border:1px solid ${tokens.bulletsBorder};border-left:4px solid ${tokens.accentColor};border-radius:14px;padding:14px 18px;">
              ${introLines
                .map(
                  (il) =>
                    `<p style="margin:0 0 8px 0;font-size:13px;font-weight:bold;text-transform:uppercase;letter-spacing:0.05em;color:${tokens.primaryTextColor};">${formatServerEmailInline(
                      il,
                      tokens.accentColor,
                      tokens.primaryTextColor
                    )}</p>`
                )
                .join("")}
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                ${listLines
                  .map(
                    (li) => `
                  <tr>
                    <td valign="top" width="20" style="padding:4px 0;color:${tokens.accentColor};font-weight:bold;font-size:14px;">✦</td>
                    <td valign="top" style="padding:4px 0;font-size:14px;line-height:1.55;color:${tokens.bodyTextColor};">${formatServerEmailInline(
                      li,
                      tokens.accentColor,
                      tokens.primaryTextColor
                    )}</td>
                  </tr>`
                  )
                  .join("")}
              </table>
            </div>
          `;
        }

        if (keyValueCount >= 2 || (lines.length >= 2 && keyValueCount >= 1 && lines[0].endsWith(":"))) {
          return `
            <div style="margin:16px 0;background-color:${tokens.kvBg};border:1px solid ${tokens.kvBorder};border-left:4px solid ${tokens.borderColor};border-radius:14px;padding:14px 18px;">
              ${lines
                .map(
                  (l) =>
                    `<div style="margin:0 0 6px 0;font-size:14px;line-height:1.6;color:${tokens.bodyTextColor};">${formatServerEmailInline(
                      l,
                      tokens.accentColor,
                      tokens.primaryTextColor
                    )}</div>`
                )
                .join("")}
            </div>
          `;
        }

        return `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.7;color:${tokens.bodyTextColor};">${lines
          .map((l) => formatServerEmailInline(l, tokens.accentColor, tokens.primaryTextColor))
          .join("<br/>")}</p>`;
      })
      .join("");

    const awningCells = Array.from({ length: 16 })
      .map(
        (_, i) =>
          `<td width="6.25%" height="16" style="background-color:${
            tokens.awningColors[i % tokens.awningColors.length]
          };font-size:0;line-height:0;">&nbsp;</td>`
      )
      .join("");

    return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeContactHtml(opts.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${tokens.pageBg};font-family:'Segoe UI',Helvetica,Arial,sans-serif;color:${tokens.bodyTextColor};">
  <div style="background-color:${tokens.pageBg};padding:24px 12px;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;margin:0 auto;background-color:${tokens.cardBg};border:2px solid ${tokens.borderColor};border-radius:22px;overflow:hidden;box-shadow:0 10px 28px rgba(40,30,60,0.10);">
      <tr>
        <td style="padding:0;">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
            <tr>${awningCells}</tr>
          </table>
          <div style="height:4px;background-color:${tokens.trimGoldColor};font-size:0;line-height:0;">&nbsp;</div>
        </td>
      </tr>
      ${
        isTest
          ? `<tr>
        <td style="background-color:#FEF3C7;border-bottom:1px solid #F59E0B;padding:10px 18px;text-align:center;font-size:12px;font-weight:bold;color:#92400E;letter-spacing:0.04em;">
          🧪 COMMANDE DE TEST — AUCUN DÉBIT BANCAIRE NI EXPÉDITION RÉELLE
        </td>
      </tr>`
          : ""
      }
      <tr>
        <td align="center" style="padding:26px 24px 18px 24px;background-color:${tokens.cardBg};border-bottom:1px dashed ${tokens.dividerDashed};">
          <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;">
            <tr>
              <td align="center" style="padding:0;">
                <img src="${logoSrc}" alt="Sticky &amp; Kawaii" width="230" height="154" border="0" style="display:block;width:230px;height:154px;margin:0 auto;border:0;outline:none;text-decoration:none;" />
              </td>
            </tr>
          </table>
          <div style="margin-top:14px;">
            <span style="display:inline-block;background-color:${tokens.badgeBg};border:1px solid ${tokens.badgeBorder};color:${tokens.badgeText};font-size:11px;font-weight:bold;letter-spacing:0.07em;text-transform:uppercase;padding:5px 14px;border-radius:999px;">
              ${escapeContactHtml(badge)}
            </span>
          </div>
          <h1 style="margin:12px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;color:${tokens.primaryTextColor};font-weight:bold;">
            ${escapeContactHtml(title)}
          </h1>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 28px 18px 28px;background-color:${tokens.cardBg};">
          ${renderedBlocksHtml}
          <div style="text-align:center;margin:26px 0 18px 0;">
            <a href="${ctaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:${tokens.accentColor};color:#FFFFFF;font-size:14px;font-weight:bold;text-decoration:none;padding:13px 28px;border-radius:999px;border:2px solid ${tokens.accentBorderColor};box-shadow:0 4px 12px rgba(0,0,0,0.14);">
              ${escapeContactHtml(ctaLabel)}
            </a>
          </div>
        </td>
      </tr>
      <tr>
        <td style="background-color:${tokens.footerBg};color:#FFFDF9;padding:18px 24px;text-align:center;border-top:3px solid ${tokens.trimGoldColor};">
          <p style="margin:0 0 8px 0;font-size:12px;font-weight:bold;letter-spacing:0.04em;color:${tokens.footerAccentText};">
            STICKY &amp; KAWAII · BOUTIQUE &amp; CLUB CRÉATIF
          </p>
          <p style="margin:0 0 8px 0;font-size:12px;line-height:1.6;">
            <a href="https://stickyandkawaii.eu/boutique" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">Boutique</a>
            &nbsp;·&nbsp;
            <a href="https://stickyandkawaii.eu/suivi-commande" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">Suivi de commande</a>
            &nbsp;·&nbsp;
            <a href="https://stickyandkawaii.eu/contact" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">Contact &amp; SAV</a>
            &nbsp;·&nbsp;
            <a href="https://stickyandkawaii.eu/cgv" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">CGV &amp; Mentions légales</a>
          </p>
          <p style="margin:0;font-size:11px;color:${tokens.footerMutedText};">
            © ${new Date().getFullYear()} Sticky &amp; Kawaii · <a href="https://stickyandkawaii.eu" target="_blank" rel="noopener noreferrer" style="color:${tokens.footerAccentText};text-decoration:none;">stickyandkawaii.eu</a>
          </p>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
  }

  function isCleanSenderEmail(candidate?: string): boolean {
    const val = String(candidate || "").trim().toLowerCase();
    if (!val || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return false;
    // Never expose technical SMTP relay usernames as visible sender addresses
    if (
      /@(smtp-brevo\.com|smtp-relay\.|sendinblue\.com|mailgun\.org|sendgrid\.net|amazonaws\.com)/i.test(
        val
      )
    ) {
      return false;
    }
    return true;
  }

  let brevoSenderCache: {
    key: string;
    fetchedAt: number;
    senders: Array<{ email: string; name: string; active: boolean }>;
    authenticatedDomains: string[];
  } | null = null;

  async function resolveValidBrevoSender(
    brevoKey: string,
    requestedEmail: string,
    requestedName: string,
    forceRefresh = false
  ): Promise<{
    email: string;
    name: string;
    adjustedFrom?: string;
    invalidSenderError?: string;
  }> {
    const cleanReqEmail = String(requestedEmail || "").trim();
    const cleanReqName = String(requestedName || "Sticky & Kawaii").trim() || "Sticky & Kawaii";
    try {
      const now = Date.now();
      let cached = brevoSenderCache;
      if (!cached || forceRefresh || cached.key !== brevoKey || now - cached.fetchedAt > 20_000) {
        const headers = { "api-key": brevoKey, Accept: "application/json" };
        const [sndRes, domRes] = await Promise.all([
          fetch("https://api.brevo.com/v3/senders", { headers }),
          fetch("https://api.brevo.com/v3/senders/domains", { headers }),
        ]);
        const sndData: any = sndRes.ok ? await sndRes.json().catch(() => ({})) : {};
        const domData: any = domRes.ok ? await domRes.json().catch(() => ({})) : {};
        const senders = Array.isArray(sndData?.senders)
          ? sndData.senders
              .map((s: any) => ({
                email: String(s.email || "").trim(),
                name: String(s.name || "").trim(),
                active: Boolean(s.active),
              }))
              .filter((s: any) => s.email.includes("@"))
          : [];
        const authenticatedDomains = Array.isArray(domData?.domains)
          ? domData.domains
              .filter((d: any) => Boolean(d.authenticated))
              .map((d: any) => String(d.domain_name || d.domainName || "").trim().toLowerCase())
              .filter(Boolean)
          : [];
        cached = { key: brevoKey, fetchedAt: now, senders, authenticatedDomains };
        brevoSenderCache = cached;
      }

      const reqLower = cleanReqEmail.toLowerCase();
      const reqDomain = reqLower.includes("@") ? reqLower.split("@")[1] : "";
      const exactActiveSender = cached.senders.find(
        (s) => s.active && s.email.toLowerCase() === reqLower
      );
      const isAuthenticatedDomain = Boolean(reqDomain && cached.authenticatedDomains.includes(reqDomain));

      if (exactActiveSender || isAuthenticatedDomain) {
        return {
          email: cleanReqEmail,
          name: exactActiveSender?.name || cleanReqName,
        };
      }

      // Requested sender is NOT validated in Brevo (e.g. removed @gmail.com sender) -> pick active Brevo sender
      const bestSender =
        cached.senders.find((s) => {
          const d = s.email.toLowerCase().split("@")[1] || "";
          return s.active && cached!.authenticatedDomains.includes(d);
        }) || cached.senders.find((s) => s.active);

      if (bestSender) {
        return {
          email: bestSender.email,
          name: bestSender.name || cleanReqName,
          adjustedFrom: cleanReqEmail !== bestSender.email ? cleanReqEmail : undefined,
        };
      }

      if (cached.authenticatedDomains.length > 0) {
        const fallbackEmail = `contact@${cached.authenticatedDomains[0]}`;
        return {
          email: fallbackEmail,
          name: cleanReqName,
          adjustedFrom: cleanReqEmail !== fallbackEmail ? cleanReqEmail : undefined,
        };
      }

      if (cached.senders.length === 0 && cached.authenticatedDomains.length === 0) {
        return {
          email: cleanReqEmail,
          name: cleanReqName,
          invalidSenderError:
            "Aucun expéditeur ni domaine validé n'est actif dans votre compte Brevo.",
        };
      }
    } catch {
      // If Brevo lookup fails transiently, fall through with requested sender
    }
    return { email: cleanReqEmail, name: cleanReqName };
  }

  async function dispatchShopEmail(params: {
    to: string;
    subject: string;
    text?: string;
    html?: string;
    bcc?: string[];
    replyTo?: string;
    fromEmail?: string;
    fromName?: string;
    siteTheme?: 'noel' | 'hiver' | 'classique';
  }): Promise<{ sent: boolean; provider: string; error?: string }> {
    const cleanTo = String(params.to || "").trim();
    const cleanSubject = normalizeServerEmailWording(String(params.subject || "").trim());
    const cleanText = params.text ? normalizeServerEmailWording(params.text) : undefined;
    if (!cleanTo || !cleanSubject) {
      return { sent: false, provider: "none", error: "Destinataire ou objet manquant." };
    }

    const sharedSettings = loadSharedShopSettings();
    const companyCfg = sharedSettings?.companySettings || {};
    const senderCandidates = [
      params.fromEmail,
      companyCfg.senderEmail,
      process.env.MAIL_FROM_EMAIL,
      companyCfg.contactEmail,
      "contact@stickyandkawaii.eu",
    ];
    const fromEmail = (
      senderCandidates.find((c) => isCleanSenderEmail(c)) || "contact@stickyandkawaii.eu"
    ).trim();
    const fromName = normalizeServerEmailWording(
      String(
        params.fromName ||
          companyCfg.senderName ||
          process.env.MAIL_FROM_NAME ||
          companyCfg.brandName ||
          "Sticky & Kawaii"
      ).trim()
    );
    const effectiveReplyTo =
      params.replyTo ||
      (isCleanSenderEmail(companyCfg.contactEmail) ? String(companyCfg.contactEmail).trim() : undefined);

    const effectiveTheme = normalizeServerSiteTheme(params.siteTheme || sharedSettings?.siteTheme);

    const baseHtml = normalizeServerEmailWording(
      params.html ||
        buildServerBrandedEmailHtml({
          subject: cleanSubject,
          bodyText: cleanText || "",
          siteTheme: effectiveTheme,
        })
    );
    const publicLogoUrl =
      effectiveTheme === "hiver"
        ? "https://stickyandkawaii.eu/assets/images/sticky_kawaii_winter_logo_1796897240927.jpg"
        : effectiveTheme === "classique"
        ? "https://stickyandkawaii.eu/assets/images/sticky_kawaii_violet_logo_1796897242096.jpg"
        : "https://stickyandkawaii.eu/assets/sticky-kawaii-logo.jpg";

    // For Brevo HTTP API, ensure relative or legacy dev logo paths point to a valid live public URL
    const brevoHtml = baseHtml
      .replace(/src="\/assets\/sticky-kawaii-logo\.jpg"/g, `src="${publicLogoUrl}"`)
      .replace(
        /src="https:\/\/stickyandkawaii\.eu\/assets\/images\/sticky_kawaii_original_chibi_logo_[^"]+\.jpg"/g,
        'src="https://stickyandkawaii.eu/assets/sticky-kawaii-logo.jpg"'
      );
    // For Nodemailer SMTP, embed the exact theme logo directly via inline CID attachment so Gmail renders it immediately
    const smtpHtml = baseHtml
      .replace(/src="\/assets\/sticky-kawaii-logo\.jpg"/g, 'src="cid:sticky_kawaii_logo"')
      .replace(
        /src="https:\/\/stickyandkawaii\.eu\/assets\/sticky-kawaii-logo\.jpg"/g,
        'src="cid:sticky_kawaii_logo"'
      )
      .replace(
        /src="https:\/\/stickyandkawaii\.eu\/assets\/images\/sticky_kawaii_[^"]*logo[^"]*\.jpg"/g,
        'src="cid:sticky_kawaii_logo"'
      );

    const brevoKey = String(process.env.BREVO_API_KEY || "").replace(/^['"]|['"]$/g, "").replace(/^BREVO_API_KEY=/i, "").trim();
    if (brevoKey) {
      try {
        const resolvedSender = await resolveValidBrevoSender(brevoKey, fromEmail, fromName);
        const payload: Record<string, any> = {
          sender: { name: resolvedSender.name, email: resolvedSender.email },
          to: [{ email: cleanTo }],
          subject: cleanSubject,
          htmlContent: brevoHtml,
          textContent: cleanText || undefined,
        };
        if (effectiveReplyTo) payload.replyTo = { email: effectiveReplyTo };
        if (params.bcc && params.bcc.length > 0) {
          payload.bcc = params.bcc.filter((e) => e && e !== cleanTo).map((email) => ({ email }));
        }
        const brRes = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "api-key": brevoKey,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
        });
        if (brRes.ok) {
          return { sent: true, provider: "brevo" };
        }
        const errData: any = await brRes.json().catch(() => ({}));
        console.warn("Brevo email error:", errData);
      } catch (err: any) {
        console.warn("Brevo email exception:", err?.message || err);
      }
    }

    const smtpHost = (process.env.SMTP_HOST || "").trim();
    const smtpPass = (process.env.SMTP_PASS || "").trim();
    const smtpPort = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 465;
    const smtpUser = (process.env.SMTP_USER || fromEmail).trim();
    if (smtpHost && smtpPass) {
      try {
        const nodemailer = await import("nodemailer");
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: { user: smtpUser, pass: smtpPass },
        });
        await transporter.sendMail({
          from: `"${fromName}" <${fromEmail}>`,
          to: cleanTo,
          bcc: params.bcc && params.bcc.length > 0 ? Array.from(new Set(params.bcc.filter((e) => e && e !== cleanTo))).join(",") : undefined,
          replyTo: effectiveReplyTo || undefined,
          subject: cleanSubject,
          text: cleanText || undefined,
          html: smtpHtml,
          attachments: getLogoCidAttachment(effectiveTheme),
        });
        return { sent: true, provider: "smtp" };
      } catch (mailErr: any) {
        console.warn("SMTP email error:", mailErr?.message || mailErr);
        return { sent: false, provider: "smtp", error: mailErr?.message || "Erreur SMTP" };
      }
    }

    console.info(`[Shop Email Logged - No Mail Provider Configured] To: ${cleanTo} | Subject: ${cleanSubject}`);
    return { sent: false, provider: "none" };
  }

  app.post("/api/shop/send-email", async (req, res) => {
    try {
      const { to, subject, text, html, bcc, replyTo, siteTheme } = req.body || {};
      if (!to || !subject) {
        return res.status(400).json({ success: false, error: "Destinataire et objet requis." });
      }
      const result = await dispatchShopEmail({
        to: String(to),
        subject: String(subject),
        text: text ? String(text) : undefined,
        html: html ? String(html) : undefined,
        bcc: Array.isArray(bcc) ? bcc.map(String) : undefined,
        replyTo: replyTo ? String(replyTo) : undefined,
        siteTheme: siteTheme === "hiver" || siteTheme === "classique" || siteTheme === "noel" ? siteTheme : undefined,
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || "Erreur envoi e-mail." });
    }
  });

  // In-memory rate limiter for public wishlist-to-Santa email sending
  const wishlistRateMap = new Map<string, number[]>();
  const escapeWishlistHtml = (raw: string): string =>
    String(raw || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const sanitizeWishlistUrl = (raw?: string): string => {
    const trimmed = String(raw || "").trim();
    if (!trimmed) return "";
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.toString();
      }
    } catch {
      // ignore invalid URL
    }
    return "";
  };

  app.post("/api/shop/send-wishlist", async (req, res) => {
    try {
      const ipKey = String(req.ip || req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
      const nowMs = Date.now();
      const windowMs = 15 * 60 * 1000;
      const recentHits = (wishlistRateMap.get(ipKey) || []).filter((t) => nowMs - t < windowMs);
      if (recentHits.length >= 10) {
        return res.status(429).json({
          success: false,
          error: "Trop d'envois effectués récemment. Réessaye dans quelques minutes.",
        });
      }

      const body = req.body || {};
      const senderFirstName = String(body.senderFirstName || "").trim().slice(0, 80);
      const recipientEmail = String(body.recipientEmail || "").trim().toLowerCase().slice(0, 254);
      const personalMessage = String(body.personalMessage || "").trim().slice(0, 600);
      const storeName = normalizeServerEmailWording(
        String(body.storeName || "Sticky and Kawaii").trim().slice(0, 80)
      );
      const currency = String(body.currency || "EUR").trim().slice(0, 8);
      const siteTheme =
        body.siteTheme === "hiver" || body.siteTheme === "classique" || body.siteTheme === "noel"
          ? body.siteTheme
          : "noel";
      const recipientType: "self" | "other" = body.recipientType === "self" ? "self" : "other";
      const storeUrl = sanitizeWishlistUrl(body.storeUrl) || "https://stickyandkawaii.eu";
      const rawItems = Array.isArray(body.items) ? body.items.slice(0, 30) : [];

      if (!senderFirstName) {
        return res.status(400).json({ success: false, error: "Merci d'indiquer ton prénom." });
      }
      if (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
        return res.status(400).json({ success: false, error: "Adresse e-mail du destinataire invalide." });
      }
      if (rawItems.length === 0) {
        return res.status(400).json({ success: false, error: "Ta liste de souhaits est vide." });
      }

      const cleanItems = rawItems
        .map((it: any) => {
          const name = String(it?.name || "").trim().slice(0, 140);
          if (!name) return null;
          const variantLabel = String(it?.variantLabel || "").trim().slice(0, 100);
          const priceCents = Number.isFinite(Number(it?.priceCents))
            ? Math.max(0, Math.round(Number(it.priceCents)))
            : 0;
          const imageUrl = sanitizeWishlistUrl(it?.imageUrl);
          const productUrl = sanitizeWishlistUrl(it?.productUrl) || storeUrl;
          return { name, variantLabel, priceCents, imageUrl, productUrl };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      if (cleanItems.length === 0) {
        return res.status(400).json({ success: false, error: "Aucun article valide dans la liste." });
      }

      const fmtPrice = (cents: number) =>
        new Intl.NumberFormat("fr-FR", { style: "currency", currency: currency || "EUR" }).format(
          cents / 100
        );
      const totalCents = cleanItems.reduce((sum, it) => sum + it.priceCents, 0);
      const formattedTotal = fmtPrice(totalCents);
      const nbArticlesLabel = `${cleanItems.length} article${cleanItems.length > 1 ? "s" : ""}`;
      const isNoel = siteTheme === "noel";
      const isSelf = recipientType === "self";

      // Load editable BV template if customized by admin
      const savedSettings = loadSharedShopSettings();
      const templateKey = isSelf ? "wishlist_santa_self" : "wishlist_santa_other";
      const savedTpl = savedSettings?.companySettings?.emailTemplates?.[templateKey];
      if (savedTpl && savedTpl.enabled === false) {
        return res.json({ success: true, sent: false, provider: "disabled" });
      }

      const defaultSubjectTpl = isSelf
        ? isNoel
          ? "🎄 Ta liste au Père Noël ({prenom}) — {boutique}"
          : "💝 Ta liste de souhaits ({prenom}) — {boutique}"
        : isNoel
        ? "🎅 La liste au Père Noël de {prenom} — {boutique}"
        : "💝 La liste de souhaits de {prenom} — {boutique}";

      const defaultBodyTpl = isSelf
        ? isNoel
          ? `Coucou {prenom},\n\nTu viens de glisser ta liste de souhaits dans la boîte aux lettres du Père Noël sur {boutique}. Voici le récapitulatif de tes créations coup de cœur pour ne rien oublier (ou la transférer facilement à tes proches !) 🎄\n\n{message_perso}\n\nTes créations coup de cœur ({nb_articles} · total estimé : {total}) :\n{liste_articles}\n\nRetrouve toutes tes envies sur la boutique : {lien_boutique}\n\nAvec toute mon affection,\nSticky & Kawaii`
          : `Bonjour {prenom},\n\nVoici le récapitulatif de ta liste de souhaits enregistrée sur {boutique}, bien au chaud pour retrouver tes coups de cœur quand tu le souhaites 💝\n\n{message_perso}\n\nTes créations coup de cœur ({nb_articles} · total estimé : {total}) :\n{liste_articles}\n\nRetrouve toutes tes envies sur la boutique : {lien_boutique}\n\nAvec toute mon affection,\nSticky & Kawaii`
        : isNoel
        ? `Ho ho ho !\n\n{prenom} vient de glisser sa lettre dans la boîte aux lettres du Père Noël sur {boutique} et t’a désigné(e) comme son lutin secret pour glisser un peu de magie sous le sapin 🎄\n\n{message_perso}\n\nDécouvre ses créations coup de cœur ({nb_articles} · total estimé : {total}) :\n{liste_articles}\n\nTu peux cliquer sur chaque article pour le retrouver directement sur la boutique : {lien_boutique}\n\nAvec toute la magie de l’atelier,\nSticky & Kawaii`
        : `Bonjour !\n\n{prenom} a composé sa liste de souhaits sur {boutique} et souhaitait la partager avec toi pour te souffler quelques idées cadeaux 💝\n\n{message_perso}\n\nDécouvre ses créations coup de cœur ({nb_articles} · total estimé : {total}) :\n{liste_articles}\n\nTu peux cliquer sur chaque article pour le retrouver directement sur la boutique : {lien_boutique}\n\nAvec toute mon affection,\nSticky & Kawaii`;

      const rawSubjectTpl =
        typeof savedTpl?.subject === "string" && savedTpl.subject.trim()
          ? savedTpl.subject.trim()
          : defaultSubjectTpl;
      const rawBodyTpl =
        typeof savedTpl?.body === "string" && savedTpl.body.trim()
          ? savedTpl.body
          : defaultBodyTpl;

      const itemsPlainList = cleanItems
        .map(
          (it) =>
            `- ${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ""} — ${fmtPrice(it.priceCents)} : ${it.productUrl}`
        )
        .join("\n");

      const plainVars: Record<string, string> = {
        prenom: senderFirstName,
        boutique: storeName,
        total: formattedTotal,
        nb_articles: nbArticlesLabel,
        message_perso: personalMessage
          ? isSelf
            ? `Ta petite note : « ${personalMessage} »`
            : `Message de ${senderFirstName} : « ${personalMessage} »`
          : "",
        liste_articles: itemsPlainList,
        lien_boutique: storeUrl,
      };

      const replaceVars = (str: string, vars: Record<string, string>) =>
        Object.entries(vars).reduce(
          (acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, "g"), v),
          str
        );

      const subject = replaceVars(rawSubjectTpl, plainVars).trim();
      const textLines = replaceVars(rawBodyTpl, plainVars).replace(/\n{3,}/g, "\n\n").trim();

      const tokens = getServerEmailThemeTokens(siteTheme);
      const logoSrc =
        siteTheme === "hiver"
          ? "https://stickyandkawaii.eu/assets/images/sticky_kawaii_winter_logo_1796897240927.jpg"
          : siteTheme === "classique"
          ? "https://stickyandkawaii.eu/assets/images/sticky_kawaii_violet_logo_1796897242096.jpg"
          : "https://stickyandkawaii.eu/assets/sticky-kawaii-logo.jpg";

      const safeSender = escapeWishlistHtml(senderFirstName);
      const safeStore = escapeWishlistHtml(storeName);
      const safeMessage = escapeWishlistHtml(personalMessage).replace(/\n/g, "<br/>");
      const storeButtonLabel = isSelf
        ? `Retrouver ${storeName}`
        : `Découvrir ${storeName}`;

      const itemsTableHtml = `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0;border:1px solid #E5DDD0;border-radius:14px;overflow:hidden;background-color:#FFFFFF;">
          ${cleanItems
            .map((it) => {
              const safeName = escapeWishlistHtml(it.name);
              const safeVariant = it.variantLabel ? escapeWishlistHtml(it.variantLabel) : "";
              const safePrice = escapeWishlistHtml(fmtPrice(it.priceCents));
              const safeLink = escapeWishlistHtml(it.productUrl);
              const safeImg = it.imageUrl ? escapeWishlistHtml(it.imageUrl) : "";
              return `
                <tr>
                  <td style="padding:12px 14px;border-bottom:1px solid #E8DFD1;vertical-align:middle;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        ${
                          safeImg
                            ? `<td width="64" style="padding-right:12px;vertical-align:middle;">
                                 <a href="${safeLink}" style="text-decoration:none;">
                                   <img src="${safeImg}" alt="${safeName}" width="56" height="56" style="display:block;width:56px;height:56px;object-fit:cover;border-radius:10px;border:1px solid #E5DDD0;" />
                                 </a>
                               </td>`
                            : ""
                        }
                        <td style="vertical-align:middle;">
                          <a href="${safeLink}" style="color:#1E1B18;font-weight:700;font-size:14px;text-decoration:none;display:block;">${safeName}</a>
                          ${
                            safeVariant
                              ? `<span style="display:inline-block;margin-top:2px;font-size:12px;color:#5C534A;">Format : ${safeVariant}</span>`
                              : ""
                          }
                        </td>
                        <td align="right" style="vertical-align:middle;white-space:nowrap;padding-left:10px;">
                          <div style="font-weight:800;font-size:14px;color:${tokens.accentColor};">${safePrice}</div>
                          <a href="${safeLink}" style="display:inline-block;margin-top:4px;font-size:11px;font-weight:700;color:${tokens.primaryTextColor};text-decoration:underline;">Voir l'article →</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              `;
            })
            .join("")}
        </table>
        <div style="margin:12px 0 18px;padding:12px 14px;background-color:${tokens.kvBg};border:1px solid ${tokens.kvBorder};border-radius:12px;font-size:13px;color:${tokens.primaryTextColor};font-weight:700;">
          Total estimé de la liste : <strong>${escapeWishlistHtml(formattedTotal)}</strong>
        </div>
      `;

      const personalMessageBoxHtml = safeMessage
        ? `<div style="margin:14px 0 18px;padding:14px 16px;background-color:${tokens.bulletsBg};border:1px dashed ${tokens.trimGoldColor};border-radius:14px;font-size:14px;line-height:1.55;color:${tokens.bodyTextColor};font-style:italic;">
             ${isSelf ? `<span style="display:block;margin-bottom:4px;font-style:normal;font-size:11px;font-weight:800;text-transform:uppercase;color:${tokens.primaryTextColor};">Ta petite note</span>` : ""}
             « ${safeMessage} »${
               isSelf
                 ? ""
                 : `<br/><span style="display:inline-block;margin-top:6px;font-style:normal;font-weight:700;color:${tokens.primaryTextColor};">— ${safeSender}</span>`
             }
           </div>`
        : "";

      const LIST_TOKEN = "__WISHLIST_ITEMS_TABLE_TOKEN__";
      const MSG_TOKEN = "__WISHLIST_MESSAGE_BOX_TOKEN__";

      const tokenizedBody = replaceVars(rawBodyTpl, {
        prenom: senderFirstName,
        boutique: storeName,
        total: formattedTotal,
        nb_articles: nbArticlesLabel,
        message_perso: personalMessage ? `\n\n${MSG_TOKEN}\n\n` : "",
        liste_articles: `\n\n${LIST_TOKEN}\n\n`,
        lien_boutique: storeUrl,
      });

      let renderedHasItems = false;
      const bodyBlocksHtml = tokenizedBody
        .split(/\n\s*\n/)
        .map((b) => b.trim())
        .filter(Boolean)
        .map((block) => {
          if (block === LIST_TOKEN) {
            renderedHasItems = true;
            return itemsTableHtml;
          }
          if (block === MSG_TOKEN) {
            return personalMessageBoxHtml;
          }
          const lines = block
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);
          return `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.68;color:${tokens.bodyTextColor};">${lines
            .map((l) => formatServerEmailInline(l, tokens.accentColor, tokens.primaryTextColor))
            .join("<br/>")}</p>`;
        })
        .join("");

      const finalBodyHtml = renderedHasItems ? bodyBlocksHtml : `${bodyBlocksHtml}${itemsTableHtml}`;

      const awningCells = Array.from({ length: 16 })
        .map(
          (_, i) =>
            `<td width="6.25%" height="16" style="background-color:${
              tokens.awningColors[i % tokens.awningColors.length]
            };font-size:0;line-height:0;">&nbsp;</td>`
        )
        .join("");

      const badgeLabel = isSelf
        ? isNoel
          ? "🎄 Ma Liste au Père Noël · Mémo"
          : `💝 Ma Liste de Souhaits · ${storeName}`
        : isNoel
        ? "🎅 Poste du Pôle Nord · Boîte aux Lettres du Père Noël"
        : `💝 Liste de souhaits · ${storeName}`;

      const heroTitleHtml = isSelf
        ? isNoel
          ? `Ta liste de Noël, ${safeSender}`
          : `Ta liste de souhaits, ${safeSender}`
        : isNoel
        ? `La liste de Noël de ${safeSender}`
        : `Les envies de ${safeSender}`;

      const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeWishlistHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${tokens.pageBg};font-family:'Segoe UI',Helvetica,Arial,sans-serif;color:${tokens.bodyTextColor};">
  <div style="background-color:${tokens.pageBg};padding:24px 12px;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;margin:0 auto;background-color:${tokens.cardBg};border:2px solid ${tokens.borderColor};border-radius:22px;overflow:hidden;box-shadow:0 10px 28px rgba(40,30,60,0.10);">
      <tr>
        <td style="padding:0;border-bottom:3px solid ${tokens.trimGoldColor};">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
            <tr>${awningCells}</tr>
          </table>
        </td>
      </tr>
      <tr>
        <td align="center" style="padding:26px 24px 18px 24px;background-color:${tokens.cardBg};border-bottom:1px dashed ${tokens.dividerDashed};">
          <img src="${logoSrc}" alt="Sticky &amp; Kawaii" width="220" height="147" border="0" style="width:220px;height:147px;display:block;margin:0 auto;border:0;outline:none;text-decoration:none;" />
          <div style="margin-top:14px;">
            <span style="display:inline-block;background-color:${tokens.badgeBg};border:1px solid ${tokens.badgeBorder};color:${tokens.badgeText};font-size:11px;font-weight:bold;letter-spacing:0.06em;text-transform:uppercase;padding:5px 14px;border-radius:999px;">
              ${escapeWishlistHtml(badgeLabel)}
            </span>
          </div>
          <h1 style="margin:12px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:23px;line-height:1.3;color:${tokens.primaryTextColor};font-weight:bold;">
            ${heroTitleHtml}
          </h1>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 26px 18px 26px;background-color:${tokens.cardBg};">
          ${finalBodyHtml}
          <div style="text-align:center;margin:24px 0 18px 0;">
            <a href="${escapeWishlistHtml(storeUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:${tokens.accentColor};color:#FFFFFF;font-size:14px;font-weight:bold;text-decoration:none;padding:13px 28px;border-radius:999px;border:2px solid ${tokens.accentBorderColor};">
              ${escapeWishlistHtml(storeButtonLabel)}
            </a>
          </div>
        </td>
      </tr>
      <tr>
        <td style="background-color:${tokens.footerBg};color:#FFFDF9;padding:16px 24px;text-align:center;border-top:3px solid ${tokens.trimGoldColor};">
          <p style="margin:0 0 6px 0;font-size:12px;font-weight:bold;letter-spacing:0.04em;color:${tokens.footerAccentText};">
            STICKY &amp; KAWAII · BOUTIQUE &amp; CLUB CRÉATIF
          </p>
          <p style="margin:0;font-size:11px;color:${tokens.footerMutedText};">
            © ${new Date().getFullYear()} Sticky &amp; Kawaii · <a href="https://stickyandkawaii.eu" target="_blank" rel="noopener noreferrer" style="color:${tokens.footerAccentText};text-decoration:none;">stickyandkawaii.eu</a>
          </p>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;

      recentHits.push(nowMs);
      wishlistRateMap.set(ipKey, recentHits);

      const result = await dispatchShopEmail({
        to: recipientEmail,
        subject,
        text: textLines,
        html,
        siteTheme,
      });

      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur lors de l'envoi de la liste." });
    }
  });

  // =========================================================================
  // GIFT CARDS (10€, 15€, 20€, 30€, 50€ — 1-Year Nominative Promo Code + Email)
  // =========================================================================
  const ALLOWED_GIFT_CARD_AMOUNTS = new Set([1000, 1500, 2000, 3000, 5000]);
  const GIFT_CARD_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const giftCardRateMap = new Map<string, number[]>();

  const generateUniqueGiftCardCode = (existingCodes: Set<string>): string => {
    for (let attempt = 0; attempt < 30; attempt++) {
      const bytes = crypto.randomBytes(8);
      let part1 = "";
      let part2 = "";
      for (let i = 0; i < 4; i++) {
        part1 += GIFT_CARD_CODE_CHARS[bytes[i] % GIFT_CARD_CODE_CHARS.length];
        part2 += GIFT_CARD_CODE_CHARS[bytes[i + 4] % GIFT_CARD_CODE_CHARS.length];
      }
      const candidate = `KDO-${part1}-${part2}`;
      if (!existingCodes.has(candidate)) {
        existingCodes.add(candidate);
        return candidate;
      }
    }
    const fallback = `KDO-${Date.now().toString(36).toUpperCase().slice(-8)}`;
    existingCodes.add(fallback);
    return fallback;
  };

  app.post("/api/shop/gift-cards/issue", async (req, res) => {
    try {
      const ipKey = String(req.ip || req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
      const nowMs = Date.now();
      const recentHits = (giftCardRateMap.get(ipKey) || []).filter((t) => nowMs - t < 15 * 60 * 1000);
      if (recentHits.length >= 25) {
        return res.status(429).json({ success: false, error: "Trop de requêtes récentes." });
      }
      recentHits.push(nowMs);
      giftCardRateMap.set(ipKey, recentHits);

      const body = req.body || {};
      const orderNumber = String(body.orderNumber || "").trim().slice(0, 64);
      const senderName = String(body.senderName || "Un proche").trim().slice(0, 100);
      const senderEmail = String(body.senderEmail || "").trim().toLowerCase().slice(0, 254);
      const storeName = normalizeServerEmailWording(
        String(body.storeName || "Sticky and Kawaii").trim().slice(0, 80)
      );
      const currency = String(body.currency || "EUR").trim().slice(0, 8);
      const isTestOrder = Boolean(body.isTestOrder);
      const siteTheme =
        body.siteTheme === "hiver" || body.siteTheme === "classique" || body.siteTheme === "noel"
          ? body.siteTheme
          : "noel";
      const storeUrl = sanitizeWishlistUrl(body.storeUrl) || "https://stickyandkawaii.eu/boutique";
      const rawItems = Array.isArray(body.items) ? body.items.slice(0, 10) : [];

      if (!orderNumber || rawItems.length === 0) {
        return res.status(400).json({ success: false, error: "Données de carte cadeau incomplètes." });
      }

      const validatedItems: Array<{
        amountCents: number;
        recipientEmail: string;
        recipientName: string;
        personalMessage: string;
      }> = [];

      for (const raw of rawItems) {
        const amountCents = Math.round(Number(raw?.amountCents || 0));
        const recipientEmail = String(raw?.recipientEmail || "").trim().toLowerCase().slice(0, 254);
        const recipientName = String(raw?.recipientName || "").trim().slice(0, 80);
        const personalMessage = String(raw?.personalMessage || "").trim().slice(0, 500);
        if (!ALLOWED_GIFT_CARD_AMOUNTS.has(amountCents)) {
          return res.status(400).json({ success: false, error: "Montant de carte cadeau non autorisé." });
        }
        if (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
          return res.status(400).json({ success: false, error: "Adresse e-mail du bénéficiaire invalide." });
        }
        validatedItems.push({ amountCents, recipientEmail, recipientName, personalMessage });
      }

      const savedSettings = loadSharedShopSettings() || {};
      const existingPromos = Array.isArray(savedSettings.promoCodes) ? [...savedSettings.promoCodes] : [];
      const existingCodes = new Set<string>(
        existingPromos.map((p: any) => String(p?.code || "").trim().toUpperCase())
      );

      const expiresDate = new Date(nowMs);
      expiresDate.setFullYear(expiresDate.getFullYear() + 1);
      const expiresAt = expiresDate.getTime();
      const formattedExpiry = new Intl.DateTimeFormat("fr-FR", {
        timeZone: "Europe/Paris",
        day: "2-digit",
        month: "long",
        year: "numeric",
      }).format(expiresDate);

      const fmtPrice = (cents: number) =>
        new Intl.NumberFormat("fr-FR", { style: "currency", currency: currency || "EUR" }).format(
          cents / 100
        );

      const savedTpl = savedSettings?.companySettings?.emailTemplates?.gift_card_recipient;
      const defaultSubjectTpl = "🎁 Tu as reçu une carte cadeau {montant} sur {boutique} !";
      const defaultBodyTpl = `Coucou {prenom_destinataire},\n\nQuelle jolie surprise ! {nom_offrant} vient de t’offrir une carte cadeau d’une valeur de {montant} sur {boutique} 🎉\n\n{message_perso}\n\nVoici ton code cadeau personnel à saisir dans ton panier :\n{code_cadeau}\n\nConditions d’utilisation :\n• Valeur : {montant}\n• Valable jusqu’au : {date_expiration} (validité 1 an)\n• Nominatif : valable uniquement avec ton adresse e-mail ({email_destinataire})\n\nDécouvre mes créations illustrées, stickers, papeterie et petits trésors faits main sur {boutique} :\n{lien_boutique}\n\nÀ très vite à l’atelier,\nSticky & Kawaii`;

      const rawSubjectTpl =
        typeof savedTpl?.subject === "string" && savedTpl.subject.trim()
          ? savedTpl.subject.trim()
          : defaultSubjectTpl;
      const rawBodyTpl =
        typeof savedTpl?.body === "string" && savedTpl.body.trim()
          ? savedTpl.body
          : defaultBodyTpl;
      const templateEnabled = savedTpl?.enabled !== false;

      const tokens = getServerEmailThemeTokens(siteTheme);
      const logoSrc =
        siteTheme === "hiver"
          ? "https://stickyandkawaii.eu/assets/images/sticky_kawaii_winter_logo_1796897240927.jpg"
          : siteTheme === "classique"
          ? "https://stickyandkawaii.eu/assets/images/sticky_kawaii_violet_logo_1796897242096.jpg"
          : "https://stickyandkawaii.eu/assets/sticky-kawaii-logo.jpg";

      const awningCells = Array.from({ length: 16 })
        .map(
          (_, i) =>
            `<td width="6.25%" height="16" style="background-color:${
              tokens.awningColors[i % tokens.awningColors.length]
            };font-size:0;line-height:0;">&nbsp;</td>`
        )
        .join("");

      const replaceVars = (str: string, vars: Record<string, string>) =>
        Object.entries(vars).reduce(
          (acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, "g"), v),
          str
        );

      const issuedGiftCards: any[] = [];

      for (let idx = 0; idx < validatedItems.length; idx++) {
        const item = validatedItems[idx];
        const code = generateUniqueGiftCardCode(existingCodes);
        const amountLabel = fmtPrice(item.amountCents);
        const promoId = `promo_gc_${nowMs}_${idx}_${crypto.randomBytes(2).toString("hex")}`;

        const newPromo = {
          id: promoId,
          code,
          description: `Carte cadeau ${amountLabel} offerte par ${senderName} (commande ${orderNumber})`,
          discountType: "fixed",
          value: item.amountCents,
          startsAt: nowMs,
          expiresAt,
          maxUses: 1,
          usedCount: 0,
          assignedCustomerEmail: item.recipientEmail,
          isGiftCard: true,
          giftCardOrderNumber: orderNumber,
          giftCardSenderName: senderName,
          ...(item.recipientName ? { giftCardRecipientName: item.recipientName } : {}),
          ...(item.personalMessage ? { giftCardMessage: item.personalMessage } : {}),
          active: true,
          createdAt: nowMs,
        };
        existingPromos.unshift(newPromo);

        let emailSent = false;
        if (templateEnabled) {
          const recipientDisplay = item.recipientName || item.recipientEmail.split("@")[0] || "toi";
          const vars: Record<string, string> = {
            prenom_destinataire: recipientDisplay,
            email_destinataire: item.recipientEmail,
            nom_offrant: senderName,
            montant: amountLabel,
            code_cadeau: code,
            date_expiration: formattedExpiry,
            message_perso: item.personalMessage
              ? `Petit mot de ${senderName} : « ${item.personalMessage} »`
              : "",
            boutique: storeName,
            lien_boutique: storeUrl,
          };

          const rawSubject = replaceVars(rawSubjectTpl, vars).trim();
          const subject = isTestOrder ? `[TEST] ${rawSubject}` : rawSubject;
          const textBody = replaceVars(rawBodyTpl, vars).replace(/\n{3,}/g, "\n\n").trim();

          const CODE_TOKEN = "__GIFT_CARD_CODE_BOX__";
          const MSG_TOKEN = "__GIFT_CARD_MSG_BOX__";

          const safeCode = escapeWishlistHtml(code);
          const safeAmount = escapeWishlistHtml(amountLabel);
          const safeExpiry = escapeWishlistHtml(formattedExpiry);
          const safeRecipientEmail = escapeWishlistHtml(item.recipientEmail);
          const safeSender = escapeWishlistHtml(senderName);
          const safeMsg = escapeWishlistHtml(item.personalMessage).replace(/\n/g, "<br/>");

          const codeBoxHtml = `
            <div style="margin:18px 0;padding:20px 18px;background-color:${tokens.kvBg};border:2px dashed ${tokens.trimGoldColor};border-radius:16px;text-align:center;">
              <p style="margin:0 0 6px 0;font-size:11px;font-weight:bold;letter-spacing:0.08em;text-transform:uppercase;color:${tokens.primaryTextColor};">
                🎁 TON CODE CADEAU PERSONNEL (${safeAmount})
              </p>
              <div style="display:inline-block;margin:6px 0 10px 0;padding:10px 22px;background-color:#FFFFFF;border:2px solid ${tokens.accentColor};border-radius:12px;font-family:'Courier New',monospace;font-size:22px;font-weight:900;letter-spacing:0.12em;color:${tokens.accentColor};">
                ${safeCode}
              </div>
              <p style="margin:0;font-size:12px;color:${tokens.mutedTextColor};">
                Valable jusqu’au <strong>${safeExpiry}</strong> · Réservé à <strong>${safeRecipientEmail}</strong>
              </p>
            </div>
          `;

          const msgBoxHtml = safeMsg
            ? `<div style="margin:14px 0 16px;padding:14px 16px;background-color:${tokens.bulletsBg};border:1px dashed ${tokens.trimGoldColor};border-radius:14px;font-size:14px;line-height:1.55;color:${tokens.bodyTextColor};font-style:italic;">
                 « ${safeMsg} »<br/>
                 <span style="display:inline-block;margin-top:6px;font-style:normal;font-weight:700;color:${tokens.primaryTextColor};">— ${safeSender}</span>
               </div>`
            : "";

          const tokenizedBody = replaceVars(rawBodyTpl, {
            ...vars,
            code_cadeau: `\n\n${CODE_TOKEN}\n\n`,
            message_perso: item.personalMessage ? `\n\n${MSG_TOKEN}\n\n` : "",
          });

          let renderedCodeBox = false;
          const bodyHtml = tokenizedBody
            .split(/\n\s*\n/)
            .map((b) => b.trim())
            .filter(Boolean)
            .map((block) => {
              if (block === CODE_TOKEN) {
                renderedCodeBox = true;
                return codeBoxHtml;
              }
              if (block === MSG_TOKEN) return msgBoxHtml;
              const lines = block
                .split(/\r?\n/)
                .map((l) => l.trim())
                .filter(Boolean);
              return `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.68;color:${tokens.bodyTextColor};">${lines
                .map((l) => formatServerEmailInline(l, tokens.accentColor, tokens.primaryTextColor))
                .join("<br/>")}</p>`;
            })
            .join("");

          const finalBodyHtml = renderedCodeBox ? bodyHtml : `${bodyHtml}${codeBoxHtml}`;
          const safeStore = escapeWishlistHtml(storeName);

          const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeWishlistHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${tokens.pageBg};font-family:'Segoe UI',Helvetica,Arial,sans-serif;color:${tokens.bodyTextColor};">
  <div style="background-color:${tokens.pageBg};padding:24px 12px;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;margin:0 auto;background-color:${tokens.cardBg};border:2px solid ${tokens.borderColor};border-radius:22px;overflow:hidden;box-shadow:0 10px 28px rgba(40,30,60,0.10);">
      <tr>
        <td style="padding:0;border-bottom:3px solid ${tokens.trimGoldColor};">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
            <tr>${awningCells}</tr>
          </table>
        </td>
      </tr>
      <tr>
        <td align="center" style="padding:26px 24px 18px 24px;background-color:${tokens.cardBg};border-bottom:1px dashed ${tokens.dividerDashed};">
          <img src="${logoSrc}" alt="Sticky &amp; Kawaii" width="220" height="147" border="0" style="width:220px;height:147px;display:block;margin:0 auto;border:0;outline:none;text-decoration:none;" />
          <div style="margin-top:14px;">
            <span style="display:inline-block;background-color:${tokens.badgeBg};border:1px solid ${tokens.badgeBorder};color:${tokens.badgeText};font-size:11px;font-weight:bold;letter-spacing:0.06em;text-transform:uppercase;padding:5px 14px;border-radius:999px;">
              🎁 Carte Cadeau · ${safeAmount}
            </span>
          </div>
          <h1 style="margin:12px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:23px;line-height:1.3;color:${tokens.primaryTextColor};font-weight:bold;">
            Une carte cadeau t’attend à l’atelier !
          </h1>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 26px 18px 26px;background-color:${tokens.cardBg};">
          ${finalBodyHtml}
          <div style="text-align:center;margin:24px 0 18px 0;">
            <a href="${escapeWishlistHtml(storeUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:${tokens.accentColor};color:#FFFFFF;font-size:14px;font-weight:bold;text-decoration:none;padding:13px 28px;border-radius:999px;border:2px solid ${tokens.accentBorderColor};">
              🛍️ Utiliser ma carte cadeau sur la boutique
            </a>
          </div>
        </td>
      </tr>
      <tr>
        <td style="background-color:${tokens.footerBg};color:#FFFDF9;padding:16px 24px;text-align:center;border-top:3px solid ${tokens.trimGoldColor};">
          <p style="margin:0 0 6px 0;font-size:12px;font-weight:bold;letter-spacing:0.04em;color:${tokens.footerAccentText};">
            STICKY &amp; KAWAII · BOUTIQUE &amp; CLUB CRÉATIF
          </p>
          <p style="margin:0;font-size:11px;color:${tokens.footerMutedText};">
            © ${new Date().getFullYear()} Sticky &amp; Kawaii · <a href="https://stickyandkawaii.eu" target="_blank" rel="noopener noreferrer" style="color:${tokens.footerAccentText};text-decoration:none;">stickyandkawaii.eu</a>
          </p>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;

          const sendRes = await dispatchShopEmail({
            to: item.recipientEmail,
            subject,
            text: textBody,
            html,
            siteTheme,
            replyTo: senderEmail || undefined,
          });
          emailSent = Boolean(sendRes?.sent);
        }

        issuedGiftCards.push({
          id: promoId,
          code,
          amountCents: item.amountCents,
          recipientEmail: item.recipientEmail,
          ...(item.recipientName ? { recipientName: item.recipientName } : {}),
          senderName,
          ...(item.personalMessage ? { personalMessage: item.personalMessage } : {}),
          expiresAt,
          emailSent,
          ...(emailSent ? { emailSentAt: Date.now() } : {}),
        });
      }

      saveSharedShopSettings({
        ...savedSettings,
        promoCodes: existingPromos,
        updatedAt: Date.now(),
      });

      res.json({
        success: true,
        giftCards: issuedGiftCards,
        promoCodes: existingPromos,
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || "Erreur lors de la création de la carte cadeau.",
      });
    }
  });

  app.get("/api/shop/promo-codes/resolve", (req, res) => {
    try {
      const code = String(req.query?.code || "").trim().toUpperCase().slice(0, 64);
      res.setHeader("Cache-Control", "no-store");
      if (!code) {
        return res.json({ success: true, found: false });
      }
      const personalPromo = resolvePersonalTreasurePromoCode(code);
      if (personalPromo) {
        return res.json({ success: true, found: true, promo: personalPromo });
      }
      const savedSettings = loadSharedShopSettings() || {};
      const promos = Array.isArray(savedSettings.promoCodes) ? savedSettings.promoCodes : [];
      const standardPromo = promos.find(
        (p: any) => String(p?.code || "").trim().toUpperCase() === code
      );
      if (standardPromo) {
        return res.json({ success: true, found: true, promo: standardPromo });
      }
      return res.json({ success: true, found: false });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Erreur lors de la vérification du code promo.",
      });
    }
  });

  app.post("/api/shop/promo-codes/consume", (req, res) => {
    try {
      const code = String(req.body?.code || "").trim().toUpperCase().slice(0, 64);
      const orderId = String(req.body?.orderId || "").trim().slice(0, 128);
      const orderNumber = String(req.body?.orderNumber || "").trim().slice(0, 64);
      const customerEmail = String(req.body?.customerEmail || "").trim().toLowerCase().slice(0, 254);
      const discountCents = Math.max(0, Math.round(Number(req.body?.discountCents || 0)));

      if (!code) {
        return res.status(400).json({ success: false, error: "Code manquant." });
      }
      const consumedPersonal = consumePersonalTreasurePromoCode(code, {
        orderId,
        orderNumber,
        customerEmail,
        discountCents,
      });
      const savedSettings = loadSharedShopSettings() || {};
      const promos = Array.isArray(savedSettings.promoCodes) ? [...savedSettings.promoCodes] : [];
      let updated = consumedPersonal;
      const nextPromos = promos.map((p: any) => {
        if (String(p?.code || "").trim().toUpperCase() !== code) return p;
        if (
          p.assignedCustomerEmail &&
          customerEmail &&
          String(p.assignedCustomerEmail).trim().toLowerCase() !== customerEmail
        ) {
          return p;
        }
        updated = true;
        const history = Array.isArray(p.usageHistory) ? [...p.usageHistory] : [];
        if (orderId && !history.some((h: any) => h.orderId === orderId)) {
          history.unshift({
            orderId,
            orderNumber,
            customerEmail,
            discountCents,
            usedAt: Date.now(),
          });
        }
        return {
          ...p,
          usedCount: (Number(p.usedCount) || 0) + 1,
          usageHistory: history.slice(0, 50),
        };
      });

      if (updated && !consumedPersonal) {
        saveSharedShopSettings({
          ...savedSettings,
          promoCodes: nextPromos,
          updatedAt: Date.now(),
        });
      }
      res.json({ success: true, updated, promoCodes: nextPromos });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur consommation code." });
    }
  });

  // =========================================================================
  // RGPD CUSTOMER DATA PURGE (Admin-initiated full erasure on local JSON stores)
  // =========================================================================
  const SERVER_ADMIN_EMAILS = new Set(["stickyandkawaii@gmail.com", "gruyere59@gmail.com"]);

  app.post("/api/shop/customers/purge-by-email", (req, res) => {
    try {
      const targetEmail = String(req.body?.email || "").trim().toLowerCase().slice(0, 254);
      const adminEmail = String(req.body?.adminEmail || "").trim().toLowerCase().slice(0, 254);

      if (!SERVER_ADMIN_EMAILS.has(adminEmail)) {
        return res.status(403).json({ success: false, error: "Action réservée à l'administrateur." });
      }
      if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
        return res.status(400).json({ success: false, error: "Adresse e-mail client invalide." });
      }
      if (SERVER_ADMIN_EMAILS.has(targetEmail)) {
        return res.status(400).json({ success: false, error: "Impossible de supprimer un compte administrateur." });
      }

      const purgeJsonArrayFile = (filePath: string, matcher: (item: any) => boolean): number => {
        try {
          if (!fs.existsSync(filePath)) return 0;
          const raw = fs.readFileSync(filePath, "utf-8");
          const parsed = JSON.parse(raw);
          if (!Array.isArray(parsed)) return 0;
          const filtered = parsed.filter((item) => !matcher(item));
          const removed = parsed.length - filtered.length;
          if (removed > 0) {
            fs.writeFileSync(filePath, JSON.stringify(filtered, null, 2), "utf-8");
          }
          return removed;
        } catch {
          return 0;
        }
      };

      const removedCounts = {
        customers: purgeJsonArrayFile(
          SHARED_SHOP_CUSTOMERS_FILE,
          (c) => String(c?.email || "").trim().toLowerCase() === targetEmail
        ),
        newsletter: purgeJsonArrayFile(
          SHARED_SHOP_NEWSLETTER_FILE,
          (n) => String(n?.email || "").trim().toLowerCase() === targetEmail
        ),
        loyalty: purgeJsonArrayFile(
          SHARED_SHOP_LOYALTY_FILE,
          (l) => String(l?.email || "").trim().toLowerCase() === targetEmail
        ),
        carts: purgeJsonArrayFile(
          SHARED_SHOP_CARTS_FILE,
          (c) => String(c?.customerEmail || c?.email || "").trim().toLowerCase() === targetEmail
        ),
        subscribers: purgeJsonArrayFile(
          SUBSCRIBERS_FILE,
          (s) => String(s?.email || "").trim().toLowerCase() === targetEmail
        ),
      };

      res.json({ success: true, removedCounts });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur lors de la suppression." });
    }
  });

  app.get("/api/shop/brevo-status", async (_req, res) => {
    const brevoKey = String(process.env.BREVO_API_KEY || "").replace(/^['"]|['"]$/g, "").replace(/^BREVO_API_KEY=/i, "").trim();
    const listIdRaw = (process.env.BREVO_LIST_ID || "").trim();
    const activeListId = listIdRaw && /^\d+$/.test(listIdRaw) ? parseInt(listIdRaw, 10) : null;
    const defaultSenderEmail = (
      process.env.MAIL_FROM_EMAIL ||
      process.env.SMTP_USER ||
      "contact@stickyandkawaii.eu"
    ).trim();
    const defaultSenderName = (process.env.MAIL_FROM_NAME || "Sticky & Kawaii").trim();

    if (!brevoKey) {
      return res.json({
        success: true,
        configured: false,
        connected: false,
        activeListId,
        lists: [],
        senders: [],
        defaultSenderEmail,
        defaultSenderName,
        message: "Clé serveur BREVO_API_KEY non renseignée.",
      });
    }

    try {
      const headers = {
        "api-key": brevoKey,
        Accept: "application/json",
      };
      const [accRes, listsRes, sendersRes] = await Promise.all([
        fetch("https://api.brevo.com/v3/account", { headers }),
        fetch("https://api.brevo.com/v3/contacts/lists?limit=50&offset=0", { headers }),
        fetch("https://api.brevo.com/v3/senders", { headers }),
      ]);

      const accData: any = await accRes.json().catch(() => ({}));
      const listsData: any = await listsRes.json().catch(() => ({}));
      const sendersData: any = await sendersRes.json().catch(() => ({}));

      if (!accRes.ok) {
        return res.json({
          success: true,
          configured: true,
          connected: false,
          activeListId,
          lists: [],
          senders: [],
          defaultSenderEmail,
          defaultSenderName,
          message: accData?.message || `Erreur Brevo HTTP ${accRes.status}`,
        });
      }

      const lists = Array.isArray(listsData?.lists)
        ? listsData.lists.map((l: any) => ({
            id: Number(l.id),
            name: String(l.name || `Liste #${l.id}`),
            totalSubscribers: Number(l.uniqueSubscribers ?? l.totalSubscribers ?? 0),
          }))
        : [];

      const senders = Array.isArray(sendersData?.senders)
        ? sendersData.senders.map((s: any) => ({
            id: Number(s.id),
            name: String(s.name || defaultSenderName),
            email: String(s.email || ""),
            active: Boolean(s.active),
          }))
        : [];

      const activeBrevoSender = senders.find((s: any) => s.active) || senders[0];
      return res.json({
        success: true,
        configured: true,
        connected: true,
        accountEmail: String(accData?.email || ""),
        companyName: String(accData?.companyName || ""),
        activeListId: activeListId || (lists[0]?.id ?? null),
        lists,
        senders,
        defaultSenderEmail: activeBrevoSender?.email || defaultSenderEmail,
        defaultSenderName: activeBrevoSender?.name || defaultSenderName,
      });
    } catch (err: any) {
      return res.json({
        success: true,
        configured: true,
        connected: false,
        activeListId,
        lists: [],
        senders: [],
        defaultSenderEmail,
        defaultSenderName,
        message: err?.message || "Impossible de joindre l'API Brevo.",
      });
    }
  });

  app.get("/api/shop/brevo-events", async (req, res) => {
    const brevoKey = String(process.env.BREVO_API_KEY || "").replace(/^['"]|['"]$/g, "").replace(/^BREVO_API_KEY=/i, "").trim();
    if (!brevoKey) {
      return res.json({ success: true, configured: false, events: [], domains: [] });
    }
    try {
      const headers = {
        "api-key": brevoKey,
        Accept: "application/json",
      };
      const limitRaw = Number(req.query?.limit || 10);
      const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(25, Math.round(limitRaw))) : 10;
      const emailFilter = String(req.query?.email || "").trim().toLowerCase();

      const eventsUrl = new URL("https://api.brevo.com/v3/smtp/statistics/events");
      eventsUrl.searchParams.set("limit", String(limit));
      eventsUrl.searchParams.set("sort", "desc");
      if (emailFilter && emailFilter.includes("@")) {
        eventsUrl.searchParams.set("email", emailFilter);
      }

      const [eventsRes, domainsRes] = await Promise.all([
        fetch(eventsUrl.toString(), { headers }),
        fetch("https://api.brevo.com/v3/senders/domains", { headers }),
      ]);

      const eventsData: any = await eventsRes.json().catch(() => ({}));
      const domainsData: any = await domainsRes.json().catch(() => ({}));

      const events = Array.isArray(eventsData?.events)
        ? eventsData.events.map((ev: any) => ({
            date: String(ev.date || ""),
            email: String(ev.email || ""),
            from: String(ev.from || ""),
            subject: String(ev.subject || ""),
            event: String(ev.event || ""),
            reason: ev.reason ? String(ev.reason) : undefined,
            messageId: String(ev.messageId || ""),
          }))
        : [];

      const domains = Array.isArray(domainsData?.domains)
        ? domainsData.domains.map((d: any) => ({
            domainName: String(d.domain_name || d.domainName || ""),
            authenticated: Boolean(d.authenticated),
            verified: Boolean(d.verified),
          }))
        : [];

      return res.json({
        success: true,
        configured: true,
        events,
        domains,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        events: [],
        domains: [],
        error: err?.message || "Impossible de lire les événements Brevo.",
      });
    }
  });

  app.get("/api/shop/brevo-campaigns-stats", async (_req, res) => {
    const brevoKey = String(process.env.BREVO_API_KEY || "").replace(/^['"]|['"]$/g, "").replace(/^BREVO_API_KEY=/i, "").trim();
    const localCampaigns = loadJsonArrayFile(SHARED_SHOP_NEWSLETTER_CAMPAIGNS_FILE);

    const round1 = (val: number) => Math.round(val * 10) / 10;
    const computeRates = (raw: {
      sent: number;
      delivered: number;
      hardBounces: number;
      softBounces: number;
      unsubscribed: number;
      complaints: number;
      uniqueOpens: number;
      totalOpens: number;
      uniqueClicks: number;
      totalClicks: number;
    }) => {
      const sent = Math.max(0, raw.sent);
      const delivered = Math.max(0, raw.delivered);
      const failed = Math.max(0, raw.hardBounces + raw.softBounces);
      const rateBaseOpen = delivered > 0 ? delivered : sent;
      return {
        sent,
        delivered,
        deliveryRate: sent > 0 ? round1((delivered / sent) * 100) : 0,
        failed,
        hardBounces: raw.hardBounces,
        softBounces: raw.softBounces,
        failureRate: sent > 0 ? round1((failed / sent) * 100) : 0,
        unsubscribed: raw.unsubscribed,
        unsubscribeRate: rateBaseOpen > 0 ? round1((raw.unsubscribed / rateBaseOpen) * 100) : 0,
        complaints: raw.complaints,
        uniqueOpens: raw.uniqueOpens,
        totalOpens: raw.totalOpens,
        openRate: rateBaseOpen > 0 ? round1((raw.uniqueOpens / rateBaseOpen) * 100) : 0,
        uniqueClicks: raw.uniqueClicks,
        totalClicks: raw.totalClicks,
        clickRate: rateBaseOpen > 0 ? round1((raw.uniqueClicks / rateBaseOpen) * 100) : 0,
      };
    };

    if (!brevoKey) {
      const fallbackList = localCampaigns
        .filter((c: any) => c.status === "sent" || c.status === "scheduled" || c.status === "brevo_draft")
        .map((c: any) => ({
          id: String(c.id),
          brevoCampaignId: c.brevoCampaignId ? Number(c.brevoCampaignId) : undefined,
          name: String(c.name || c.subject || "Campagne"),
          subject: String(c.subject || ""),
          status: String(c.status || "sent"),
          source: c.brevoCampaignId ? "brevo_campaign" : "subscribers_batch",
          sentAt: c.sentAt || c.scheduledAt || c.updatedAt || c.createdAt,
          stats: computeRates({
            sent: Number(c.sentCount || 0),
            delivered: Number(c.sentCount || 0),
            hardBounces: 0,
            softBounces: 0,
            unsubscribed: 0,
            complaints: 0,
            uniqueOpens: 0,
            totalOpens: 0,
            uniqueClicks: 0,
            totalClicks: 0,
          }),
        }));
      return res.json({
        success: true,
        configured: false,
        connected: false,
        campaigns: fallbackList,
        summary: {
          totalCampaigns: fallbackList.length,
          sentCampaigns: fallbackList.filter((c: any) => c.status === "sent").length,
          totalSent: 0,
          totalDelivered: 0,
          totalFailed: 0,
          totalUnsubscribed: 0,
          avgDeliveryRate: 0,
          avgFailureRate: 0,
          avgOpenRate: 0,
          avgClickRate: 0,
        },
      });
    }

    try {
      const headers = { "api-key": brevoKey, Accept: "application/json" };
      const listRes = await fetch(
        "https://api.brevo.com/v3/emailCampaigns?limit=50&offset=0&sort=desc&statistics=globalStats",
        { headers }
      );
      const listData: any = await listRes.json().catch(() => ({}));
      if (!listRes.ok) {
        return res.status(400).json({
          success: false,
          connected: false,
          campaigns: [],
          error: listData?.message || `Erreur Brevo HTTP ${listRes.status}`,
        });
      }

      const brevoRawList: any[] = (Array.isArray(listData?.campaigns) ? listData.campaigns : []).filter(
        (camp: any) => String(camp?.name || "").trim() !== "__studio_test_draft__"
      );

      // Enrich sent campaigns missing globalStats in list payload
      const enrichedBrevo = await Promise.all(
        brevoRawList.map(async (camp: any, idx: number) => {
          let gs = camp?.statistics?.globalStats;
          if (!gs && idx < 15 && camp?.id && camp?.status === "sent") {
            try {
              const detailRes = await fetch(`https://api.brevo.com/v3/emailCampaigns/${camp.id}`, {
                headers,
              });
              if (detailRes.ok) {
                const detailData: any = await detailRes.json().catch(() => ({}));
                gs = detailData?.statistics?.globalStats || gs;
              }
            } catch {
              // ignore individual detail failure
            }
          }
          const g = gs || {};
          const sent = Number(g.sent || 0);
          const delivered = Number(g.delivered || 0);
          const hardBounces = Number(g.hardBounces || 0);
          const softBounces = Number(g.softBounces || 0);
          const unsubscribed = Number(g.unsubscriptions || 0);
          const complaints = Number(g.complaints || 0);
          const uniqueOpens = Number(g.uniqueViews ?? g.viewed ?? 0);
          const totalOpens = Number(g.viewed ?? uniqueOpens);
          const uniqueClicks = Number(g.uniqueClicks ?? g.clickers ?? 0);
          const totalClicks = Number(g.clicksCount ?? uniqueClicks);

          const localMatch = localCampaigns.find(
            (lc: any) => Number(lc.brevoCampaignId) === Number(camp.id)
          );
          const rawStatus = String(camp.status || "draft").toLowerCase();
          const normalizedStatus =
            rawStatus === "sent"
              ? "sent"
              : rawStatus === "queued" || rawStatus === "in_process" || rawStatus === "inprocess"
              ? "in_process"
              : rawStatus === "scheduled"
              ? "scheduled"
              : rawStatus === "suspended"
              ? "suspended"
              : rawStatus === "archive"
              ? "archive"
              : "draft";

          return {
            id: `brevo_${camp.id}`,
            brevoCampaignId: Number(camp.id),
            name: String(camp.name || localMatch?.name || `Campagne #${camp.id}`),
            subject: String(camp.subject || localMatch?.subject || ""),
            status: normalizedStatus,
            source: "brevo_campaign" as const,
            sentAt: camp.sentDate || camp.scheduledAt || camp.createdAt || localMatch?.sentAt,
            stats: computeRates({
              sent,
              delivered,
              hardBounces,
              softBounces,
              unsubscribed,
              complaints,
              uniqueOpens,
              totalOpens,
              uniqueClicks,
              totalClicks,
            }),
          };
        })
      );

      // Include local subscribers_batch campaigns that aren't Brevo campaigns
      const brevoIds = new Set(enrichedBrevo.map((c) => Number(c.brevoCampaignId)));
      const localBatchCampaigns = localCampaigns.filter(
        (c: any) =>
          (!c.brevoCampaignId || !brevoIds.has(Number(c.brevoCampaignId))) &&
          (c.status === "sent" || c.status === "scheduled")
      );

      const enrichedBatch = await Promise.all(
        localBatchCampaigns.map(async (c: any, idx: number) => {
          let raw = {
            sent: Number(c.sentCount || 0),
            delivered: Number(c.sentCount || 0),
            hardBounces: 0,
            softBounces: 0,
            unsubscribed: 0,
            complaints: 0,
            uniqueOpens: 0,
            totalOpens: 0,
            uniqueClicks: 0,
            totalClicks: 0,
          };
          if (idx < 10 && c.id) {
            try {
              const repRes = await fetch(
                `https://api.brevo.com/v3/smtp/statistics/aggregatedReport?tag=${encodeURIComponent(
                  `nl_${c.id}`
                )}&days=90`,
                { headers }
              );
              if (repRes.ok) {
                const rep: any = await repRes.json().catch(() => ({}));
                if (Number(rep?.requests || 0) > 0) {
                  raw = {
                    sent: Number(rep.requests || raw.sent),
                    delivered: Number(rep.delivered || 0),
                    hardBounces: Number(rep.hardBounces || 0),
                    softBounces: Number(rep.softBounces || 0),
                    unsubscribed: Number(rep.unsubscribed || 0),
                    complaints: Number(rep.spamReports || 0),
                    uniqueOpens: Number(rep.uniqueOpens || 0),
                    totalOpens: Number(rep.opens || rep.uniqueOpens || 0),
                    uniqueClicks: Number(rep.uniqueClicks || 0),
                    totalClicks: Number(rep.clicks || rep.uniqueClicks || 0),
                  };
                }
              }
            } catch {
              // keep local sentCount fallback
            }
          }
          return {
            id: String(c.id),
            brevoCampaignId: undefined,
            name: String(c.name || c.subject || "Envoi abonnés"),
            subject: String(c.subject || ""),
            status: String(c.status || "sent"),
            source: "subscribers_batch" as const,
            sentAt: c.sentAt || c.updatedAt || c.createdAt,
            stats: computeRates(raw),
          };
        })
      );

      const allCampaigns = [...enrichedBrevo, ...enrichedBatch].sort((a, b) => {
        const ta = a.sentAt ? new Date(a.sentAt).getTime() : 0;
        const tb = b.sentAt ? new Date(b.sentAt).getTime() : 0;
        return tb - ta;
      });

      const sentWithVolume = allCampaigns.filter((c) => c.stats.sent > 0);
      const totalSent = sentWithVolume.reduce((acc, c) => acc + c.stats.sent, 0);
      const totalDelivered = sentWithVolume.reduce((acc, c) => acc + c.stats.delivered, 0);
      const totalFailed = sentWithVolume.reduce((acc, c) => acc + c.stats.failed, 0);
      const totalUnsubscribed = sentWithVolume.reduce((acc, c) => acc + c.stats.unsubscribed, 0);
      const totalUniqueOpens = sentWithVolume.reduce((acc, c) => acc + c.stats.uniqueOpens, 0);
      const totalUniqueClicks = sentWithVolume.reduce((acc, c) => acc + c.stats.uniqueClicks, 0);
      const rateDenom = totalDelivered > 0 ? totalDelivered : totalSent;

      return res.json({
        success: true,
        configured: true,
        connected: true,
        campaigns: allCampaigns,
        summary: {
          totalCampaigns: allCampaigns.length,
          sentCampaigns: allCampaigns.filter((c) => c.status === "sent").length,
          totalSent,
          totalDelivered,
          totalFailed,
          totalUnsubscribed,
          avgDeliveryRate: totalSent > 0 ? round1((totalDelivered / totalSent) * 100) : 0,
          avgFailureRate: totalSent > 0 ? round1((totalFailed / totalSent) * 100) : 0,
          avgOpenRate: rateDenom > 0 ? round1((totalUniqueOpens / rateDenom) * 100) : 0,
          avgClickRate: rateDenom > 0 ? round1((totalUniqueClicks / rateDenom) * 100) : 0,
        },
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        connected: false,
        campaigns: [],
        error: err?.message || "Impossible de récupérer les statistiques de campagnes Brevo.",
      });
    }
  });

  app.get("/api/shop/brevo-campaign-recipients", async (req, res) => {
    const brevoKey = String(process.env.BREVO_API_KEY || "").replace(/^['"]|['"]$/g, "").replace(/^BREVO_API_KEY=/i, "").trim();
    if (!brevoKey) {
      return res.status(400).json({
        success: false,
        error: "Clé BREVO_API_KEY manquante côté serveur.",
      });
    }

    const source = String(req.query?.source || "brevo_campaign").trim();
    const campaignIdRaw = String(req.query?.campaignId || "").trim();
    const brevoCampaignIdRaw = Number(
      req.query?.brevoCampaignId ||
        (campaignIdRaw.startsWith("brevo_") ? campaignIdRaw.slice(6) : campaignIdRaw)
    );

    const headers = {
      "api-key": brevoKey,
      Accept: "application/json",
      "Content-Type": "application/json",
    };

    const parseBrevoCsv = (csvText: string): Array<{ upper: Record<string, string>; urlCols: Array<{ url: string; val: string }> }> => {
      const cleaned = String(csvText || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
      const lines = cleaned.split("\n").filter((l) => l.trim().length > 0);
      if (lines.length === 0) return [];
      const firstLine = lines[0];
      const semiCount = (firstLine.match(/;/g) || []).length;
      const commaCount = (firstLine.match(/,/g) || []).length;
      const tabCount = (firstLine.match(/\t/g) || []).length;
      const delimiter = semiCount >= commaCount && semiCount >= tabCount && semiCount > 0 ? ";" : tabCount > commaCount ? "\t" : ",";

      const splitRow = (line: string): string[] => {
        const cells: string[] = [];
        let cur = "";
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
              cur += '"';
              i++;
            } else {
              inQuotes = !inQuotes;
            }
          } else if (ch === delimiter && !inQuotes) {
            cells.push(cur.trim());
            cur = "";
          } else {
            cur += ch;
          }
        }
        cells.push(cur.trim());
        return cells;
      };

      const rawHeaders = splitRow(lines[0]).map((h) => h.replace(/^"|"$/g, "").trim());
      const upperHeaders = rawHeaders.map((h) => h.toUpperCase());
      const rows: Array<{ upper: Record<string, string>; urlCols: Array<{ url: string; val: string }> }> = [];
      for (let r = 1; r < lines.length; r++) {
        const vals = splitRow(lines[r]);
        const upper: Record<string, string> = {};
        const urlCols: Array<{ url: string; val: string }> = [];
        upperHeaders.forEach((h, idx) => {
          const val = String(vals[idx] ?? "").trim();
          upper[h] = val;
          if (/^https?:\/\//i.test(rawHeaders[idx] || "") && val && val !== "0") {
            urlCols.push({ url: rawHeaders[idx], val });
          }
        });
        if (!upper.EMAIL && !upper.EMAIL_ID) {
          const anyEmail = vals.find((v) => v.includes("@") && v.includes("."));
          if (anyEmail) upper.EMAIL = anyEmail.trim();
        }
        rows.push({ upper, urlCols });
      }
      return rows;
    };

    const pickField = (row: Record<string, string>, keys: string[]): string => {
      for (const k of keys) {
        if (row[k]) return row[k];
      }
      return "";
    };

    const buildName = (row: Record<string, string>): string | undefined => {
      const full = pickField(row, ["NAME", "NOM_COMPLET", "FULLNAME"]);
      if (full) return full;
      const first = pickField(row, ["FIRSTNAME", "PRENOM", "FIRST_NAME"]);
      const last = pickField(row, ["LASTNAME", "NOM", "LAST_NAME"]);
      const combined = [first, last].filter(Boolean).join(" ").trim();
      return combined || undefined;
    };

    try {
      // Branch 1: Local subscribers_batch send tagged `nl_${campaignId}`
      if (source === "subscribers_batch" || !Number.isFinite(brevoCampaignIdRaw) || brevoCampaignIdRaw <= 0) {
        const tagId = campaignIdRaw.startsWith("nl_") ? campaignIdRaw : `nl_${campaignIdRaw}`;
        const eventsUrl = new URL("https://api.brevo.com/v3/smtp/statistics/events");
        eventsUrl.searchParams.set("tag", tagId);
        eventsUrl.searchParams.set("limit", "1000");
        eventsUrl.searchParams.set("days", "90");
        eventsUrl.searchParams.set("sort", "desc");

        const evRes = await fetch(eventsUrl.toString(), { headers });
        const evData: any = await evRes.json().catch(() => ({}));
        if (!evRes.ok) {
          return res.status(400).json({
            success: false,
            error: evData?.message || `Erreur Brevo HTTP ${evRes.status}`,
          });
        }

        const rawEvents: any[] = Array.isArray(evData?.events) ? evData.events : [];
        const errorsMap = new Map<string, { email: string; type: string; reason?: string; date?: string }>();
        const openedMap = new Map<string, { email: string; count: number; date?: string }>();
        const clickedMap = new Map<string, { email: string; link?: string; count: number; date?: string }>();
        const unsubMap = new Map<string, { email: string; date?: string }>();
        const linksAgg = new Map<string, { url: string; totalClicks: number; emails: Set<string> }>();

        for (const ev of rawEvents) {
          const email = String(ev?.email || "").trim().toLowerCase();
          if (!email) continue;
          const kind = String(ev?.event || "").toLowerCase();
          const date = ev?.date ? String(ev.date) : undefined;
          const reason = ev?.reason ? String(ev.reason) : undefined;
          const link = ev?.link ? String(ev.link) : undefined;

          if (
            kind === "hardbounces" ||
            kind === "hardbounce" ||
            kind === "softbounces" ||
            kind === "softbounce" ||
            kind === "blocked" ||
            kind === "invalid" ||
            kind === "error" ||
            kind === "spam" ||
            kind === "complaint" ||
            kind === "complaints" ||
            kind === "deferred"
          ) {
            const label =
              kind.includes("hard")
                ? "Rebond permanent"
                : kind.includes("soft")
                ? "Rebond temporaire"
                : kind === "blocked"
                ? "Bloqué"
                : kind === "invalid"
                ? "Adresse invalide"
                : kind.includes("spam") || kind.includes("complaint")
                ? "Plainte spam"
                : kind === "deferred"
                ? "Différé"
                : "Erreur d’envoi";
            const k = `${email}__${label}`;
            if (!errorsMap.has(k)) {
              errorsMap.set(k, { email, type: label, reason, date });
            }
          } else if (kind === "opened" || kind === "uniqueopened" || kind === "unique_opened") {
            const prev = openedMap.get(email);
            if (prev) {
              prev.count += 1;
              if (!prev.date && date) prev.date = date;
            } else {
              openedMap.set(email, { email, count: 1, date });
            }
          } else if (kind === "clicks" || kind === "click" || kind === "clicked" || kind === "uniqueclicked") {
            const k = `${email}__${link || ""}`;
            const prev = clickedMap.get(k);
            if (prev) {
              prev.count += 1;
              if (!prev.date && date) prev.date = date;
            } else {
              clickedMap.set(k, { email, link, count: 1, date });
            }
            if (link) {
              const lPrev = linksAgg.get(link) || { url: link, totalClicks: 0, emails: new Set<string>() };
              lPrev.totalClicks += 1;
              lPrev.emails.add(email);
              linksAgg.set(link, lPrev);
            }
          } else if (kind === "unsubscribed" || kind === "unsubscription") {
            if (!unsubMap.has(email)) {
              unsubMap.set(email, { email, date });
            }
          }
        }

        return res.json({
          success: true,
          source: "subscribers_batch",
          errors: Array.from(errorsMap.values()),
          opened: Array.from(openedMap.values()),
          clicked: Array.from(clickedMap.values()),
          unsubscribed: Array.from(unsubMap.values()),
          links: Array.from(linksAgg.values()).map((l) => ({
            url: l.url,
            uniqueClicks: l.emails.size,
            totalClicks: l.totalClicks,
          })),
          warnings: [],
        });
      }

      // Branch 2: Brevo Email Campaign (`brevoCampaignId`)
      const forceRefresh = String(req.query?.force || "") === "1";
      const campRes = await fetch(
        `https://api.brevo.com/v3/emailCampaigns/${brevoCampaignIdRaw}?excludeHtmlContent=true`,
        { headers }
      );
      const campData: any = await campRes.json().catch(() => ({}));
      if (!campRes.ok) {
        return res.status(400).json({
          success: false,
          error: campData?.message || `Erreur Brevo HTTP ${campRes.status}`,
        });
      }

      const rawGs = campData?.statistics?.globalStats || {};
      const campStatsArr: any[] = Array.isArray(campData?.statistics?.campaignStats)
        ? campData.statistics.campaignStats
        : [];
      const sumStat = (key: string) =>
        Math.max(
          Number(rawGs[key] || 0),
          campStatsArr.reduce((acc, item) => acc + Number(item?.[key] || 0), 0)
        );
      const gs = {
        sent: sumStat("sent"),
        delivered: sumStat("delivered"),
        hardBounces: sumStat("hardBounces"),
        softBounces: sumStat("softBounces"),
        uniqueViews: sumStat("uniqueViews"),
        viewed: sumStat("viewed"),
        uniqueClicks: Math.max(sumStat("uniqueClicks"), sumStat("clickers")),
        unsubscriptions: sumStat("unsubscriptions"),
        complaints: sumStat("complaints"),
      };
      const linksStatsObj = campData?.statistics?.linksStats || {};
      const links = Object.entries(linksStatsObj)
        .map(([url, info]: [string, any]) => ({
          url: String(url),
          uniqueClicks: Number(info?.uniqueClickCount ?? info?.uniqueClicks ?? info?.clickers ?? 0),
          totalClicks: Number(info?.clickCount ?? info?.clicks ?? info?.totalClicks ?? 0),
        }))
        .sort((a, b) => b.totalClicks - a.totalClicks);

      const warnings: string[] = [];
      const errors: Array<{ email: string; name?: string; type: string; reason?: string; date?: string }> = [];
      const opened: Array<{ email: string; name?: string; count?: number; date?: string }> = [];
      const clicked: Array<{ email: string; name?: string; link?: string; count?: number; date?: string }> = [];
      const unsubscribed: Array<{ email: string; name?: string; date?: string }> = [];

      const seenErr = new Set<string>();
      const seenOpen = new Set<string>();
      const seenClick = new Set<string>();
      const seenUnsub = new Set<string>();

      const ingestCsvRows = (
        rows: Array<{ upper: Record<string, string>; urlCols: Array<{ url: string; val: string }> }>
      ) => {
        for (const { upper: row, urlCols } of rows) {
          const email = pickField(row, ["EMAIL_ID", "EMAIL", "E-MAIL", "MAIL", "RECIPIENT"]).toLowerCase();
          if (!email) continue;
          const name = buildName(row);

          const hbDate = pickField(row, ["HARD_BOUNCE_DATE"]);
          const hbReason = pickField(row, ["HARD_BOUNCE_REASON"]);
          if (hbDate || hbReason) {
            const k = `${email}__Rebond permanent`;
            if (!seenErr.has(k)) {
              seenErr.add(k);
              errors.push({
                email,
                name,
                type: "Rebond permanent",
                reason: hbReason || undefined,
                date: hbDate || undefined,
              });
            }
          }

          const sbDate = pickField(row, ["SOFT_BOUNCE_DATE"]);
          const sbReason = pickField(row, ["SOFT_BOUNCE_REASON"]);
          if (sbDate || sbReason) {
            const k = `${email}__Rebond temporaire`;
            if (!seenErr.has(k)) {
              seenErr.add(k);
              errors.push({
                email,
                name,
                type: "Rebond temporaire",
                reason: sbReason || undefined,
                date: sbDate || undefined,
              });
            }
          }

          const complaintDate = pickField(row, ["COMPLAINT_DATE"]);
          if (complaintDate) {
            const k = `${email}__Plainte spam`;
            if (!seenErr.has(k)) {
              seenErr.add(k);
              errors.push({
                email,
                name,
                type: "Plainte spam",
                reason: "Signalé comme spam par le destinataire",
                date: complaintDate,
              });
            }
          }

          const openDate = pickField(row, ["OPEN_DATE"]);
          const rawOpens = Number(pickField(row, ["TOTAL OPENS", "OPENS", "OPEN_COUNT"]) || 0);
          const mppOpens = Number(pickField(row, ["TOTAL APPLE MPP OPENS"]) || 0);
          const totalOpens = rawOpens > 0 ? rawOpens : mppOpens;
          if (openDate || totalOpens > 0) {
            if (!seenOpen.has(email)) {
              seenOpen.add(email);
              opened.push({
                email,
                name,
                count: totalOpens > 0 ? totalOpens : undefined,
                date: openDate || undefined,
              });
            }
          }

          const clickedCount = Number(
            pickField(row, ["CLICKED_LINKS_COUNT", "CLICKS", "CLICK_COUNT"]) || 0
          );
          if (urlCols.length > 0) {
            for (const u of urlCols) {
              const k = `${email}__${u.url}`;
              if (!seenClick.has(k)) {
                seenClick.add(k);
                const numericCount = /^\d+$/.test(u.val) ? Number(u.val) : undefined;
                const clickDate = !numericCount ? u.val : openDate || pickField(row, ["SEND_DATE"]) || undefined;
                clicked.push({
                  email,
                  name,
                  link: u.url,
                  count: numericCount && numericCount > 0 ? numericCount : undefined,
                  date: clickDate,
                });
              }
            }
          } else if (clickedCount > 0) {
            const fallbackLink = pickField(row, ["LINK", "URL", "CLICKED_URL"]) || undefined;
            const k = `${email}__${fallbackLink || ""}`;
            if (!seenClick.has(k)) {
              seenClick.add(k);
              const clickDate = pickField(row, ["CLICK_DATE", "OPEN_DATE", "SEND_DATE"]) || undefined;
              clicked.push({
                email,
                name,
                link: fallbackLink,
                count: clickedCount,
                date: clickDate,
              });
            }
          }

          const unsubDate = pickField(row, ["UNSUBSCRIBE_DATE"]);
          if (unsubDate) {
            if (!seenUnsub.has(email)) {
              seenUnsub.add(email);
              unsubscribed.push({ email, name, date: unsubDate });
            }
          }
        }
      };

      const runSingleAllExport = async (): Promise<{
        ok: boolean;
        throttled: boolean;
        rows: Array<{ upper: Record<string, string>; urlCols: Array<{ url: string; val: string }> }>;
      }> => {
        const expRes = await fetch(
          `https://api.brevo.com/v3/emailCampaigns/${brevoCampaignIdRaw}/exportRecipients`,
          {
            method: "POST",
            headers,
            body: JSON.stringify({ recipientsType: "all" }),
          }
        );
        const expRawText = await expRes.text().catch(() => "");
        let expData: any = {};
        try {
          expData = expRawText ? JSON.parse(expRawText) : {};
        } catch {
          expData = {};
        }
        if (!expRes.ok) {
          const msg = String(expData?.message || expRawText || `HTTP ${expRes.status}`);
          if (!msg.toLowerCase().includes("no data") && !msg.toLowerCase().includes("empty")) {
            warnings.push(`Export Brevo : ${msg}`);
          }
          return { ok: false, throttled: false, rows: [] };
        }
        const processId = expData?.processId;
        if (!processId) {
          if (expRawText && (expRawText.includes("Email_ID") || expRawText.includes(";"))) {
            return { ok: true, throttled: false, rows: parseBrevoCsv(expRawText) };
          }
          // Brevo returns HTTP 200 `{}` when exportRecipients quota is temporarily throttled
          return { ok: false, throttled: true, rows: [] };
        }

        const delays = [400, 600, 800, 1000, 1100, 1300, 1500];
        for (const ms of delays) {
          await new Promise((resolve) => setTimeout(resolve, ms));
          const pRes = await fetch(`https://api.brevo.com/v3/processes/${processId}`, { headers });
          const pData: any = await pRes.json().catch(() => ({}));
          if (pRes.ok && pData?.status === "completed") {
            if (!pData?.export_url) {
              return { ok: true, throttled: false, rows: [] };
            }
            const csvRes = await fetch(String(pData.export_url));
            if (csvRes.ok) {
              const csvText = await csvRes.text();
              return { ok: true, throttled: false, rows: parseBrevoCsv(csvText) };
            }
            return { ok: false, throttled: false, rows: [] };
          }
          if (pRes.ok && (pData?.status === "failed" || pData?.status === "error")) {
            return { ok: false, throttled: false, rows: [] };
          }
        }
        warnings.push("L’export Brevo est encore en cours de préparation (clique sur Rafraîchir dans quelques secondes).");
        return { ok: false, throttled: false, rows: [] };
      };

      const loadExistingProcessCsvs = async (): Promise<number> => {
        try {
          const prRes = await fetch("https://api.brevo.com/v3/processes?limit=50&offset=0&sort=desc", {
            headers,
          });
          if (!prRes.ok) return 0;
          const prData: any = await prRes.json().catch(() => ({}));
          const procs: any[] = Array.isArray(prData?.processes) ? prData.processes : [];
          const encodedMarker = `campaign-%5B${brevoCampaignIdRaw}%5D`;
          const plainMarker = `campaign-[${brevoCampaignIdRaw}]`;
          const matching = procs
            .filter(
              (p) =>
                p?.status === "completed" &&
                String(p?.name || "").toUpperCase() === "CAMPAIGN_USER_DETAILS" &&
                typeof p?.export_url === "string" &&
                (p.export_url.includes(encodedMarker) || p.export_url.includes(plainMarker))
            )
            .slice(0, 6);

          if (matching.length === 0) return 0;
          const csvTexts = await Promise.all(
            matching.map(async (p) => {
              try {
                const r = await fetch(String(p.export_url));
                return r.ok ? await r.text() : "";
              } catch {
                return "";
              }
            })
          );
          let loadedFiles = 0;
          for (const txt of csvTexts) {
            if (txt) {
              loadedFiles += 1;
              ingestCsvRows(parseBrevoCsv(txt));
            }
          }
          return loadedFiles;
        } catch {
          return 0;
        }
      };

      let freshExportRan = false;
      let wasThrottled = false;

      if (forceRefresh) {
        const fresh = await runSingleAllExport();
        freshExportRan = fresh.ok;
        wasThrottled = fresh.throttled;
        if (fresh.rows.length > 0) {
          ingestCsvRows(fresh.rows);
        }
      }

      // Reuse recent completed Brevo exports for this campaign (fast & immune to exportRecipients throttling)
      if (!freshExportRan) {
        const existingFiles = await loadExistingProcessCsvs();
        const expectedBounces = gs.hardBounces + gs.softBounces;
        const missingData =
          existingFiles === 0 ||
          errors.length < expectedBounces ||
          opened.length < gs.uniqueViews ||
          clicked.length < gs.uniqueClicks ||
          unsubscribed.length < gs.unsubscriptions;

        if (!forceRefresh && missingData) {
          const fresh = await runSingleAllExport();
          wasThrottled = fresh.throttled;
          if (fresh.rows.length > 0) {
            ingestCsvRows(fresh.rows);
          }
        }
      }

      const expectedTotalEvents =
        gs.hardBounces + gs.softBounces + gs.complaints + gs.uniqueViews + gs.uniqueClicks + gs.unsubscriptions;
      const recoveredTotalEvents =
        errors.length + opened.length + clicked.length + unsubscribed.length;

      if (wasThrottled) {
        if (recoveredTotalEvents > 0 && forceRefresh) {
          warnings.push(
            "Brevo limite temporairement les nouveaux exports CSV : affichage du dernier relevé Brevo disponible."
          );
        } else if (recoveredTotalEvents === 0 && expectedTotalEvents > 0) {
          warnings.push(
            "Brevo limite temporairement les exports CSV nominatifs sur ce compte. Réessaie un peu plus tard ou consulte le rapport dans Brevo."
          );
        }
      }

      return res.json({
        success: true,
        source: "brevo_campaign",
        brevoCampaignId: brevoCampaignIdRaw,
        errors,
        opened,
        clicked,
        unsubscribed,
        links,
        warnings,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Impossible de récupérer le détail des destinataires Brevo.",
      });
    }
  });

  app.post("/api/shop/newsletter-sync", async (req, res) => {
    try {
      const email = String(req.body?.email || "").trim().toLowerCase();
      const firstName = String(req.body?.firstName || "").trim();
      const unsubscribed = Boolean(req.body?.unsubscribed);
      if (!email || !email.includes("@")) {
        return res.status(400).json({ success: false, error: "Adresse e-mail invalide." });
      }
      const brevoKey = String(process.env.BREVO_API_KEY || "").replace(/^['"]|['"]$/g, "").replace(/^BREVO_API_KEY=/i, "").trim();
      const bodyListId = req.body?.listId ? Number(req.body.listId) : NaN;
      const listIdRaw = (process.env.BREVO_LIST_ID || "").trim();
      if (!brevoKey) {
        return res.json({ success: true, synced: false, provider: "local_only" });
      }
      const envListId = listIdRaw ? parseInt(listIdRaw, 10) : NaN;
      const listId = Number.isFinite(bodyListId) && bodyListId > 0 ? bodyListId : envListId;
      const body: Record<string, any> = {
        email,
        emailBlacklisted: unsubscribed,
        updateEnabled: true,
        attributes: firstName ? { PRENOM: firstName, FIRSTNAME: firstName } : undefined,
      };
      if (!unsubscribed && Number.isFinite(listId) && listId > 0) {
        body.listIds = [listId];
      }
      const brRes = await fetch("https://api.brevo.com/v3/contacts", {
        method: "POST",
        headers: {
          "api-key": brevoKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
      });
      if (!brRes.ok) {
        const errBody: any = await brRes.json().catch(() => ({}));
        return res.json({
          success: true,
          synced: false,
          provider: "brevo",
          warning: errBody?.message || `HTTP ${brRes.status}`,
        });
      }
      res.json({ success: true, synced: true, provider: "brevo" });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/shop/brevo-newsletter/send", async (req, res) => {
    try {
      const brevoKey = String(process.env.BREVO_API_KEY || "").replace(/^['"]|['"]$/g, "").replace(/^BREVO_API_KEY=/i, "").trim();
      if (!brevoKey) {
        return res.status(400).json({
          success: false,
          error:
            "Clé BREVO_API_KEY manquante côté serveur. Ajoute BREVO_API_KEY dans les secrets serveur puis actualise le statut Brevo.",
        });
      }

      const mode = String(req.body?.mode || "test") as
        | "test"
        | "brevo_campaign"
        | "subscribers_batch";
      const subject = String(req.body?.subject || "").trim();
      const htmlContentRaw = String(req.body?.htmlContent || "").trim();
      const textContent = String(req.body?.textContent || "").trim();
      const previewText = String(req.body?.previewText || "").trim();
      const campaignName = String(
        req.body?.campaignName || subject || `Newsletter ${new Date().toLocaleDateString("fr-FR")}`
      ).trim();

      if (!subject || !htmlContentRaw) {
        return res.status(400).json({
          success: false,
          error: "L'objet et le contenu visuel de la newsletter sont requis.",
        });
      }

      const defaultSenderEmail = (
        process.env.MAIL_FROM_EMAIL ||
        process.env.SMTP_USER ||
        "contact@stickyandkawaii.eu"
      ).trim();
      const defaultSenderName = (process.env.MAIL_FROM_NAME || "Sticky & Kawaii").trim();
      const requestedSenderEmail = String(req.body?.senderEmail || defaultSenderEmail).trim();
      const requestedSenderName = String(req.body?.senderName || defaultSenderName).trim();

      if (!requestedSenderEmail || !requestedSenderEmail.includes("@")) {
        return res.status(400).json({
          success: false,
          error: "Adresse e-mail d'expéditeur invalide.",
        });
      }

      const senderCheck = await resolveValidBrevoSender(
        brevoKey,
        requestedSenderEmail,
        requestedSenderName,
        true
      );
      if (senderCheck.invalidSenderError) {
        return res.status(400).json({
          success: false,
          error: senderCheck.invalidSenderError,
        });
      }
      const senderEmail = senderCheck.email;
      const senderName = String(req.body?.senderName || senderCheck.name || defaultSenderName).trim();
      const rawReplyTo = String(req.body?.replyTo || "").trim();
      const replyToEmail =
        rawReplyTo && (!senderCheck.adjustedFrom || rawReplyTo.toLowerCase() !== senderCheck.adjustedFrom.toLowerCase())
          ? rawReplyTo
          : senderEmail;

      const saveCampaignRecord = (patch: Record<string, any>) => {
        const campaignId = String(req.body?.campaignId || `nl_${Date.now()}`);
        const list = loadJsonArrayFile(SHARED_SHOP_NEWSLETTER_CAMPAIGNS_FILE);
        const idx = list.findIndex((c: any) => c.id === campaignId);
        const baseRecord = idx >= 0 ? list[idx] : { id: campaignId, createdAt: Date.now() };
        const nextRecord = {
          ...baseRecord,
          name: campaignName,
          subject,
          senderName,
          senderEmail,
          ...patch,
          updatedAt: Date.now(),
        };
        if (idx >= 0) list[idx] = nextRecord;
        else list.unshift(nextRecord);
        saveJsonArrayFile(SHARED_SHOP_NEWSLETTER_CAMPAIGNS_FILE, list);
        return nextRecord;
      };

      // Include clean plain-text fallback so Gmail/Outlook receive valid multipart/alternative emails
      const htmlToPlainText = (rawHtml: string) =>
        rawHtml
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<(br|\/p|\/div|\/h[1-6]|\/tr|\/li)[^>]*>/gi, "\n")
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;/gi, " ")
          .replace(/&amp;/gi, "&")
          .replace(/&lt;/gi, "<")
          .replace(/&gt;/gi, ">")
          .replace(/&quot;/gi, '"')
          .replace(/&#39;/gi, "'")
          .replace(/[ \t]{2,}/g, " ")
          .replace(/\n{3,}/g, "\n\n")
          .trim();

      // Ensure transparent PNG logos render in sent emails even before the user republishes to stickyandkawaii.eu
      const LOGO_ASSET_FALLBACKS: Array<{
        transparentUrl: string;
        localFile: string;
        liveJpgFallback: string;
      }> = [
        {
          transparentUrl: "https://stickyandkawaii.eu/assets/images/sticky_kawaii_noel_logo_transparent.png",
          localFile: path.join(process.cwd(), "public/assets/images/sticky_kawaii_noel_logo_transparent.png"),
          liveJpgFallback: "https://stickyandkawaii.eu/assets/sticky-kawaii-logo.jpg",
        },
        {
          transparentUrl: "https://stickyandkawaii.eu/assets/images/sticky_kawaii_winter_logo_transparent.png",
          localFile: path.join(process.cwd(), "public/assets/images/sticky_kawaii_winter_logo_transparent.png"),
          liveJpgFallback: "https://stickyandkawaii.eu/assets/images/sticky_kawaii_winter_logo_1796897240927.jpg",
        },
        {
          transparentUrl: "https://stickyandkawaii.eu/assets/images/sticky_kawaii_violet_logo_transparent.png",
          localFile: path.join(process.cwd(), "public/assets/images/sticky_kawaii_violet_logo_transparent.png"),
          liveJpgFallback: "https://stickyandkawaii.eu/assets/images/sticky_kawaii_violet_logo_1796897242096.jpg",
        },
      ];

      const resolveLiveLogoUrlsInHtml = async (
        rawHtml: string,
        allowDataUriForCampaign: boolean
      ): Promise<{ html: string; usedJpgFallback: boolean }> => {
        let out = rawHtml;
        let usedJpgFallback = false;
        for (const item of LOGO_ASSET_FALLBACKS) {
          if (!out.includes(item.transparentUrl)) continue;
          let isLive = false;
          try {
            const ctrl = new AbortController();
            const t = setTimeout(() => ctrl.abort(), 2000);
            const headRes = await fetch(item.transparentUrl, { method: "HEAD", signal: ctrl.signal });
            clearTimeout(t);
            const contentType = String(headRes.headers.get("content-type") || "").toLowerCase();
            // stickyandkawaii.eu is an SPA and returns HTTP 200 text/html for unpublished asset paths
            isLive = headRes.ok && contentType.startsWith("image/");
          } catch {
            isLive = false;
          }
          if (isLive) continue;
          if (allowDataUriForCampaign && fs.existsSync(item.localFile)) {
            try {
              const b64 = fs.readFileSync(item.localFile).toString("base64");
              out = out.split(item.transparentUrl).join(`data:image/png;base64,${b64}`);
              continue;
            } catch {
              // fall back to live jpg below
            }
          }
          out = out.split(item.transparentUrl).join(item.liveJpgFallback);
          usedJpgFallback = true;
        }
        return { html: out, usedJpgFallback };
      };

      // MODE 1: TEST EMAIL TO A SINGLE ADDRESS
      if (mode === "test") {
        const testEmail = String(req.body?.testEmail || "").trim().toLowerCase();
        if (!testEmail || !testEmail.includes("@")) {
          return res.status(400).json({
            success: false,
            error: "Renseigne une adresse e-mail de test valide.",
          });
        }
        const testSubject =
          subject.startsWith("[TEST]") || subject.startsWith("[Test]") ? subject : `[Test] ${subject}`;

        // Prefer Brevo's native Campaign sendTest + inlineImageActivation so transparent PNGs
        // are embedded/hosted directly by Brevo (bypasses domain Cloudflare/proxy restrictions).
        try {
          const resolvedInline = await resolveLiveLogoUrlsInHtml(htmlContentRaw, true);
          let inlineCampaignHtml = resolvedInline.html
            .replace(/\{prenom\}/gi, "Karine")
            .replace(/\{\{\s*mirror\s*\}\}/gi, "https://stickyandkawaii.eu");
          if (!/\{\{\s*unsubscribe\s*\}\}/i.test(inlineCampaignHtml)) {
            inlineCampaignHtml = inlineCampaignHtml.replace(
              /<\/body>/i,
              `<p style="text-align:center;font-size:11px;color:#78716C;margin:12px 0 24px 0;"><a href="{{ unsubscribe }}" style="color:#78716C;text-decoration:underline;">Se désinscrire</a></p></body>`
            );
          }

          const brHeaders = {
            "api-key": brevoKey,
            "Content-Type": "application/json",
            Accept: "application/json",
          };
          const envListId = process.env.BREVO_LIST_ID ? parseInt(process.env.BREVO_LIST_ID, 10) : NaN;
          const bodyListIds: number[] = Array.isArray(req.body?.listIds)
            ? req.body.listIds.map((v: any) => Number(v)).filter((n: number) => Number.isFinite(n) && n > 0)
            : Number.isFinite(envListId) && envListId > 0
            ? [envListId]
            : [];

          let testCampaignId: number | null = null;
          const draftsRes = await fetch(
            "https://api.brevo.com/v3/emailCampaigns?status=draft&limit=50&offset=0",
            { headers: { "api-key": brevoKey, Accept: "application/json" } }
          );
          if (draftsRes.ok) {
            const draftsData: any = await draftsRes.json().catch(() => ({}));
            const existingDraft = (Array.isArray(draftsData?.campaigns) ? draftsData.campaigns : []).find(
              (c: any) => String(c?.name || "").trim() === "__studio_test_draft__"
            );
            if (existingDraft?.id) testCampaignId = Number(existingDraft.id);
          }

          const draftPayload: Record<string, any> = {
            name: "__studio_test_draft__",
            subject: testSubject,
            previewText: previewText || undefined,
            sender: { name: senderName, email: senderEmail },
            replyTo: replyToEmail,
            type: "classic",
            htmlContent: inlineCampaignHtml,
            inlineImageActivation: true,
            mirrorActive: true,
          };
          if (bodyListIds.length > 0) {
            draftPayload.recipients = { listIds: bodyListIds };
          }

          if (testCampaignId) {
            const putRes = await fetch(`https://api.brevo.com/v3/emailCampaigns/${testCampaignId}`, {
              method: "PUT",
              headers: brHeaders,
              body: JSON.stringify(draftPayload),
            });
            if (!putRes.ok) {
              testCampaignId = null;
            }
          }
          if (!testCampaignId) {
            const postRes = await fetch("https://api.brevo.com/v3/emailCampaigns", {
              method: "POST",
              headers: brHeaders,
              body: JSON.stringify(draftPayload),
            });
            const postData: any = await postRes.json().catch(() => ({}));
            if (postRes.ok && postData?.id) {
              testCampaignId = Number(postData.id);
            }
          }

          if (testCampaignId) {
            const sendTestRes = await fetch(
              `https://api.brevo.com/v3/emailCampaigns/${testCampaignId}/sendTest`,
              {
                method: "POST",
                headers: brHeaders,
                body: JSON.stringify({ emailTo: [testEmail] }),
              }
            );
            if (sendTestRes.ok) {
              return res.json({
                success: true,
                mode: "test",
                messageId: `campaign_test_${testCampaignId}_${Date.now()}`,
                sentTo: testEmail,
                senderEmail,
                adjustedSenderFrom: senderCheck.adjustedFrom,
                deliveryStatus: "delivered",
                usedLogoFallback: false,
                inlineEmbedded: true,
                provider: "brevo",
              });
            }
            const sendTestErr: any = await sendTestRes.json().catch(() => ({}));
            console.warn("Brevo campaign sendTest fallback to /smtp/email:", sendTestRes.status, sendTestErr);
          }
        } catch (campTestErr: any) {
          console.warn("Brevo campaign sendTest exception, falling back to /smtp/email:", campTestErr?.message || campTestErr);
        }

        // Fallback: transactional /v3/smtp/email
        const resolvedLogo = await resolveLiveLogoUrlsInHtml(htmlContentRaw, false);
        const personalizedHtml = resolvedLogo.html
          .replace(/\{prenom\}/gi, "Karine")
          .replace(/\{\{\s*unsubscribe\s*\}\}/gi, "https://stickyandkawaii.eu/mon-compte")
          .replace(/\{\{\s*mirror\s*\}\}/gi, "https://stickyandkawaii.eu");
        const plainText = textContent || htmlToPlainText(personalizedHtml);
        const payload: Record<string, any> = {
          sender: { name: senderName, email: senderEmail },
          to: [{ email: testEmail }],
          replyTo: { email: replyToEmail },
          subject: subject.startsWith("[TEST]") || subject.startsWith("[Test]") ? subject : `[Test] ${subject}`,
          htmlContent: personalizedHtml,
          textContent: plainText || undefined,
          tags: ["newsletter-test"],
        };
        const brRes = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "api-key": brevoKey,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
        });
        const brData: any = await brRes.json().catch(() => ({}));
        if (!brRes.ok) {
          return res.status(400).json({
            success: false,
            error:
              brData?.message ||
              `Brevo a refusé l'envoi test (HTTP ${brRes.status}). Vérifie que l'expéditeur "${senderEmail}" est validé dans Brevo.`,
          });
        }

        // Wait briefly and check Brevo's real SMTP pipeline event (catches async sender/domain rejections)
        const sentMessageId = String(brData?.messageId || "").trim();
        let deliveryStatus = "requests";
        try {
          await new Promise((r) => setTimeout(r, 1400));
          const evUrl = new URL("https://api.brevo.com/v3/smtp/statistics/events");
          evUrl.searchParams.set("email", testEmail);
          evUrl.searchParams.set("limit", "10");
          evUrl.searchParams.set("sort", "desc");
          const evRes = await fetch(evUrl.toString(), {
            headers: { "api-key": brevoKey, Accept: "application/json" },
          });
          if (evRes.ok) {
            const evData: any = await evRes.json().catch(() => ({}));
            const matching = (Array.isArray(evData?.events) ? evData.events : []).filter(
              (ev: any) => !sentMessageId || String(ev.messageId || "") === sentMessageId
            );
            const failureEv = matching.find((ev: any) =>
              ["error", "blocked", "hardBounce", "softBounce", "invalid"].includes(String(ev.event || ""))
            );
            if (failureEv) {
              return res.status(400).json({
                success: false,
                messageId: sentMessageId,
                senderEmail,
                error: `Brevo a rejeté l'envoi (${failureEv.event}) : ${failureEv.reason || "expéditeur refusé"}`,
              });
            }
            if (matching.some((ev: any) => ev.event === "delivered")) {
              deliveryStatus = "delivered";
            }
          }
        } catch {
          // Non-fatal check
        }

        return res.json({
          success: true,
          mode: "test",
          messageId: sentMessageId,
          sentTo: testEmail,
          senderEmail,
          adjustedSenderFrom: senderCheck.adjustedFrom,
          deliveryStatus,
          usedLogoFallback: resolvedLogo.usedJpgFallback,
          provider: "brevo",
        });
      }

      // MODE 2: OFFICIAL BREVO EMAIL CAMPAIGN TO BREVO LIST(S)
      if (mode === "brevo_campaign") {
        const envListId = process.env.BREVO_LIST_ID ? parseInt(process.env.BREVO_LIST_ID, 10) : NaN;
        const incomingListIds: number[] = Array.isArray(req.body?.listIds)
          ? req.body.listIds
              .map((v: any) => Number(v))
              .filter((n: number) => Number.isFinite(n) && n > 0)
          : [];
        const targetListIds =
          incomingListIds.length > 0
            ? incomingListIds
            : Number.isFinite(envListId) && envListId > 0
            ? [envListId]
            : [];

        if (targetListIds.length === 0) {
          return res.status(400).json({
            success: false,
            error:
              "Sélectionne au moins une liste Brevo (ou configure BREVO_LIST_ID) pour envoyer une campagne Brevo.",
          });
        }

        // Ensure Brevo's required {{ unsubscribe }} tag is present in the HTML footer
        const resolvedCampaignLogo = await resolveLiveLogoUrlsInHtml(htmlContentRaw, true);
        let campaignHtml = resolvedCampaignLogo.html.replace(/\{prenom\}/gi, "{{ contact.PRENOM | default : \"toi\" }}");
        if (!/\{\{\s*unsubscribe\s*\}\}/i.test(campaignHtml)) {
          campaignHtml = campaignHtml.replace(
            /<\/body>/i,
            `<p style="text-align:center;font-size:11px;color:#78716C;margin:12px 0 24px 0;"><a href="{{ unsubscribe }}" style="color:#78716C;text-decoration:underline;">Se désinscrire de cette newsletter</a> · <a href="{{ mirror }}" style="color:#78716C;text-decoration:underline;">Afficher dans le navigateur</a></p></body>`
          );
        }

        const saveAsBrevoDraft = Boolean(req.body?.saveAsBrevoDraft);
        const scheduleAt = String(req.body?.scheduleAt || "").trim();

        const createPayload: Record<string, any> = {
          name: campaignName.slice(0, 120),
          subject,
          previewText: previewText || undefined,
          sender: { name: senderName, email: senderEmail },
          replyTo: replyToEmail,
          type: "classic",
          htmlContent: campaignHtml,
          recipients: { listIds: targetListIds },
          inlineImageActivation: true,
          mirrorActive: true,
        };
        if (scheduleAt && !saveAsBrevoDraft) {
          createPayload.scheduledAt = new Date(scheduleAt).toISOString();
        }

        const createRes = await fetch("https://api.brevo.com/v3/emailCampaigns", {
          method: "POST",
          headers: {
            "api-key": brevoKey,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(createPayload),
        });
        const createData: any = await createRes.json().catch(() => ({}));
        if (!createRes.ok || !createData?.id) {
          return res.status(400).json({
            success: false,
            error:
              createData?.message ||
              `Impossible de créer la campagne Brevo (HTTP ${createRes.status}). Vérifie l'expéditeur et le nom de campagne.`,
          });
        }

        const brevoCampaignId = Number(createData.id);

        if (!saveAsBrevoDraft && !scheduleAt) {
          const sendRes = await fetch(
            `https://api.brevo.com/v3/emailCampaigns/${brevoCampaignId}/sendNow`,
            {
              method: "POST",
              headers: {
                "api-key": brevoKey,
                Accept: "application/json",
              },
            }
          );
          if (!sendRes.ok) {
            const sendErr: any = await sendRes.json().catch(() => ({}));
            const saved = saveCampaignRecord({
              status: "brevo_draft",
              brevoCampaignId,
              brevoListIds: targetListIds,
              lastError: sendErr?.message || `HTTP ${sendRes.status}`,
            });
            return res.status(400).json({
              success: false,
              brevoCampaignId,
              campaign: saved,
              error:
                sendErr?.message ||
                `Campagne créée dans Brevo (#${brevoCampaignId}) mais envoi bloqué (HTTP ${sendRes.status}). Vérifie les crédits ou l'expéditeur dans Brevo.`,
            });
          }
        }

        const savedStatus = saveAsBrevoDraft
          ? "brevo_draft"
          : scheduleAt
          ? "scheduled"
          : "sent";
        const saved = saveCampaignRecord({
          status: savedStatus,
          brevoCampaignId,
          brevoListIds: targetListIds,
          scheduledAt: scheduleAt || undefined,
          sentAt: savedStatus === "sent" ? Date.now() : undefined,
          lastError: undefined,
        });

        return res.json({
          success: true,
          mode: "brevo_campaign",
          status: savedStatus,
          brevoCampaignId,
          campaign: saved,
        });
      }

      // MODE 3: DIRECT BATCH TO SITE SUBSCRIBERS VIA BREVO TRANSACTIONAL API
      const localSubs = loadJsonArrayFile(SHARED_SHOP_NEWSLETTER_FILE);
      const rawRecipients = Array.isArray(req.body?.subscribers) && req.body.subscribers.length > 0
        ? req.body.subscribers
        : localSubs;
      const activeRecipients: Array<{ email: string; firstName?: string }> = [];
      const seenEmails = new Set<string>();
      for (const s of rawRecipients) {
        if (!s || !s.email) continue;
        const em = String(s.email).trim().toLowerCase();
        if (!em.includes("@") || seenEmails.has(em)) continue;
        // Never send to unsubscribed users
        if (s.status === "unsubscribed" || s.subscribed === false) continue;
        seenEmails.add(em);
        activeRecipients.push({ email: em, firstName: s.firstName ? String(s.firstName).trim() : "" });
      }

      if (activeRecipients.length === 0) {
        return res.status(400).json({
          success: false,
          error: "Aucun abonné actif à qui envoyer cette newsletter.",
        });
      }

      const resolvedBatchLogo = await resolveLiveLogoUrlsInHtml(htmlContentRaw, false);
      const safeBatchLogoHtml = resolvedBatchLogo.html;
      const batchCampaignId = String(req.body?.campaignId || `nl_${Date.now()}`);
      let sentCount = 0;
      let failedCount = 0;
      let lastError = "";
      for (const recipient of activeRecipients) {
        const unsubUrl = `https://stickyandkawaii.eu/mon-compte`;
        const personalizedHtml = safeBatchLogoHtml
          .replace(/\{prenom\}/gi, recipient.firstName || "toi")
          .replace(/\{\{\s*unsubscribe\s*\}\}/gi, unsubUrl)
          .replace(/\{\{\s*mirror\s*\}\}/gi, "https://stickyandkawaii.eu");
        const personalizedSubject = subject.replace(/\{prenom\}/gi, recipient.firstName || "toi");
        const brRes = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "api-key": brevoKey,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            sender: { name: senderName, email: senderEmail },
            to: [{ email: recipient.email, name: recipient.firstName || undefined }],
            replyTo: { email: replyToEmail },
            subject: personalizedSubject,
            htmlContent: personalizedHtml,
            textContent: textContent || htmlToPlainText(personalizedHtml) || undefined,
            tags: ["newsletter-batch", `nl_${batchCampaignId}`],
          }),
        });
        if (brRes.ok) {
          sentCount++;
        } else {
          failedCount++;
          const errD: any = await brRes.json().catch(() => ({}));
          lastError = errD?.message || `HTTP ${brRes.status}`;
        }
      }

      const saved = saveCampaignRecord({
        status: sentCount > 0 ? "sent" : "draft",
        sentCount,
        sentAt: sentCount > 0 ? Date.now() : undefined,
        lastError: failedCount > 0 ? `${failedCount} échec(s) : ${lastError}` : undefined,
      });

      return res.json({
        success: sentCount > 0,
        mode: "subscribers_batch",
        sentCount,
        failedCount,
        campaign: saved,
        error: sentCount === 0 ? lastError || "Aucun e-mail n'a pu être envoyé via Brevo." : undefined,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Erreur d'envoi Brevo." });
    }
  });

  function cleanSumupSecret(raw?: string) {
    return String(raw || "")
      .trim()
      .replace(/^["']+|["']+$/g, "")
      .replace(/^Bearer\s+/i, "")
      .trim();
  }

  function classifySumupKeyFormat(key: string): "secret_key" | "public_key" | "other" | "missing" {
    if (!key) return "missing";
    if (key.startsWith("sup_sk_")) return "secret_key";
    if (key.startsWith("sup_pk_")) return "public_key";
    return "other";
  }

  function resolveSumupMode() {
    let testModeExplicit = false;
    try {
      const shopSettings = loadSharedShopSettings();
      if (typeof shopSettings?.sumupTestMode === "boolean") {
        testModeExplicit = shopSettings.sumupTestMode;
      } else if (String(process.env.SUMUP_TEST_MODE || "").trim().toLowerCase() === "true") {
        testModeExplicit = true;
      }
    } catch {}

    const currency = cleanSumupSecret(process.env.SUMUP_CURRENCY || "EUR").toUpperCase() || "EUR";
    const prodApiKey = cleanSumupSecret(process.env.SUMUP_API_KEY);
    const prodMerchantCode = cleanSumupSecret(process.env.SUMUP_MERCHANT_CODE).toUpperCase();
    const sandboxApiKey = cleanSumupSecret(process.env.SUMUP_SANDBOX_API_KEY);
    const sandboxMerchantCode = cleanSumupSecret(process.env.SUMUP_SANDBOX_MERCHANT_CODE).toUpperCase();

    if (testModeExplicit) {
      const hasOfficialSandbox = Boolean(sandboxApiKey && sandboxMerchantCode);
      return {
        mode: hasOfficialSandbox ? "official_sandbox" : "sandbox_simulator",
        testMode: true,
        blocked: false,
        safeTestGuaranteed: true,
        isOfficialApi: hasOfficialSandbox,
        activeApiKey: hasOfficialSandbox ? sandboxApiKey : "",
        activeMerchantCode: hasOfficialSandbox ? sandboxMerchantCode : "",
        hasRealCredentials: Boolean(prodApiKey && prodMerchantCode),
        hasSandboxCredentials: hasOfficialSandbox,
        apiKeyFormat: classifySumupKeyFormat(hasOfficialSandbox ? sandboxApiKey : prodApiKey),
        currency,
      };
    }

    // Default to live production mode
    const hasLive = Boolean(prodApiKey && prodMerchantCode);
    return {
      mode: "live",
      testMode: false,
      blocked: false,
      safeTestGuaranteed: false,
      isOfficialApi: hasLive,
      activeApiKey: prodApiKey,
      activeMerchantCode: prodMerchantCode,
      hasRealCredentials: hasLive,
      hasSandboxCredentials: Boolean(sandboxApiKey && sandboxMerchantCode),
      apiKeyFormat: classifySumupKeyFormat(prodApiKey),
      currency,
    };
  }

  app.get("/api/sumup/status", (_req, res) => {
    const m = resolveSumupMode();
    res.json({
      configured: !m.blocked,
      mode: m.mode,
      testMode: m.testMode,
      blocked: m.blocked,
      safeTestGuaranteed: m.safeTestGuaranteed,
      isOfficialApi: m.isOfficialApi,
      hasRealCredentials: m.hasRealCredentials,
      hasSandboxCredentials: m.hasSandboxCredentials,
      apiKeyFormat: m.apiKeyFormat,
      merchantCodeSet: Boolean(m.activeMerchantCode || process.env.SUMUP_MERCHANT_CODE),
      currency: m.currency,
    });
  });

  app.post("/api/sumup/checkout", async (req, res) => {
    try {
      const m = resolveSumupMode();
      if (m.blocked) {
        return res.status(503).json({
          success: false,
          code: "SUMUP_MODE_BLOCKED",
          error:
            "Paiement temporairement bloqué par sécurité : la variable SUMUP_TEST_MODE doit être explicitement définie sur 'true' (tests) ou 'false' (production avec clés configurées).",
        });
      }

      const body = req.body || {};
      const amountCents = Number(body.amountCents);
      if (!Number.isFinite(amountCents) || amountCents <= 0) {
        return res.status(400).json({
          success: false,
          error: "Le montant de commande doit être supérieur à 0,00 €.",
        });
      }

      const checkoutReference = String(
        body.checkoutReference || body.orderNumber || `SK-${Date.now()}`
      ).slice(0, 90);

      // Safe isolated sandbox simulator: NEVER calls live SumUp API with production key
      if (m.mode === "sandbox_simulator") {
        const testCheckoutId = `chk_test_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
        return res.json({
          success: true,
          checkoutId: testCheckoutId,
          checkoutReference,
          status: "PENDING",
          mode: "sandbox_simulator",
          testMode: true,
          safeTestGuaranteed: true,
          isOfficialApi: false,
        });
      }

      // Official SumUp API (official_sandbox with dedicated sandbox keys OR live production when sumupTestMode=false)
      if (!m.activeApiKey || !m.activeMerchantCode) {
        return res.status(503).json({
          success: false,
          code: "SUMUP_CREDENTIALS_MISSING",
          error:
            "Clés SumUp de production manquantes côté serveur (SUMUP_API_KEY et SUMUP_MERCHANT_CODE).",
        });
      }

      const amount = Number((amountCents / 100).toFixed(2));
      const currency = String(body.currency || m.currency).toUpperCase().slice(0, 3);
      const description = String(
        body.description || `Commande Sticky & Kawaii ${checkoutReference}`
      ).slice(0, 250);

      const payload: Record<string, any> = {
        checkout_reference: checkoutReference,
        amount,
        currency,
        merchant_code: m.activeMerchantCode,
        description,
      };
      if (body.returnUrl && typeof body.returnUrl === "string") {
        payload.return_url = body.returnUrl;
      }

      const sumupRes = await fetch("https://api.sumup.com/v0.1/checkouts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${m.activeApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const sumupData: any = await sumupRes.json().catch(() => ({}));
      if (!sumupRes.ok || !sumupData?.id) {
        const isUnauthorized = sumupRes.status === 401 || sumupRes.status === 403;
        return res.status(sumupRes.status || 502).json({
          success: false,
          code: isUnauthorized ? "SUMUP_UNAUTHORIZED" : "SUMUP_API_ERROR",
          error: isUnauthorized
            ? "Clé API SumUp refusée (401 Unauthorized) : vérifie ou régénère ta clé secrète SumUp de production (SUMUP_API_KEY) et ton code marchand (SUMUP_MERCHANT_CODE)."
            : sumupData?.message ||
              sumupData?.error_message ||
              sumupData?.detail ||
              "Impossible de créer la session de paiement SumUp.",
          details: sumupData,
        });
      }

      return res.json({
        success: true,
        checkoutId: sumupData.id,
        checkoutReference: sumupData.checkout_reference || checkoutReference,
        status: sumupData.status || "PENDING",
        mode: m.mode,
        testMode: m.testMode,
        safeTestGuaranteed: m.safeTestGuaranteed,
        isOfficialApi: true,
      });
    } catch (err: any) {
      console.error("Error in POST /api/sumup/checkout:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur serveur SumUp." });
    }
  });

  app.post("/api/sumup/verify", async (req, res) => {
    try {
      const m = resolveSumupMode();
      const checkoutId = String(req.body?.checkoutId || "").trim();
      if (!checkoutId) {
        return res.status(400).json({ success: false, error: "checkoutId manquant." });
      }

      const isSimulatedCheckout = checkoutId.startsWith("chk_test_");
      const simulatedOutcome = String(req.body?.simulatedOutcome || "PAID").toUpperCase();

      let checkoutData: any = {};
      let isPaid = false;
      let firstTx: any = null;

      if (isSimulatedCheckout) {
        if (!m.testMode) {
          return res.status(403).json({
            success: false,
            error: "Les checkouts simulés ne sont pas autorisés en mode production.",
          });
        }
        if (simulatedOutcome === "FAILED" || simulatedOutcome === "REFUSED") {
          return res.json({
            success: true,
            paid: false,
            status: "FAILED",
            testMode: true,
            safeTestGuaranteed: true,
            message: "Paiement test simulé comme refusé (aucun débit effectué).",
          });
        }
        if (simulatedOutcome === "CANCELLED" || simulatedOutcome === "CANCELED") {
          return res.json({
            success: true,
            paid: false,
            status: "CANCELLED",
            testMode: true,
            safeTestGuaranteed: true,
            message: "Paiement test simulé comme annulé par le client.",
          });
        }
        isPaid = true;
        checkoutData = {
          status: "PAID",
          amount: Number((req.body?.order?.totalCents || 1000) / 100),
          currency: req.body?.order?.currency || m.currency,
          transaction_id: `tx_test_${Date.now()}`,
          transaction_code: `TEST-TR-${Math.floor(Math.random() * 90000 + 10000)}`,
        };
        firstTx = { id: checkoutData.transaction_id, transaction_code: checkoutData.transaction_code };
      } else {
        if (!m.activeApiKey) {
          return res.status(503).json({
            success: false,
            code: "SUMUP_NOT_CONFIGURED",
            error: "Clé API SumUp non disponible pour ce mode.",
          });
        }
        const sumupRes = await fetch(
          `https://api.sumup.com/v0.1/checkouts/${encodeURIComponent(checkoutId)}`,
          {
            headers: { Authorization: `Bearer ${m.activeApiKey}` },
          }
        );
        checkoutData = await sumupRes.json().catch(() => ({}));
        if (!sumupRes.ok) {
          return res.status(sumupRes.status || 502).json({
            success: false,
            error: checkoutData?.message || "Erreur lors de la vérification du paiement auprès de SumUp.",
          });
        }
        const status = String(checkoutData?.status || "").toUpperCase();
        isPaid = status === "PAID";
        firstTx = Array.isArray(checkoutData?.transactions)
          ? checkoutData.transactions.find((t: any) => String(t?.status).toUpperCase() === "SUCCESSFUL") ||
            checkoutData.transactions[0]
          : null;
      }

      if (!isPaid) {
        return res.json({
          success: true,
          paid: false,
          status: checkoutData?.status || "PENDING",
          testMode: m.testMode,
        });
      }

      const orderPayload = req.body?.order;
      let finalConfirmedOrder: any = null;
      let finalUpdatedProducts: any[] | undefined = undefined;
      if (orderPayload && typeof orderPayload === "object" && orderPayload.id) {
        const expectedAmountCents = Number(orderPayload.totalCents || 0);
        const sumupAmountCents = Math.round(Number(checkoutData.amount || 0) * 100);
        const isTestOrder = m.testMode || isSimulatedCheckout;

        if (isSimulatedCheckout || Math.abs(expectedAmountCents - sumupAmountCents) <= 2) {
          const baseConfirmedOrder = {
            ...orderPayload,
            paymentProvider: "sumup",
            invoiceNumber: orderPayload.invoiceNumber || `FAC-${orderPayload.orderNumber || orderPayload.id}`,
            paymentStatus: "PAID",
            fulfillmentStatus: "paid_to_prepare",
            isTestOrder: Boolean(isTestOrder),
            sumupCheckoutId: checkoutId,
            sumupTransactionId: firstTx?.id || checkoutData.transaction_id || undefined,
            sumupTransactionCode: firstTx?.transaction_code || checkoutData.transaction_code || undefined,
            paidAt: Date.now(),
            updatedAt: Date.now(),
          };

          const existingOrders = loadSharedShopOrders();
          const alreadyStored = existingOrders.find(
            (o) => o.id === baseConfirmedOrder.id || o.sumupCheckoutId === checkoutId
          );
          if (!alreadyStored) {
            const processed = processOrderBoxesAndDeductStock(baseConfirmedOrder, isTestOrder);
            finalConfirmedOrder = processed.sanitizedOrder;
            finalUpdatedProducts = processed.updatedProducts;

            existingOrders.unshift(finalConfirmedOrder);
            saveSharedShopOrders(existingOrders);

            // Send confirmation email to customer & new-order alert to admin (surprise contents stay secret!)
            const savedSettings = loadSharedShopSettings();
            const company = savedSettings?.companySettings || {};
            const adminEmail = String(company.adminNotificationEmail || "stickyandkawaii@gmail.com").trim();
            const prefix = isTestOrder ? "[TEST] " : "";
            const totalFormatted = `${(finalConfirmedOrder.totalCents / 100).toFixed(2).replace(".", ",")} €`;
            const itemsListText = formatOrderItemsEmailSummary(finalConfirmedOrder);

            const replaceVars = (tpl: string) =>
              tpl
                .replace(/\{nom_client\}/g, finalConfirmedOrder.customer?.fullName || "Client")
                .replace(/\{email_client\}/g, finalConfirmedOrder.customer?.email || "")
                .replace(/\{numero_commande\}/g, finalConfirmedOrder.orderNumber || finalConfirmedOrder.id)
                .replace(/\{montant_total\}/g, totalFormatted)
                .replace(/\{liste_articles\}/g, itemsListText)
                .replace(/\{mode_livraison\}/g, finalConfirmedOrder.shippingLabel || "")
                .replace(
                  /\{adresse_livraison\}/g,
                  `${finalConfirmedOrder.customer?.addressLine1 || ""}, ${finalConfirmedOrder.customer?.postalCode || ""} ${finalConfirmedOrder.customer?.city || ""}`
                );

            const customerTpl = company.emailTemplates?.order_confirmation_customer;
            if (finalConfirmedOrder.customer?.email && customerTpl?.enabled !== false) {
              const subj = `${prefix}${replaceVars(
                customerTpl?.subject || "Confirmation de ta commande {numero_commande} · Sticky & Kawaii"
              )}`;
              const bodyText = replaceVars(
                customerTpl?.body ||
                  `Coucou {nom_client} !\n\nMerci pour ta commande {numero_commande} d'un montant de {montant_total}.\nChaque pli est préparé à la main par mes soins.\n\nArticles :\n{liste_articles}\n\nLivraison : {mode_livraison}\n{adresse_livraison}`
              );
              await dispatchShopEmail({
                to: finalConfirmedOrder.customer.email,
                subject: subj,
                text: bodyText,
              });
            }

            const adminTpl = company.emailTemplates?.new_order_admin;
            if (adminEmail && adminTpl?.enabled !== false) {
              const adminSubj = `${prefix}${replaceVars(
                adminTpl?.subject || "Nouvelle commande {numero_commande} ({montant_total}) · Sticky & Kawaii"
              )}`;
              const adminText = replaceVars(
                adminTpl?.body ||
                  `Nouvelle commande reçue !\n\nNuméro : {numero_commande}\nClient : {nom_client} ({email_client})\nTotal : {montant_total}\nLivraison : {mode_livraison}\nAdresse : {adresse_livraison}\n\nArticles :\n{liste_articles}`
              );
              await dispatchShopEmail({
                to: adminEmail,
                subject: adminSubj,
                text: adminText,
              });
            }
          } else {
            finalConfirmedOrder = alreadyStored;
          }
        }
      }

      res.json({
        success: true,
        paid: true,
        status: "PAID",
        testMode: m.testMode || isSimulatedCheckout,
        safeTestGuaranteed: m.safeTestGuaranteed,
        transactionId: firstTx?.id || checkoutData.transaction_id || null,
        transactionCode: firstTx?.transaction_code || checkoutData.transaction_code || null,
        amount: checkoutData.amount,
        currency: checkoutData.currency,
        confirmedOrder: finalConfirmedOrder,
        updatedProducts: finalUpdatedProducts,
      });
    } catch (err: any) {
      console.error("Error in POST /api/sumup/verify:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur vérification SumUp." });
    }
  });

  app.post("/api/sumup/refund", async (req, res) => {
    try {
      const m = resolveSumupMode();
      const orderId = String(req.body?.orderId || "").trim();
      const transactionId = String(req.body?.transactionId || "").trim();
      const amountCents = Number(req.body?.amountCents || 0);
      const isTestOrder = Boolean(req.body?.isTestOrder) || m.testMode || transactionId.startsWith("tx_test_");

      if (!Number.isFinite(amountCents) || amountCents <= 0) {
        return res.status(400).json({ success: false, error: "Montant de remboursement invalide." });
      }

      // Guard against double refund when order exists in local JSON store
      if (orderId) {
        const orders = loadSharedShopOrders();
        const target = orders.find((o) => o.id === orderId);
        if (target) {
          const alreadyRefunded = Number(target.refundedAmountCents || 0);
          const maxRefundable = Math.max(0, Number(target.totalCents || 0) - alreadyRefunded);
          if (amountCents > maxRefundable) {
            return res.status(409).json({
              success: false,
              error: `Remboursement bloqué : montant demandé supérieur au solde remboursable (${(maxRefundable / 100).toFixed(2).replace(".", ",")} €).`,
            });
          }
        }
      }

      if (isTestOrder) {
        return res.json({
          success: true,
          simulated: true,
          refundId: `ref_test_${Date.now()}`,
          amountCents,
          message: "Remboursement simulé avec succès (mode test, aucun mouvement bancaire réel).",
        });
      }

      if (!m.activeApiKey || !transactionId) {
        return res.status(400).json({
          success: false,
          error: "Identifiant de transaction SumUp ou clé API manquant pour le remboursement réel.",
        });
      }

      const amount = Number((amountCents / 100).toFixed(2));
      const sumupRes = await fetch(
        `https://api.sumup.com/v0.1/me/refund/${encodeURIComponent(transactionId)}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${m.activeApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ amount }),
        }
      );

      if (!sumupRes.ok) {
        const errData: any = await sumupRes.json().catch(() => ({}));
        return res.status(sumupRes.status || 502).json({
          success: false,
          error: errData?.message || "SumUp a refusé la demande de remboursement.",
          details: errData,
        });
      }

      return res.json({
        success: true,
        simulated: false,
        refundId: `ref_live_${Date.now()}`,
        amountCents,
      });
    } catch (err: any) {
      console.error("Error in POST /api/sumup/refund:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur serveur remboursement SumUp." });
    }
  });

  // =========================================================================
  // SUMUP MAIL CLUB RECURRING SUBSCRIPTIONS
  // =========================================================================
  function addOneMonthMs(baseMs: number): number {
    const d = new Date(baseMs);
    const targetMonth = d.getMonth() + 1;
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(targetMonth);
    const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, maxDay));
    return d.getTime();
  }

  function syncSubscriberAccessOnServer(email: string, fullName: string, grantActive: boolean, allSubs?: any[]) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail) return;
    const subscribers = loadSharedSubscribers();
    const subsList = allSubs || loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE);
    const hasAnotherActive = subsList.some(
      (s: any) =>
        String(s?.customerEmail || "").trim().toLowerCase() === cleanEmail &&
        s?.status === "active"
    );
    const shouldBeSub = grantActive || hasAnotherActive;
    const firstName = String(fullName || "").trim().split(" ")[0] || undefined;
    const idx = subscribers.findIndex((s: any) => String(s?.email || "").trim().toLowerCase() === cleanEmail);
    const now = Date.now();
    if (idx >= 0) {
      const prev = subscribers[idx];
      const keepAdmin = prev.role === "admin";
      subscribers[idx] = {
        ...prev,
        firstName: prev.firstName || firstName,
        role: keepAdmin ? "admin" : shouldBeSub ? "subscriber" : "free_user",
        isSubscriber: keepAdmin ? true : shouldBeSub,
        lastActive: now,
      };
    } else if (shouldBeSub) {
      subscribers.unshift({
        email: cleanEmail,
        firstName,
        role: "subscriber",
        isSubscriber: true,
        unlockedGameIds: [],
        createdAt: now,
        lastActive: now,
      });
    }
    saveSharedSubscribers(subscribers);
  }

  async function sendSubscriptionTemplatedEmailServer(
    templateKey: "subscription_confirmed" | "subscription_renewed" | "subscription_payment_failed" | "subscription_cancelled",
    sub: any
  ) {
    const savedSettings = loadSharedShopSettings();
    const company = savedSettings?.companySettings || {};
    const tpl = company.emailTemplates?.[templateKey];
    if (tpl?.enabled === false) return;

    const fmt = (cents: number) => `${(Number(cents || 0) / 100).toFixed(2).replace(".", ",")} €`;
    const fullName = sub?.customer?.fullName || "Abonné(e)";
    const firstName = fullName.split(" ")[0] || fullName;
    const address = [
      fullName,
      sub?.customer?.addressLine1,
      sub?.customer?.addressLine2,
      `${sub?.customer?.postalCode || ""} ${sub?.customer?.city || ""} (${sub?.customer?.countryCode || "FR"})`,
    ]
      .filter(Boolean)
      .join("\n");
    const nextDate = sub?.nextBillingAt
      ? new Date(sub.nextBillingAt).toLocaleDateString("fr-FR", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        })
      : "Prochain mois";

    const defaults: Record<string, { subject: string; body: string }> = {
      subscription_confirmed: {
        subject: "Bienvenue dans le Mail Club Sticky ! ({numero_abonnement}) · Sticky & Kawaii",
        body: "Coucou {prenom},\n\nTon abonnement mensuel {formule} ({numero_abonnement}) de {montant_mensuel} / mois est désormais actif !\n\nProchain renouvellement : {prochain_prelevement}\nAdresse :\n{adresse}\n\nGérer ou résilier en 1 clic : https://stickyandkawaii.eu/mon-compte\n\nSticky & Kawaii",
      },
      subscription_renewed: {
        subject: "Ton renouvellement Mail Club {formule} est validé · Sticky & Kawaii",
        body: "Coucou {prenom},\n\nTon prélèvement mensuel de {montant_mensuel} ({numero_abonnement}) a bien été validé.\nProchaine échéance : {prochain_prelevement}\n\nSticky & Kawaii",
      },
      subscription_payment_failed: {
        subject: "Action requise : échec du renouvellement {numero_abonnement} · Sticky & Kawaii",
        body: "Coucou {prenom},\n\nLe prélèvement de {montant_mensuel} pour {formule} ({numero_abonnement}) n'a pas pu aboutir ({motif_echec}).\n\nGère ton abonnement sur : https://stickyandkawaii.eu/mon-compte\n\nSticky & Kawaii",
      },
      subscription_cancelled: {
        subject: "Résiliation confirmée ({numero_abonnement}) · Sticky & Kawaii",
        body: "Coucou {prenom},\n\nLa résiliation de ton abonnement {formule} ({numero_abonnement}) est bien confirmée.\n\nSticky & Kawaii",
      },
    };

    const rawSubject = tpl?.subject || defaults[templateKey].subject;
    const rawBody = tpl?.body || defaults[templateKey].body;
    const vars: Record<string, string> = {
      prenom: firstName,
      nom_client: fullName,
      email_client: sub?.customerEmail || sub?.customer?.email || "",
      numero_abonnement: sub?.subscriptionNumber || sub?.id || "",
      formule: sub?.formulaName || "Mail Club Sticky",
      montant_mensuel: fmt(sub?.amountCents || 0),
      prochain_prelevement: nextDate,
      adresse: address,
      adresse_livraison: address,
      motif_echec: sub?.lastError || "Carte refusée ou expirée",
    };
    const replaceVars = (str: string) => str.replace(/\{([a-z0-9_]+)\}/gi, (_m, k) => vars[k] ?? "");
    const prefix = sub?.isTest ? "[TEST] " : "";
    const subject = `${prefix}${replaceVars(rawSubject)}`;
    const text = replaceVars(rawBody);

    if (vars.email_client) {
      await dispatchShopEmail({
        to: vars.email_client,
        subject,
        text,
      });
    }
    if (templateKey === "subscription_confirmed") {
      const adminEmail = String(company.adminNotificationEmail || "stickyandkawaii@gmail.com").trim();
      if (adminEmail) {
        await dispatchShopEmail({
          to: adminEmail,
          subject: `${prefix}Nouvel abonnement Mail Club : ${vars.formule} (${vars.numero_abonnement})`,
          text: `Nouvel abonné Mail Club !\n\nNuméro : ${vars.numero_abonnement}\nFormule : ${vars.formule}\nMontant : ${vars.montant_mensuel}/mois\nClient : ${fullName} (${vars.email_client})\nAdresse :\n${address}`,
        });
      }
    }
    if (templateKey === "subscription_payment_failed") {
      const adminEmail = String(company.adminNotificationEmail || "stickyandkawaii@gmail.com").trim();
      if (adminEmail) {
        const adminFailTpl = company.emailTemplates?.payment_failed_admin;
        const failVars: Record<string, string> = {
          moyen_paiement: sub?.paymentProvider === "paypal" ? "PayPal (Abonnement)" : "SumUp CB (Renouvellement)",
          contexte: `Renouvellement mensuel Mail Club (${vars.formule})`,
          reference: vars.numero_abonnement,
          montant: vars.montant_mensuel,
          nom_client: fullName,
          email_client: vars.email_client || "non renseigné",
          motif_echec: vars.motif_echec,
          date_heure: new Date().toLocaleString("fr-FR"),
        };
        const replaceFailVars = (str: string) => str.replace(/\{([a-z0-9_]+)\}/gi, (_m, k) => failVars[k] ?? "");
        const defaultSubj = "⚠️ Échec de paiement ({moyen_paiement}) · {reference}";
        const defaultBody =
          "Alerte Sticky & Kawaii : un prélèvement de renouvellement Mail Club vient d'échouer.\n\nMoyen : {moyen_paiement}\nAbonnement : {reference}\nFormule : " +
          vars.formule +
          "\nMontant : {montant}\nClient : {nom_client} ({email_client})\nMotif : {motif_echec}\nDate : {date_heure}";
        await dispatchShopEmail({
          to: adminEmail,
          subject: `${prefix}${replaceFailVars(adminFailTpl?.subject || defaultSubj)}`,
          text: replaceFailVars(adminFailTpl?.body || defaultBody),
        });
      }
    }
  }

  async function processSingleSubscriptionRenewal(sub: any, simulatedOutcome?: string): Promise<{
    paid: boolean;
    subscription: any;
    event?: any;
    error?: string;
  }> {
    const m = resolveSumupMode();
    const now = Date.now();
    const isTestSub = Boolean(sub.isTest) || String(sub.sumupPaymentToken || "").startsWith("tok_test_");

    if (sub.status === "cancelled") {
      return { paid: false, subscription: sub, error: "Abonnement déjà résilié." };
    }
    if (!sub.sumupCustomerId || !sub.sumupPaymentToken) {
      return { paid: false, subscription: sub, error: "Jeton de carte SumUp manquant pour ce prélèvement." };
    }

    // Apply any scheduled formula change whose effective date has been reached
    if (
      sub.pendingFormulaId &&
      sub.pendingFormulaName &&
      Number(sub.pendingAmountCents || 0) > 0 &&
      Number(sub.pendingFormulaEffectiveAt || 0) <= now
    ) {
      const nextBaseCents = Number(sub.pendingBaseAmountCents || sub.pendingAmountCents || 0);
      const shippingCents = Number(sub.shippingCents || 0);
      sub = {
        ...sub,
        formulaId: sub.pendingFormulaId,
        formulaName: sub.pendingFormulaName,
        baseAmountCents: nextBaseCents,
        amountCents: nextBaseCents + shippingCents,
        pendingFormulaId: undefined,
        pendingFormulaName: undefined,
        pendingAmountCents: undefined,
        pendingBaseAmountCents: undefined,
        pendingFormulaEffectiveAt: undefined,
        pendingFormulaRequestedAt: undefined,
        updatedAt: now,
      };
    }

    let paid = false;
    let checkoutId = "";
    let transactionId = "";
    let transactionCode = "";
    let errMsg = "";

    if (isTestSub || m.mode === "sandbox_simulator") {
      if (!m.testMode && !isTestSub) {
        return { paid: false, subscription: sub, error: "Mode test non autorisé en production." };
      }
      const outcome = String(simulatedOutcome || "PAID").toUpperCase();
      checkoutId = `chk_ren_test_${Date.now()}`;
      if (outcome === "FAILED") {
        paid = false;
        errMsg = "Paiement mensuel simulé comme refusé (test).";
      } else {
        paid = true;
        transactionId = `tx_ren_test_${Date.now()}`;
        transactionCode = `TEST-REN-${Math.floor(Math.random() * 90000 + 10000)}`;
      }
    } else {
      if (!m.activeApiKey || !m.activeMerchantCode) {
        return { paid: false, subscription: sub, error: "Clés API SumUp manquantes pour le renouvellement." };
      }
      const amount = Number((Number(sub.amountCents || 0) / 100).toFixed(2));
      const renRef = `REN-${sub.subscriptionNumber}-${Date.now()}`.slice(0, 90);
      const createRes = await fetch("https://api.sumup.com/v0.1/checkouts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${m.activeApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          checkout_reference: renRef,
          amount,
          currency: String(sub.currency || m.currency || "EUR").toUpperCase(),
          merchant_code: m.activeMerchantCode,
          customer_id: sub.sumupCustomerId,
          description: `Renouvellement Mail Club ${sub.formulaName} (${sub.subscriptionNumber})`.slice(0, 250),
        }),
      });
      const created: any = await createRes.json().catch(() => ({}));
      if (!createRes.ok || !created?.id) {
        errMsg = created?.message || created?.error_message || "Impossible de créer la session de renouvellement SumUp.";
      } else {
        checkoutId = created.id;
        const payRes = await fetch(`https://api.sumup.com/v0.1/checkouts/${encodeURIComponent(checkoutId)}`, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${m.activeApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            payment_type: "card",
            customer_id: sub.sumupCustomerId,
            token: sub.sumupPaymentToken,
          }),
        });
        const payData: any = await payRes.json().catch(() => ({}));
        const status = String(payData?.status || "").toUpperCase();
        if (payRes.ok && status === "PAID") {
          paid = true;
          const tx = Array.isArray(payData?.transactions)
            ? payData.transactions.find((t: any) => String(t?.status).toUpperCase() === "SUCCESSFUL") || payData.transactions[0]
            : null;
          transactionId = tx?.id || payData?.transaction_id || "";
          transactionCode = tx?.transaction_code || payData?.transaction_code || "";
        } else {
          errMsg = payData?.message || payData?.error_message || `Paiement non abouti (${status || payRes.status}).`;
        }
      }
    }

    const nextSeq = (Array.isArray(sub.billingHistory) ? sub.billingHistory.filter((e: any) => e?.status === "PAID").length : 0) + 1;
    const event = {
      id: `evt_${now}_${Math.random().toString(36).substring(2, 7)}`,
      type: "renewal",
      status: paid ? "PAID" : "FAILED",
      amountCents: Number(sub.amountCents || 0),
      paymentProvider: sub.paymentProvider || "sumup",
      checkoutId: checkoutId || undefined,
      transactionId: transactionId || undefined,
      transactionCode: transactionCode || undefined,
      invoiceNumber: paid ? `FAC-${sub.subscriptionNumber}-${String(nextSeq).padStart(2, "0")}` : undefined,
      errorMessage: errMsg || undefined,
      isTest: isTestSub,
      at: now,
    };

    const nextBase = sub.nextBillingAt && now - sub.nextBillingAt < 35 * 24 * 3600 * 1000 ? sub.nextBillingAt : now;
    const nextSub = paid
      ? {
          ...sub,
          status: "active",
          failedAttempts: 0,
          lastError: undefined,
          currentPeriodStartAt: now,
          lastChargedAt: now,
          nextBillingAt: addOneMonthMs(nextBase),
          billingHistory: [event, ...(Array.isArray(sub.billingHistory) ? sub.billingHistory : [])].slice(0, 100),
          updatedAt: now,
        }
      : {
          ...sub,
          status: "past_due",
          failedAttempts: Number(sub.failedAttempts || 0) + 1,
          lastError: errMsg || "Paiement refusé",
          billingHistory: [event, ...(Array.isArray(sub.billingHistory) ? sub.billingHistory : [])].slice(0, 100),
          updatedAt: now,
        };

    const allSubs = loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE);
    const idx = allSubs.findIndex((x: any) => x.id === nextSub.id);
    if (idx >= 0) allSubs[idx] = nextSub;
    else allSubs.unshift(nextSub);
    saveJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE, allSubs);

    syncSubscriberAccessOnServer(nextSub.customerEmail, nextSub.customer?.fullName, nextSub.status === "active", allSubs);
    await sendSubscriptionTemplatedEmailServer(paid ? "subscription_renewed" : "subscription_payment_failed", nextSub).catch(() => {});

    return { paid, subscription: nextSub, event, error: paid ? undefined : errMsg };
  }

  async function runDueSubscriptionRenewalsServer() {
    const now = Date.now();
    const allSubs = loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE);
    let renewedCount = 0;
    let failedCount = 0;
    let cancelledEndPeriodCount = 0;
    const updatedSubs: any[] = [];

    for (const sub of allSubs) {
      const isFixedOneTime =
        sub.interval === "one_time" ||
        sub.planType === "fixed_1_month" ||
        sub.planType === "fixed_3_months" ||
        sub.planType === "custom_duration";
      const isManualNoCard =
        Boolean(sub.isGifted) ||
        sub.paymentProvider === "gift" ||
        sub.paymentProvider === "cash";
      // Auto-resume subscriptions whose timed X-month pause has ended
      if (sub.status === "paused" && sub.pausedUntil && Number(sub.pausedUntil) <= now) {
        const resumedSub = {
          ...sub,
          status: "active",
          pausedAt: undefined,
          pauseMonths: undefined,
          pausedUntil: undefined,
          nextBillingAt: sub.nextBillingAt && Number(sub.nextBillingAt) > now ? sub.nextBillingAt : now,
          updatedAt: now,
        };
        const currentAll = loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE).map((x: any) =>
          x.id === resumedSub.id ? resumedSub : x
        );
        saveJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE, currentAll);
        syncSubscriberAccessOnServer(resumedSub.customerEmail, resumedSub.customer?.fullName, true, currentAll);
        sub.status = "active";
        sub.pausedAt = undefined;
        sub.pauseMonths = undefined;
        sub.pausedUntil = undefined;
        sub.nextBillingAt = resumedSub.nextBillingAt;
      }

      if (
        sub.status === "active" &&
        (sub.cancelAtPeriodEnd || isFixedOneTime) &&
        Number(sub.nextBillingAt || 0) <= now
      ) {
        const nextSub = {
          ...sub,
          status: "cancelled",
          cancelledAt: now,
          cancelReason: sub.cancelReason,
          updatedAt: now,
        };
        const currentAll = loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE).map((x: any) =>
          x.id === nextSub.id ? nextSub : x
        );
        saveJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE, currentAll);
        syncSubscriberAccessOnServer(nextSub.customerEmail, nextSub.customer?.fullName, false, currentAll);
        if (!isFixedOneTime && !isManualNoCard) {
          await sendSubscriptionTemplatedEmailServer("subscription_cancelled", nextSub).catch(() => {});
        }
        updatedSubs.push(nextSub);
        cancelledEndPeriodCount++;
      } else if (
        !isFixedOneTime &&
        !isManualNoCard &&
        sub.status === "active" &&
        !sub.cancelAtPeriodEnd &&
        Number(sub.nextBillingAt || 0) <= now
      ) {
        const res = await processSingleSubscriptionRenewal(sub);
        updatedSubs.push(res.subscription);
        if (res.paid) renewedCount++;
        else failedCount++;
      }
    }
    return { renewedCount, failedCount, cancelledEndPeriodCount, updatedSubs };
  }

  app.post("/api/sumup/subscription/setup", async (req, res) => {
    try {
      const m = resolveSumupMode();
      if (m.blocked) {
        return res.status(503).json({
          success: false,
          code: "SUMUP_MODE_BLOCKED",
          error:
            "Paiement bloqué par sécurité : SUMUP_TEST_MODE doit être défini sur 'true' (tests) ou 'false' (production).",
        });
      }

      const body = req.body || {};
      const amountCents = Number(body.amountCents);
      const customer = body.customer || {};
      const email = String(customer.email || "").trim().toLowerCase();
      const fullName = String(customer.fullName || "").trim();
      if (!Number.isFinite(amountCents) || amountCents <= 0) {
        return res.status(400).json({ success: false, error: "Montant mensuel invalide." });
      }
      if (!email || !email.includes("@") || !fullName) {
        return res.status(400).json({ success: false, error: "Nom complet et e-mail valides requis." });
      }

      const subscriptionNumber = String(body.subscriptionNumber || `ABO-${Date.now().toString().slice(-6)}`).slice(0, 60);
      const isCardUpdate = Boolean(body.isCardUpdate) || subscriptionNumber.endsWith("-CARD");
      let editionCheck: ReturnType<typeof validateMailClubCheckoutServer> | null = null;
      if (!isCardUpdate) {
        editionCheck = validateMailClubCheckoutServer({
          planType: body.planType,
          formulaId: body.formulaId,
          formulaName: body.formulaName,
          editionId: body.editionId,
          editionMonthKey: body.editionMonthKey,
          mailClubSettings: loadSharedMailClubSettings(),
        });
        if (!editionCheck.ok) {
          return res.status(editionCheck.statusCode || 400).json({
            success: false,
            error: editionCheck.error || "Cette édition n’est pas disponible à la commande.",
          });
        }
      }
      const safeEmailSlug = email.replace(/[^a-z0-9]/g, "_").slice(0, 28);
      const sumupCustomerId = String(body.sumupCustomerId || `cus_${safeEmailSlug}_${Date.now().toString(36)}`).slice(0, 60);
      const checkoutReference = `${subscriptionNumber}-INIT`.slice(0, 90);

      if (m.mode === "sandbox_simulator") {
        const testCheckoutId = `chk_sub_test_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
        return res.json({
          success: true,
          mode: "sandbox_simulator",
          testMode: true,
          safeTestGuaranteed: true,
          isOfficialApi: false,
          sumupCustomerId: `cus_test_${safeEmailSlug}`,
          checkoutId: testCheckoutId,
          checkoutReference,
          editionId: editionCheck?.editionId,
          editionMonthKey: editionCheck?.editionMonthKey,
          editionMonthKeys: editionCheck?.editionMonthKeys,
          status: "PENDING",
        });
      }

      // 1. Create or reuse SumUp Customer
      const nameParts = fullName.split(/\s+/);
      const firstName = nameParts[0] || fullName;
      const lastName = nameParts.slice(1).join(" ") || firstName;
      const custRes = await fetch("https://api.sumup.com/v0.1/customers", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${m.activeApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customer_id: sumupCustomerId,
          personal_details: {
            first_name: firstName,
            last_name: lastName,
            email,
            phone: String(customer.phone || "").trim() || undefined,
            address: {
              country: String(customer.countryCode || "FR").slice(0, 2).toUpperCase(),
              postal_code: String(customer.postalCode || "").trim(),
              city: String(customer.city || "").trim(),
              line_1: String(customer.addressLine1 || "").trim(),
            },
          },
        }),
      });
      if (!custRes.ok && custRes.status !== 409) {
        const errCust: any = await custRes.json().catch(() => ({}));
        return res.status(custRes.status || 502).json({
          success: false,
          error: errCust?.message || errCust?.error_message || "Impossible d'enregistrer le profil client auprès de SumUp.",
        });
      }

      // 2. Create Checkout with SETUP_RECURRING_PAYMENT
      const amount = Number((amountCents / 100).toFixed(2));
      const currency = String(body.currency || m.currency || "EUR").toUpperCase().slice(0, 3);
      const description = String(
        body.description || `Abonnement Mail Club ${body.formulaName || ""} (${subscriptionNumber})`
      ).slice(0, 250);

      const chkRes = await fetch("https://api.sumup.com/v0.1/checkouts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${m.activeApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          checkout_reference: checkoutReference,
          amount,
          currency,
          merchant_code: m.activeMerchantCode,
          description,
          customer_id: sumupCustomerId,
          purpose: "SETUP_RECURRING_PAYMENT",
        }),
      });
      const chkData: any = await chkRes.json().catch(() => ({}));
      if (!chkRes.ok || !chkData?.id) {
        return res.status(chkRes.status || 502).json({
          success: false,
          error: chkData?.message || chkData?.error_message || "Impossible de créer la session d'abonnement SumUp.",
        });
      }

      return res.json({
        success: true,
        mode: m.mode,
        testMode: m.testMode,
        safeTestGuaranteed: m.safeTestGuaranteed,
        isOfficialApi: true,
        sumupCustomerId,
        checkoutId: chkData.id,
        checkoutReference: chkData.checkout_reference || checkoutReference,
        editionId: editionCheck?.editionId,
        editionMonthKey: editionCheck?.editionMonthKey,
        editionMonthKeys: editionCheck?.editionMonthKeys,
        status: chkData.status || "PENDING",
      });
    } catch (err: any) {
      console.error("Error in POST /api/sumup/subscription/setup:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur serveur abonnement SumUp." });
    }
  });

  app.post("/api/sumup/subscription/verify", async (req, res) => {
    try {
      const m = resolveSumupMode();
      const checkoutId = String(req.body?.checkoutId || "").trim();
      const sumupCustomerId = String(req.body?.sumupCustomerId || "").trim();
      const simulatedOutcome = String(req.body?.simulatedOutcome || "PAID").toUpperCase();
      const draftSub = req.body?.subscription;

      if (!checkoutId) {
        return res.status(400).json({ success: false, error: "checkoutId manquant." });
      }

      const isSimulated = checkoutId.startsWith("chk_sub_test_");
      let isPaid = false;
      let txId = "";
      let txCode = "";
      let token = "";
      let cardBrand = "";
      let cardLast4 = "";

      if (isSimulated) {
        if (!m.testMode) {
          return res.status(403).json({ success: false, error: "Simulations désactivées hors mode test." });
        }
        if (simulatedOutcome === "FAILED" || simulatedOutcome === "CANCELLED") {
          return res.json({
            success: true,
            paid: false,
            status: simulatedOutcome,
            testMode: true,
            message:
              simulatedOutcome === "FAILED"
                ? "Paiement test simulé comme refusé (aucun débit)."
                : "Paiement test annulé.",
          });
        }
        isPaid = true;
        txId = `tx_sub_test_${Date.now()}`;
        txCode = `TEST-ABO-${Math.floor(Math.random() * 90000 + 10000)}`;
        token = `tok_test_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        cardBrand = "VISA";
        cardLast4 = "4242";
      } else {
        if (!m.activeApiKey) {
          return res.status(503).json({ success: false, error: "Clé API SumUp manquante." });
        }
        const chkRes = await fetch(`https://api.sumup.com/v0.1/checkouts/${encodeURIComponent(checkoutId)}`, {
          headers: { Authorization: `Bearer ${m.activeApiKey}` },
        });
        const chkData: any = await chkRes.json().catch(() => ({}));
        if (!chkRes.ok) {
          return res.status(chkRes.status || 502).json({
            success: false,
            error: chkData?.message || "Erreur vérification paiement SumUp.",
          });
        }
        isPaid = String(chkData?.status || "").toUpperCase() === "PAID";
        if (!isPaid) {
          return res.json({ success: true, paid: false, status: chkData?.status || "PENDING", testMode: m.testMode });
        }
        const firstTx = Array.isArray(chkData?.transactions)
          ? chkData.transactions.find((t: any) => String(t?.status).toUpperCase() === "SUCCESSFUL") || chkData.transactions[0]
          : null;
        txId = firstTx?.id || chkData?.transaction_id || "";
        txCode = firstTx?.transaction_code || chkData?.transaction_code || "";

        if (sumupCustomerId) {
          const instRes = await fetch(
            `https://api.sumup.com/v0.1/customers/${encodeURIComponent(sumupCustomerId)}/payment-instruments`,
            { headers: { Authorization: `Bearer ${m.activeApiKey}` } }
          );
          if (instRes.ok) {
            const instruments: any = await instRes.json().catch(() => []);
            const list = Array.isArray(instruments) ? instruments : instruments?.items || [];
            const activeCard = list.find((pi: any) => pi?.active !== false && pi?.token) || list[0];
            if (activeCard) {
              token = String(activeCard.token || "");
              cardBrand = String(activeCard?.card?.type || "CARTE");
              cardLast4 = String(activeCard?.card?.last_4_digits || "");
            }
          }
        }
      }

      const now = Date.now();
      const updateExistingSubId = String(req.body?.updateExistingSubId || "").trim();
      let confirmedSubscription: any = null;

      if (updateExistingSubId) {
        const existingSubs = loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE);
        const existingTarget =
          existingSubs.find((s: any) => s.id === updateExistingSubId) ||
          (draftSub && draftSub.id === updateExistingSubId ? draftSub : null);

        if (existingTarget) {
          const wasPastDue = existingTarget.status === "past_due";
          const nextSeq =
            (Array.isArray(existingTarget.billingHistory)
              ? existingTarget.billingHistory.filter((e: any) => e?.status === "PAID").length
              : 0) + 1;
          const updateEvent = {
            id: `evt_card_upd_${now}`,
            type: wasPastDue ? "retry" : "renewal",
            status: "PAID",
            amountCents: Number(existingTarget.amountCents || 0),
            paymentProvider: "sumup",
            checkoutId,
            transactionId: txId || undefined,
            transactionCode: txCode || undefined,
            invoiceNumber: `FAC-${existingTarget.subscriptionNumber || existingTarget.id}-${String(nextSeq).padStart(2, "0")}`,
            isTest: Boolean(m.testMode || isSimulated || existingTarget.isTest),
            at: now,
          };

          confirmedSubscription = {
            ...existingTarget,
            paymentProvider: "sumup",
            status: "active",
            sumupCustomerId: sumupCustomerId || existingTarget.sumupCustomerId,
            sumupPaymentToken: token || existingTarget.sumupPaymentToken,
            sumupCheckoutId: checkoutId,
            cardBrand: cardBrand || "CARTE",
            cardLast4: cardLast4 || existingTarget.cardLast4,
            failedAttempts: 0,
            lastError: undefined,
            lastChargedAt: now,
            currentPeriodStartAt: now,
            nextBillingAt: addOneMonthMs(now),
            billingHistory: [
              updateEvent,
              ...(Array.isArray(existingTarget.billingHistory) ? existingTarget.billingHistory : []),
            ].slice(0, 100),
            updatedAt: now,
          };

          const idx = existingSubs.findIndex((s: any) => s.id === confirmedSubscription.id);
          if (idx >= 0) existingSubs[idx] = confirmedSubscription;
          else existingSubs.unshift(confirmedSubscription);
          saveJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE, existingSubs);
          syncSubscriberAccessOnServer(
            confirmedSubscription.customerEmail,
            confirmedSubscription.customer?.fullName,
            true,
            existingSubs
          );
        }
      } else if (draftSub && typeof draftSub === "object" && draftSub.id) {
        const isFixedOneTime =
          draftSub.interval === "one_time" ||
          draftSub.planType === "fixed_1_month" ||
          draftSub.planType === "fixed_3_months";
        const durationM = Number(draftSub.durationMonths || (draftSub.planType === "fixed_3_months" ? 3 : 1));
        const initEvent = {
          id: `evt_init_${now}`,
          type: "initial",
          status: "PAID",
          amountCents: Number(draftSub.amountCents || 0),
          paymentProvider: "sumup",
          checkoutId,
          transactionId: txId || undefined,
          transactionCode: txCode || undefined,
          invoiceNumber: `FAC-${draftSub.subscriptionNumber || draftSub.id}-01`,
          isTest: Boolean(m.testMode || isSimulated),
          at: now,
        };
        const nextEndMs = isFixedOneTime
          ? new Date(new Date(now).getFullYear(), new Date(now).getMonth() + 1 + durationM, 1).getTime()
          : addOneMonthMs(now);
        const checkEd = validateMailClubCheckoutServer({
          planType: draftSub.planType,
          formulaId: draftSub.formulaId,
          formulaName: draftSub.formulaName,
          editionId: draftSub.editionId,
          editionMonthKey: draftSub.editionMonthKey,
          mailClubSettings: loadSharedMailClubSettings(),
        });
        confirmedSubscription = {
          ...draftSub,
          editionId: checkEd.editionId || draftSub.editionId,
          editionMonthKey: checkEd.editionMonthKey || draftSub.editionMonthKey,
          editionMonthKeys: checkEd.editionMonthKeys.length > 0 ? checkEd.editionMonthKeys : draftSub.editionMonthKeys,
          paymentProvider: "sumup",
          status: "active",
          cancelAtPeriodEnd: isFixedOneTime ? true : Boolean(draftSub.cancelAtPeriodEnd),
          sumupCustomerId: sumupCustomerId || draftSub.sumupCustomerId,
          sumupPaymentToken: token || draftSub.sumupPaymentToken,
          sumupCheckoutId: checkoutId,
          cardBrand: cardBrand || draftSub.cardBrand,
          cardLast4: cardLast4 || draftSub.cardLast4,
          isTest: Boolean(m.testMode || isSimulated),
          startedAt: now,
          currentPeriodStartAt: now,
          lastChargedAt: now,
          nextBillingAt: Number(draftSub.nextBillingAt || nextEndMs),
          failedAttempts: 0,
          billingHistory: [initEvent],
          updatedAt: now,
        };
        const existingSubs = loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE);
        if (!existingSubs.some((s: any) => s.id === confirmedSubscription.id || s.sumupCheckoutId === checkoutId)) {
          existingSubs.unshift(confirmedSubscription);
          saveJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE, existingSubs);
          if (draftSub.planType === "fixed_1_month") {
            recordSingleEditionSaleServer({
              editionId: confirmedSubscription.editionId,
              editionMonthKey: confirmedSubscription.editionMonthKey,
              formulaKey: checkEd.formulaKey,
            });
          }
          syncSubscriberAccessOnServer(
            confirmedSubscription.customerEmail,
            confirmedSubscription.customer?.fullName,
            true,
            existingSubs
          );
          void sendSubscriptionTemplatedEmailServer("subscription_confirmed", confirmedSubscription).catch((mailErr) => {
            console.warn("Subscription confirmation email async error:", mailErr);
          });
        }
      }

      return res.json({
        success: true,
        paid: true,
        status: "PAID",
        isTest: Boolean(m.testMode || isSimulated),
        sumupCustomerId,
        sumupPaymentToken: token,
        cardBrand,
        cardLast4,
        transactionId: txId,
        transactionCode: txCode,
        confirmedSubscription,
      });
    } catch (err: any) {
      console.error("Error in POST /api/sumup/subscription/verify:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur activation abonnement." });
    }
  });

  // Admin 1-click email invitation asking a subscriber to update their expired/failed card in Mon espace client
  app.post("/api/sumup/subscription/request-payment-update", async (req, res) => {
    try {
      const sub = req.body?.subscription;
      if (!sub || !sub.customerEmail) {
        return res.status(400).json({ success: false, error: "Abonnement ou e-mail client manquant." });
      }
      const fullName = sub.customer?.fullName || "Abonné(e)";
      const firstName = fullName.split(" ")[0] || fullName;
      const amountStr = `${(Number(sub.amountCents || 0) / 100).toFixed(2).replace(".", ",")} €`;
      const prefix = sub.isTest ? "[TEST] " : "";
      const subject = `${prefix}Mise à jour de ton moyen de paiement Mail Club (${sub.subscriptionNumber}) · Sticky & Kawaii`;
      const bodyText = `Coucou ${firstName},\n\nTon moyen de paiement associé à ton abonnement Mail Club « ${sub.formulaName} » (${sub.subscriptionNumber} · ${amountStr}/mois) nécessite une mise à jour (carte arrivée à expiration ou refusée par ta banque).\n\nPour conserver ton abonnement actif sans interruption :\n- Connecte-toi à ton Espace client : https://stickyandkawaii.eu/mon-compte\n- Dans la rubrique « Mon abonnement Mail Club », clique sur le bouton « 💳 Modifier mon mode de paiement » pour enregistrer ta nouvelle carte en toute sécurité (3D Secure SumUp ou PayPal).\n\nPar sécurité bancaire, je n'ai jamais accès à tes numéros de carte et seul(e) toi peux valider ta nouvelle carte depuis ton espace.\n\nÀ très vite dans ta boîte aux lettres !\nSticky & Kawaii`;

      const mailRes = await dispatchShopEmail({
        to: sub.customerEmail,
        subject,
        text: bodyText,
      });

      res.json({
        success: true,
        sent: mailRes.sent,
        provider: mailRes.provider,
        error: mailRes.error,
      });
    } catch (err: any) {
      console.error("Error in POST /api/sumup/subscription/request-payment-update:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur lors de l'envoi de l'e-mail." });
    }
  });

  app.post("/api/sumup/subscription/charge-renewal", async (req, res) => {
    try {
      const subscriptionId = String(req.body?.subscriptionId || "").trim();
      let sub = req.body?.subscription;
      if (!sub && subscriptionId) {
        const allSubs = loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE);
        sub = allSubs.find((s: any) => s.id === subscriptionId);
      }
      if (!sub) {
        return res.status(404).json({ success: false, error: "Abonnement introuvable." });
      }
      const result = await processSingleSubscriptionRenewal(sub, req.body?.simulatedOutcome);
      res.json({ success: true, ...result });
    } catch (err: any) {
      console.error("Error in POST /api/sumup/subscription/charge-renewal:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur renouvellement abonnement." });
    }
  });

  app.post("/api/sumup/subscription/run-due", async (_req, res) => {
    try {
      const summary = await runDueSubscriptionRenewalsServer();
      res.json({ success: true, ...summary });
    } catch (err: any) {
      console.error("Error in POST /api/sumup/subscription/run-due:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur traitement échéances." });
    }
  });

  app.post("/api/sumup/subscription/cancel", async (req, res) => {
    try {
      const m = resolveSumupMode();
      const subscriptionId = String(req.body?.subscriptionId || "").trim();
      const cancelMode = req.body?.cancelMode === "immediate" ? "immediate" : "period_end";
      const cancelReason = String(req.body?.cancelReason || "").trim().slice(0, 400);

      const allSubs = loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE);
      let target = req.body?.subscription || allSubs.find((s: any) => s.id === subscriptionId);
      const sumupCustomerId = String(req.body?.sumupCustomerId || target?.sumupCustomerId || "").trim();
      const sumupPaymentToken = String(req.body?.sumupPaymentToken || target?.sumupPaymentToken || "").trim();
      const isTest = Boolean(req.body?.isTest || target?.isTest || sumupPaymentToken.startsWith("tok_test_"));

      if (cancelMode === "immediate" && !isTest && m.activeApiKey && sumupCustomerId && sumupPaymentToken) {
        await fetch(
          `https://api.sumup.com/v0.1/customers/${encodeURIComponent(sumupCustomerId)}/payment-instruments/${encodeURIComponent(sumupPaymentToken)}`,
          {
            method: "DELETE",
            headers: { Authorization: `Bearer ${m.activeApiKey}` },
          }
        ).catch(() => {});
      }

      const now = Date.now();
      let updatedSub = target;
      if (target) {
        updatedSub = {
          ...target,
          status: cancelMode === "immediate" ? "cancelled" : target.status,
          cancelAtPeriodEnd: cancelMode === "period_end" ? true : false,
          cancelledAt: cancelMode === "immediate" ? now : target.cancelledAt,
          cancelReason: cancelReason || target.cancelReason,
          updatedAt: now,
        };
        const idx = allSubs.findIndex((s: any) => s.id === updatedSub.id);
        if (idx >= 0) allSubs[idx] = updatedSub;
        else allSubs.unshift(updatedSub);
        saveJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE, allSubs);

        if (cancelMode === "immediate") {
          syncSubscriberAccessOnServer(updatedSub.customerEmail, updatedSub.customer?.fullName, false, allSubs);
        }
        await sendSubscriptionTemplatedEmailServer("subscription_cancelled", updatedSub).catch(() => {});
      }

      res.json({ success: true, subscription: updatedSub, cancelMode });
    } catch (err: any) {
      console.error("Error in POST /api/sumup/subscription/cancel:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur résiliation." });
    }
  });

  // Helper: fetch live Mail Club formulas from Firestore (never trust client prices)
  async function loadServerMailClubFormulas(): Promise<
    { id: string; name: string; baseAmountCents: number; priceLabel: string }[]
  > {
    const fallback = [
      { id: "formule-lettre", name: "Voyageur", baseAmountCents: 1200, priceLabel: "12 € / mois" },
      { id: "formule-mousquetaires", name: "Résident", baseAmountCents: 1600, priceLabel: "16 € / mois" },
    ];
    try {
      const fsDoc = await fetchFirestoreDocServer("mail_club_settings", "default");
      const rawFormulas = Array.isArray(fsDoc?.formulas) ? fsDoc.formulas : [];
      const parsed = rawFormulas
        .map((f: any) => {
          const id = String(f?.id || "").trim();
          const name = String(f?.name || "").trim();
          const priceLabel = String(f?.priceLabel || "").trim();
          const numMatch = /(\d+(?:[.,]\d{1,2})?)/.exec(priceLabel);
          const euros = numMatch ? Number(numMatch[1].replace(",", ".")) : 0;
          const baseAmountCents = Number.isFinite(euros) && euros > 0 ? Math.round(euros * 100) : 0;
          if (!id || !name || baseAmountCents <= 0) return null;
          return { id, name, baseAmountCents, priceLabel };
        })
        .filter(Boolean) as { id: string; name: string; baseAmountCents: number; priceLabel: string }[];
      return parsed.length > 0 ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  function addMonthsToTimestamp(baseMs: number, months: number): number {
    const d = new Date(baseMs);
    const day = d.getDate();
    d.setMonth(d.getMonth() + months);
    if (d.getDate() < day) d.setDate(0);
    return d.getTime();
  }

  function computeNextMonthStartMs(referenceMs: number): number {
    const d = new Date(referenceMs);
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    d.setHours(9, 0, 0, 0);
    return d.getTime();
  }

  // Authenticated member self-service endpoint (address, next-month formula change, timed pause, manual renewal)
  app.post("/api/sumup/subscription/self-service", async (req, res) => {
    try {
      const authUser = await verifyFirebaseAuthRequest(req);
      if (!authUser) {
        return res.status(401).json({ success: false, error: "Connexion requise pour gérer ton abonnement." });
      }

      const subscriptionId = String(req.body?.subscriptionId || "").trim();
      const action = String(req.body?.action || "").trim();
      if (!subscriptionId || !/^[a-zA-Z0-9_-]{3,120}$/.test(subscriptionId)) {
        return res.status(400).json({ success: false, error: "Identifiant d’abonnement invalide." });
      }

      const allSubs = loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE);
      let target: any = allSubs.find((s: any) => s.id === subscriptionId) || null;
      if (!target) {
        const fsSub = await fetchFirestoreDocServer("shop_subscriptions", subscriptionId).catch(() => null);
        if (fsSub && fsSub.id) target = fsSub;
      }
      if (!target) {
        return res.status(404).json({ success: false, error: "Abonnement introuvable." });
      }

      const ownerEmail = String(target.customerEmail || target.customer?.email || "").trim().toLowerCase();
      const ownerUid = String(target.customerUid || "").trim();
      const isOwner =
        (ownerEmail && ownerEmail === authUser.email) ||
        (ownerUid && ownerUid === authUser.uid) ||
        authUser.isAdmin;
      if (!isOwner) {
        return res.status(403).json({ success: false, error: "Accès refusé à cet abonnement." });
      }

      if (target.status === "cancelled") {
        return res.status(400).json({ success: false, error: "Cet abonnement est résilié." });
      }

      const now = Date.now();
      let updatedSub: any = { ...target };
      let message = "Abonnement mis à jour.";

      if (action === "update_address") {
        const addr1 = String(req.body?.addressLine1 || "").trim().slice(0, 180);
        const postalCode = String(req.body?.postalCode || "").trim().slice(0, 20);
        const city = String(req.body?.city || "").trim().slice(0, 100);
        const countryCode = String(req.body?.countryCode || "FR").trim().toUpperCase().slice(0, 2);
        if (!addr1 || !postalCode || !city) {
          return res.status(400).json({ success: false, error: "Renseigne l’adresse, le code postal et la ville." });
        }
        updatedSub.customer = {
          ...(target.customer || {}),
          addressLine1: addr1,
          postalCode,
          city,
          countryCode: /^[A-Z]{2}$/.test(countryCode) ? countryCode : "FR",
        };
        message = "Adresse de livraison du Mail Club mise à jour !";
      } else if (action === "change_formula") {
        const targetFormulaId = String(req.body?.targetFormulaId || "").trim();
        const formulas = await loadServerMailClubFormulas();
        const nextFormula = formulas.find(
          (f) => f.id === targetFormulaId || f.name.toLowerCase() === targetFormulaId.toLowerCase()
        );
        if (!nextFormula) {
          return res.status(400).json({ success: false, error: "Formule introuvable." });
        }
        if (
          nextFormula.id === target.formulaId ||
          nextFormula.name.toLowerCase() === String(target.formulaName || "").toLowerCase()
        ) {
          return res.status(400).json({ success: false, error: "Tu es déjà sur cette formule." });
        }
        const effectiveAt =
          target.nextBillingAt && Number(target.nextBillingAt) > now
            ? Number(target.nextBillingAt)
            : computeNextMonthStartMs(now);
        const shippingCents = Number(target.shippingCents || 0);
        updatedSub.pendingFormulaId = nextFormula.id;
        updatedSub.pendingFormulaName = nextFormula.name;
        updatedSub.pendingBaseAmountCents = nextFormula.baseAmountCents;
        updatedSub.pendingAmountCents = nextFormula.baseAmountCents + shippingCents;
        updatedSub.pendingFormulaEffectiveAt = effectiveAt;
        updatedSub.pendingFormulaRequestedAt = now;
        const effectiveDateStr = new Date(effectiveAt).toLocaleDateString("fr-FR");
        message = `Changement vers la formule ${nextFormula.name} enregistré : il prendra effet le ${effectiveDateStr}.`;
      } else if (action === "cancel_formula_change") {
        updatedSub.pendingFormulaId = undefined;
        updatedSub.pendingFormulaName = undefined;
        updatedSub.pendingBaseAmountCents = undefined;
        updatedSub.pendingAmountCents = undefined;
        updatedSub.pendingFormulaEffectiveAt = undefined;
        updatedSub.pendingFormulaRequestedAt = undefined;
        message = "Changement de formule annulé : tu conserves ta formule actuelle.";
      } else if (action === "set_pause") {
        const rawMonths = Number(req.body?.months ?? 0);
        const allowedMonths = new Set([0, 1, 2, 3, 6]);
        if (!allowedMonths.has(rawMonths)) {
          return res.status(400).json({ success: false, error: "Durée de pause invalide (1, 2, 3, 6 mois ou libre)." });
        }
        updatedSub.status = "paused";
        updatedSub.pausedAt = now;
        if (rawMonths > 0) {
          const baseStart =
            target.nextBillingAt && Number(target.nextBillingAt) > now ? Number(target.nextBillingAt) : now;
          updatedSub.pauseMonths = rawMonths;
          updatedSub.pausedUntil = addMonthsToTimestamp(baseStart, rawMonths);
          const resumeStr = new Date(updatedSub.pausedUntil).toLocaleDateString("fr-FR");
          message = `Ton abonnement est en pause pour ${rawMonths} mois (reprise prévue le ${resumeStr}). Tes tampons et archives sont conservés.`;
        } else {
          updatedSub.pauseMonths = undefined;
          updatedSub.pausedUntil = undefined;
          message =
            "Ton abonnement est en pause sans reprise automatique. Tu pourras le reprendre manuellement quand tu le souhaites, sans perdre tes tampons ni tes archives.";
        }
      } else if (action === "resume") {
        updatedSub.status = "active";
        updatedSub.pausedAt = undefined;
        updatedSub.pauseMonths = undefined;
        updatedSub.pausedUntil = undefined;
        if (!updatedSub.nextBillingAt || Number(updatedSub.nextBillingAt) <= now) {
          updatedSub.nextBillingAt = addOneMonthMs(now);
        }
        message = `Ton abonnement ${updatedSub.subscriptionNumber} est de nouveau actif !`;
      } else {
        return res.status(400).json({ success: false, error: "Action non reconnue." });
      }

      updatedSub.updatedAt = now;

      const idx = allSubs.findIndex((s: any) => s.id === updatedSub.id);
      if (idx >= 0) allSubs[idx] = updatedSub;
      else allSubs.unshift(updatedSub);
      saveJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE, allSubs);

      if (action === "resume" || action === "set_pause") {
        syncSubscriberAccessOnServer(
          updatedSub.customerEmail,
          updatedSub.customer?.fullName,
          updatedSub.status === "active",
          allSubs
        );
      }

      return res.json({ success: true, subscription: updatedSub, message });
    } catch (err: any) {
      console.error("Error in POST /api/sumup/subscription/self-service:", err);
      return res.status(500).json({ success: false, error: err?.message || "Erreur lors de la mise à jour." });
    }
  });

  // Safe background scheduler: check due Mail Club renewals every 60 minutes
  setInterval(() => {
    runDueSubscriptionRenewalsServer().catch((err) =>
      console.warn("Scheduled subscription renewal check warning:", err?.message || err)
    );
  }, 60 * 60 * 1000);

  // =========================================================================
  // PAYPAL REST v2 / ISOLATED SANDBOX INTEGRATION (ORDERS & MAIL CLUB)
  // =========================================================================
  function resolvePaypalMode() {
    const rawFlag = (process.env.PAYPAL_TEST_MODE ?? "false").trim().toLowerCase();
    const isExplicitSandbox = rawFlag === "true" || rawFlag === "1" || rawFlag === "sandbox";
    const prodClientId = (process.env.PAYPAL_CLIENT_ID || "").trim();
    const prodSecret = (process.env.PAYPAL_CLIENT_SECRET || "").trim();
    const sandboxClientId = (process.env.PAYPAL_SANDBOX_CLIENT_ID || "").trim();
    const sandboxSecret = (process.env.PAYPAL_SANDBOX_CLIENT_SECRET || "").trim();
    const currency = (process.env.PAYPAL_CURRENCY || "EUR").trim().toUpperCase().slice(0, 3);

    if (isExplicitSandbox) {
      if (sandboxClientId && sandboxSecret) {
        return {
          mode: "paypal_sandbox_api",
          testMode: true,
          blocked: false,
          safeTestGuaranteed: true,
          isOfficialApi: true,
          baseUrl: "https://api-m.sandbox.paypal.com",
          activeClientId: sandboxClientId,
          activeSecret: sandboxSecret,
          hasRealCredentials: Boolean(prodClientId && prodSecret),
          hasSandboxCredentials: true,
          currency,
        };
      }
    }

    // Default to live production mode
    const hasLive = Boolean(prodClientId && prodSecret);
    return {
      mode: "live",
      testMode: false,
      blocked: false,
      safeTestGuaranteed: false,
      isOfficialApi: hasLive,
      baseUrl: "https://api-m.paypal.com",
      activeClientId: hasLive ? prodClientId : "prod_paypal_client",
      activeSecret: hasLive ? prodSecret : "prod_paypal_secret",
      hasRealCredentials: hasLive,
      hasSandboxCredentials: Boolean(sandboxClientId && sandboxSecret),
      currency,
    };
  }

  async function getPaypalAccessToken(m: ReturnType<typeof resolvePaypalMode>) {
    const authStr = Buffer.from(`${m.activeClientId}:${m.activeSecret}`).toString("base64");
    const r = await fetch(`${m.baseUrl}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${authStr}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    });
    const d: any = await r.json().catch(() => ({}));
    if (!r.ok || !d?.access_token) {
      throw new Error(d?.error_description || d?.error || "Impossible d'authentifier le serveur auprès de PayPal.");
    }
    return String(d.access_token);
  }

  app.get("/api/paypal/status", (_req, res) => {
    const m = resolvePaypalMode();
    res.json({
      configured: !m.blocked,
      enabled: true,
      mode: m.mode,
      testMode: m.testMode,
      blocked: m.blocked,
      safeTestGuaranteed: m.safeTestGuaranteed,
      isOfficialApi: m.isOfficialApi,
      clientId: m.isOfficialApi ? m.activeClientId : "",
      currency: m.currency,
      hasRealCredentials: m.hasRealCredentials,
      hasSandboxCredentials: m.hasSandboxCredentials,
    });
  });

  app.post("/api/paypal/create-order", async (req, res) => {
    try {
      const m = resolvePaypalMode();
      if (m.blocked) {
        return res.status(503).json({
          success: false,
          code: "PAYPAL_MODE_BLOCKED",
          error:
            "PayPal est configuré en mode production mais PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET manquent.",
        });
      }

      const body = req.body || {};
      const amountCents = Number(body.amountCents);
      if (!Number.isFinite(amountCents) || amountCents <= 0) {
        return res.status(400).json({ success: false, error: "Montant invalide pour PayPal." });
      }
      const orderRef = String(body.orderNumber || `SK-${Date.now()}`).slice(0, 90);
      const currency = String(body.currency || m.currency || "EUR").toUpperCase().slice(0, 3);

      if (m.mode === "sandbox_simulator") {
        const testOrderId = `pp_ord_test_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
        return res.json({
          success: true,
          paypalOrderId: testOrderId,
          mode: "sandbox_simulator",
          testMode: true,
          safeTestGuaranteed: true,
          isOfficialApi: false,
          clientId: "",
          currency,
        });
      }

      const accessToken = await getPaypalAccessToken(m);
      const valueStr = (amountCents / 100).toFixed(2);
      const ppRes = await fetch(`${m.baseUrl}/v2/checkout/orders`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          intent: "CAPTURE",
          purchase_units: [
            {
              reference_id: orderRef,
              description: String(body.description || `Commande Sticky & Kawaii ${orderRef}`).slice(0, 127),
              amount: {
                currency_code: currency,
                value: valueStr,
              },
            },
          ],
        }),
      });
      const ppData: any = await ppRes.json().catch(() => ({}));
      if (!ppRes.ok || !ppData?.id) {
        return res.status(ppRes.status || 502).json({
          success: false,
          error: ppData?.message || ppData?.details?.[0]?.description || "Impossible de créer l'ordre PayPal.",
        });
      }

      return res.json({
        success: true,
        paypalOrderId: ppData.id,
        mode: m.mode,
        testMode: m.testMode,
        safeTestGuaranteed: m.safeTestGuaranteed,
        isOfficialApi: true,
        clientId: m.activeClientId,
        currency,
      });
    } catch (err: any) {
      console.error("Error in POST /api/paypal/create-order:", err);
      res.status(500).json({ success: false, error: err?.message || "Erreur serveur PayPal." });
    }
  });

  app.post("/api/paypal/capture-order", async (req, res) => {
    try {
      const m = resolvePaypalMode();
      const paypalOrderId = String(req.body?.paypalOrderId || "").trim();
      if (!paypalOrderId) {
        return res.status(400).json({ success: false, error: "paypalOrderId manquant." });
      }
      const isSimulated = paypalOrderId.startsWith("pp_ord_test_");
      const simulatedOutcome = String(req.body?.simulatedOutcome || "PAID").toUpperCase();

      let captureId = "";
      let payerEmail = "";
      let isPaid = false;

      if (isSimulated) {
        if (!m.testMode) {
          return res.status(403).json({ success: false, error: "Simulations PayPal désactivées en production." });
        }
        if (simulatedOutcome === "FAILED" || simulatedOutcome === "REFUSED") {
          return res.json({
            success: true,
            paid: false,
            status: "FAILED",
            testMode: true,
            message: "Paiement PayPal test simulé comme refusé.",
          });
        }
        if (simulatedOutcome === "CANCELLED" || simulatedOutcome === "CANCELED") {
          return res.json({
            success: true,
            paid: false,
            status: "CANCELLED",
            testMode: true,
            message: "Paiement PayPal test annulé par le client.",
          });
        }
        isPaid = true;
        captureId = `pp_cap_test_${Date.now()}`;
        payerEmail = String(req.body?.order?.customer?.email || "sandbox@paypal.test");
      } else {
        if (!m.activeClientId || !m.activeSecret) {
          return res.status(503).json({ success: false, error: "Identifiants PayPal non configurés." });
        }
        const accessToken = await getPaypalAccessToken(m);
        const capRes = await fetch(
          `${m.baseUrl}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
          }
        );
        const capData: any = await capRes.json().catch(() => ({}));
        if (!capRes.ok) {
          return res.status(capRes.status || 502).json({
            success: false,
            error: capData?.message || "Impossible de capturer le paiement PayPal.",
          });
        }
        const status = String(capData?.status || "").toUpperCase();
        isPaid = status === "COMPLETED";
        if (!isPaid) {
          return res.json({ success: true, paid: false, status: status || "PENDING", testMode: m.testMode });
        }
        const firstCapture = capData?.purchase_units?.[0]?.payments?.captures?.[0];
        captureId = String(firstCapture?.id || "");
        payerEmail = String(capData?.payer?.email_address || "");
      }

      const orderPayload = req.body?.order;
      const now = Date.now();
      let confirmedOrder: any = null;
      let updatedProducts: any[] | undefined = undefined;
      if (orderPayload && typeof orderPayload === "object" && orderPayload.id) {
        const isTestOrder = m.testMode || isSimulated;
        const baseConfirmedOrder = {
          ...orderPayload,
          paymentProvider: "paypal",
          paypalOrderId,
          paypalCaptureId: captureId || undefined,
          paypalPayerEmail: payerEmail || undefined,
          invoiceNumber: orderPayload.invoiceNumber || `FAC-${orderPayload.orderNumber || orderPayload.id}`,
          paymentStatus: "PAID",
          fulfillmentStatus: "paid_to_prepare",
          isTestOrder: Boolean(isTestOrder),
          testModeType: isSimulated ? "sandbox_simulator" : isTestOrder ? "paypal_sandbox_api" : undefined,
          paidAt: now,
          updatedAt: now,
        };

        const existingOrders = loadSharedShopOrders();
        const alreadyStored = existingOrders.find(
          (o) => o.id === baseConfirmedOrder.id || o.paypalOrderId === paypalOrderId
        );
        if (!alreadyStored) {
          const processed = processOrderBoxesAndDeductStock(baseConfirmedOrder, isTestOrder);
          confirmedOrder = processed.sanitizedOrder;
          updatedProducts = processed.updatedProducts;

          existingOrders.unshift(confirmedOrder);
          saveSharedShopOrders(existingOrders);

          const savedSettings = loadSharedShopSettings();
          const company = savedSettings?.companySettings || {};
          const adminEmail = String(company.adminNotificationEmail || "stickyandkawaii@gmail.com").trim();
          const prefix = isTestOrder ? "[TEST PAYPAL] " : "";
          const totalFormatted = `${(confirmedOrder.totalCents / 100).toFixed(2).replace(".", ",")} €`;
          const itemsListText = formatOrderItemsEmailSummary(confirmedOrder);
          const replaceVars = (tpl: string) =>
            tpl
              .replace(/\{nom_client\}/g, confirmedOrder.customer?.fullName || "Client")
              .replace(/\{email_client\}/g, confirmedOrder.customer?.email || "")
              .replace(/\{numero_commande\}/g, confirmedOrder.orderNumber || confirmedOrder.id)
              .replace(/\{montant_total\}/g, totalFormatted)
              .replace(/\{liste_articles\}/g, itemsListText)
              .replace(/\{mode_livraison\}/g, confirmedOrder.shippingLabel || "")
              .replace(/\{adresse_livraison\}/g, `${confirmedOrder.customer?.addressLine1 || ""}, ${confirmedOrder.customer?.postalCode || ""} ${confirmedOrder.customer?.city || ""}`);

          const customerTpl = company.emailTemplates?.order_confirmation_customer;
          if (confirmedOrder.customer?.email && customerTpl?.enabled !== false) {
            void dispatchShopEmail({
              to: confirmedOrder.customer.email,
              subject: `${prefix}${replaceVars(customerTpl?.subject || "Confirmation de ta commande {numero_commande} · Sticky & Kawaii")}`,
              text: replaceVars(customerTpl?.body || `Coucou {nom_client} !\n\nMerci pour ta commande {numero_commande} réglée via PayPal (${totalFormatted}).\n\nArticles :\n{liste_articles}`),
            }).catch(() => {});
          }
          const adminTpl = company.emailTemplates?.new_order_admin;
          if (adminEmail && adminTpl?.enabled !== false) {
            void dispatchShopEmail({
              to: adminEmail,
              subject: `${prefix}${replaceVars(adminTpl?.subject || "Nouvelle commande PayPal {numero_commande} ({montant_total}) · Sticky & Kawaii")}`,
              text: replaceVars(adminTpl?.body || `Nouvelle commande PayPal reçue !\nNuméro : {numero_commande}\nClient : {nom_client} ({email_client})\nTotal : {montant_total}\n\nArticles :\n{liste_articles}`),
            }).catch(() => {});
          }
        } else {
          confirmedOrder = alreadyStored;
        }
      }

      res.json({
        success: true,
        paid: true,
        status: "PAID",
        testMode: m.testMode || isSimulated,
        paypalOrderId,
        paypalCaptureId: captureId,
        paypalPayerEmail: payerEmail,
        confirmedOrder,
        updatedProducts,
      });
    } catch (err: any) {
      console.error("Error in POST /api/paypal/capture-order:", err);
      res.status(500).json({ success: false, error: err?.message || "Erreur capture PayPal." });
    }
  });

  app.post("/api/paypal/refund", async (req, res) => {
    try {
      const m = resolvePaypalMode();
      const captureId = String(req.body?.captureId || "").trim();
      const amountCents = Number(req.body?.amountCents || 0);
      const currency = String(req.body?.currency || m.currency || "EUR").toUpperCase().slice(0, 3);
      const isTestOrder = Boolean(req.body?.isTestOrder) || m.testMode || captureId.startsWith("pp_cap_test_");

      if (!Number.isFinite(amountCents) || amountCents <= 0) {
        return res.status(400).json({ success: false, error: "Montant de remboursement invalide." });
      }
      if (isTestOrder) {
        return res.json({
          success: true,
          simulated: true,
          refundId: `pp_ref_test_${Date.now()}`,
          amountCents,
          message: "Remboursement PayPal simulé avec succès (mode test).",
        });
      }
      if (!captureId || !m.activeClientId || !m.activeSecret) {
        return res.status(400).json({ success: false, error: "Capture PayPal ou identifiants API manquants." });
      }
      const accessToken = await getPaypalAccessToken(m);
      const ppRes = await fetch(`${m.baseUrl}/v2/payments/captures/${encodeURIComponent(captureId)}/refund`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: { value: (amountCents / 100).toFixed(2), currency_code: currency },
          note_to_payer: String(req.body?.reason || "Remboursement Sticky & Kawaii").slice(0, 255),
        }),
      });
      const ppData: any = await ppRes.json().catch(() => ({}));
      if (!ppRes.ok) {
        return res.status(ppRes.status || 502).json({
          success: false,
          error: ppData?.message || "PayPal a refusé le remboursement.",
        });
      }
      res.json({
        success: true,
        simulated: false,
        refundId: ppData?.id || `pp_ref_live_${Date.now()}`,
        amountCents,
      });
    } catch (err: any) {
      console.error("Error in POST /api/paypal/refund:", err);
      res.status(500).json({ success: false, error: err?.message || "Erreur serveur remboursement PayPal." });
    }
  });

  app.post("/api/paypal/subscription/setup", async (req, res) => {
    try {
      const m = resolvePaypalMode();
      if (m.blocked) {
        return res.status(503).json({
          success: false,
          error: "PayPal en production nécessite PAYPAL_CLIENT_ID et PAYPAL_CLIENT_SECRET.",
        });
      }
      const body = req.body || {};
      const amountCents = Number(body.amountCents);
      const customer = body.customer || {};
      const email = String(customer.email || "").trim().toLowerCase();
      if (!Number.isFinite(amountCents) || amountCents <= 0 || !email.includes("@")) {
        return res.status(400).json({ success: false, error: "Montant ou e-mail client invalide." });
      }
      const subscriptionNumber = String(body.subscriptionNumber || `ABO-${Date.now().toString().slice(-6)}`).slice(0, 60);
      const ppEditionCheck = validateMailClubCheckoutServer({
        planType: body.planType,
        formulaId: body.formulaId,
        formulaName: body.formulaName,
        editionId: body.editionId,
        editionMonthKey: body.editionMonthKey,
        mailClubSettings: loadSharedMailClubSettings(),
      });
      if (!ppEditionCheck.ok) {
        return res.status(ppEditionCheck.statusCode || 400).json({
          success: false,
          error: ppEditionCheck.error || "Cette édition n’est pas disponible à la commande.",
        });
      }
      const currency = String(body.currency || m.currency || "EUR").toUpperCase().slice(0, 3);

      if (m.mode === "sandbox_simulator") {
        const testOrderId = `pp_sub_test_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
        return res.json({
          success: true,
          mode: "sandbox_simulator",
          testMode: true,
          safeTestGuaranteed: true,
          isOfficialApi: false,
          clientId: "",
          paypalOrderId: testOrderId,
          subscriptionNumber,
          editionId: ppEditionCheck.editionId,
          editionMonthKey: ppEditionCheck.editionMonthKey,
          editionMonthKeys: ppEditionCheck.editionMonthKeys,
          currency,
        });
      }

      const accessToken = await getPaypalAccessToken(m);
      const ppRes = await fetch(`${m.baseUrl}/v2/checkout/orders`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          intent: "CAPTURE",
          purchase_units: [
            {
              reference_id: subscriptionNumber,
              description: String(body.description || `Mail Club Sticky — ${body.formulaName || ""}`).slice(0, 127),
              amount: {
                currency_code: currency,
                value: (amountCents / 100).toFixed(2),
              },
            },
          ],
        }),
      });
      const ppData: any = await ppRes.json().catch(() => ({}));
      if (!ppRes.ok || !ppData?.id) {
        return res.status(ppRes.status || 502).json({
          success: false,
          error: ppData?.message || "Impossible d'initialiser le paiement PayPal pour le Mail Club.",
        });
      }

      res.json({
        success: true,
        mode: m.mode,
        testMode: m.testMode,
        safeTestGuaranteed: m.safeTestGuaranteed,
        isOfficialApi: true,
        clientId: m.activeClientId,
        paypalOrderId: ppData.id,
        subscriptionNumber,
        editionId: ppEditionCheck.editionId,
        editionMonthKey: ppEditionCheck.editionMonthKey,
        editionMonthKeys: ppEditionCheck.editionMonthKeys,
        currency,
      });
    } catch (err: any) {
      console.error("Error in POST /api/paypal/subscription/setup:", err);
      res.status(500).json({ success: false, error: err?.message || "Erreur setup PayPal Mail Club." });
    }
  });

  app.post("/api/paypal/subscription/verify", async (req, res) => {
    try {
      const m = resolvePaypalMode();
      const paypalOrderId = String(req.body?.paypalOrderId || "").trim();
      const simulatedOutcome = String(req.body?.simulatedOutcome || "PAID").toUpperCase();
      const draftSub = req.body?.subscription;

      if (!paypalOrderId) {
        return res.status(400).json({ success: false, error: "paypalOrderId manquant." });
      }
      const isSimulated = paypalOrderId.startsWith("pp_sub_test_");
      let captureId = "";
      let payerEmail = "";

      if (isSimulated) {
        if (!m.testMode) {
          return res.status(403).json({ success: false, error: "Simulations PayPal désactivées hors mode test." });
        }
        if (simulatedOutcome === "FAILED" || simulatedOutcome === "CANCELLED") {
          return res.json({
            success: true,
            paid: false,
            status: simulatedOutcome,
            testMode: true,
            message:
              simulatedOutcome === "FAILED"
                ? "Paiement PayPal test simulé comme refusé."
                : "Paiement PayPal test annulé.",
          });
        }
        captureId = `pp_cap_sub_test_${Date.now()}`;
        payerEmail = String(draftSub?.customerEmail || "sandbox@paypal.test");
      } else {
        if (!m.activeClientId || !m.activeSecret) {
          return res.status(503).json({ success: false, error: "Identifiants PayPal manquants." });
        }
        const accessToken = await getPaypalAccessToken(m);
        const capRes = await fetch(
          `${m.baseUrl}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
          }
        );
        const capData: any = await capRes.json().catch(() => ({}));
        if (!capRes.ok) {
          return res.status(capRes.status || 502).json({
            success: false,
            error: capData?.message || "Erreur capture PayPal.",
          });
        }
        if (String(capData?.status || "").toUpperCase() !== "COMPLETED") {
          return res.json({ success: true, paid: false, status: capData?.status || "PENDING", testMode: m.testMode });
        }
        captureId = String(capData?.purchase_units?.[0]?.payments?.captures?.[0]?.id || "");
        payerEmail = String(capData?.payer?.email_address || draftSub?.customerEmail || "");
      }

      const now = Date.now();
      let confirmedSubscription: any = null;
      if (draftSub && typeof draftSub === "object" && draftSub.id) {
        const isFixedOneTime =
          draftSub.interval === "one_time" ||
          draftSub.planType === "fixed_1_month" ||
          draftSub.planType === "fixed_3_months";
        const durationM = Number(draftSub.durationMonths || (draftSub.planType === "fixed_3_months" ? 3 : 1));
        const initEvent = {
          id: `evt_init_${now}`,
          type: "initial",
          status: "PAID",
          amountCents: Number(draftSub.amountCents || 0),
          paymentProvider: "paypal",
          paypalOrderId,
          paypalCaptureId: captureId || undefined,
          invoiceNumber: `FAC-${draftSub.subscriptionNumber || draftSub.id}-01`,
          isTest: Boolean(m.testMode || isSimulated),
          at: now,
        };
        const nextEndMs = isFixedOneTime
          ? new Date(new Date(now).getFullYear(), new Date(now).getMonth() + 1 + durationM, 1).getTime()
          : addOneMonthMs(now);

        const ppCheckEd = validateMailClubCheckoutServer({
          planType: draftSub.planType,
          formulaId: draftSub.formulaId,
          formulaName: draftSub.formulaName,
          editionId: draftSub.editionId,
          editionMonthKey: draftSub.editionMonthKey,
          mailClubSettings: loadSharedMailClubSettings(),
        });
        confirmedSubscription = {
          ...draftSub,
          editionId: ppCheckEd.editionId || draftSub.editionId,
          editionMonthKey: ppCheckEd.editionMonthKey || draftSub.editionMonthKey,
          editionMonthKeys: ppCheckEd.editionMonthKeys.length > 0 ? ppCheckEd.editionMonthKeys : draftSub.editionMonthKeys,
          paymentProvider: "paypal",
          paypalOrderId,
          paypalCaptureId: captureId || undefined,
          paypalPayerEmail: payerEmail || draftSub.customerEmail,
          status: "active",
          cancelAtPeriodEnd: isFixedOneTime ? true : Boolean(draftSub.cancelAtPeriodEnd),
          isTest: Boolean(m.testMode || isSimulated),
          startedAt: now,
          currentPeriodStartAt: now,
          lastChargedAt: now,
          nextBillingAt: Number(draftSub.nextBillingAt || nextEndMs),
          failedAttempts: 0,
          billingHistory: [initEvent],
          updatedAt: now,
        };

        const existingSubs = loadJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE);
        if (!existingSubs.some((s: any) => s.id === confirmedSubscription.id || s.paypalOrderId === paypalOrderId)) {
          existingSubs.unshift(confirmedSubscription);
          saveJsonArrayFile(SHARED_SHOP_SUBSCRIPTIONS_FILE, existingSubs);
          if (draftSub.planType === "fixed_1_month") {
            recordSingleEditionSaleServer({
              editionId: confirmedSubscription.editionId,
              editionMonthKey: confirmedSubscription.editionMonthKey,
              formulaKey: ppCheckEd.formulaKey,
            });
          }
          syncSubscriberAccessOnServer(
            confirmedSubscription.customerEmail,
            confirmedSubscription.customer?.fullName,
            true,
            existingSubs
          );
          void sendSubscriptionTemplatedEmailServer("subscription_confirmed", confirmedSubscription).catch((mailErr) => {
            console.warn("PayPal subscription confirmation email async error:", mailErr);
          });
        }
      }

      res.json({
        success: true,
        paid: true,
        status: "PAID",
        isTest: Boolean(m.testMode || isSimulated),
        paypalOrderId,
        paypalCaptureId: captureId,
        paypalPayerEmail: payerEmail,
        confirmedSubscription,
      });
    } catch (err: any) {
      console.error("Error in POST /api/paypal/subscription/verify:", err);
      res.status(500).json({ success: false, error: err?.message || "Erreur activation PayPal." });
    }
  });

  function extractSumupProductsFromHtml(html: string, sourceUrl: string) {
    const found: any[] = [];
    const seenNames = new Set<string>();
    const toCents = (val: any): number => {
      if (typeof val === "number" && Number.isFinite(val)) {
        return val > 500 && Number.isInteger(val) ? Math.round(val) : Math.round(val * 100);
      }
      const cleaned = String(val || "")
        .replace(/[^\d.,]/g, "")
        .replace(",", ".");
      const n = parseFloat(cleaned);
      return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
    };
    const resolveImg = (rawImg: string): string => {
      if (!rawImg) return "";
      try {
        return new URL(rawImg, sourceUrl).toString();
      } catch (e) {
        return rawImg;
      }
    };
    const pushCandidate = (cand: any) => {
      const name = String(cand?.name || "").trim();
      if (!name || seenNames.has(name.toLowerCase())) return;
      seenNames.add(name.toLowerCase());
      found.push({
        name,
        description: String(cand?.description || "").trim(),
        priceCents: toCents(cand?.priceCents ?? cand?.price ?? 0),
        imageUrl: resolveImg(String(cand?.imageUrl || cand?.image || "")),
        sumupSourceUrl: cand?.url ? resolveImg(String(cand.url)) : sourceUrl,
      });
    };

    // 1. JSON-LD blocks (Product / ItemList)
    const jsonLdMatches = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
    for (const m of jsonLdMatches) {
      try {
        const parsed = JSON.parse(m[1]);
        const nodes = Array.isArray(parsed) ? parsed : [parsed];
        for (const node of nodes) {
          if (node?.["@type"] === "Product") {
            const offer = Array.isArray(node.offers) ? node.offers[0] : node.offers;
            const img = Array.isArray(node.image) ? node.image[0] : node.image;
            pushCandidate({
              name: node.name,
              description: node.description,
              price: offer?.price,
              image: typeof img === "string" ? img : img?.url,
              url: offer?.url || node.url || sourceUrl,
            });
          } else if (node?.["@type"] === "ItemList" && Array.isArray(node.itemListElement)) {
            for (const el of node.itemListElement) {
              const item = el?.item || el;
              if (item?.name) {
                const offer = Array.isArray(item.offers) ? item.offers[0] : item.offers;
                const img = Array.isArray(item.image) ? item.image[0] : item.image;
                pushCandidate({
                  name: item.name,
                  description: item.description,
                  price: offer?.price,
                  image: typeof img === "string" ? img : img?.url,
                  url: item.url || sourceUrl,
                });
              }
            }
          }
        }
      } catch (e) {}
    }

    // 2. Fallback OpenGraph meta tags for single SumUp product page
    if (found.length === 0) {
      const getMeta = (prop: string) => {
        const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, "i");
        const revRe = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, "i");
        return (html.match(re)?.[1] || html.match(revRe)?.[1] || "").trim();
      };
      const ogTitle = getMeta("og:title") || html.match(/<title>([^<]+)<\/title>/i)?.[1] || "";
      const ogDesc = getMeta("og:description") || getMeta("description");
      const ogImg = getMeta("og:image");
      const ogPrice = getMeta("product:price:amount") || getMeta("og:price:amount");
      if (ogTitle && (ogPrice || ogImg)) {
        pushCandidate({
          name: ogTitle.replace(/\s*\|\s*Sticky.*$/i, "").trim(),
          description: ogDesc,
          price: ogPrice,
          image: ogImg,
          url: sourceUrl,
        });
      }
    }

    // Extract discovered product links on catalog pages so Admin can import linked pages one-by-one if needed
    const linkMatches = html.matchAll(/href=["']([^"']*\/(?:produit|product|products|produits)\/[^"'#?]+)["']/gi);
    const productUrls = new Set<string>();
    for (const lm of linkMatches) {
      try {
        productUrls.add(new URL(lm[1], sourceUrl).toString());
      } catch (e) {}
    }

    return { items: found, discoveredLinks: Array.from(productUrls).slice(0, 60) };
  }

  app.post("/api/shop/import-sumup", async (req, res) => {
    try {
      const rawUrl = String(req.body?.url || "").trim();
      if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
        return res.status(400).json({
          success: false,
          error: "Indiquez une URL valide commençant par https:// (ex : https://stickyandkawaii.eu/produits).",
        });
      }

      const fetchPage = async (target: string) => {
        const r = await fetch(target, {
          headers: {
            "User-Agent": "StickyKawaiiShopImporter/1.0 (+https://stickyandkawaii.eu)",
            Accept: "text/html,application/xhtml+xml",
          },
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.text();
      };

      const html = await fetchPage(rawUrl);
      const parsed = extractSumupProductsFromHtml(html, rawUrl);

      // If catalog page listed individual product URLs and returned <= 1 item directly, fetch up to 15 linked product pages
      if (parsed.discoveredLinks.length > 0 && parsed.items.length <= 1) {
        const batchLinks = parsed.discoveredLinks.slice(0, 15);
        const subResults = await Promise.all(
          batchLinks.map(async (link) => {
            try {
              const subHtml = await fetchPage(link);
              return extractSumupProductsFromHtml(subHtml, link).items;
            } catch (e) {
              return [];
            }
          })
        );
        const seen = new Set(parsed.items.map((it) => it.name.toLowerCase()));
        subResults.flat().forEach((it) => {
          if (it?.name && !seen.has(it.name.toLowerCase())) {
            seen.add(it.name.toLowerCase());
            parsed.items.push(it);
          }
        });
      }

      res.json({
        success: true,
        items: parsed.items,
        discoveredLinks: parsed.discoveredLinks,
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: `Impossible de lire cette page SumUp (${err.message}). Vous pouvez aussi importer via un fichier CSV.`,
      });
    }
  });

  // =========================================================================
  // SERVER-SIDE PUBLIC SITE SNAPSHOT CACHE (10-MIN TTL + DISK BACKUP FALLBACK)
  // Shields Firestore from visitor read bursts and protects storefront if Firestore is unavailable
  // =========================================================================
  const decodeServerFsValue = (val: any): any => {
    if (!val || typeof val !== "object") return null;
    if ("stringValue" in val) return String(val.stringValue);
    if ("booleanValue" in val) return Boolean(val.booleanValue);
    if ("integerValue" in val) return Number(val.integerValue);
    if ("doubleValue" in val) return Number(val.doubleValue);
    if ("nullValue" in val) return null;
    if ("timestampValue" in val) return String(val.timestampValue);
    if ("arrayValue" in val) {
      const items = Array.isArray(val.arrayValue?.values) ? val.arrayValue.values : [];
      return items.map((item: any) => decodeServerFsValue(item));
    }
    if ("mapValue" in val) {
      const fields = val.mapValue?.fields || {};
      const obj: Record<string, any> = {};
      for (const [k, v] of Object.entries(fields)) {
        obj[k] = decodeServerFsValue(v);
      }
      return obj;
    }
    return null;
  };

  const deserializeServerFs = (obj: any): any => {
    if (obj === null || obj === undefined || typeof obj !== "object") return obj;
    if (typeof obj._fs_nested_array_ === "string") {
      try {
        return deserializeServerFs(JSON.parse(obj._fs_nested_array_));
      } catch {
        return obj._fs_nested_array_;
      }
    }
    if (Array.isArray(obj)) return obj.map((item) => deserializeServerFs(item));
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj)) {
      out[k] = deserializeServerFs(v);
    }
    return out;
  };

  const decodeServerFsFields = (fields: any): any => {
    if (!fields || typeof fields !== "object") return null;
    const decoded: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      decoded[k] = decodeServerFsValue(v);
    }
    return deserializeServerFs(decoded);
  };

  const fetchServerPublicSnapshotFromFirestore = async (): Promise<any> => {
    let fbCfg: any = null;
    try {
      const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
      if (fs.existsSync(cfgPath)) {
        fbCfg = JSON.parse(fs.readFileSync(cfgPath, "utf-8"));
      }
    } catch {}
    if (!fbCfg?.projectId) return null;

    const dbId = fbCfg.firestoreDatabaseId || "(default)";
    const apiKey = fbCfg.apiKey || "";
    const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(dbId)}/documents`;
    const keyParam = apiKey ? `?key=${encodeURIComponent(apiKey)}` : "";

    const fetchDoc = async (col: string, docId: string) => {
      const res = await fetch(`${base}/${encodeURIComponent(col)}/${encodeURIComponent(docId)}${keyParam}`);
      if (!res.ok) return null;
      const json: any = await res.json().catch(() => null);
      return decodeServerFsFields(json?.fields);
    };

    const fetchActiveProducts = async () => {
      const res = await fetch(`${base}:runQuery${keyParam}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: "shop_products" }],
            where: {
              fieldFilter: {
                field: { fieldPath: "status" },
                op: "EQUAL",
                value: { stringValue: "active" },
              },
            },
            limit: 200,
          },
        }),
      });
      if (!res.ok) return null;
      const rows: any = await res.json().catch(() => null);
      if (!Array.isArray(rows)) return null;
      const products: any[] = [];
      for (const row of rows) {
        if (row?.document?.fields) {
          const parsed = decodeServerFsFields(row.document.fields);
          if (parsed && parsed.id) products.push(parsed);
        }
      }
      return products;
    };

    const [homeSettings, shopSettings, shopProducts, mailClubSettings, contactSettings, adventSettings] =
      await Promise.all([
        fetchDoc("home_settings", "default").catch(() => null),
        fetchDoc("shop_settings", "default").catch(() => null),
        fetchActiveProducts().catch(() => null),
        fetchDoc("mail_club_settings", "default").catch(() => null),
        fetchDoc("contact_settings", "default").catch(() => null),
        fetchDoc("advent_settings", "global").catch(() => null),
      ]);

    const hasAnyRealData = Boolean(
      homeSettings ||
        shopSettings ||
        (Array.isArray(shopProducts) && shopProducts.length > 0) ||
        mailClubSettings
    );
    if (!hasAnyRealData) return null;

    return {
      ok: true,
      fetchedAt: Date.now(),
      stale: false,
      homeSettings: homeSettings || null,
      shopSettings: shopSettings || null,
      shopProducts: Array.isArray(shopProducts) ? shopProducts : null,
      mailClubSettings: mailClubSettings || null,
      contactSettings: contactSettings || null,
      adventSettings: adventSettings || null,
    };
  };

  app.get("/api/public-snapshot", async (_req, res) => {
    try {
      const now = Date.now();
      if (publicSnapshotMemCache && now - publicSnapshotFetchedAt < PUBLIC_SNAPSHOT_TTL_MS) {
        res.setHeader("Cache-Control", "public, max-age=120");
        res.setHeader("X-SK-Snapshot", "ram-fresh");
        return res.json(publicSnapshotMemCache);
      }

      if (!publicSnapshotInFlight) {
        publicSnapshotInFlight = fetchServerPublicSnapshotFromFirestore().finally(() => {
          publicSnapshotInFlight = null;
        });
      }
      const liveSnapshot = await publicSnapshotInFlight;

      if (liveSnapshot && liveSnapshot.ok) {
        publicSnapshotMemCache = liveSnapshot;
        publicSnapshotFetchedAt = Date.now();
        saveDiskPublicSnapshot(liveSnapshot);
        res.setHeader("Cache-Control", "public, max-age=120");
        res.setHeader("X-SK-Snapshot", "firestore-live");
        return res.json(liveSnapshot);
      }

      // Firestore unavailable / quota exceeded: serve last known good RAM or disk backup!
      const fallback = publicSnapshotMemCache || loadDiskPublicSnapshot();
      if (fallback && fallback.ok) {
        res.setHeader("Cache-Control", "public, max-age=60");
        res.setHeader("X-SK-Snapshot", "disk-backup-stale");
        return res.json({ ...fallback, stale: true });
      }

      return res.status(503).json({ ok: false, unavailable: true });
    } catch {
      const fallback = publicSnapshotMemCache || loadDiskPublicSnapshot();
      if (fallback && fallback.ok) {
        return res.json({ ...fallback, stale: true });
      }
      return res.status(503).json({ ok: false, unavailable: true });
    }
  });

  app.post("/api/public-snapshot/invalidate", async (req, res) => {
    const authUser = await verifyFirebaseAuthRequest(req);
    if (!authUser || !authUser.isAdmin) {
      return res.status(403).json({ ok: false, error: "Non autorisé." });
    }
    const now = Date.now();
    if (now - publicSnapshotLastInvalidatedAt < 3000) {
      return res.json({ ok: true, throttled: true });
    }
    publicSnapshotLastInvalidatedAt = now;
    // Reset freshness timestamp only; keep publicSnapshotMemCache & disk file intact as fallback!
    publicSnapshotFetchedAt = 0;
    return res.json({ ok: true });
  });

  registerTreasureHuntRoutes(app, {
    verifyFirebaseAuthRequest,
    loadSharedShopProducts,
  });

  registerValbrumeMapRoutes(app, {
    verifyFirebaseAuthRequest,
  });

  let viteServer: any = null;
  if (process.env.NODE_ENV !== "production") {
    const { createServer } = await import("vite");
    viteServer = await createServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: {
          ignored: [
            "**/data/**",
            "**/dist/**",
            "**/backups/**",
            "**/uploaded_rewards/**",
            "**/.aistudio/**",
            "**/shared_*.json",
          ],
        },
      },
      appType: "spa",
    });
    app.use(viteServer.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0, s-maxage=0');
          res.setHeader('CDN-Cache-Control', 'no-store, no-cache');
          res.setHeader('Cloudflare-CDN-Cache-Control', 'no-store, no-cache');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        } else if (/[\\/]assets[\\/].+-[A-Za-z0-9_-]{6,}\.(js|mjs|css|woff2?|webp|png|jpe?g|svg)$/i.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      }
    }));
    app.get("*", (req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0, s-maxage=0');
      res.setHeader('CDN-Cache-Control', 'no-store, no-cache');
      res.setHeader('Cloudflare-CDN-Cache-Control', 'no-store, no-cache');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const httpServer = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Serveur GameCraft Studio en écoute sur http://localhost:${PORT}`);
  });

  httpServer.on("error", (err) => {
    console.error("[Server] HTTP server error:", err);
  });

  let shuttingDown = false;
  const gracefulShutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    const forceExitTimer = setTimeout(() => process.exit(0), 1000);
    forceExitTimer.unref();
    try {
      httpServer.close(() => {});
      if (typeof (httpServer as any).closeAllConnections === "function") {
        (httpServer as any).closeAllConnections();
      }
    } catch {}
    try {
      if (viteServer && typeof viteServer.close === "function") {
        await Promise.race([
          viteServer.close(),
          new Promise((resolve) => setTimeout(resolve, 600)),
        ]);
      }
    } catch {}
    process.exit(0);
  };

  process.once("SIGTERM", () => {
    void gracefulShutdown();
  });
  process.once("SIGINT", () => {
    void gracefulShutdown();
  });
}

startServer().catch((err) => {
  console.error("Fatal error starting server:", err);
  process.exit(1);
});
