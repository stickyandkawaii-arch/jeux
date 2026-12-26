import type { PostChristmasCalendarConfig } from "../types";

export const VALBRUME_15_CACHETS_SEED: PostChristmasCalendarConfig = {
  "schemaVersion": 3,
  "id": "valbrume-registre-hiver-2026-2027",
  "kicker": "Du 26 décembre au 9 janvier · 15 défis gratuits",
  "title": "15 jours de jeux à Valbrume",
  "subtitle": "Bienvenue à Valbrume, un petit village imaginaire niché entre montagne et forêt, que j’ai créé pour donner vie à mes illustrations.\n\nPour prolonger la magie des fêtes, son bureau de poste te propose 15 jours de jeux et d’énigmes gratuits !\n\nChaque défi réussi te permet de collectionner un cachet postal. Réunis les 15 pour découvrir un message secret.\n\nTu peux commencer à tout moment, même si tu as manqué quelques jours.",
  "startDate": "2026-12-26",
  "lastUnlockDate": "2027-01-09",
  "timezone": "Europe/Paris",
  "access": "public",
  "rules": {
    "dailyUnlockAt": "00:00",
    "catchUp": true,
    "closeDate": null,
    "unlimitedAttempts": true,
    "hintAvailableImmediately": true,
    "requiresPurchase": false,
    "requiresAccount": false,
    "stampsOnSuccessOnly": true,
    "progressStorageKey": "valbrume-registre-hiver-2026-2027-v3"
  },
  "collection": {
    "title": "Ma collection de cachets",
    "counterLabel": "Cachets retrouvés",
    "total": 15,
    "milestones": [
      {
        "count": 5,
        "title": "Le premier courrier",
        "message": "Le bureau de poste a retrouvé le premier feuillet du registre. Les cachets t’ont laissé un indice : chaque lettre a son importance."
      },
      {
        "count": 10,
        "title": "Le deuxième courrier",
        "message": "Le deuxième feuillet est en place. Conserve les lettres dans l’ordre des dates, elles formeront le mot de passe du dernier pli."
      },
      {
        "count": 15,
        "title": "Le dernier courrier",
        "message": "Les quinze cachets sont réunis. Tu peux maintenant reconstituer le message du registre."
      }
    ],
    "optionalRewards": [
      {
        "count": 5,
        "enabled": false,
        "label": "",
        "promoCode": ""
      },
      {
        "count": 10,
        "enabled": false,
        "label": "",
        "promoCode": ""
      },
      {
        "count": 15,
        "enabled": false,
        "label": "",
        "promoCode": ""
      }
    ]
  },
  "finale": {
    "requiresCompletedDays": 15,
    "title": "Le dernier message de Valbrume",
    "prompt": "Lis les lettres des quinze cachets dans l’ordre des dates, puis saisis la phrase secrète. Les espaces, apostrophes, accents et majuscules ne changent rien.",
    "acceptedAnswers": [
      "LHIVERAVALBRUME"
    ],
    "successTitle": "Gardien·ne des cachets d’hiver",
    "message": "Le registre est complet ! Grâce à toi, Valbrume a retrouvé ses quinze cachets d’hiver. Henri Delcourt te remercie pour ton aide au nom du village. Tu connais maintenant les chemins de ses courriers et quelques-uns de ses secrets. Merci d’avoir joué, et à bientôt à Valbrume !",
    "badge": "Gardien·ne des cachets d’hiver",
    "rewardEnabled": false,
    "rewardLabel": "",
    "rewardCode": ""
  },
  "days": [
    {
      "day": 1,
      "date": "26 décembre",
      "dateISO": "2026-12-26",
      "title": "Le premier sac de courrier",
      "categoryLabel": "Tri postal",
      "stampEmoji": "✉️",
      "message": "Ce matin, le bureau de poste découvre quinze cachets d’hiver à remettre dans son registre. Un cachet se débloque chaque jour après une épreuve. Pour commencer, aide le facteur à remettre ses cinq enveloppes dans le bon ordre.",
      "promoCode": "",
      "ctaLabel": "",
      "ctaUrl": "",
      "imageUrl": "",
      "challenge": {
        "type": "order",
        "prompt": "Classe les cinq destinations de la première à la dernière en respectant ces règles :",
        "clues": [
          "La mairie est en troisième position.",
          "La gare est immédiatement suivie du bureau de poste.",
          "Le bureau de poste se trouve avant la mairie.",
          "La médiathèque précède le Salon des Brumes."
        ],
        "items": [
          { "id": "salon", "label": "Salon des Brumes" },
          { "id": "mairie", "label": "Mairie" },
          { "id": "poste", "label": "Bureau de poste" },
          { "id": "mediatheque", "label": "Médiathèque" },
          { "id": "gare", "label": "Gare" }
        ],
        "answer": ["gare", "poste", "mairie", "mediatheque", "salon"],
        "hint": "La mairie coupe la liste en deux. Quelles destinations peuvent aller avant elle ?",
        "solutionExplanation": "Gare, bureau de poste, mairie, médiathèque, Salon des Brumes. Les deux premières places sont imposées par les indices."
      },
      "stamp": {
        "id": "cachet-01",
        "label": "Le courrier",
        "emoji": "✉️",
        "letter": "L"
      },
      "successMessage": "Premier cachet récupéré ! Le registre vient de s’ouvrir."
    },
    {
      "day": 2,
      "date": "27 décembre",
      "dateISO": "2026-12-27",
      "title": "Le message décalé",
      "categoryLabel": "Cryptographie",
      "stampEmoji": "🔑",
      "message": "Une enveloppe porte un mot incompréhensible. Le facteur a retrouvé la note de la personne qui l’a écrite : elle utilisait un alphabet décalé.",
      "promoCode": "",
      "ctaLabel": "",
      "ctaUrl": "",
      "imageUrl": "",
      "challenge": {
        "type": "text",
        "prompt": "Déchiffre le mot VKODTG. Chaque lettre a été avancée de 2 places dans l’alphabet (A devient C, B devient D). Quel était le mot original ?",
        "display": "V K O D T G",
        "acceptedAnswers": ["TIMBRE"],
        "hint": "Pour revenir au mot d’origine, V devient T et K devient I.",
        "solutionExplanation": "On recule chaque lettre de deux places : T I M B R E."
      },
      "stamp": {
        "id": "cachet-02",
        "label": "Le code",
        "emoji": "🔑",
        "letter": "H"
      },
      "successMessage": "Deuxième cachet : le code est levé !"
    },
    {
      "day": 3,
      "date": "28 décembre",
      "dateISO": "2026-12-28",
      "title": "Les enveloppes sans adresse",
      "categoryLabel": "Déduction",
      "stampEmoji": "❄️",
      "message": "Quatre enveloppes portent seulement un symbole. Les quatre destinataires ont chacun reçu une enveloppe, mais le registre a perdu les correspondances.",
      "promoCode": "",
      "ctaLabel": "",
      "ctaUrl": "",
      "imageUrl": "",
      "challenge": {
        "type": "matching",
        "prompt": "Associe chaque symbole à un lieu différent.",
        "clues": [
          "Le flocon n’est destiné ni à la mairie ni à la poste.",
          "L’étoile est destinée au bureau de poste.",
          "La lune n’est destinée ni à la mairie ni à la médiathèque.",
          "Le sapin n’est pas destiné à la médiathèque."
        ],
        "items": [
          { "id": "flocon", "label": "❄️ Flocon" },
          { "id": "sapin", "label": "🌲 Sapin" },
          { "id": "etoile", "label": "⭐ Étoile" },
          { "id": "lune", "label": "🌙 Lune" }
        ],
        "options": [
          { "id": "mairie", "label": "Mairie" },
          { "id": "poste", "label": "Bureau de poste" },
          { "id": "rosalie", "label": "Rosalie Fleuriste" },
          { "id": "mediatheque", "label": "Médiathèque" }
        ],
        "answer": {
          "flocon": "mediatheque",
          "sapin": "mairie",
          "etoile": "poste",
          "lune": "rosalie"
        },
        "hint": "Commence par l’étoile, puis examine les seules destinations encore possibles pour la lune.",
        "solutionExplanation": "Étoile → poste ; lune → Rosalie ; flocon → médiathèque ; sapin → mairie."
      },
      "stamp": {
        "id": "cachet-03",
        "label": "Le tri",
        "emoji": "❄️",
        "letter": "I"
      },
      "successMessage": "Les quatre courriers peuvent maintenant être distribués."
    },
    {
      "day": 4,
      "date": "29 décembre",
      "dateISO": "2026-12-29",
      "title": "Le registre aux mots cachés",
      "categoryLabel": "Mots mêlés",
      "stampEmoji": "📖",
      "message": "À la médiathèque, un ancien registre a été retrouvé. Trois mots sont dissimulés dans ses lignes.",
      "promoCode": "",
      "ctaLabel": "",
      "ctaUrl": "",
      "imageUrl": "",
      "challenge": {
        "type": "word_grid",
        "prompt": "Retrouve les trois mots grâce aux définitions. Ils se lisent de gauche à droite ou de haut en bas. Sélectionne leurs lettres dans la grille.",
        "grid": [
          ["L", "E", "T", "T", "R", "E"],
          ["A", "V", "M", "P", "A", "C"],
          ["G", "A", "R", "E", "S", "O"],
          ["U", "N", "I", "S", "S", "L"],
          ["E", "P", "H", "U", "A", "L"],
          ["F", "O", "R", "M", "E", "E"]
        ],
        "definitions": [
          "Lieu où arrivent les trains (4 lettres).",
          "Ce que l’on utilise pour faire adhérer deux morceaux de papier (5 lettres).",
          "Courrier écrit que l’on glisse dans une enveloppe (6 lettres)."
        ],
        "words": [
          { "answer": "GARE", "cells": [[3, 1], [3, 2], [3, 3], [3, 4]] },
          { "answer": "COLLE", "cells": [[2, 6], [3, 6], [4, 6], [5, 6], [6, 6]] },
          { "answer": "LETTRE", "cells": [[1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6]] }
        ],
        "hint": "Un mot occupe toute la première ligne ; un autre se lit dans la dernière colonne.",
        "solutionExplanation": "GARE : ligne 3, colonnes 1 à 4. COLLE : colonne 6, lignes 2 à 6. LETTRE : ligne 1."
      },
      "stamp": {
        "id": "cachet-04",
        "label": "Le registre",
        "emoji": "📖",
        "letter": "V"
      },
      "successMessage": "Le vocabulaire des courriers est retrouvé."
    },
    {
      "day": 5,
      "date": "30 décembre",
      "dateISO": "2026-12-30",
      "title": "La pesée des colis",
      "categoryLabel": "Calcul et choix",
      "stampEmoji": "⚖️",
      "message": "Au bureau de poste, il reste cinq petits colis à classer. Le facteur doit en réunir exactement trois dans un sac de 84 grammes (poids du sac non compris).",
      "promoCode": "",
      "ctaLabel": "Découvrir le Club Sticky",
      "ctaUrl": "/mailclub",
      "imageUrl": "",
      "challenge": {
        "type": "multi_select",
        "prompt": "Choisis exactement trois colis dont le poids total est de 84 g.",
        "options": [
          { "id": "a", "label": "Colis A — 17 g", "weight": 17 },
          { "id": "b", "label": "Colis B — 26 g", "weight": 26 },
          { "id": "c", "label": "Colis C — 34 g", "weight": 34 },
          { "id": "d", "label": "Colis D — 41 g", "weight": 41 },
          { "id": "e", "label": "Colis E — 52 g", "weight": 52 }
        ],
        "requiredCount": 3,
        "targetWeight": 84,
        "answer": ["a", "b", "d"],
        "hint": "Le colis de 52 g est trop lourd : les deux plus petits colis ajoutent déjà 43 g.",
        "solutionExplanation": "17 + 26 + 41 = 84 g. Il n’existe pas d’autre combinaison de trois colis."
      },
      "stamp": {
        "id": "cachet-05",
        "label": "La balance",
        "emoji": "⚖️",
        "letter": "E"
      },
      "successMessage": "Cinq cachets ! Un nouveau chapitre du registre est accessible."
    },
    {
      "day": 6,
      "date": "31 décembre",
      "dateISO": "2026-12-31",
      "title": "Avant les douze coups",
      "categoryLabel": "Calcul du temps",
      "stampEmoji": "🕰️",
      "message": "Le 31 décembre, Henri Delcourt veut terminer ses préparatifs avant minuit. Il commence à 22 h 48 et enchaîne les tâches sans interruption autre que la pause indiquée.",
      "promoCode": "",
      "ctaLabel": "",
      "ctaUrl": "",
      "imageUrl": "",
      "challenge": {
        "type": "number",
        "prompt": "Combien de minutes lui restera-t-il avant minuit, une fois tout terminé ?",
        "clues": [
          "Préparer le courrier : 18 min.",
          "Pause : 7 min.",
          "Vérifier le registre : 24 min.",
          "Ranger les enveloppes : 13 min."
        ],
        "answer": 10,
        "unit": "minutes",
        "min": 0,
        "max": 120,
        "hint": "Additionne les quatre durées, puis compare l’heure d’arrivée avec minuit.",
        "solutionExplanation": "18 + 7 + 24 + 13 = 62 min. 22 h 48 + 62 min = 23 h 50. Il reste 10 minutes."
      },
      "stamp": {
        "id": "cachet-06",
        "label": "Le beffroi",
        "emoji": "🕰️",
        "letter": "R"
      },
      "successMessage": "Tout est prêt avant minuit. Bonne année !"
    },
    {
      "day": 7,
      "date": "1er janvier",
      "dateISO": "2027-01-01",
      "title": "Le rendez-vous des tournées",
      "categoryLabel": "Calendrier",
      "stampEmoji": "📅",
      "message": "Bonne année 2027 ! Deux tournées fictives recommencent en janvier. Elles ne passent pas toujours le même jour.",
      "promoCode": "",
      "ctaLabel": "",
      "ctaUrl": "",
      "imageUrl": "",
      "challenge": {
        "type": "number",
        "prompt": "Quel sera le premier jour de janvier où les deux tournées auront lieu le même jour ? Indique le numéro du jour.",
        "clues": [
          "La première tournée a lieu le 1er janvier, puis tous les 3 jours.",
          "La seconde a lieu le 2 janvier, puis tous les 4 jours."
        ],
        "answer": 10,
        "unit": "janvier",
        "min": 1,
        "max": 31,
        "hint": "Écris les dates suivantes : première tournée 1, 4, 7… deuxième tournée 2, 6…",
        "solutionExplanation": "Première : 1, 4, 7, 10. Seconde : 2, 6, 10. Le premier jour commun est le 10 janvier."
      },
      "stamp": {
        "id": "cachet-07",
        "label": "Le calendrier",
        "emoji": "📅",
        "letter": "A"
      },
      "successMessage": "Le nouveau calendrier des tournées est enregistré."
    },
    {
      "day": 8,
      "date": "2 janvier",
      "dateISO": "2027-01-02",
      "title": "Le double cachet",
      "categoryLabel": "Observation",
      "stampEmoji": "🔍",
      "message": "Sur une planche de seize cachets, deux cases sont exactement identiques. Il faut retrouver la copie avant de classer la planche.",
      "promoCode": "",
      "ctaLabel": "",
      "ctaUrl": "",
      "imageUrl": "",
      "challenge": {
        "type": "grid_select",
        "prompt": "Sélectionne les deux cases présentant exactement la même suite de trois symboles, dans le même ordre.",
        "rowLabels": ["A", "B", "C", "D"],
        "columnLabels": ["1", "2", "3", "4"],
        "grid": [
          ["★ ○ ▲", "○ ▲ ★", "▲ ★ ○", "★ ▲ ○"],
          ["■ ○ ◇", "◇ ★ ■", "★ ■ ◇", "○ ◇ ■"],
          ["▲ ◇ ○", "◇ ○ ▲", "○ ▲ ◇", "■ ▲ ★"],
          ["★ ○ ■", "◇ ■ ★", "○ ★ ▲", "◇ ★ ■"]
        ],
        "requiredCount": 2,
        "answer": ["B2", "D4"],
        "hint": "Cherche en priorité les cachets qui commencent par un losange.",
        "solutionExplanation": "B2 et D4 affichent tous les deux ◇ ★ ■. Toutes les autres suites sont différentes.",
        "coordinateFormat": "row_column"
      },
      "stamp": {
        "id": "cachet-08",
        "label": "La loupe",
        "emoji": "🔍",
        "letter": "V"
      },
      "successMessage": "La copie a été identifiée !"
    },
    {
      "day": 9,
      "date": "3 janvier",
      "dateISO": "2027-01-03",
      "title": "Le raccourci de Valbrume",
      "categoryLabel": "Itinéraire",
      "stampEmoji": "🧭",
      "message": "Le facteur doit partir du bureau de poste, passer par la halle, puis arriver à la médiathèque. Le trajet ci-dessous est un schéma de jeu, et non le véritable plan du village.",
      "promoCode": "",
      "ctaLabel": "",
      "ctaUrl": "",
      "imageUrl": "",
      "challenge": {
        "type": "choice",
        "prompt": "Quel trajet respecte le passage par la halle et prend le moins de minutes ?",
        "edges": [
          { "from": "Poste", "to": "Gare", "minutes": 2 },
          { "from": "Poste", "to": "Mairie", "minutes": 5 },
          { "from": "Gare", "to": "Mairie", "minutes": 2 },
          { "from": "Gare", "to": "Halle", "minutes": 6 },
          { "from": "Mairie", "to": "Halle", "minutes": 3 },
          { "from": "Mairie", "to": "Médiathèque", "minutes": 2 },
          { "from": "Halle", "to": "Médiathèque", "minutes": 2 }
        ],
        "edgesBidirectional": true,
        "options": [
          { "id": "a", "label": "Poste → Mairie → Halle → Médiathèque" },
          { "id": "b", "label": "Poste → Gare → Halle → Médiathèque" },
          { "id": "c", "label": "Poste → Gare → Mairie → Halle → Médiathèque" },
          { "id": "d", "label": "Poste → Gare → Mairie → Médiathèque" }
        ],
        "answer": "c",
        "hint": "Le trajet le plus court ne respecte pas forcément l’étape obligatoire de la halle.",
        "solutionExplanation": "A : 10 min. B : 10 min. C : 9 min. D : 6 min, mais sans passer par la halle. C est donc le meilleur trajet admissible."
      },
      "stamp": {
        "id": "cachet-09",
        "label": "La boussole",
        "emoji": "🧭",
        "letter": "A"
      },
      "successMessage": "La tournée est terminée sans détour inutile."
    },
    {
      "day": 10,
      "date": "4 janvier",
      "dateISO": "2027-01-04",
      "title": "Le pli en deux morceaux",
      "categoryLabel": "Reconstitution",
      "stampEmoji": "🧩",
      "message": "Un message a été déchiré en deux bandes verticales : l’une contient les lettres impaires, l’autre les lettres paires. Le papier du haut commence le mot.",
      "promoCode": "",
      "ctaLabel": "",
      "ctaUrl": "",
      "imageUrl": "",
      "challenge": {
        "type": "text",
        "prompt": "Intercale les lettres des deux bandes en prenant une lettre sur la première bande, puis une sur la deuxième, jusqu’à obtenir le mot de huit lettres.",
        "display": "Bande 1 : V L R M\nBande 2 : A B U E",
        "acceptedAnswers": ["VALBRUME"],
        "hint": "Les deux premières lettres sont V puis A.",
        "solutionExplanation": "V + A + L + B + R + U + M + E = VALBRUME."
      },
      "stamp": {
        "id": "cachet-10",
        "label": "Le papier",
        "emoji": "🧩",
        "letter": "L"
      },
      "successMessage": "Dix cachets récupérés ! Le registre livre un deuxième chapitre."
    },
    {
      "day": 11,
      "date": "5 janvier",
      "dateISO": "2027-01-05",
      "title": "Le casier aux quatre affirmations",
      "categoryLabel": "Logique",
      "stampEmoji": "🗄️",
      "message": "Quatre casiers A, B, C et D sont fermés. Un seul contient le fragment du registre. Sur chacun figure une affirmation. Une seule des quatre affirmations est vraie.",
      "promoCode": "",
      "ctaLabel": "",
      "ctaUrl": "",
      "imageUrl": "",
      "challenge": {
        "type": "choice",
        "prompt": "Dans quel casier faut-il chercher ?",
        "clues": [
          "A : « Le fragment est dans le casier B. »",
          "B : « Le fragment n’est pas dans le casier D. »",
          "C : « Le fragment est dans le casier A ou C. »",
          "D : « Le fragment est dans le casier D. »"
        ],
        "options": [
          { "id": "A", "label": "Casier A" },
          { "id": "B", "label": "Casier B" },
          { "id": "C", "label": "Casier C" },
          { "id": "D", "label": "Casier D" }
        ],
        "answer": "D",
        "hint": "Teste l’hypothèse D. Combien d’affirmations seraient vraies dans ce cas ?",
        "solutionExplanation": "Si le fragment est en A, B ou C, deux affirmations sont vraies. S’il est en D, seule la quatrième est vraie."
      },
      "stamp": {
        "id": "cachet-11",
        "label": "Le casier",
        "emoji": "🗄️",
        "letter": "B"
      },
      "successMessage": "Le bon casier s’ouvre."
    },
    {
      "day": 12,
      "date": "6 janvier",
      "dateISO": "2027-01-06",
      "title": "Le damier des cachets",
      "categoryLabel": "Mini-sudoku",
      "stampEmoji": "🔢",
      "message": "Les quatre numéros de cachets se sont mélangés. Dans chaque ligne, chaque colonne et chaque bloc de 2 × 2 cases, un même chiffre ne peut apparaître qu’une seule fois.",
      "promoCode": "",
      "ctaLabel": "",
      "ctaUrl": "",
      "imageUrl": "",
      "challenge": {
        "type": "sudoku",
        "prompt": "Complète la grille avec les chiffres 1, 2, 3 et 4. Les chiffres déjà présents ne peuvent pas être modifiés.",
        "grid": [
          [1, 0, 0, 4],
          [0, 4, 1, 0],
          [2, 0, 4, 0],
          [0, 3, 0, 1]
        ],
        "boxSize": 2,
        "answer": [
          [1, 2, 3, 4],
          [3, 4, 1, 2],
          [2, 1, 4, 3],
          [4, 3, 2, 1]
        ],
        "hint": "Dans le bloc supérieur gauche, il manque 2 et 3. La première colonne possède déjà un 2.",
        "solutionExplanation": "Solution : 1 2 3 4 / 3 4 1 2 / 2 1 4 3 / 4 3 2 1."
      },
      "stamp": {
        "id": "cachet-12",
        "label": "Le damier",
        "emoji": "🔢",
        "letter": "R"
      },
      "successMessage": "Les seize cases sont à nouveau en ordre."
    },
    {
      "day": 13,
      "date": "7 janvier",
      "dateISO": "2027-01-07",
      "title": "Le déplacement dans les archives",
      "categoryLabel": "Repérage",
      "stampEmoji": "🗺️",
      "message": "Dans les archives municipales, les boîtes sont rangées sur un quadrillage. Les colonnes vont de A à E, les lignes de 1 à 5. Les lignes augmentent vers le bas et les colonnes vers la droite.",
      "promoCode": "",
      "ctaLabel": "",
      "ctaUrl": "",
      "imageUrl": "",
      "challenge": {
        "type": "grid_select",
        "prompt": "Pars de B4. Déplace-toi de 2 cases vers le haut, 2 vers la droite, 1 vers le bas et 1 vers la gauche. Sélectionne la case d’arrivée.",
        "rowLabels": ["1", "2", "3", "4", "5"],
        "columnLabels": ["A", "B", "C", "D", "E"],
        "coordinateFormat": "column_row",
        "grid": [
          ["", "", "", "", ""],
          ["", "", "", "", ""],
          ["", "", "", "", ""],
          ["", "Départ", "", "", ""],
          ["", "", "", "", ""]
        ],
        "start": "B4",
        "requiredCount": 1,
        "answer": ["C3"],
        "hint": "Après les deux premiers mouvements, tu es sur D2.",
        "solutionExplanation": "B4 → B2 → D2 → D3 → C3."
      },
      "stamp": {
        "id": "cachet-13",
        "label": "Les archives",
        "emoji": "🗺️",
        "letter": "U"
      },
      "successMessage": "La boîte recherchée est retrouvée dans les archives."
    },
    {
      "day": 14,
      "date": "8 janvier",
      "dateISO": "2027-01-08",
      "title": "La combinaison du coffre",
      "categoryLabel": "Code logique",
      "stampEmoji": "🔐",
      "message": "Le registre est presque complet. Il reste un coffre à trois chiffres, tous différents. Le bureau de poste a conservé cinq essais, accompagnés de leurs résultats exacts.",
      "promoCode": "",
      "ctaLabel": "",
      "ctaUrl": "",
      "imageUrl": "",
      "challenge": {
        "type": "text",
        "prompt": "Trouve le code de trois chiffres. Les indications comptent précisément le nombre de chiffres présents, bien placés ou mal placés. Un chiffre non compté n’est pas dans le code.",
        "format": "digits",
        "length": 3,
        "clues": [
          "542 : 1 chiffre bien placé, aucun mal placé.",
          "365 : 0 chiffre bien placé, 2 mal placés.",
          "789 : 0 chiffre bien placé, 1 mal placé.",
          "128 : aucun chiffre présent.",
          "743 : 1 chiffre bien placé, 1 mal placé."
        ],
        "acceptedAnswers": ["573"],
        "hint": "Le 1, le 2 et le 8 sont exclus. Regarde ensuite le 542 et le 365.",
        "solutionExplanation": "573 vérifie chaque essai : 5 bien placé dans 542 ; 3 et 5 déplacés dans 365 ; 7 déplacé dans 789 ; aucun dans 128 ; 3 bien placé et 7 déplacé dans 743. Un seul code de trois chiffres distincts satisfait tout."
      },
      "stamp": {
        "id": "cachet-14",
        "label": "Le coffre",
        "emoji": "🔐",
        "letter": "M"
      },
      "successMessage": "Le coffre est ouvert ! Il ne reste que le dernier cachet."
    },
    {
      "day": 15,
      "date": "9 janvier",
      "dateISO": "2027-01-09",
      "title": "Le dernier pli",
      "categoryLabel": "Énigme finale",
      "stampEmoji": "🏛️",
      "message": "Le maire Henri Delcourt a retrouvé la couverture du registre. Pour l’ouvrir, il faut entrer son numéro à quatre chiffres, puis réunir les quinze cachets.",
      "promoCode": "",
      "ctaLabel": "",
      "ctaUrl": "",
      "imageUrl": "",
      "challenge": {
        "type": "text",
        "prompt": "Trouve les quatre chiffres A, B, C et D (dans cet ordre).",
        "format": "digits",
        "length": 4,
        "clues": [
          "A vaut deux fois B.",
          "C vaut A + 1.",
          "D vaut C + B.",
          "La somme des quatre chiffres vaut 18."
        ],
        "acceptedAnswers": ["4257"],
        "hint": "Remplace A par 2 × B. Essaie les valeurs possibles de B de 1 à 4.",
        "solutionExplanation": "B = 2, A = 4, C = 5, D = 7. La somme vaut 4 + 2 + 5 + 7 = 18."
      },
      "stamp": {
        "id": "cachet-15",
        "label": "Le dernier cachet",
        "emoji": "🏛️",
        "letter": "E"
      },
      "successMessage": "Quinzième cachet récupéré ! Si tu les as tous, consulte le registre complet pour ouvrir le dernier courrier."
    }
  ]
} as PostChristmasCalendarConfig;
