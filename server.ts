import express from "express";
import path from "path";
import fs from "fs";
import https from "https";
import crypto from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import {
  resolveEffectiveProductPricing,
  evaluatePromoCodeExtended,
} from "./src/utils/shopPricing";
import {
  getEligibleShippingRules,
  computeRuleShippingCents,
} from "./src/data/defaultShopSettings";

dotenv.config();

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
const CONTACT_MESSAGES_FILE = path.join(process.cwd(), "shared_contact_messages.json");
const CONTACT_SETTINGS_FILE = path.join(process.cwd(), "shared_contact_settings.json");
const SHOP_PRODUCTS_FILE = path.join(process.cwd(), "shared_shop_products.json");
const SHOP_SETTINGS_FILE = path.join(process.cwd(), "shared_shop_settings.json");
const SHOP_ORDERS_FILE = path.join(process.cwd(), "shared_shop_orders.json");
const SHOP_FLASH_SALES_FILE = path.join(process.cwd(), "shared_shop_flash_sales.json");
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
    title: "Le Coffre de Janvier",
    monthLabel: "Janvier",
    description:
      "Saisissez le code secret à 4 chiffres décrypté dans votre courrier de Janvier pour déverrouiller le coffre et vérifier votre résultat.",
    interactionType: "vault_code",
    accessType: "public",
    isDraft: false,
    createdAt: 1767225600000,
    updatedAt: 1767225600000,
    config: {
      codeLength: 4,
      secretCode: "2026",
      maxAttempts: 0,
      wrongCodeMessage: "Ce code ne correspond pas au coffre de Janvier. Vérifiez votre décryptage et réessayez.",
      soundEnabled: true,
    },
    resultPage: {
      headline: "Le coffre de Janvier est ouvert !",
      subtitle: "Courrier du Mail Club · Édition de Janvier",
      body: "Félicitations ! Vous avez trouvé la bonne combinaison du coffre postal.\n\nVoici votre contenu exclusif réservé aux lecteurs attentifs du Mail Club.",
      ctaLabel: "Visiter la boutique Sticky & Kawaii",
      ctaUrl: "https://stickyandkawaii.eu",
      stampTitle: "Bureau de Poste Sticky & Kawaii · Janvier",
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

function isDeletedGameServer(g: any): boolean {
  if (!g) return false;
  const deletedIds = loadDeletedGameIds();
  if (deletedIds.length === 0) return false;
  const id = String(g.id || '').toLowerCase().trim();
  const shortCode = String(g.shortCode || '').toLowerCase().trim();
  const rawId = id.replace('game-', '');
  return deletedIds.includes(id) || deletedIds.includes(shortCode) || deletedIds.includes(rawId) || deletedIds.includes(`game-${rawId}`);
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
  const PORT = Number(process.env.PORT) || 3000;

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

  // Prevent browser, Cloudflare & proxy caching of dynamic app files and responses
  app.use((req, res, next) => {
    if (/\.(woff2?|ttf|otf|eot)(\?.*)?$/i.test(req.path)) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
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

      const games = loadSharedGames();
      const existingIdx = games.findIndex(g => 
        (incomingGame.id && g.id === incomingGame.id) || 
        (incomingGame.shortCode && g.shortCode === incomingGame.shortCode)
      );

      if (existingIdx >= 0) {
        games[existingIdx] = { ...games[existingIdx], ...incomingGame };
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

  app.get("/api/post-interactions", (req, res) => {
    try {
      const interactions = loadSharedPostInteractions();
      const deletedIds = loadDeletedPostIds();
      res.json({ success: true, interactions, deletedIds });
    } catch (err: any) {
      console.error("Error in GET /api/post-interactions:", err);
      res.status(500).json({ success: false, error: err.message });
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

  app.post("/api/post-logs", (req, res) => {
    try {
      const incoming = req.body?.log || req.body;
      if (!incoming || !incoming.interactionId) {
        return res.status(400).json({ success: false, error: "Log postal invalide." });
      }

      const logRecord = {
        id: incoming.id || `plog-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        interactionId: incoming.interactionId,
        interactionTitle: incoming.interactionTitle || "Interaction Mail Club",
        visitorEmail: incoming.visitorEmail || incoming.playerEmail || "Visiteur anonyme",
        enteredCode: incoming.enteredCode || "",
        completedAt: incoming.completedAt || incoming.unlockedAt || Date.now(),
      };

      const logs = loadSharedPostLogs();
      logs.unshift(logRecord);
      saveSharedPostLogs(logs);

      // Increment unlocksCount on the matching interaction
      const list = loadSharedPostInteractions();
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

      res.json({ success: true, log: logRecord });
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
      res.json({ success: true, settings: saved });
    } catch (err: any) {
      console.error("Error in POST /api/home-settings:", err);
      res.status(500).json({ success: false, error: err.message });
    }
  };

  app.get("/api/home-settings", handleGetHomeSettings);
  app.post("/api/home-settings", handlePostHomeSettings);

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
      const cleanGames = (Array.isArray(games) ? games.filter(g => !isSampleGameServer(g) && !isDeletedGameServer(g)) : loadSharedGames())
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      const cleanScores = Array.isArray(scores) ? scores : loadSharedScores();
      const cleanSubscribers = Array.isArray(subscribers) ? subscribers : loadSharedSubscribers();

      if (Array.isArray(games)) {
        // Any game previously known on the server that is NOT in cleanGames is marked as deleted
        const previousGames = loadSharedGames();
        const incomingIds = new Set(cleanGames.map(g => String(g.id || '').toLowerCase().trim()));
        let deletedIds = loadDeletedGameIds();
        let changed = false;

        for (const prev of previousGames) {
          const prevId = String(prev.id || '').toLowerCase().trim();
          const prevShort = String(prev.shortCode || '').toLowerCase().trim();
          const rawId = prevId.replace('game-', '');
          if (prevId && !incomingIds.has(prevId) && !incomingIds.has(prevShort) && !incomingIds.has(rawId)) {
            deletedIds.push(prevId, prevShort, rawId, `game-${rawId}`);
            changed = true;
          }
        }

        if (changed) {
          saveDeletedGameIds(deletedIds);
        }
      }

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

      const validGames = importedGames.filter(g => g && g.title && !isSampleGameServer(g));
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

          const mailHtml = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #FFE4E6; border-radius: 16px; background-color: #FFFDFD;">
              <div style="text-align: center; margin-bottom: 20px;">
                <h1 style="color: #E11D48; font-size: 24px; margin-bottom: 6px;">🎉 Félicitations ${firstName || ''} !</h1>
                <p style="color: #64748B; font-size: 14px;">Votre participation à la Roue de la Fortune Sticky & Kawaii est un succès !</p>
              </div>

              <div style="background-color: #FFF0F3; border: 2px dashed #FF758F; border-radius: 12px; padding: 18px; text-align: center; margin: 20px 0;">
                <p style="font-size: 12px; text-transform: uppercase; font-weight: bold; color: #FF758F; margin: 0 0 6px 0;">Votre Gain Remporté</p>
                <h2 style="color: #9F1239; font-size: 20px; margin: 0 0 10px 0;">${prizeName}</h2>
                ${prizeCode ? `
                  <div style="display: inline-block; background-color: #FFFFFF; border: 1px solid #FECDD3; border-radius: 8px; padding: 8px 16px; font-size: 18px; font-weight: bold; color: #E11D48; letter-spacing: 2px;">
                    ${prizeCode}
                  </div>
                ` : ''}
                ${prizeInstructions ? `<p style="font-size: 12px; color: #475569; margin-top: 10px;">${prizeInstructions}</p>` : ''}
              </div>

              <div style="text-align: center; margin-top: 25px;">
                <a href="https://stickyandkawaii.eu" style="display: inline-block; background-color: #FF758F; color: #FFFFFF; font-weight: bold; padding: 12px 24px; border-radius: 20px; text-decoration: none; font-size: 14px;">
                  Visiter la boutique Sticky & Kawaii
                </a>
              </div>

              <hr style="border: none; border-top: 1px solid #FFE4E6; margin: 30px 0 15px 0;" />
              <p style="text-align: center; font-size: 11px; color: #94A3B8;">
                Cet e-mail automatique vous a été envoyé par <strong>contact@stickyandkawaii.eu</strong> suite à votre tirage à la Roue de la Fortune.
              </p>
            </div>
          `;

          await transporter.sendMail({
            from: `"Sticky & Kawaii" <${smtpUser}>`,
            to: email,
            subject: `Félicitations ${firstName || ''} ! Voici votre gain à la Roue de la Fortune 🎁`,
            html: mailHtml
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
      const htmlMessage = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #FFE4E6; border-radius: 16px; background-color: #FFFDFD; line-height: 1.6; color: #334155;">
          <div style="text-align: center; margin-bottom: 25px; border-bottom: 1px solid #FFE4E6; padding-bottom: 15px;">
            <h1 style="color: #E11D48; font-size: 22px; margin: 0;">📬 Club des Mousquetaires</h1>
            <p style="color: #64748B; font-size: 13px; margin: 5px 0 0 0;">The Snail's Gazette • Salle de jeux</p>
          </div>
          <div style="white-space: pre-wrap; font-size: 15px; color: #334155;">
            ${message.replace(/\n/g, '<br/>')}
          </div>
          <hr style="border: none; border-top: 1px solid #FFE4E6; margin: 30px 0 15px 0;" />
          <p style="text-align: center; font-size: 11px; color: #94A3B8; margin: 0;">
            Cet e-mail a été envoyé à tous les abonnés inscrits du Club des Mousquetaires.
          </p>
        </div>
      `;

      await transporter.sendMail({
        from: `"The Snail's Gazette" <${smtpUser}>`,
        to: smtpUser, // To sender so they get a copy, and BCC to others
        bcc: emails,
        subject: subject,
        text: message,
        html: htmlMessage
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

        const alertHtml = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 2px solid #F43F5E; border-radius: 16px; background-color: #FFFDFD;">
            <div style="text-align: center; margin-bottom: 20px; border-bottom: 1px solid #FFE4E6; padding-bottom: 15px;">
              <h1 style="color: #E11D48; font-size: 22px; margin: 0;">🚨 Demande de suppression de compte</h1>
              <p style="color: #64748B; font-size: 13px; margin: 5px 0 0 0;">The Snail's Gazette • Espace Admin</p>
            </div>

            <div style="background-color: #FFF5F5; border: 1px solid #FECDD3; border-radius: 12px; padding: 18px; margin: 20px 0;">
              <p style="margin: 0 0 10px 0; font-size: 14px; color: #334155;">Un membre vient de demander la suppression définitive de son compte :</p>
              <ul style="margin: 0; padding-left: 20px; font-size: 14px; color: #1E293B;">
                <li style="margin-bottom: 6px;"><strong>Prénom :</strong> ${firstName || 'Non renseigné'}</li>
                <li><strong>Adresse E-mail :</strong> <a href="mailto:${email}" style="color: #E11D48; font-weight: bold;">${email}</a></li>
              </ul>
            </div>

            <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 15px; font-size: 13px; color: #475569; line-height: 1.5;">
              💡 <strong>Que devez-vous faire ?</strong><br/>
              Vous pouvez maintenant supprimer définitivement ce membre et toutes ses données associées en vous rendant dans votre <strong>Espace Admin</strong>, sous l'onglet <strong>Statistiques</strong>.
            </div>

            <div style="text-align: center; margin-top: 25px;">
              <a href="https://stickyandkawaii.eu" style="display: inline-block; background-color: #E11D48; color: #FFFFFF; font-weight: bold; padding: 12px 24px; border-radius: 20px; text-decoration: none; font-size: 14px; shadow: 0 2px 4px rgba(0,0,0,0.1);">
                Accéder à l'Espace Admin
              </a>
            </div>

            <hr style="border: none; border-top: 1px solid #FFE4E6; margin: 30px 0 15px 0;" />
            <p style="text-align: center; font-size: 11px; color: #94A3B8; margin: 0;">
              Cet e-mail automatique vous a été envoyé par la Gazette de l'Escargot (The Snail's Gazette).
            </p>
          </div>
        `;

        await transporter.sendMail({
          from: `"The Snail's Gazette" <${smtpUser}>`,
          to: adminEmails.join(','),
          subject: `🚨 Demande de suppression de compte : ${firstName || email}`,
          html: alertHtml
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
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 500px; padding: 20px; border: 1px solid #FFE4E6; border-radius: 12px; background: #FFFDFD;">
            <h2 style="color: #E11D48;">Connexion SMTP Opérationnelle !</h2>
            <p>Ce message confirme que les e-mails automatiques de la Roue de la Fortune partiront correctement depuis <strong>${smtpUser}</strong> vers vos abonnés.</p>
            <p style="font-size: 12px; color: #64748B;">Date du test : ${new Date().toLocaleString('fr-FR')}</p>
          </div>
        `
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

          const htmlBody = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E5DDD0; border-radius: 14px; background: #FAF7F2; color: #1E1B18;">
              <p style="font-size: 12px; font-weight: bold; color: #C83E4D; margin: 0 0 8px 0;">Nouveau message · Contactez-moi Sticky &amp; Kawaii</p>
              <h2 style="margin: 0 0 16px 0; font-size: 20px;">${escapeContactHtml(cleanSubject)}</h2>
              <div style="background: #FFFFFF; border: 1px solid #E5DDD0; border-radius: 10px; padding: 16px; margin-bottom: 16px; font-size: 14px; line-height: 1.6;">
                <p style="margin: 0 0 6px 0;"><strong>De :</strong> ${escapeContactHtml(cleanName)} (${escapeContactHtml(cleanEmail)})</p>
                <p style="margin: 0 0 6px 0;"><strong>Sujet :</strong> ${escapeContactHtml(topicLabels[cleanTopic] || cleanTopic)}</p>
                ${cleanOrder ? `<p style="margin: 0 0 6px 0;"><strong>Référence :</strong> ${escapeContactHtml(cleanOrder)}</p>` : ""}
                <hr style="border: none; border-top: 1px solid #E5DDD0; margin: 12px 0;" />
                <div style="white-space: pre-wrap;">${escapeContactHtml(cleanMessage)}</div>
              </div>
              <p style="font-size: 12px; color: #5C534A; margin: 0;">Répondez directement à cet e-mail pour écrire à ${escapeContactHtml(cleanName)}.</p>
            </div>
          `;

          await transporter.sendMail({
            from: `"Atelier Sticky & Kawaii" <${smtpUser}>`,
            to: Array.from(new Set(recipients)).join(","),
            replyTo: cleanEmail,
            subject: `[Contact · ${topicLabels[cleanTopic] || cleanTopic}] ${cleanSubject}`,
            text: `De: ${cleanName} <${cleanEmail}>\nSujet: ${topicLabels[cleanTopic] || cleanTopic}\n${cleanOrder ? `Référence: ${cleanOrder}\n` : ""}\n${cleanMessage}`,
            html: htmlBody,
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
  function loadSharedShopProducts(): any[] {
    try {
      if (fs.existsSync(SHOP_PRODUCTS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(SHOP_PRODUCTS_FILE, "utf-8"));
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  }

  function saveSharedShopProducts(list: any[]) {
    try {
      const clean = Array.isArray(list) ? list : [];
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

  app.get("/api/shop/products", (_req, res) => {
    try {
      res.json({ success: true, products: loadSharedShopProducts() });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/shop/products", (req, res) => {
    try {
      const incoming = req.body?.products;
      if (Array.isArray(incoming)) {
        saveSharedShopProducts(incoming);
        return res.json({ success: true, products: incoming });
      }
      const single = req.body?.product;
      if (!single || !single.id) {
        return res.status(400).json({ success: false, error: "Produit invalide." });
      }
      const list = loadSharedShopProducts();
      const idx = list.findIndex((p) => p.id === single.id);
      if (idx >= 0) list[idx] = single;
      else list.unshift(single);
      saveSharedShopProducts(list);
      res.json({ success: true, product: single });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.delete("/api/shop/products/:id", (req, res) => {
    try {
      const cleanId = decodeURIComponent(req.params.id).trim();
      const next = loadSharedShopProducts().filter((p) => p.id !== cleanId);
      saveSharedShopProducts(next);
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

  function loadSharedShopFlashSales(): any[] {
    try {
      if (fs.existsSync(SHOP_FLASH_SALES_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(SHOP_FLASH_SALES_FILE, "utf-8"));
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  }

  function saveSharedShopFlashSales(list: any[]) {
    try {
      fs.writeFileSync(SHOP_FLASH_SALES_FILE, JSON.stringify(Array.isArray(list) ? list : [], null, 2), "utf-8");
    } catch (e) {
      console.error("Error writing shared_shop_flash_sales.json:", e);
    }
  }

  app.get("/api/shop/flash-sales", (_req, res) => {
    try {
      res.json({ success: true, flashSales: loadSharedShopFlashSales() });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/shop/flash-sales", (req, res) => {
    try {
      const incoming = req.body?.flashSales;
      if (Array.isArray(incoming)) {
        saveSharedShopFlashSales(incoming);
        return res.json({ success: true, flashSales: incoming });
      }
      const single = req.body?.flashSale;
      if (!single || !single.id) {
        return res.status(400).json({ success: false, error: "Vente flash invalide." });
      }
      const list = loadSharedShopFlashSales();
      const idx = list.findIndex((f) => f.id === single.id);
      if (idx >= 0) list[idx] = single;
      else list.unshift(single);
      saveSharedShopFlashSales(list);
      res.json({ success: true, flashSale: single });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  function evaluateServerSumupConfig() {
    const rawTestMode = String(process.env.SUMUP_TEST_MODE ?? "").trim().toLowerCase();
    const currency = (process.env.SUMUP_CURRENCY || "EUR").trim().toUpperCase() || "EUR";
    const liveApiKey = (process.env.SUMUP_API_KEY || "").trim();
    const liveMerchantCode = (process.env.SUMUP_MERCHANT_CODE || "").trim();
    const sandboxApiKey = (process.env.SUMUP_SANDBOX_API_KEY || "").trim();
    const sandboxMerchantCode = (process.env.SUMUP_SANDBOX_MERCHANT_CODE || "").trim();
    const useOfficialSandbox = String(process.env.SUMUP_USE_OFFICIAL_SANDBOX || "").trim().toLowerCase() === "true";

    if (rawTestMode !== "true" && rawTestMode !== "false") {
      return {
        configured: false,
        testMode: false,
        safeTestGuaranteed: false,
        paymentMode: "blocked" as const,
        currency,
        hasRealCredentials: Boolean(liveApiKey && liveMerchantCode),
        hasSandboxCredentials: Boolean(sandboxApiKey && sandboxMerchantCode),
        merchantCodeSet: Boolean(liveMerchantCode),
        misconfiguredReason:
          "La variable SUMUP_TEST_MODE est absente ou invalide (attendu : 'true' ou 'false'). Paiement bloqué par sécurité.",
        apiKey: "",
        merchantCode: "",
      };
    }

    if (rawTestMode === "true") {
      if (useOfficialSandbox) {
        if (!sandboxApiKey || !sandboxMerchantCode) {
          return {
            configured: false,
            testMode: true,
            safeTestGuaranteed: false,
            paymentMode: "blocked" as const,
            currency,
            hasRealCredentials: Boolean(liveApiKey && liveMerchantCode),
            hasSandboxCredentials: false,
            merchantCodeSet: false,
            misconfiguredReason:
              "SUMUP_USE_OFFICIAL_SANDBOX=true requiert SUMUP_SANDBOX_API_KEY et SUMUP_SANDBOX_MERCHANT_CODE distincts.",
            apiKey: "",
            merchantCode: "",
          };
        }
        return {
          configured: true,
          testMode: true,
          safeTestGuaranteed: true,
          paymentMode: "official_sandbox" as const,
          currency,
          hasRealCredentials: Boolean(liveApiKey && liveMerchantCode),
          hasSandboxCredentials: true,
          merchantCodeSet: true,
          misconfiguredReason: null,
          apiKey: sandboxApiKey,
          merchantCode: sandboxMerchantCode,
        };
      }

      // Safe isolated simulation even when production SUMUP_API_KEY exists
      return {
        configured: true,
        testMode: true,
        safeTestGuaranteed: true,
        paymentMode: "simulation" as const,
        currency,
        hasRealCredentials: Boolean(liveApiKey && liveMerchantCode),
        hasSandboxCredentials: Boolean(sandboxApiKey && sandboxMerchantCode),
        merchantCodeSet: Boolean(liveMerchantCode),
        misconfiguredReason: null,
        apiKey: "",
        merchantCode: "",
      };
    }

    if (!liveApiKey || !liveMerchantCode) {
      return {
        configured: false,
        testMode: false,
        safeTestGuaranteed: false,
        paymentMode: "blocked" as const,
        currency,
        hasRealCredentials: false,
        hasSandboxCredentials: Boolean(sandboxApiKey && sandboxMerchantCode),
        merchantCodeSet: Boolean(liveMerchantCode),
        misconfiguredReason:
          "SUMUP_API_KEY et SUMUP_MERCHANT_CODE sont requis en mode production.",
        apiKey: "",
        merchantCode: "",
      };
    }

    return {
      configured: true,
      testMode: false,
      safeTestGuaranteed: false,
      paymentMode: "live" as const,
      currency,
      hasRealCredentials: true,
      hasSandboxCredentials: Boolean(sandboxApiKey && sandboxMerchantCode),
      merchantCodeSet: true,
      misconfiguredReason: null,
      apiKey: liveApiKey,
      merchantCode: liveMerchantCode,
    };
  }

  function signNodeQuoteToken(payloadObj: Record<string, any>): string {
    const secret = process.env.SUMUP_QUOTE_SECRET || process.env.SUMUP_API_KEY || "sk-sticky-kawaii-quote-v1";
    const payloadStr = JSON.stringify(payloadObj);
    const sig = crypto.createHmac("sha256", secret).update(payloadStr).digest("hex");
    return Buffer.from(payloadStr, "utf-8").toString("base64") + "." + sig;
  }

  function verifyNodeQuoteToken(token: string): Record<string, any> | null {
    if (!token || typeof token !== "string" || !token.includes(".")) return null;
    const [b64, sigHex] = token.split(".");
    const secret = process.env.SUMUP_QUOTE_SECRET || process.env.SUMUP_API_KEY || "sk-sticky-kawaii-quote-v1";
    try {
      const payloadStr = Buffer.from(b64, "base64").toString("utf-8");
      const expectedHex = crypto.createHmac("sha256", secret).update(payloadStr).digest("hex");
      if (sigHex !== expectedHex) return null;
      const parsed = JSON.parse(payloadStr);
      if (parsed.exp && Date.now() > parsed.exp) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function computeNodeAuthoritativeQuote(body: any) {
    const items = Array.isArray(body?.items) ? body.items : [];
    const products = loadSharedShopProducts();
    const settings = loadSharedShopSettings();
    const flashSales = loadSharedShopFlashSales();
    if (products.length === 0 || items.length === 0) {
      return { ok: true, skippedCatalogMissing: true };
    }
    const nowMs = Date.now();
    let subtotalCents = 0;
    let totalWeightGrams = 0;
    for (const item of items) {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod || prod.status !== "active") {
        return { ok: false, error: `Produit indisponible (${item.productId || "inconnu"}).` };
      }
      const qty = Math.max(1, Math.round(Number(item.quantity || 1)));
      const pricing = resolveEffectiveProductPricing(prod, item.variantId, flashSales, nowMs);
      if (pricing.stock < qty) {
        return { ok: false, error: `Stock insuffisant pour "${prod.name}".` };
      }
      subtotalCents += pricing.unitPriceCents * qty;
      totalWeightGrams += pricing.weightGrams * qty;
    }

    let discountCents = 0;
    if (body?.promoCode) {
      const promoRes = evaluatePromoCodeExtended(
        body.promoCode,
        settings?.promoCodes || [],
        subtotalCents,
        body?.customerEmail,
        nowMs
      );
      if (!promoRes.valid) {
        return { ok: false, error: promoRes.error || "Code promo invalide." };
      }
      discountCents = promoRes.discountCents;
    }

    const afterDiscount = Math.max(0, subtotalCents - discountCents);
    const rules = Array.isArray(settings?.shippingRules) ? settings.shippingRules : [];
    const eligible = getEligibleShippingRules(
      rules,
      body?.countryCode || "FR",
      afterDiscount,
      totalWeightGrams
    );
    const chosenRule = eligible.find((r) => r.id === body?.shippingRuleId) || eligible[0];
    const shippingCents = chosenRule
      ? computeRuleShippingCents(chosenRule, afterDiscount, settings?.freeShippingGlobalThresholdCents)
      : 0;
    const totalCents = Math.max(1, afterDiscount + shippingCents);
    return { ok: true, subtotalCents, discountCents, shippingCents, totalCents, totalWeightGrams };
  }

  async function sendShopEmailViaSmtpOrBrevo(params: {
    toEmail: string;
    toName?: string;
    subject: string;
    htmlContent: string;
    bcc?: string;
    replyTo?: string;
  }) {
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
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({
        from: `"Atelier Sticky & Kawaii" <${smtpUser}>`,
        to: params.toEmail,
        ...(params.bcc ? { bcc: params.bcc } : {}),
        ...(params.replyTo ? { replyTo: params.replyTo } : {}),
        subject: params.subject,
        html: params.htmlContent,
      });
      return { sent: true, transport: "smtp" };
    }

    const brevoKey = (process.env.BREVO_API_KEY || "").trim();
    if (brevoKey) {
      const r = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": brevoKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          sender: { name: "Atelier Sticky & Kawaii", email: smtpUser },
          to: [{ email: params.toEmail, ...(params.toName ? { name: params.toName } : {}) }],
          ...(params.replyTo ? { replyTo: { email: params.replyTo } } : {}),
          subject: params.subject,
          htmlContent: params.htmlContent,
        }),
      });
      if (!r.ok) {
        const d: any = await r.json().catch(() => ({}));
        return { sent: false, code: "BREVO_API_ERROR", error: d?.message || `HTTP ${r.status}` };
      }
      return { sent: true, transport: "brevo" };
    }

    return {
      sent: false,
      code: "EMAIL_NOT_CONFIGURED",
      error: "Configurez SMTP_HOST/SMTP_PASS ou BREVO_API_KEY pour envoyer des e-mails.",
    };
  }

  app.post("/api/shop/validate-promo", (req, res) => {
    try {
      const settings = loadSharedShopSettings();
      const promoEval = evaluatePromoCodeExtended(
        req.body?.code || "",
        settings?.promoCodes || [],
        Math.max(0, Math.round(Number(req.body?.subtotalCents || 0))),
        req.body?.customerEmail,
        Date.now()
      );
      res.json(promoEval);
    } catch (err: any) {
      res.status(500).json({ valid: false, discountCents: 0, error: err.message });
    }
  });

  app.post("/api/shop/send-email", async (req, res) => {
    try {
      const { toEmail, toName, subject, htmlContent, replyTo } = req.body || {};
      if (!toEmail || !subject || !htmlContent) {
        return res.status(400).json({ sent: false, error: "Champs e-mail manquants." });
      }
      const mailRes = await sendShopEmailViaSmtpOrBrevo({ toEmail, toName, subject, htmlContent, replyTo });
      res.json(mailRes);
    } catch (err: any) {
      res.status(500).json({ sent: false, error: err.message });
    }
  });

  app.post("/api/shop/brevo-sync", async (req, res) => {
    try {
      const brevoKey = (process.env.BREVO_API_KEY || "").trim();
      if (!brevoKey) {
        return res.json({
          synced: false,
          code: "BREVO_API_KEY_MISSING",
          error: "BREVO_API_KEY manquante dans .env.",
        });
      }
      const subscribers = Array.isArray(req.body?.subscribers) ? req.body.subscribers : [];
      const listId = Number(req.body?.listId || process.env.BREVO_LIST_ID || 0);
      let successCount = 0;
      let errorCount = 0;
      for (const sub of subscribers.slice(0, 200)) {
        if (!sub?.email) continue;
        const isUnsubscribed = sub.status === "unsubscribed" || !sub.consentGiven;
        const r = await fetch("https://api.brevo.com/v3/contacts", {
          method: "POST",
          headers: {
            "api-key": brevoKey,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            email: String(sub.email).trim().toLowerCase(),
            attributes: { PRENOM: sub.firstName || "", NOM: sub.lastName || "" },
            emailBlacklisted: isUnsubscribed,
            updateEnabled: true,
            ...(listId > 0 && !isUnsubscribed ? { listIds: [listId] } : {}),
            ...(listId > 0 && isUnsubscribed ? { unlinkListIds: [listId] } : {}),
          }),
        });
        if (r.ok || r.status === 204 || r.status === 201) successCount++;
        else errorCount++;
      }
      res.json({ synced: true, successCount, errorCount });
    } catch (err: any) {
      res.status(500).json({ synced: false, error: err.message });
    }
  });

  app.get("/api/sumup/status", (_req, res) => {
    const cfg = evaluateServerSumupConfig();
    res.json({
      configured: cfg.configured,
      hasRealCredentials: cfg.hasRealCredentials,
      hasSandboxCredentials: cfg.hasSandboxCredentials,
      merchantCodeSet: cfg.merchantCodeSet,
      currency: cfg.currency,
      testMode: cfg.testMode,
      safeTestGuaranteed: cfg.safeTestGuaranteed,
      paymentMode: cfg.paymentMode,
      misconfiguredReason: cfg.misconfiguredReason,
      brevoConfigured: Boolean((process.env.BREVO_API_KEY || "").trim() || (process.env.SMTP_HOST && process.env.SMTP_PASS)),
    });
  });

  app.post("/api/sumup/checkout", async (req, res) => {
    try {
      const cfg = evaluateServerSumupConfig();
      if (!cfg.configured || cfg.paymentMode === "blocked") {
        return res.status(503).json({
          success: false,
          code: "SUMUP_CONFIG_BLOCKED",
          error: cfg.misconfiguredReason || "Configuration SumUp bloquée par sécurité.",
        });
      }

      const body = req.body || {};
      const checkoutReference = String(
        body.checkoutReference || body.orderNumber || `SK-${Date.now()}`
      ).slice(0, 90);
      const currency = String(body.currency || cfg.currency).toUpperCase().slice(0, 3);

      let amountCents = Number(body.amountCents);
      if (Array.isArray(body.items) && body.items.length > 0) {
        const quote = computeNodeAuthoritativeQuote(body);
        if (!quote.ok) {
          return res.status(400).json({ success: false, error: quote.error });
        }
        if (!quote.skippedCatalogMissing && typeof quote.totalCents === "number") {
          if (Math.abs(quote.totalCents - amountCents) > 2) {
            return res.status(409).json({
              success: false,
              code: "PRICE_MISMATCH",
              error: "Les tarifs ou promotions ont évolué. Actualisez le panier.",
              expectedTotalCents: quote.totalCents,
            });
          }
          amountCents = quote.totalCents;
        }
      }

      if (!Number.isFinite(amountCents) || amountCents <= 0) {
        return res.status(400).json({
          success: false,
          error: "Le montant de commande doit être supérieur à 0,00 €.",
        });
      }

      const quoteToken = signNodeQuoteToken({
        checkoutReference,
        amountCents,
        currency,
        testMode: cfg.testMode,
        paymentMode: cfg.paymentMode,
        exp: Date.now() + 2 * 60 * 60 * 1000,
      });

      if (cfg.paymentMode === "simulation") {
        const testCheckoutId = `chk_test_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
        return res.json({
          success: true,
          checkoutId: testCheckoutId,
          checkoutReference,
          status: "PENDING",
          testMode: true,
          safeTestGuaranteed: true,
          paymentMode: "simulation",
          isOfficialApi: false,
          quoteToken,
        });
      }

      const amount = Number((amountCents / 100).toFixed(2));
      const description = String(
        body.description || `Commande Sticky & Kawaii ${checkoutReference}`
      ).slice(0, 250);

      const payload: Record<string, any> = {
        checkout_reference: checkoutReference,
        amount,
        currency,
        merchant_code: cfg.merchantCode,
        description,
      };
      if (body.returnUrl && typeof body.returnUrl === "string") {
        payload.return_url = body.returnUrl;
      }

      const sumupRes = await fetch("https://api.sumup.com/v0.1/checkouts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const sumupData: any = await sumupRes.json().catch(() => ({}));
      if (!sumupRes.ok || !sumupData?.id) {
        return res.status(sumupRes.status || 502).json({
          success: false,
          error:
            sumupData?.message ||
            sumupData?.error_message ||
            "Impossible de créer la session de paiement SumUp.",
          details: sumupData,
        });
      }

      return res.json({
        success: true,
        checkoutId: sumupData.id,
        checkoutReference: sumupData.checkout_reference || checkoutReference,
        status: sumupData.status || "PENDING",
        testMode: cfg.testMode,
        safeTestGuaranteed: cfg.safeTestGuaranteed,
        paymentMode: cfg.paymentMode,
        isOfficialApi: true,
        quoteToken,
      });
    } catch (err: any) {
      console.error("Error in POST /api/sumup/checkout:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur serveur SumUp." });
    }
  });

  app.post("/api/sumup/verify", async (req, res) => {
    try {
      const cfg = evaluateServerSumupConfig();
      if (!cfg.configured || cfg.paymentMode === "blocked") {
        return res.status(503).json({
          success: false,
          code: "SUMUP_CONFIG_BLOCKED",
          error: cfg.misconfiguredReason || "Configuration SumUp bloquée par sécurité.",
        });
      }

      const checkoutId = String(req.body?.checkoutId || "").trim();
      if (!checkoutId) {
        return res.status(400).json({ success: false, error: "checkoutId manquant." });
      }

      const isLocalSimulation = checkoutId.startsWith("chk_test_");
      if (isLocalSimulation && (!cfg.testMode || cfg.paymentMode !== "simulation")) {
        return res.status(403).json({
          success: false,
          error: "Sessions simulées refusées en mode production.",
        });
      }

      const quote = req.body?.quoteToken ? verifyNodeQuoteToken(req.body.quoteToken) : null;
      if (req.body?.quoteToken && !quote) {
        return res.status(400).json({
          success: false,
          code: "INVALID_QUOTE_TOKEN",
          error: "Jeton de devis invalide ou expiré.",
        });
      }
      let checkoutData: any = {};
      let isPaid = false;
      let firstTx: any = null;

      if (isLocalSimulation) {
        const outcome = String(req.body?.simulatedOutcome || "PAID").toUpperCase();
        if (outcome === "FAILED" || outcome === "CANCELLED") {
          return res.json({
            success: true,
            paid: false,
            status: outcome,
            transactionId: `tx_test_${outcome.toLowerCase()}_${Date.now()}`,
            transactionCode: `TEST-${outcome}-${Math.floor(Math.random() * 9000 + 1000)}`,
            isTestOrder: true,
            safeTestGuaranteed: true,
            paymentMode: "simulation",
          });
        }
        isPaid = true;
        checkoutData = {
          status: "PAID",
          amount: quote ? Number((quote.amountCents / 100).toFixed(2)) : Number((req.body?.order?.totalCents || 1000) / 100),
          currency: quote?.currency || req.body?.order?.currency || cfg.currency,
          transaction_id: `tx_test_${Date.now()}`,
          transaction_code: `TEST-TR-${Math.floor(Math.random() * 90000 + 10000)}`,
        };
        firstTx = { id: checkoutData.transaction_id, transaction_code: checkoutData.transaction_code };
      } else {
        const sumupRes = await fetch(
          `https://api.sumup.com/v0.1/checkouts/${encodeURIComponent(checkoutId)}`,
          {
            headers: { Authorization: `Bearer ${cfg.apiKey}` },
          }
        );
        checkoutData = await sumupRes.json().catch(() => ({}));
        if (!sumupRes.ok) {
          return res.status(sumupRes.status || 502).json({
            success: false,
            error: checkoutData?.message || "Erreur vérification SumUp.",
          });
        }
        const status = String(checkoutData?.status || "").toUpperCase();
        const sumupAmountCents = Math.round(Number(checkoutData?.amount || 0) * 100);
        const expectedCents = quote ? quote.amountCents : Number(req.body?.order?.totalCents || 0);
        const expectedCurrency = quote ? quote.currency : String(req.body?.order?.currency || cfg.currency).toUpperCase();
        const sumupCurrency = String(checkoutData?.currency || "").toUpperCase();

        if (status === "PAID") {
          if (expectedCents > 0 && Math.abs(expectedCents - sumupAmountCents) > 2) {
            return res.status(400).json({
              success: false,
              error: "Incohérence de montant détectée entre SumUp et la commande.",
            });
          }
          if (sumupCurrency && expectedCurrency && sumupCurrency !== expectedCurrency) {
            return res.status(400).json({
              success: false,
              error: "Incohérence de devise détectée lors de la vérification SumUp.",
            });
          }
        }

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
          isTestOrder: cfg.testMode || isLocalSimulation,
          safeTestGuaranteed: cfg.safeTestGuaranteed,
          paymentMode: cfg.paymentMode,
        });
      }

      const orderPayload = req.body?.order;
      if (orderPayload && typeof orderPayload === "object" && orderPayload.id) {
        const expectedAmountCents = quote ? quote.amountCents : Number(orderPayload.totalCents || 0);
        const sumupAmountCents = Math.round(Number(checkoutData.amount || 0) * 100);
        const isTestOrder = cfg.testMode || isLocalSimulation;

        if (isLocalSimulation || Math.abs(expectedAmountCents - sumupAmountCents) <= 2) {
          const confirmedOrder = {
            ...orderPayload,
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
          if (!existingOrders.some((o) => o.id === confirmedOrder.id || o.sumupCheckoutId === checkoutId)) {
            existingOrders.unshift(confirmedOrder);
            saveSharedShopOrders(existingOrders);

            // Decrement real stock ONLY for real production orders (never for test orders!)
            if (!isTestOrder) {
              const products = loadSharedShopProducts();
              if (products.length > 0 && Array.isArray(confirmedOrder.items)) {
                const updatedProducts = products.map((prod) => {
                  const orderedForProd = confirmedOrder.items.filter((it: any) => it.productId === prod.id);
                  if (orderedForProd.length === 0) return prod;
                  const nextProd = { ...prod };
                  orderedForProd.forEach((it: any) => {
                    const qty = Math.max(1, Number(it.quantity || 1));
                    if (it.variantId && Array.isArray(nextProd.variants)) {
                      nextProd.variants = nextProd.variants.map((v: any) =>
                        v.id === it.variantId ? { ...v, stock: Math.max(0, Number(v.stock || 0) - qty) } : v
                      );
                      nextProd.stock = nextProd.variants.reduce(
                        (acc: number, v: any) => acc + Math.max(0, Number(v.stock || 0)),
                        0
                      );
                    } else {
                      nextProd.stock = Math.max(0, Number(nextProd.stock || 0) - qty);
                    }
                  });
                  nextProd.updatedAt = Date.now();
                  return nextProd;
                });
                saveSharedShopProducts(updatedProducts);
              }
            }

            // Send order confirmation email (explicitly tagged [TEST SIMULATION] when test!)
            if (confirmedOrder.customer?.email) {
              try {
                const totalFormatted = `${(confirmedOrder.totalCents / 100).toFixed(2).replace(".", ",")} €`;
                const itemsHtml = (confirmedOrder.items || [])
                  .map(
                    (it: any) =>
                      `<li>${escapeContactHtml(it.name)}${
                        it.variantLabel ? ` (${escapeContactHtml(it.variantLabel)})` : ""
                      } × ${it.quantity} — ${(it.lineTotalCents / 100).toFixed(2).replace(".", ",")} €</li>`
                  )
                  .join("");
                const testPrefix = isTestOrder ? "[TEST SIMULATION — AUCUN DÉBIT] " : "";
                await sendShopEmailViaSmtpOrBrevo({
                  toEmail: confirmedOrder.customer.email,
                  toName: confirmedOrder.customer.fullName,
                  bcc: "stickyandkawaii@gmail.com",
                  subject: `${testPrefix}Confirmation de commande ${confirmedOrder.orderNumber} · Sticky & Kawaii`,
                  htmlContent: `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E5DDD0; border-radius: 16px; background: #FAF7F2; color: #1E1B18;">
                      ${
                        isTestOrder
                          ? `<div style="background:#FEF3C7;border:1px solid #F59E0B;color:#78350F;padding:10px 14px;border-radius:10px;font-size:12px;font-weight:bold;margin-bottom:14px;">⚠️ COMMANDE DE TEST SANDBOX — Aucun débit bancaire réel et aucune expédition physique.</div>`
                          : ""
                      }
                      <p style="font-size: 12px; font-weight: bold; color: #C83E4D; margin: 0 0 8px 0;">Boutique Sticky &amp; Kawaii</p>
                      <h2 style="margin: 0 0 12px 0;">Merci ${escapeContactHtml(confirmedOrder.customer.fullName)} !</h2>
                      <p style="font-size: 14px; line-height: 1.6;">Votre commande <strong>${escapeContactHtml(confirmedOrder.orderNumber)}</strong> d’un montant de <strong>${totalFormatted}</strong> a bien été enregistrée.</p>
                      <ul style="font-size: 14px; line-height: 1.7; background: #FFFFFF; border: 1px solid #E5DDD0; border-radius: 12px; padding: 16px 28px;">${itemsHtml}</ul>
                      <p style="font-size: 13px; color: #5C534A;">Livraison : ${escapeContactHtml(confirmedOrder.shippingLabel)}<br/>${escapeContactHtml(confirmedOrder.customer.addressLine1)}, ${escapeContactHtml(confirmedOrder.customer.postalCode)} ${escapeContactHtml(confirmedOrder.customer.city)}</p>
                    </div>
                  `,
                });
              } catch (mailErr) {
                console.warn("Confirmation email error:", mailErr);
              }
            }
          }
        }
      }

      res.json({
        success: true,
        paid: true,
        status: "PAID",
        transactionId: firstTx?.id || checkoutData.transaction_id || null,
        transactionCode: firstTx?.transaction_code || checkoutData.transaction_code || null,
        amount: checkoutData.amount,
        currency: checkoutData.currency,
        isTestOrder: cfg.testMode || isLocalSimulation,
        safeTestGuaranteed: cfg.safeTestGuaranteed,
        paymentMode: cfg.paymentMode,
      });
    } catch (err: any) {
      console.error("Error in POST /api/sumup/verify:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur vérification SumUp." });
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

  if (process.env.NODE_ENV !== "production") {
    const vitePromise = import("vite").then(({ createServer }) =>
      createServer({
        server: { middlewareMode: true, hmr: false, watch: null },
        appType: "spa",
      })
    );
    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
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

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Serveur GameCraft Studio en écoute sur http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Fatal error starting server:", err);
  process.exit(1);
});
