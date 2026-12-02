import { AdventCalendarSettings, AdventDay, AdventDoorTheme, WheelGameData } from '../types';

export function createDefaultAdventWheelData(): WheelGameData {
  return {
    segments: [
      {
        id: 'adv-w-1',
        label: '-10% Réduction',
        color: '#F472B6',
        textColor: '#FFFFFF',
        probability: 25,
        isWin: true,
        prizeCode: 'AVENT10',
        prizeDetails: 'Valable sur toute la boutique Sticky & Kawaii',
        deliveryMode: 'screen_and_email',
      },
      {
        id: 'adv-w-2',
        label: 'Sticker Offert',
        color: '#34D399',
        textColor: '#FFFFFF',
        probability: 20,
        isWin: true,
        prizeCode: 'STICKERAVENT',
        prizeDetails: 'Glissé dans ta prochaine commande',
        deliveryMode: 'screen_and_email',
      },
      {
        id: 'adv-w-3',
        label: 'Douceur Surprise',
        color: '#FBBF24',
        textColor: '#4A2E35',
        probability: 15,
        isWin: true,
        prizeCode: 'SURPRISE26',
        prizeDetails: 'Une petite attention festive offerte',
        deliveryMode: 'screen_and_email',
      },
      {
        id: 'adv-w-4',
        label: 'Livraison Offerte',
        color: '#60A5FA',
        textColor: '#FFFFFF',
        probability: 15,
        isWin: true,
        prizeCode: 'PORTAVENT',
        prizeDetails: 'Frais de port offerts dès 15€ d’achat',
        deliveryMode: 'screen_and_email',
      },
      {
        id: 'adv-w-5',
        label: '-20% Réduction',
        color: '#FB7185',
        textColor: '#FFFFFF',
        probability: 10,
        isWin: true,
        prizeCode: 'AVENT20',
        prizeDetails: 'Valable dès 25€ d’achats sur la boutique',
        deliveryMode: 'screen_and_email',
      },
      {
        id: 'adv-w-6',
        label: 'Pas cette fois !',
        color: '#A78BFA',
        textColor: '#FFFFFF',
        probability: 15,
        isWin: false,
        prizeDetails: 'Retente ta chance dans une prochaine case du calendrier !',
        deliveryMode: 'screen_only',
      },
    ],
    frequencyLimit: 'once_per_account',
    isSurpriseMode: true,
    playTickSound: true,
    spinDurationSeconds: 6,
    manualStop: false,
    varySpins: true,
    fullSpinsCount: 7,
    fairDistribution: true,
    singleSpinOnly: true,
    rememberResponses: true,
    singleAttemptOnly: true,
    allowAnonymousPlay: true,
    anonymousMode: 'require_email_after',
    requireEmailTiming: 'after',
    spinButtonLabel: 'Tourner la roue !',
  };
}

export const DEFAULT_ADVENT_ORDER: number[] = [
  14, 3, 21, 8, 17, 1,
  24, 11, 5, 19, 12, 6,
  22, 2, 15, 9, 20, 4,
  16, 10, 23, 7, 18, 13,
];

