import { AdventureImportPayload } from '../types';

/**
 * Generates the complete, machine-readable JSON specification for external AIs
 * to author full single-file Adventures directly compatible with Sticky & Kawaii's importer.
 */
export function buildAdventureTemplatesSpecification() {
  const linearExample: AdventureImportPayload = {
    schemaVersion: 2,
    adventure: {
      id: 'adv-valbrume-hiver-01',
      shortCode: 'VALBRUME1',
      title: 'Le Courrier Disparu de Valbrume',
      coverImageUrl: '',
      description:
        'Une mystérieuse enveloppe argentée a glissé sous la porte du bureau de poste. Traverse 5 défis variés dans le village enneigé pour percer son secret !',
      prologue:
        'La neige tombe doucement sur Valbrume. Au petit matin, tu découvres une enveloppe cachetée de cire bleue posée sur le paillasson.\n\nUn mot manuscrit t’invite à retrouver Auguste au pied du beffroi avant la tombée de la nuit…',
      estimatedDuration: '20 à 25 min',
      difficulty: 'intermediaire',
      accessType: 'public',
      isDraft: false,
      hideFutureStepTitles: false,
      startStepId: 'step-1-ruelles',
      epilogue:
        'Au sommet du beffroi, Auguste t’ouvre le coffre d’archive : à l’intérieur repose le carnet d’hiver de Valbrume, que l’on croyait perdu depuis trente ans.\n\nGrâce à ton sens de l’observation et ta persévérance, la fête du village pourra enfin avoir lieu !',
      virtualRewardTitle: 'Sceau d’Argent de Valbrume',
      virtualRewardDescription:
        'Tu as résolu l’enquête complète du courrier disparu et sauvé les archives d’hiver.',
      steps: [
        {
          id: 'step-1-ruelles',
          gameId: 'game-valbrume-maze',
          titleOverride: 'Étape 1 : Les ruelles sous la neige',
          introText:
            'Retrouve ton chemin à travers les ruelles enneigées de Valbrume jusqu’au pied du beffroi.',
          description:
            'Retrouve ton chemin à travers les ruelles enneigées de Valbrume jusqu’au pied du beffroi.',
          transitionText:
            'Tu atteins enfin le beffroi. Auguste te remet un feuillet couvert de petits symboles kawaii.',
          continueButtonLabel: 'Déchiffrer le message codé',
          unlockCondition: { type: 'free' },
          rewardItem: {
            id: 'item-enveloppe-argent',
            name: 'Enveloppe argentée',
            iconSvgId: 'silver_envelope',
            description: 'Une enveloppe scellée à la cire bleu nuit portant un flocon gravé.',
            readableContent: 'Note au dos : « Les trois témoins connaissent l’heure exacte. »',
          },
        },
        {
          id: 'step-2-phrase',
          gameId: 'game-valbrume-coded',
          titleOverride: 'Étape 2 : Le billet chiffré',
          introText:
            'Déchiffre le mot secret dissimulé sous les symboles de l’enveloppe argentée.',
          description:
            'Déchiffre le mot secret dissimulé sous les symboles de l’enveloppe argentée.',
          transitionText:
            'Le message décodé te conduit au salon de thé où trois habitants échangent leurs souvenirs.',
          continueButtonLabel: 'Interroger les témoins',
          unlockCondition: { type: 'previous_game_won' },
        },
        {
          id: 'step-3-logigramme',
          gameId: 'game-valbrume-logic',
          titleOverride: 'Étape 3 : L’emploi du temps des témoins',
          introText:
            'Recoupe les déclarations des trois témoins au salon de thé pour identifier le bon horaire.',
          description:
            'Recoupe les déclarations des trois témoins au salon de thé pour identifier le bon horaire.',
          transitionText:
            'En recoupant les horaires, un détail étrange ressort : quelqu’un a laissé une trace invisible sur les vitres.',
          continueButtonLabel: 'Résoudre la devinette',
          unlockCondition: { type: 'previous_game_won' },
        },
        {
          id: 'step-4-devinette',
          gameId: 'game-valbrume-whoami',
          titleOverride: 'Étape 4 : L’artiste invisible',
          introText:
            'Trouve qui a dessiné les mystérieux motifs givrés sur les carreaux du beffroi.',
          description:
            'Trouve qui a dessiné les mystérieux motifs givrés sur les carreaux du beffroi.',
          transitionText:
            'Sous le rebord givré de la fenêtre, tu repères quatre chiffres gravés sur une plaque de laiton.',
          continueButtonLabel: 'Ouvrir le coffre du beffroi',
          unlockCondition: { type: 'previous_game_won' },
          rewardItem: {
            id: 'item-plaque-laiton',
            name: 'Plaque de laiton gravée',
            iconSvgId: 'key',
            description: 'Une petite plaque trouvée sous le givre du beffroi.',
            secretValue: '2412',
          },
        },
        {
          id: 'step-5-coffre',
          gameId: 'game-valbrume-lock',
          titleOverride: 'Étape 5 : Le cadenas du beffroi',
          introText:
            'Aligne les quatre chiffres découverts sur la plaque de laiton pour déverrouiller le cadenas.',
          description:
            'Aligne les quatre chiffres découverts sur la plaque de laiton pour déverrouiller le cadenas.',
          continueButtonLabel: 'Découvrir l’épilogue',
          unlockCondition: {
            type: 'required_item',
            requiredItemId: 'item-plaque-laiton',
          },
        },
      ],
    },
    games: [
      {
        id: 'game-valbrume-maze',
        shortCode: 'VALMAZE1',
        title: 'Les ruelles sous la neige',
        description:
          'Guide l’enveloppe argentée à travers les ruelles enneigées jusqu’au beffroi de Valbrume.',
        gameType: 'maze',
        accessType: 'public',
        visibility: 'adventure_only',
        victory: {
          title: 'Le courrier est arrivé !',
          message: 'Bravo, tu as retrouvé ton chemin dans les ruelles enneigées de Valbrume !',
          story:
            'Auguste t’attend au pied du beffroi. Il récupère délicatement l’enveloppe argentée et la retourne entre ses doigts.\n\nUn étrange symbole est gravé dans la cire… Voilà qui lance véritablement l’enquête.',
          animation: 'snow',
          replayLabel: 'Recommencer le labyrinthe',
          returnLabel: 'Retour à l’aventure',
          nextGameLabel: 'Déchiffrer le billet',
        },
        data: {
          version: 2,
          defaultDifficulty: 'facile',
          generationMode: 'fixed',
          seed: 202612,
          introText: 'Trouve ton chemin dans les ruelles enneigées jusqu’au beffroi.',
          victoryText: 'Tu as remis l’enveloppe argentée à Auguste !',
          theme: {
            presetId: 'snowy_village',
            ambientEffects: {
              snowfall: { enabled: true, intensity: 0.55 },
              sparklingStars: { enabled: true, intensity: 0.45 },
            },
          },
          playerAsset: { kind: 'svg', svgId: 'silver_envelope' },
          goalAsset: { kind: 'svg', svgId: 'belfry' },
          mechanics: {
            collectibles: { enabled: false, count: 0, label: 'Étoile', asset: { kind: 'svg', svgId: 'star' } },
            keysAndDoors: { enabled: false, pairsCount: 0 },
            secretPassages: { enabled: false, count: 0 },
            teleporters: { enabled: false, pairsCount: 0 },
            fogOfWar: { enabled: false, radius: 4 },
            showPathTrail: true,
          },
        },
      },
      {
        id: 'game-valbrume-coded',
        shortCode: 'VALCODE2',
        title: 'Le billet chiffré du beffroi',
        description: 'Remplace chaque symbole par la bonne lettre pour lire la note d’Auguste.',
        gameType: 'coded_phrase',
        accessType: 'public',
        visibility: 'adventure_only',
        victory: {
          title: 'Message décodé !',
          message: 'Tu as percé le code secret du billet !',
          story:
            'La phrase apparaît clairement sous tes yeux. Auguste reconnaît aussitôt l’écriture de l’ancien facteur de Valbrume.',
          animation: 'sparkles',
        },
        data: {
          text: 'LE COFFRE DU BEFFROI S OUVRE A MINUIT',
          author: 'L’ancien facteur de Valbrume',
          revealedLetters: ['E', 'A'],
        },
      },
      {
        id: 'game-valbrume-logic',
        shortCode: 'VALLOG3',
        title: 'Les trois témoins de Valbrume',
        description: 'Associe chaque habitant à son objet et au lieu où il a aperçu le facteur.',
        gameType: 'logigramme',
        accessType: 'public',
        visibility: 'adventure_only',
        victory: {
          title: 'Déduction impeccable !',
          message: 'Tu as reconstitué tout le fil de la soirée !',
          story:
            'Grâce au tableau, tu sais maintenant exactement qui se trouvait près de la fenêtre du beffroi.',
          animation: 'stars',
        },
        data: {
          version: 2,
          storyIntro: 'Associe chaque habitant à son objet et au lieu où il a aperçu le facteur.',
          conclusion: 'Grâce au tableau, tu sais maintenant exactement qui se trouvait près de la fenêtre du beffroi.',
          categories: [
            { name: 'Habitants', items: ['Clara', 'Léon', 'Mina'] },
            { name: 'Objets', items: ['Lanterne', 'Écharpe', 'Carnet'] },
            { name: 'Lieux', items: ['Place', 'Boulangerie', 'Beffroi'] },
          ],
          solution: [
            { Habitants: 'Clara', Objets: 'Lanterne', Lieux: 'Beffroi' },
            { Habitants: 'Léon', Objets: 'Carnet', Lieux: 'Place' },
            { Habitants: 'Mina', Objets: 'Écharpe', Lieux: 'Boulangerie' },
          ],
          difficulties: {
            easy: {
              enabled: true,
              clues: [
                {
                  id: 'clue-1',
                  text: '1. Clara ne portait pas l’écharpe et n’était pas à la boulangerie.',
                  constraint: {
                    type: 'not_equals',
                    a: { category: 'Habitants', item: 'Clara' },
                    b: { category: 'Objets', item: 'Écharpe' },
                  },
                },
                {
                  id: 'clue-2',
                  text: '2. La personne avec la lanterne se trouvait au beffroi.',
                  constraint: {
                    type: 'equals',
                    a: { category: 'Objets', item: 'Lanterne' },
                    b: { category: 'Lieux', item: 'Beffroi' },
                  },
                },
                {
                  id: 'clue-3',
                  text: '3. Léon avait le carnet sur la place.',
                  constraint: {
                    type: 'equals',
                    a: { category: 'Habitants', item: 'Léon' },
                    b: { category: 'Objets', item: 'Carnet' },
                  },
                },
              ],
              hints: ['Commence par croiser la lanterne et le beffroi.'],
            },
            medium: { enabled: false, clues: [], hints: [] },
            hard: { enabled: false, clues: [], hints: [] },
            expert: { enabled: false, clues: [], hints: [] },
          },
        },
      },
      {
        id: 'game-valbrume-whoami',
        shortCode: 'VALWHO4',
        title: 'Qui suis-je ? L’artiste de la nuit',
        description: 'Dévoile les indices un par un pour deviner qui a laissé sa trace sur la vitre.',
        gameType: 'who_am_i',
        accessType: 'public',
        visibility: 'adventure_only',
        victory: {
          title: 'Mystère résolu !',
          message: 'Tu as trouvé l’artiste silencieux de Valbrume !',
          story:
            'Auguste sourit en observant les cristaux : c’était bien le givre qui avait souligné les chiffres gravés sur la plaque de laiton.',
          animation: 'snow',
          hideStats: true,
        },
        data: {
          answer: 'Givre',
          acceptedAnswers: ['Le givre', 'Du givre'],
          clues: [
            'Je suis arrivé à Valbrume sans laisser de pas dans la neige.',
            'Je préfère les nuits froides et silencieuses.',
            'Je recouvre les branches de minuscules cristaux blancs.',
            'Je dessine des fougères sur les vitres.',
            'Mon nom commence par G et contient cinq lettres.',
          ],
          successTitle: 'Mystère résolu !',
          successMessage:
            'Le mystérieux artiste de Valbrume était tout simplement le givre !',
          solutionExplanation:
            'Le givre se forme lorsque la vapeur d’eau gèle directement au contact d’une surface froide.',
          wrongAnswerMessage: 'Ce n’est pas encore ça… Relis bien les indices.',
          allowGiveUp: true,
        },
      },
      {
        id: 'game-valbrume-lock',
        shortCode: 'VALLOCK5',
        title: 'Le cadenas du beffroi',
        description: 'Trouve la combinaison secrète à 4 chiffres pour ouvrir le coffre d’archive.',
        gameType: 'secret_code',
        accessType: 'public',
        visibility: 'adventure_only',
        victory: {
          title: 'Le coffre s’ouvre !',
          message: 'Bravo, le mécanisme vient de céder !',
          story:
            'Un déclic retentit dans le beffroi. Le couvercle se soulève doucement, révélant le précieux carnet d’hiver intact.',
          animation: 'confetti',
        },
        data: {
          theme: 'digits',
          codeMode: 'fixed',
          secretCode: ['2', '4', '1', '2'],
          code: '2412',
          codeLength: 4,
          maxAttempts: 10,
          hint: 'Un grand soir de décembre… ou regarde ta plaque de laiton dans ton inventaire !',
          allowPlayerSelectDifficulty: false,
        },
      },
    ],
  };

  const branchingExample: AdventureImportPayload = {
    schemaVersion: 2,
    adventure: {
      id: 'adv-foret-lanternes-02',
      shortCode: 'LANTERNES2',
      title: 'La Clairière aux Deux Lanternes (Aventure à choix)',
      coverImageUrl: '',
      description:
        'Une aventure interactive à embranchements, avec objets virtuels, porte à mot de passe, convergence et deux fins distinctes selon tes décisions.',
      prologue:
        'À l’orée de la forêt enchantée, deux lanternes brillent dans la brume : une lanterne dorée vers le vieux moulin, et une lanterne bleue vers la serre aux étoiles.\n\nChaque choix façonnera ton chemin.',
      estimatedDuration: '15 min',
      difficulty: 'facile',
      accessType: 'public',
      isDraft: false,
      hideFutureStepTitles: true,
      startStepId: 'branch-step-1',
      endings: [
        {
          id: 'ending-gardien',
          title: 'Fin 1 : Gardien des Lanternes',
          epilogue:
            'Tu choisis de rallumer la grande lanterne du village. Aussitôt, toute la clairière s’illumine d’une douce lueur dorée.\n\nLes habitants t’accueillent comme le nouveau gardien des lumières d’hiver.',
          rewardTitle: 'Insigne du Gardien Doré',
          rewardDescription: 'Tu as choisi de partager la lumière avec tout le village.',
          rewardCode: 'LUMIERE-HIVER',
        },
        {
          id: 'ending-explorateur',
          title: 'Fin 2 : Explorateur des Étoiles',
          epilogue:
            'Tu décides de suivre le sentier céleste au-delà de la clairière. La carte stellaire s’anime entre tes mains et t’ouvre la route vers de nouveaux horizons.\n\nUne toute nouvelle expédition ne fait que commencer !',
          rewardTitle: 'Boussole des Étoiles',
          rewardDescription: 'Tu as choisi le mystère et la découverte infinie.',
          rewardCode: 'ETOILE-NORD',
        },
      ],
      steps: [
        {
          id: 'branch-step-1',
          gameId: 'game-branch-intro-whoami',
          titleOverride: 'Le seuil de la forêt',
          introText:
            'Interroge l’énigmatique passeur à l’orée de la forêt pour obtenir ton premier indice.',
          description:
            'Interroge l’énigmatique passeur à l’orée de la forêt pour obtenir ton premier indice.',
          unlockCondition: { type: 'free' },
          rewardItem: {
            id: 'item-mot-clairiere',
            name: 'Parchemin de la Clairière',
            iconSvgId: 'scroll',
            description: 'Un parchemin ancien portant le mot de passe du sanctuaire.',
            readableContent: 'Prononce le mot AURORE devant la porte scellée.',
            secretValue: 'AURORE',
          },
          branchPrompt: 'Deux sentiers s’ouvrent devant toi. Lequel choisis-tu d’explorer ?',
          branches: [
            {
              id: 'choice-moulin',
              label: 'Prendre le sentier du vieux moulin',
              description: 'Un chemin boisé rempli de mots cachés.',
              targetStepId: 'branch-step-2a',
              transitionText: 'Tu suis la lanterne dorée jusqu’au moulin silencieux.',
            },
            {
              id: 'choice-serre',
              label: 'Entrer dans la serre aux étoiles',
              description: 'Une verrière lumineuse où t’attend un défi de mémoire et logique.',
              targetStepId: 'branch-step-2b',
              transitionText: 'Tu pousses la porte vitrée de la serre aux étoiles.',
            },
          ],
        },
        {
          id: 'branch-step-2a',
          gameId: 'game-branch-moulin-words',
          titleOverride: 'Le sentier du moulin',
          introText:
            'Repère les mots cachés dans la clairière du vieux moulin pour dégager le passage.',
          description:
            'Repère les mots cachés dans la clairière du vieux moulin pour dégager le passage.',
          nextStepId: 'branch-step-3-sanctuaire',
          transitionText:
            'Les deux sentiers finissent par se rejoindre devant la porte du sanctuaire.',
          continueButtonLabel: 'Rejoindre le sanctuaire',
          unlockCondition: { type: 'previous_game_won' },
        },
        {
          id: 'branch-step-2b',
          gameId: 'game-branch-serre-quiz',
          titleOverride: 'La serre aux étoiles',
          introText:
            'Réponds aux énigmes botaniques de la serre aux étoiles pour ouvrir la verrière.',
          description:
            'Réponds aux énigmes botaniques de la serre aux étoiles pour ouvrir la verrière.',
          nextStepId: 'branch-step-3-sanctuaire',
          transitionText:
            'Un passage discret te mène directement devant la grande porte du sanctuaire.',
          continueButtonLabel: 'Rejoindre le sanctuaire',
          unlockCondition: { type: 'previous_game_won' },
        },
        {
          id: 'branch-step-3-sanctuaire',
          gameId: 'game-branch-sanctuaire-tf',
          titleOverride: 'La porte du sanctuaire',
          introText:
            'Saisis le mot de passe secret découvert sur le parchemin pour franchir le sanctuaire.',
          description:
            'Saisis le mot de passe secret découvert sur le parchemin pour franchir le sanctuaire.',
          unlockCondition: {
            type: 'password',
            password: 'AURORE',
            passwordHint: 'Consulte le Parchemin de la Clairière dans ton inventaire !',
          },
          branchPrompt:
            'La porte s’ouvre sur la salle des étoiles. Quel destin choisis-tu pour conclure ton aventure ?',
          branches: [
            {
              id: 'choice-end-gardien',
              label: 'Rallumer la grande lanterne pour le village',
              description: 'Offrir chaleur et lumière à tous les habitants.',
              targetEndingId: 'ending-gardien',
            },
            {
              id: 'choice-end-explorateur',
              label: 'Emporter la carte stellaire vers de nouveaux mondes',
              description: 'Poursuivre ton voyage sous les constellations.',
              targetEndingId: 'ending-explorateur',
            },
          ],
        },
      ],
    },
    games: [
      {
        id: 'game-branch-intro-whoami',
        shortCode: 'BRWHO1',
        title: 'L’énigme du passeur',
        description: 'Devine ce qui éclaire les nuits d’hiver sans jamais brûler les doigts.',
        gameType: 'who_am_i',
        accessType: 'public',
        visibility: 'adventure_only',
        victory: {
          title: 'Le passeur s’incline !',
          message: 'Tu as deviné juste !',
          story: 'Le passeur te tend le Parchemin de la Clairière et t’indique la croisée des chemins.',
          animation: 'fireflies',
          hideStats: true,
        },
        data: {
          answer: 'Lanterne',
          acceptedAnswers: ['Une lanterne', 'La lanterne'],
          clues: [
            'Je guide les voyageurs lorsque la nuit tombe.',
            'Ma flamme est protégée par du verre.',
            'On me suspend devant les chalets ou au bout d’un bâton.',
          ],
          successTitle: 'Bien joué !',
          successMessage: 'La réponse était bien la lanterne !',
          allowGiveUp: true,
        },
      },
      {
        id: 'game-branch-moulin-words',
        shortCode: 'BRWORD2',
        title: 'Les mots du vieux moulin',
        description: 'Retrouve les mots cachés dans la grille pour ouvrir le passage du moulin.',
        gameType: 'wordsearch',
        accessType: 'public',
        visibility: 'adventure_only',
        victory: {
          title: 'Passage du moulin ouvert !',
          message: 'Tous les mots ont été retrouvés !',
          story: 'Une petite porte de bois s’entrouvre derrière la roue du moulin.',
          animation: 'sparkles',
        },
        data: {
          words: ['MOULIN', 'LANTERNE', 'FORET', 'NEIGE', 'ETOILE'],
          minGridSize: 10,
        },
      },
      {
        id: 'game-branch-serre-quiz',
        shortCode: 'BRQUIZ2',
        title: 'Les secrets de la serre',
        description: 'Réponds correctement aux questions botaniques de la serre aux étoiles.',
        gameType: 'quiz',
        accessType: 'public',
        visibility: 'adventure_only',
        victory: {
          title: 'La serre t’ouvre son passage !',
          message: 'Bravo pour ta curiosité !',
          story: 'Les feuilles s’écartent pour révéler le chemin pavé menant au sanctuaire.',
          animation: 'stars',
        },
        data: {
          questions: [
            {
              question: 'Quel arbre reste vert toute l’année même en plein hiver ?',
              options: ['Le sapin', 'Le cerisier', 'Le chêne', 'Le bouleau'],
              correctIndex: 0,
              explanation: 'Le sapin est un conifère au feuillage persistant.',
            },
            {
              question: 'Quelle saison suit directement l’hiver ?',
              options: ['L’été', 'Le printemps', 'L’automne', 'La mousson'],
              correctIndex: 1,
              explanation: 'Le printemps marque le retour des fleurs.',
            },
          ],
        },
      },
      {
        id: 'game-branch-sanctuaire-tf',
        shortCode: 'BRTF3',
        title: 'L’épreuve du sanctuaire',
        description: 'Démêle le vrai du faux pour activer la salle des étoiles.',
        gameType: 'true_false',
        accessType: 'public',
        visibility: 'adventure_only',
        victory: {
          title: 'Le sanctuaire s’illumine !',
          message: 'Tu as brillamment réussi l’épreuve finale !',
          story: 'Deux socles brillent devant toi : il est temps de faire ton ultime choix.',
          animation: 'confetti',
        },
        data: {
          items: [
            {
              id: 'tf1',
              statement: 'L’étoile Polaire aide à repérer le Nord dans le ciel.',
              isTrue: true,
              explanation: 'Elle est située presque exactement dans l’axe du pôle Nord.',
            },
            {
              id: 'tf2',
              statement: 'Un flocon de neige a toujours exactement 4 branches.',
              isTrue: false,
              explanation: 'Les cristaux de neige ont une symétrie hexagonale à 6 branches.',
            },
          ],
        },
      },
    ],
  };

  return {
    specificationName: 'Sticky & Kawaii — Spécification Complète des Aventures (Import JSON 1 fichier)',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    conventions: {
      language: 'fr-FR',
      tone: 'Tutoiement obligatoire (tu / ton / ta / tes) dans tous les textes destinés au joueur.',
      singleFileImport:
        'Un seul fichier JSON contient { "schemaVersion": 2, "adventure": { ... }, "games": [ ... ] }. Tous les jeux inclus sont validés strictement avant import.',
      idConflictResolution:
        'En cas de conflit d’identifiant avec des jeux déjà existants, le système génère automatiquement de nouveaux IDs et met à jour toutes les références internes (steps.gameId, requiredGameIds, victory.nextGameId, sequel.nextGameId).',
      strictValidationRules: [
        'Chaque jeu dans games[] doit contenir un champ data valide et complet pour son gameType (aucune donnée de démonstration n’est injectée automatiquement).',
        'Chaque step.gameId doit référencer un jeu présent dans games[] ou déjà dans la base.',
        'Au moins une fin (ou étape terminale) doit être atteignable depuis startStepId.',
        'Aucune boucle infinie sans issue ni blocage d’objet requis (un objet requis doit être obtenable avant l’étape verrouillée).',
      ],
    },
    allowedValues: {
      difficulty: ['facile', 'intermediaire', 'difficile', 'expert'],
      accessType: ['public', 'members', 'subscribers'],
      gameVisibility: ['individual', 'adventure_only', 'both', 'link_only'],
      victoryAnimation: ['sparkles', 'confetti', 'stars', 'snow', 'fireflies', 'none'],
      unlockConditionTypes: [
        'free',
        'previous_game_won',
        'required_games_won',
        'unlock_date',
        'password',
        'required_item',
        'members_only',
        'club_subscribers_only',
        'club_formula',
      ],
      sequelUnlockCondition: ['after_success', 'always'],
      sequelAvailabilityMode: ['immediate', 'scheduled_date'],
    },
    schema: {
      root: {
        required: ['adventure', 'games'],
        optional: ['schemaVersion'],
      },
      adventure: {
        required: ['id', 'title', 'steps'],
        optional: [
          'shortCode',
          'coverImageUrl',
          'description',
          'prologue',
          'estimatedDuration',
          'difficulty',
          'accessType',
          'clubFormula',
          'isDraft',
          'hideFutureStepTitles',
          'startStepId',
          'endings',
          'epilogue',
          'endingImageUrl',
          'virtualRewardTitle',
          'virtualRewardDescription',
          'virtualRewardImageUrl',
          'mapTheme',
          'mapBackgroundImageUrl',
          'mapBackgroundColor',
        ],
      },
      step: {
        required: ['id', 'gameId'],
        optional: [
          'titleOverride',
          'introText',
          'description',
          'transitionText',
          'transitionImageUrl',
          'continueButtonLabel',
          'unlockCondition',
          'rewardItem',
          'nextStepId',
          'branchPrompt',
          'branches',
          'endingId',
        ],
      },
      unlockCondition: {
        required: ['type'],
        optional: [
          'requiredGameIds',
          'unlockDate',
          'password',
          'passwordHint',
          'requiredItemId',
          'clubFormula',
          'customLockedMessage',
        ],
      },
      rewardItem: {
        required: ['id', 'name', 'description'],
        optional: ['iconSvgId', 'imageUrl', 'readableContent', 'secretValue'],
      },
      branchChoice: {
        required: ['id', 'label', 'targetStepId OR targetEndingId'],
        optional: ['description', 'transitionText', 'transitionImageUrl'],
      },
      ending: {
        required: ['id', 'title', 'epilogue'],
        optional: ['imageUrl', 'rewardTitle', 'rewardDescription', 'rewardImageUrl', 'rewardCode'],
      },
      gameCommonFields: {
        required: ['id', 'title', 'gameType', 'data'],
        optional: ['shortCode', 'description', 'accessType', 'visibility', 'victory', 'sequel', 'isDraft'],
      },
    },
    examples: {
      linearFiveGameTypesAdventure: linearExample,
      branchingMultiEndingAdventure: branchingExample,
    },
  };
}

export const ADVENTURE_SPECIFICATION = buildAdventureTemplatesSpecification();

export function downloadAdventureSpecificationJson(): void {
  const spec = buildAdventureTemplatesSpecification();
  const blob = new Blob([JSON.stringify(spec, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `specifications-aventures-sticky-kawaii.json`;
  a.click();
  URL.revokeObjectURL(url);
}
