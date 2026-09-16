import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const GAMES_FILE = path.join(process.cwd(), "shared_games.json");

function loadSharedGames(): any[] {
  try {
    if (fs.existsSync(GAMES_FILE)) {
      const content = fs.readFileSync(GAMES_FILE, "utf-8");
      return JSON.parse(content);
    }
  } catch (e) {
    console.error("Error reading shared_games.json:", e);
  }
  return [];
}

function saveSharedGames(games: any[]) {
  try {
    fs.writeFileSync(GAMES_FILE, JSON.stringify(games, null, 2), "utf-8");
  } catch (e) {
    console.error("Error writing shared_games.json:", e);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // GET all shared games
  app.get("/api/games", (req, res) => {
    const games = loadSharedGames();
    res.json({ success: true, games });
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
      let games = loadSharedGames();
      games = games.filter(g => g.id !== id);
      saveSharedGames(games);
      res.json({ success: true });
    } catch (err: any) {
      console.error("Error deleting game:", err);
      res.status(500).json({ success: false, error: err.message || "Erreur suppression jeu" });
    }
  });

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

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Serveur GameCraft Studio en écoute sur http://localhost:${PORT}`);
  });
}

startServer();