export function shuffleAdventOrder(): number[] {
  const arr = Array.from({ length: 24 }, (_, i) => i + 1);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const DEFAULT_ADVENT_SETTINGS: AdventCalendarSettings = {
  eyebrow: 'Édition d’Hiver · Sticky & Kawaii',
  heroTitle: 'Le Calendrier de l’Avent de l’Atelier',
  heroSubtitle:
    'Chaque jour de décembre jusqu’au 24, cherchez la case du jour cachée dans le calendrier pour ouvrir votre surprise kawaii !',
  heroImageUrl: '',
  year: 2026,
  month: 12,
  unlockMode: 'allow_past_days',
  soundEnabled: true,
  doorOrder: DEFAULT_ADVENT_ORDER,
};

const DOOR_THEMES: AdventDoorTheme[] = ['rose', 'crimson', 'forest', 'gold', 'navy'];

const DAILY_SEEDS: Array<{ title: string; subtitle: string; message: string }> = [
  {
    title: 'L’ouverture de l’atelier d’hiver',
    subtitle: '1er décembre · Premier matin de l’Avent',
    message:
      'Bienvenue dans notre calendrier de l’Avent illustré ! Chaque matin jusqu’à Noël, une nouvelle case se déverrouille avec un mot doux, une création ou une surprise à découvrir.',
  },
  {
    title: 'L’enveloppe du 2 décembre',
    subtitle: '2 décembre · Douceur de papeterie',
    message:
      'Aujourd’hui, prenez cinq minutes au chaud avec une boisson fumante pour décorer votre carnet ou votre lettre du jour. Revenez demain pour ouvrir la case n° 3 !',
  },
  {
    title: 'L’escargot facteur sous la neige',
    subtitle: '3 décembre · Courrier en chemin',
    message:
      'Notre petit escargot porte-courrier a enfilé son écharpe rouge pour affronter les premiers flocons et déposer une pensée joyeuse dans votre boîte aux lettres.',
  },
  {
    title: 'Astuce carnet : les coins arrondis',
    subtitle: '4 décembre · Secret d’atelier',
    message:
      'Pour mettre en valeur un sticker ou un tampon sur une page, tracez un léger cadre au crayon de couleur pastel tout autour avant d’écrire votre date.',
  },
  {
    title: 'Bougie & chocolat chaud',
    subtitle: '5 décembre · Pause cocooning',
    message:
      'Le rythme s’accélère en décembre : accordez-vous ce soir un moment sans écran pour lire, dessiner ou coller quelques souvenirs de votre semaine.',
  },
  {
    title: 'La hotte de Saint-Nicolas',
    subtitle: '6 décembre · Tradition d’hiver',
    message:
      'C’est la fête des petites attentions glissées dans les souliers ! Pensez à glisser un petit mot caché dans le sac ou sur le bureau de quelqu’un que vous aimez.',
  },
  {
    title: 'Palette de couleurs polaires',
    subtitle: '7 décembre · Inspiration créative',
    message:
      'Mariage du jour pour vos cartes de vœux : vert sapin profond, rouge carmin et une pointe d’encre dorée sur papier kraft naturel.',
  },
  {
    title: 'Guirlande de petits timbres',
    subtitle: '8 décembre · Détail collector',
    message:
      'Conservez les jolis timbres et chutes de ruban de vos colis de décembre : découpés aux ciseaux cranteurs, ils deviennent de parfaits marque-pages.',
  },
  {
    title: 'Le carillon du bureau de poste',
    subtitle: '9 décembre · Petit clin d’œil',
    message:
      'Avez-vous déjà exploré le Bureau de Poste Virtuel du Mail Club ? Des coffres et plis cachetés vous y attendent tout au long de l’année.',
  },
  {
    title: 'Dixième étoile d’hiver',
    subtitle: '10 décembre · Sourire du jour',
    message:
      'Un petit rappel précieux : ce sont les détails faits avec patience et tendresse qui rendent chaque création vraiment unique.',
  },
  {
    title: 'Cartes à écrire au coin du feu',
    subtitle: '11 décembre · Courrier manuscrit',
    message:
      'C’est le moment idéal pour préparer vos cartes de fin d’année et leur offrir quelques jours d’avance jusqu’aux boîtes aux lettres lointaines.',
  },
  {
    title: 'À mi-chemin vers Noël',
    subtitle: '12 décembre · Demi-parcours',
    message:
      'Déjà la moitié du calendrier parcourue ! Merci d’ouvrir ces petites fenêtres d’hiver avec autant d’enthousiasme jour après jour.',
  },
  {
    title: 'Cachet de cire étoilé',
    subtitle: '13 décembre · Atelier sceau',
    message:
      'Astuce papier : si vous aimez l’effet d’un cachet sans cire, collez une petite pastille de papier épais découpée à la main avec un sticker central.',
  },
  {
    title: 'Le lutin archiviste',
    subtitle: '14 décembre · Jeu & curiosité',
    message:
      'Entre deux préparatifs, venez vous détendre au Salon des Jeux en ligne pour défier les mots mêlés et puzzles du moment.',
  },
  {
    title: 'Brin de houx & ficelle bicolore',
    subtitle: '15 décembre · Art du paquet',
    message:
      'Un simple papier kraft, deux tours de ficelle rouge et blanche et une petite branche de sapin suffisent à transformer un paquet en trésor.',
  },
  {
    title: 'Mots doux en réserve',
    subtitle: '16 décembre · Journal d’hiver',
    message:
      'Notez aujourd’hui trois petits bonheurs discrets de votre mois de décembre pour les relire l’été prochain.',
  },
  {
    title: 'Lanterne sur le rebord de fenêtre',
    subtitle: '17 décembre · Lumière douce',
    message:
      'Plus les soirées sont longues, plus les petites guirlandes chaudes transforment le bureau créatif en refuge hivernal.',
  },
  {
    title: 'Dernière semaine avant le réveillon',
    subtitle: '18 décembre · Compte à rebours',
    message:
      'Six cases encore avant Noël ! Gardez de la légèreté dans vos préparatifs et savourez la magie des petits rituels.',
  },
  {
    title: 'Sablés à la cannelle',
    subtitle: '19 décembre · Parfum d’enfance',
    message:
      'Parfum d’orange, de cannelle et de vanille dans la cuisine : de quoi recharger le plein de bonne humeur pour tout le week-end.',
  },
  {
    title: 'Solstice & nuit étoilée',
    subtitle: '20 décembre · Nuit d’hiver',
    message:
      'L’hiver s’installe officiellement tout près : c’est la saison parfaite pour les encres bleu nuit et les constellations dorées.',
  },
  {
    title: 'L’enveloppe dorée du 21',
    subtitle: '21 décembre · Derniers détails',
    message:
      'Vérifiez les prénoms sur vos étiquettes cadeaux et glissez un dernier sticker bonus dans l’enveloppe d’un proche.',
  },
  {
    title: 'À deux pas du sapin',
    subtitle: '22 décembre · Veille de fête',
    message:
      'Encore deux petits jours d’attente ! L’atelier termine ses derniers paquets au son des chants d’hiver.',
  },
  {
    title: 'La veillée se prépare',
    subtitle: '23 décembre · Avant-dernier pli',
    message:
      'Plus qu’un dodo avant le réveillon ! Pensez à revenir dès demain matin pour décacheter la grande surprise du 24 décembre.',
  },
  {
    title: 'Joyeux Réveillon de l’Atelier !',
    subtitle: '24 décembre · La grande case finale',
    message:
      'Toute l’équipe Sticky & Kawaii vous souhaite un merveilleux Noël rempli de douceur, de créativité et de jolis courriers à ouvrir.',
  },
];

export const DEFAULT_ADVENT_DAYS: AdventDay[] = DAILY_SEEDS.map((seed, idx) => {
  const day = idx + 1;
  return {
    id: `day-${day}`,
    day,
    title: seed.title,
    subtitle: seed.subtitle,
    message: seed.message,
    imageUrl: '',
    rewardCode: '',
    rewardLabel: '',
    rewardFileUrl: '',
    rewardFileName: '',
    rewardFileLabel: '',
    rewardFileId: '',
    rewardFileMimeType: '',
    linkedGameId: '',
    ctaLabel: day === 24 ? 'Visiter la boutique Sticky & Kawaii' : '',
    ctaUrl: day === 24 ? 'https://stickyandkawaii.eu' : '',
    accessType: 'public',
    isDraft: false,
    doorTheme: DOOR_THEMES[idx % DOOR_THEMES.length],
    updatedAt: 1796083200000,
  };
});
