import {
  AdventArticleData,
  AdventCalendarSettings,
  AdventDay,
  AdventDoorTheme,
  AdventEmojiGameData,
  AdventOrderGiftData,
  AdventPersonalityTestData,
  AdventQuizData,
  AdventRecipeData,
  AdventRewardType,
  AdventUnlockMode,
  WheelGameData,
  WheelSegment,
} from '../types';
import { createDefaultAdventWheelData } from '../data/defaultAdventDays';
import {
  createDefaultArticleData,
  createDefaultEmojiGameData,
  createDefaultOrderGiftData,
  createDefaultPersonalityTestData,
  createDefaultQuizData,
  createDefaultRecipeData,
  getEffectiveAdventSurpriseType,
} from './adventSurpriseHelpers';

export interface AdventJsonExportBundle {
  version: number;
  exportedAt: string;
  settings: AdventCalendarSettings;
  days: AdventDay[];
}

export interface ParsedAdventJsonResult {
  days: AdventDay[];
  settingsPatch?: Partial<AdventCalendarSettings>;
  summary: {
    total: number;
    withCode: number;
    withFile: number;
    withGame: number;
    withWheel: number;
    withArticle: number;
    withRecipe: number;
    withQuiz: number;
    withPersonalityTest: number;
    withEmojiGame: number;
    withOrderGift: number;
    withImage: number;
    withLink: number;
    subscribersOnly: number;
    drafts: number;
  };
  warnings: string[];
}

const VALID_THEMES: AdventDoorTheme[] = [
  'rose',
  'crimson',
  'forest',
  'gold',
  'navy',
];

function normalizeTheme(val: unknown, fallback: AdventDoorTheme = 'rose'): AdventDoorTheme {
  if (typeof val !== 'string') return fallback;
  const clean = val.trim().toLowerCase();
  if (VALID_THEMES.includes(clean as AdventDoorTheme)) {
    return clean as AdventDoorTheme;
  }
  if (['rouge', 'red', 'sucre', 'bonbon'].includes(clean)) return 'crimson';
  if (['vert', 'sapin', 'matcha', 'green'].includes(clean)) return 'forest';
  if (['or', 'jaune', 'miel', 'gold', 'amber'].includes(clean)) return 'gold';
  if (['bleu', 'nuit', 'blue', 'ciel'].includes(clean)) return 'navy';
  if (['rose', 'pink', 'fraise'].includes(clean)) return 'rose';
  return fallback;
}

function normalizeAccessType(
  val: unknown,
  fallback: 'public' | 'subscribers' = 'public'
): 'public' | 'subscribers' {
  if (typeof val !== 'string') return fallback;
  const clean = val.trim().toLowerCase();
  if (
    ['subscribers', 'subscriber', 'abonnes', 'abonnés', 'club', 'membres', 'members', 'prive', 'privé'].includes(
      clean
    )
  ) {
    return 'subscribers';
  }
  if (['public', 'gratuit', 'tous', 'free', 'all'].includes(clean)) {
    return 'public';
  }
  return fallback;
}

function normalizeSurpriseTypeValue(val: unknown): AdventRewardType | undefined {
  if (typeof val !== 'string') return undefined;
  const clean = val
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

  if (['fortune_wheel', 'wheel', 'roue', 'roue_fortune', 'roue_de_la_fortune'].includes(clean)) {
    return 'fortune_wheel';
  }
  if (['promo_code', 'code_promo', 'promo'].includes(clean)) {
    return 'promo_code';
  }
  if (['article', 'decouverte'].includes(clean)) {
    return 'article';
  }
  if (['recipe', 'recette'].includes(clean)) {
    return 'recipe';
  }
  if (['quiz', 'quizz'].includes(clean)) {
    return 'quiz';
  }
  if (
    ['personality_test', 'test_personnalite', 'test_de_personnalite', 'personnalite', 'personality'].includes(
      clean
    )
  ) {
    return 'personality_test';
  }
  if (
    ['emoji_game', 'emoji', 'emojis', 'devinette_emoji', 'devinettes_emojis', 'devinettes_en_emojis'].includes(
      clean
    )
  ) {
    return 'emoji_game';
  }
  if (['order_gift', 'cadeau_commande', 'cadeau_avec_commande', 'cadeau'].includes(clean)) {
    return 'order_gift';
  }
  if (['standard', 'classique', 'classic'].includes(clean)) {
    return 'standard';
  }
  return undefined;
}

function clampString(val: unknown, maxLen: number): string | undefined {
  if (val === undefined || val === null) return undefined;
  return String(val).slice(0, maxLen);
}

function pickFirstDefined<T = unknown>(obj: Record<string, any>, keys: string[]): T | undefined {
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(obj, key) && obj[key] !== undefined) {
      return obj[key] as T;
    }
  }
  return undefined;
}

function normalizeArticleData(rawObj: any, fallback?: AdventArticleData): AdventArticleData {
  const base = fallback || createDefaultArticleData();
  if (!rawObj || typeof rawObj !== 'object') return base;

  const rawImages = pickFirstDefined<any[]>(rawObj, ['images', 'galerie']);
  const images = Array.isArray(rawImages)
    ? rawImages
        .filter((img) => img && (typeof img === 'string' || typeof img?.url === 'string'))
        .slice(0, 12)
        .map((img) =>
          typeof img === 'string'
            ? { url: img.slice(0, 800000), caption: '' }
            : {
                url: String(img.url || '').slice(0, 800000),
                caption: String(img.caption || img.legende || '').slice(0, 300),
              }
        )
    : base.images || [];

  return {
    innerTitle: String(
      pickFirstDefined(rawObj, ['innerTitle', 'titreInterieur', 'title', 'titre']) ??
        base.innerTitle
    ).slice(0, 240),
    richContent: String(
      pickFirstDefined(rawObj, ['richContent', 'texteEnrichi', 'content', 'contenu', 'body']) ??
        base.richContent
    ).slice(0, 12000),
    images,
  };
}

function normalizeRecipeData(rawObj: any, fallback?: AdventRecipeData): AdventRecipeData {
  const base = fallback || createDefaultRecipeData();
  if (!rawObj || typeof rawObj !== 'object') return base;

  const rawIngs = pickFirstDefined<any[]>(rawObj, ['ingredients', 'listeIngredients']);
  const ingredients = Array.isArray(rawIngs)
    ? rawIngs.slice(0, 60).map((ing) => {
        if (typeof ing === 'string') {
          return { quantity: '', name: ing.slice(0, 200) };
        }
        return {
          quantity: String(ing?.quantity ?? ing?.quantite ?? ing?.qty ?? '').slice(0, 80),
          name: String(ing?.name ?? ing?.nom ?? ing?.ingredient ?? ing?.item ?? '').slice(0, 200),
        };
      })
    : base.ingredients;

  const rawSteps = pickFirstDefined<any[]>(rawObj, ['steps', 'etapes']);
  const steps = Array.isArray(rawSteps)
    ? rawSteps
        .slice(0, 50)
        .map((s) =>
          typeof s === 'string'
            ? s.slice(0, 1000)
            : String(s?.text ?? s?.description ?? s?.etape ?? '').slice(0, 1000)
        )
        .filter(Boolean)
    : base.steps;

  return {
    name: String(pickFirstDefined(rawObj, ['name', 'nom', 'title', 'titre']) ?? base.name).slice(
      0,
      240
    ),
    photoUrl: String(pickFirstDefined(rawObj, ['photoUrl', 'photo', 'imageUrl', 'image']) ?? base.photoUrl ?? '').slice(
      0,
      800000
    ),
    servings: String(
      pickFirstDefined(rawObj, ['servings', 'portions', 'nbPortions']) ?? base.servings
    ).slice(0, 80),
    prepTime: String(
      pickFirstDefined(rawObj, ['prepTime', 'tempsPreparation', 'preparation']) ?? base.prepTime
    ).slice(0, 80),
    cookTime: String(
      pickFirstDefined(rawObj, ['cookTime', 'tempsCuisson', 'cuisson']) ?? base.cookTime
    ).slice(0, 80),
    ingredients,
    steps,
    tips: String(pickFirstDefined(rawObj, ['tips', 'conseils', 'astuce']) ?? base.tips ?? '').slice(
      0,
      2000
    ),
  };
}

function normalizeQuizData(rawObj: any, dayNum: number, fallback?: AdventQuizData): AdventQuizData {
  const base = fallback || createDefaultQuizData();
  if (!rawObj || typeof rawObj !== 'object') return base;

  const rawQuestions = pickFirstDefined<any[]>(rawObj, ['questions']);
  const questions = Array.isArray(rawQuestions)
    ? rawQuestions.slice(0, 30).map((q, qIdx) => {
        const rawOpts = q?.options || q?.reponses || q?.choices;
        const opts = Array.isArray(rawOpts)
          ? rawOpts
              .slice(0, 10)
              .map((o: any) =>
                typeof o === 'string'
                  ? o.slice(0, 240)
                  : String(o?.text ?? o?.label ?? o?.texte ?? o ?? '').slice(0, 240)
              )
          : ['Réponse A', 'Réponse B'];
        const safeOpts = opts.length >= 2 ? opts : ['Réponse A', 'Réponse B'];

        const rawCorrectVal =
          q?.correctIndex ?? q?.bonneReponse ?? q?.correctAnswer ?? q?.answer ?? 0;
        let resolvedCorrectIdx = 0;
        if (typeof rawCorrectVal === 'number' && Number.isInteger(rawCorrectVal)) {
          resolvedCorrectIdx = rawCorrectVal;
        } else if (typeof rawCorrectVal === 'string') {
          const trimmedAns = rawCorrectVal.trim();
          const matchedOptIdx = safeOpts.findIndex(
            (o: string) => o.trim().toLowerCase() === trimmedAns.toLowerCase()
          );
          if (matchedOptIdx >= 0) {
            resolvedCorrectIdx = matchedOptIdx;
          } else if (/^\d+$/.test(trimmedAns)) {
            resolvedCorrectIdx = parseInt(trimmedAns, 10);
          }
        }
        const correctIndex =
          Number.isInteger(resolvedCorrectIdx) &&
          resolvedCorrectIdx >= 0 &&
          resolvedCorrectIdx < safeOpts.length
            ? resolvedCorrectIdx
            : 0;

        return {
          id: String(q?.id || `adv-${dayNum}-q-${qIdx + 1}`).slice(0, 64),
          question: String(q?.question ?? q?.intitule ?? `Question ${qIdx + 1}`).slice(0, 400),
          options: safeOpts,
          correctIndex,
          explanation: String(q?.explanation ?? q?.explication ?? q?.correction ?? '').slice(
            0,
            800
          ),
        };
      })
    : base.questions;

  const rawResultMsgs = pickFirstDefined<any[]>(rawObj, [
    'resultMessages',
    'messagesResultat',
    'paliers',
  ]);
  const resultMessages = Array.isArray(rawResultMsgs)
    ? rawResultMsgs.slice(0, 10).map((m) => ({
        minPercentage: Math.max(
          0,
          Math.min(100, Number(m?.minPercentage ?? m?.minScore ?? m?.seuil ?? 0) || 0)
        ),
        title: String(m?.title ?? m?.titre ?? '').slice(0, 160),
        message: String(m?.message ?? m?.texte ?? '').slice(0, 600),
      }))
    : base.resultMessages;

  return {
    intro: String(pickFirstDefined(rawObj, ['intro', 'introduction']) ?? base.intro ?? '').slice(
      0,
      600
    ),
    questions: questions.length > 0 ? questions : base.questions,
    resultMessages,
  };
}

function normalizePersonalityTestData(
  rawObj: any,
  dayNum: number,
  fallback?: AdventPersonalityTestData
): AdventPersonalityTestData {
  const base = fallback || createDefaultPersonalityTestData();
  if (!rawObj || typeof rawObj !== 'object') return base;

  const rawProfiles = pickFirstDefined<any[]>(rawObj, ['profiles', 'profils']);
  const profiles = Array.isArray(rawProfiles)
    ? rawProfiles.slice(0, 12).map((p, idx) => ({
        id: String(p?.id || `p_${dayNum}_${idx + 1}`).slice(0, 64),
        title: String(p?.title ?? p?.titre ?? p?.name ?? `Profil ${idx + 1}`).slice(0, 160),
        description: String(p?.description ?? '').slice(0, 1200),
        imageUrl: String(p?.imageUrl ?? p?.image ?? '').slice(0, 800000),
      }))
    : base.profiles;

  const effectiveProfiles = profiles.length >= 2 ? profiles : base.profiles;

  const resolveProfileKey = (rawKey: string): string => {
    const clean = rawKey.trim();
    const direct = effectiveProfiles.find((p) => p.id === clean);
    if (direct) return direct.id;
    const byTitle = effectiveProfiles.find(
      (p) => p.title.trim().toLowerCase() === clean.toLowerCase()
    );
    if (byTitle) return byTitle.id;
    return clean.slice(0, 64);
  };

  const rawQuestions = pickFirstDefined<any[]>(rawObj, ['questions']);
  const questions = Array.isArray(rawQuestions)
    ? rawQuestions.slice(0, 25).map((q, qIdx) => {
        const qId = String(q?.id || `pt_${dayNum}_q_${qIdx + 1}`).slice(0, 64);
        const rawOptsCandidate = q?.options || q?.reponses || q?.answers || q?.choices;
        const rawOpts = Array.isArray(rawOptsCandidate) ? rawOptsCandidate : [];
        const options = rawOpts.slice(0, 10).map((o: any, oIdx: number) => {
          const ptsObj: Record<string, number> = {};
          const rawPts = o?.points;
          if (rawPts && typeof rawPts === 'object') {
            Object.entries(rawPts).forEach(([k, v]) => {
              const targetId = resolveProfileKey(String(k));
              ptsObj[targetId] = (ptsObj[targetId] || 0) + Math.max(0, Number(v) || 0);
            });
          }
          return {
            id: String(o?.id || `${qId}_o_${oIdx + 1}`).slice(0, 64),
            text: String(o?.text ?? o?.texte ?? o?.label ?? `Option ${oIdx + 1}`).slice(0, 300),
            points: ptsObj,
          };
        });
        return {
          id: qId,
          question: String(q?.question ?? q?.intitule ?? `Question ${qIdx + 1}`).slice(0, 400),
          options:
            options.length >= 2
              ? options
              : [
                  { id: `${qId}_o1`, text: 'Choix 1', points: {} },
                  { id: `${qId}_o2`, text: 'Choix 2', points: {} },
                ],
        };
      })
    : base.questions;

  return {
    intro: String(pickFirstDefined(rawObj, ['intro', 'introduction']) ?? base.intro ?? '').slice(
      0,
      600
    ),
    profiles: effectiveProfiles,
    questions: questions.length > 0 ? questions : base.questions,
  };
}

function normalizeEmojiGameData(
  rawObj: any,
  dayNum: number,
  fallback?: AdventEmojiGameData
): AdventEmojiGameData {
  const base = fallback || createDefaultEmojiGameData();
  if (!rawObj || typeof rawObj !== 'object') return base;

  const rawItems = pickFirstDefined<any[]>(rawObj, ['items', 'devinettes', 'puzzles']);
  const items = Array.isArray(rawItems)
    ? rawItems.slice(0, 25).map((item, idx) => {
        const rawAnswers = pickFirstDefined<any>(item, [
          'acceptedAnswers',
          'reponsesAcceptees',
          'answers',
          'reponses',
          'answer',
          'reponse',
        ]);
        const listFromPrimary = Array.isArray(rawAnswers)
          ? rawAnswers.map((a) => String(a).trim().slice(0, 160)).filter(Boolean)
          : typeof rawAnswers === 'string'
            ? rawAnswers
                .split(',')
                .map((a) => a.trim().slice(0, 160))
                .filter(Boolean)
            : [];

        const rawVariants = pickFirstDefined<any>(item, ['variants', 'variantes']);
        const listFromVariants = Array.isArray(rawVariants)
          ? rawVariants.map((a) => String(a).trim().slice(0, 160)).filter(Boolean)
          : [];

        const acceptedAnswers = Array.from(new Set([...listFromPrimary, ...listFromVariants]));

        return {
          id: String(item?.id || `eg_${dayNum}_${idx + 1}`).slice(0, 64),
          emojis: String(item?.emojis ?? item?.emoji ?? '🎁🎄').slice(0, 64),
          acceptedAnswers: acceptedAnswers.length > 0 ? acceptedAnswers : ['surprise'],
          hint: String(item?.hint ?? item?.indice ?? '').slice(0, 240),
          explanation: String(item?.explanation ?? item?.explication ?? item?.correction ?? '').slice(
            0,
            400
          ),
        };
      })
    : base.items;

  return {
    intro: String(pickFirstDefined(rawObj, ['intro', 'introduction']) ?? base.intro ?? '').slice(
      0,
      600
    ),
    items: items.length > 0 ? items : base.items,
  };
}

function normalizeOrderGiftData(rawObj: any, fallback?: AdventOrderGiftData): AdventOrderGiftData {
  const base = fallback || createDefaultOrderGiftData();
  if (!rawObj || typeof rawObj !== 'object') return base;

  const rawMin = pickFirstDefined(rawObj, ['minOrderAmount', 'minimumAchat', 'montantMinimum']);

  return {
    giftName: String(
      pickFirstDefined(rawObj, ['giftName', 'nomCadeau', 'name', 'nom']) ?? base.giftName
    ).slice(0, 240),
    giftDescription: String(
      pickFirstDefined(rawObj, ['giftDescription', 'descriptionCadeau', 'description']) ??
        base.giftDescription
    ).slice(0, 2000),
    giftImageUrl: String(
      pickFirstDefined(rawObj, ['giftImageUrl', 'imageUrl', 'image']) ?? base.giftImageUrl ?? ''
    ).slice(0, 800000),
    minOrderAmount:
      rawMin !== undefined && rawMin !== null && String(rawMin).trim() !== ''
        ? String(rawMin).slice(0, 60)
        : '',
    conditions: String(
      pickFirstDefined(rawObj, ['conditions', 'conditionsObtention']) ?? base.conditions ?? ''
    ).slice(0, 1000),
    validFrom: String(
      pickFirstDefined(rawObj, ['validFrom', 'dateDebut', 'debutValidite']) ?? base.validFrom ?? ''
    ).slice(0, 40),
    validTo: String(
      pickFirstDefined(rawObj, ['validTo', 'dateFin', 'finValidite']) ?? base.validTo ?? ''
    ).slice(0, 40),
    validityLabel: String(
      pickFirstDefined(rawObj, ['validityLabel', 'datesValidite']) ?? base.validityLabel ?? ''
    ).slice(0, 160),
    shopUrl: String(
      pickFirstDefined(rawObj, ['shopUrl', 'boutiqueUrl', 'url']) ??
        base.shopUrl ??
        'https://stickyandkawaii.eu'
    ).slice(0, 1000),
    shopButtonLabel: String(
      pickFirstDefined(rawObj, ['shopButtonLabel', 'boutonTexte']) ??
        base.shopButtonLabel ??
        'Accéder à la boutique'
    ).slice(0, 120),
  };
}

export function buildAdventExportPayload(
  days: AdventDay[],
  settings: AdventCalendarSettings
): AdventJsonExportBundle {
  const sorted = [...days]
    .filter((d) => d && d.day >= 1 && d.day <= 24)
    .sort((a, b) => a.day - b.day)
    .map((d) => {
      const effectiveType = getEffectiveAdventSurpriseType(d);
      const wheelOn = effectiveType === 'fortune_wheel';
      return {
        id: d.id || `day-${d.day}`,
        day: d.day,
        title: d.title || `Case ${d.day}`,
        subtitle: d.subtitle || '',
        message: d.message || '',
        imageUrl: d.imageUrl || '',
        rewardType: effectiveType,
        surpriseType: effectiveType,
        wheelEnabled: wheelOn,
        ...(wheelOn
          ? {
              wheelTitle: d.wheelTitle || '',
              wheelDescription: d.wheelDescription || '',
              wheelData: d.wheelData || createDefaultAdventWheelData(),
            }
          : {}),
        ...(effectiveType === 'article'
          ? { articleData: d.articleData || createDefaultArticleData() }
          : {}),
        ...(effectiveType === 'recipe'
          ? { recipeData: d.recipeData || createDefaultRecipeData() }
          : {}),
        ...(effectiveType === 'quiz'
          ? { quizData: d.quizData || createDefaultQuizData() }
          : {}),
        ...(effectiveType === 'personality_test'
          ? { personalityTestData: d.personalityTestData || createDefaultPersonalityTestData() }
          : {}),
        ...(effectiveType === 'emoji_game'
          ? { emojiGameData: d.emojiGameData || createDefaultEmojiGameData() }
          : {}),
        ...(effectiveType === 'order_gift'
          ? { orderGiftData: d.orderGiftData || createDefaultOrderGiftData() }
          : {}),
        rewardCode: effectiveType === 'order_gift' ? '' : d.rewardCode || '',
        rewardLabel: effectiveType === 'order_gift' ? '' : d.rewardLabel || '',
        rewardFileUrl: d.rewardFileUrl || '',
        rewardFileName: d.rewardFileName || '',
        rewardFileLabel: d.rewardFileLabel || '',
        rewardFileId: d.rewardFileId || '',
        rewardFileMimeType: d.rewardFileMimeType || '',
        ...(d.rewardVoiceGender ? { rewardVoiceGender: d.rewardVoiceGender } : {}),
        linkedGameId: d.linkedGameId || '',
        ctaLabel: d.ctaLabel || '',
        ctaUrl: d.ctaUrl || '',
        accessType: d.accessType || 'public',
        isDraft: Boolean(d.isDraft),
        doorTheme: d.doorTheme || 'rose',
      };
    });

  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    settings: {
      eyebrow: settings.eyebrow || '',
      heroTitle: settings.heroTitle,
      heroSubtitle: settings.heroSubtitle,
      heroImageUrl: settings.heroImageUrl || '',
      year: settings.year || 2026,
      month: settings.month || 12,
      unlockMode: settings.unlockMode || 'allow_past_days',
      soundEnabled: settings.soundEnabled !== false,
      doorOrder: settings.doorOrder,
    },
    days: sorted,
  };
}

export function buildAdventTemplatePayload(
  baseDays: AdventDay[],
  settings: AdventCalendarSettings
): AdventJsonExportBundle {
  const bundle = buildAdventExportPayload(baseDays, settings);
  if (
    bundle.days.length > 0 &&
    bundle.days[0].surpriseType === 'standard' &&
    !bundle.days[0].rewardCode
  ) {
    bundle.days[0] = {
      ...bundle.days[0],
      rewardType: 'promo_code',
      surpriseType: 'promo_code',
      rewardCode: 'EXEMPLE-NOEL15',
      rewardLabel: '-15% sur la boutique Sticky & Kawaii',
    };
  }
  return bundle;
}

export function buildCompleteExampleAdventBundle(
  settings: AdventCalendarSettings
): AdventJsonExportBundle {
  const baseWheel = createDefaultAdventWheelData();
  baseWheel.segments = baseWheel.segments.map((seg, idx) =>
    seg.isWin ? { ...seg, maxWinners: idx === 4 ? 2 : idx === 0 ? 10 : 5 } : seg
  );

  const exampleDays: AdventDay[] = [
    {
      id: 'day-1',
      day: 1,
      title: 'Bienvenue dans notre Calendrier de l’Avent',
      subtitle: '1er décembre · Mot doux & ouverture',
      message:
        'Toute l’équipe vous souhaite un doux mois de décembre ! Chaque matin, ouvrez une nouvelle pochette illustrée pour découvrir une surprise créative, gourmande ou ludique.',
      imageUrl: '/assets/logo.png',
      rewardType: 'standard',
      surpriseType: 'standard',
      ctaLabel: 'Visiter l’univers Sticky & Kawaii',
      ctaUrl: 'https://stickyandkawaii.eu',
      accessType: 'public',
      isDraft: false,
      doorTheme: 'rose',
    },
    {
      id: 'day-2',
      day: 2,
      title: 'Code privilège de l’atelier',
      subtitle: '2 décembre · Réduction sur la boutique',
      message:
        'Profitez aujourd’hui d’un code promotionnel valable sur vos commandes de papeterie et stickers !',
      rewardType: 'promo_code',
      surpriseType: 'promo_code',
      rewardCode: 'AVENT15',
      rewardLabel: '-15% sur toute la boutique Sticky & Kawaii',
      ctaLabel: 'Utiliser sur la boutique',
      ctaUrl: 'https://stickyandkawaii.eu',
      accessType: 'public',
      isDraft: false,
      doorTheme: 'crimson',
    },
    {
      id: 'day-3',
      day: 3,
      title: 'Instant lecture au coin du feu',
      subtitle: '3 décembre · Parenthèse créative',
      message: 'Installez-vous confortablement avec une boisson chaude pour lire la surprise du jour.',
      rewardType: 'article',
      surpriseType: 'article',
      articleData: {
        innerTitle: '5 rituels papeterie pour savourer l’hiver',
        richContent:
          '## Ralentir et créer avec le cœur\n\nDécembre file à toute allure, mais un simple carnet peut devenir un véritable cocon.\n\n- **Carnet de gratitude hivernal** : Notez chaque soir une petite chose qui vous a fait sourire.\n- **Enveloppes illustrées** : Ajoutez un timbre fantaisie et une touche de masking tape pastel.\n- **Coin bureau chaleureux** : Une guirlande lumineuse, une bougie douce et vos stickers préférés.\n\nPrenez soin de vos moments créatifs !',
        images: [
          {
            url: '/assets/logo.png',
            caption: 'L’esprit Sticky & Kawaii jusque dans les petits détails.',
          },
        ],
      },
      accessType: 'public',
      isDraft: false,
      doorTheme: 'forest',
    },
    {
      id: 'day-4',
      day: 4,
      title: 'Une pause gourmande de saison',
      subtitle: '4 décembre · Douceur parfumée',
      message: 'Enfilez votre tablier : une recette facile et réconfortante vous attend ci-dessous.',
      rewardType: 'recipe',
      surpriseType: 'recipe',
      recipeData: {
        name: 'Sablés étoiles à la cannelle et vanille',
        photoUrl: '',
        servings: '18 biscuits',
        prepTime: '15 min',
        cookTime: '12 min',
        ingredients: [
          { quantity: '250 g', name: 'Farine de blé' },
          { quantity: '125 g', name: 'Beurre doux pommade' },
          { quantity: '90 g', name: 'Sucre roux' },
          { quantity: '1', name: 'Œuf' },
          { quantity: '1 c. à café', name: 'Cannelle moulue' },
          { quantity: '1 sachet', name: 'Sucre vanillé' },
        ],
        steps: [
          'Mélangez le beurre pommade avec les sucres jusqu’à obtenir une crème lisse.',
          'Incorporez l’œuf, puis ajoutez la farine et la cannelle en formant une boule homogène.',
          'Étalez la pâte sur 4 mm d’épaisseur et découpez vos biscuits à l’emporte-pièce.',
          'Faites cuire 10 à 12 minutes à 180 °C jusqu’à ce que les bords soient légèrement dorés.',
        ],
        tips: 'Laissez refroidir complètement sur une grille avant de les glisser dans une jolie boîte métallique !',
      },
      accessType: 'public',
      isDraft: false,
      doorTheme: 'gold',
    },
    {
      id: 'day-5',
      day: 5,
      title: 'Petit défi de l’atelier',
      subtitle: '5 décembre · Jeu du jour',
      message: 'Testez vos connaissances sur l’hiver et l’univers postal de la boutique !',
      rewardType: 'quiz',
      surpriseType: 'quiz',
      quizData: {
        intro: '3 questions rapides avec explications immédiates !',
        questions: [
          {
            id: 'ex-q1',
            question: 'Quel compagnon symbolise la lenteur douce et la patience du courrier papier ?',
            options: ['L’escargot facteur', 'Le guépard express', 'La fusée postale'],
            correctIndex: 0,
            explanation: 'L’escargot facteur prend le temps de savourer chaque lettre écrite à la main !',
          },
          {
            id: 'ex-q2',
            question: 'Quelle matière permet de fermer une enveloppe de façon traditionnelle ?',
            options: ['Le scotch de chantier', 'Le cachet de cire', 'La colle à bois'],
            correctIndex: 1,
            explanation: 'Le cachet de cire apporte une touche authentique et féerique au courrier.',
          },
          {
            id: 'ex-q3',
            question: 'Quel mois accueille les 24 cases du calendrier de l’Avent ?',
            options: ['Novembre', 'Décembre', 'Janvier'],
            correctIndex: 1,
            explanation: 'Du 1er au 24 décembre avant le réveillon !',
          },
        ],
        resultMessages: [
          {
            minPercentage: 90,
            title: 'Score parfait !',
            message: 'Bravo, vous êtes incollable sur l’univers de l’atelier !',
          },
          {
            minPercentage: 50,
            title: 'Très joli résultat !',
            message: 'Encore un petit effort et le 100% sera à vous !',
          },
          {
            minPercentage: 0,
            title: 'Bien essayé !',
            message: 'N’hésitez pas à retenter votre chance pour découvrir toutes les explications.',
          },
        ],
      },
      accessType: 'public',
      isDraft: false,
      doorTheme: 'navy',
    },
    {
      id: 'day-6',
      day: 6,
      title: 'Portrait secret d’hiver',
      subtitle: '6 décembre · Découverte intérieure',
      message: 'Répondez en toute spontanéité pour révéler votre personnalité de saison !',
      rewardType: 'personality_test',
      surpriseType: 'personality_test',
      personalityTestData: {
        intro: 'Quel compagnon hivernal sommeille en vous ?',
        profiles: [
          {
            id: 'p_chouette',
            title: 'Chouette Rêveuse',
            description:
              'Calme, observatrice et poétique, vous aimez les nuits étoilées, les lettres manuscrites et les carnets secrets.',
            imageUrl: '',
          },
          {
            id: 'p_renard',
            title: 'Renard Créatif',
            description:
              'Curieux et pétillant, vous regorgez d’idées pour customiser vos cadeaux, colis et pages de planner !',
            imageUrl: '',
          },
          {
            id: 'p_ourson',
            title: 'Ourson Cocooning',
            description:
              'Doux et chaleureux, votre bonheur absolu tient dans un plaid moelleux et des sablés tout juste sortis du four.',
            imageUrl: '',
          },
        ],
        questions: [
          {
            id: 'ex-pt1',
            question: 'Lorsqu’il neige dehors, que faites-vous en premier ?',
            options: [
              {
                id: 'ex-pt1-a',
                text: 'J’écris une lettre ou une carte postale près de la fenêtre',
                points: { p_chouette: 3, p_renard: 1, p_ourson: 0 },
              },
              {
                id: 'ex-pt1-b',
                text: 'Je sors mes stickers et mes feutres pour décorer mon journal',
                points: { p_chouette: 0, p_renard: 3, p_ourson: 1 },
              },
              {
                id: 'ex-pt1-c',
                text: 'Je prépare un chocolat chaud épais avec des guimauves',
                points: { p_chouette: 1, p_renard: 0, p_ourson: 3 },
              },
            ],
          },
          {
            id: 'ex-pt2',
            question: 'Quel détail remarquez-vous toujours en ouvrant un joli colis ?',
            options: [
              {
                id: 'ex-pt2-a',
                text: 'Le petit mot manuscrit glissé à l’intérieur',
                points: { p_chouette: 3, p_renard: 1, p_ourson: 1 },
              },
              {
                id: 'ex-pt2-b',
                text: 'Les couleurs du papier de soie et des rubans',
                points: { p_chouette: 1, p_renard: 3, p_ourson: 0 },
              },
              {
                id: 'ex-pt2-c',
                text: 'La petite surprise gourmande ou cocooning cachée au fond',
                points: { p_chouette: 0, p_renard: 1, p_ourson: 3 },
              },
            ],
          },
        ],
      },
      accessType: 'public',
      isDraft: false,
      doorTheme: 'rose',
    },
    {
      id: 'day-7',
      day: 7,
      title: 'Énigme illustrée de décembre',
      subtitle: '7 décembre · Jeu d’observation',
      message: 'Saurez-vous traduire ces suites de symboles ? Pas d’inquiétude pour les accents ou petites fautes !',
      rewardType: 'emoji_game',
      surpriseType: 'emoji_game',
      emojiGameData: {
        intro: 'Trouvez les 3 mots ou expressions d’hiver cachés :',
        items: [
          {
            id: 'ex-eg1',
            emojis: '☕🍫🔥',
            acceptedAnswers: ['chocolat chaud', 'un chocolat chaud'],
            hint: 'Une boisson chaude d’hiver',
            explanation: 'C’était bien le chocolat chaud !',
          },
          {
            id: 'ex-eg2',
            emojis: '⛄🥕🧣',
            acceptedAnswers: ['bonhomme de neige', 'un bonhomme de neige'],
            hint: 'On le fabrique dans le jardin quand il neige',
            explanation: 'Un joli bonhomme de neige avec sa carotte et son écharpe !',
          },
          {
            id: 'ex-eg3',
            emojis: '💌✨🎄',
            acceptedAnswers: ['carte de noel', 'lettre de noel', 'voeux de noel', 'carte de voeux'],
            hint: 'On l’envoie par la poste en décembre',
            explanation: 'Une carte de Noël (ou carte de vœux) remplie d’étoiles !',
          },
        ],
      },
      accessType: 'public',
      isDraft: false,
      doorTheme: 'crimson',
    },
    {
      id: 'day-8',
      day: 8,
      title: 'Une attention glissée dans votre colis',
      subtitle: '8 décembre · Offre boutique',
      message: 'Découvrez la petite attention spéciale prévue pour vos commandes du moment !',
      rewardType: 'order_gift',
      surpriseType: 'order_gift',
      orderGiftData: {
        giftName: 'Planche de mini-stickers Collector Hiver',
        giftDescription:
          'Une planche inédite de mini-stickers illustrés est glissée manuellement dans votre commande pendant la période de validité.',
        giftImageUrl: '',
        minOrderAmount: '20 €',
        conditions:
          'Valable une fois par client pour toute commande atteignant le minimum indiqué, dans la limite des stocks disponibles.',
        validFrom: '2026-12-08',
        validTo: '2026-12-10',
        validityLabel: '',
        shopUrl: 'https://stickyandkawaii.eu',
        shopButtonLabel: 'Visiter la boutique Sticky & Kawaii',
      },
      accessType: 'public',
      isDraft: false,
      doorTheme: 'forest',
    },
    {
      id: 'day-9',
      day: 9,
      title: 'La roue mystère du 9 décembre',
      subtitle: '9 décembre · Tirage exclusif',
      message: 'Faites tourner et découvrez immédiatement quel lot vous remporte cette case !',
      rewardType: 'fortune_wheel',
      surpriseType: 'fortune_wheel',
      wheelEnabled: true,
      wheelTitle: 'Tentez votre chance du 9 décembre',
      wheelDescription: 'Un tour offert par participant — certains lots ont un nombre de gagnants limité !',
      wheelData: baseWheel,
      accessType: 'public',
      isDraft: false,
      doorTheme: 'gold',
    },
  ];

  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    settings: {
      eyebrow: settings.eyebrow || 'Édition d’Hiver · Sticky & Kawaii',
      heroTitle: settings.heroTitle,
      heroSubtitle: settings.heroSubtitle,
      heroImageUrl: settings.heroImageUrl || '',
      year: settings.year || 2026,
      month: settings.month || 12,
      unlockMode: settings.unlockMode || 'allow_past_days',
      soundEnabled: settings.soundEnabled !== false,
      doorOrder: settings.doorOrder,
    },
    days: exampleDays,
  };
}

export function downloadAdventJsonFile(filename: string, data: unknown): void {
  const text = JSON.stringify(data, null, 2);
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseAdventImportJson(
  rawText: string,
  baseDays: AdventDay[]
): ParsedAdventJsonResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Collez un contenu JSON ou sélectionnez un fichier .json.');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err: any) {
    throw new Error(
      `JSON invalide : ${err?.message || 'vérifiez les virgules et guillemets.'}`
    );
  }

  let rawList: any[] | null = null;
  let rawSettings: any = null;

  if (Array.isArray(parsed)) {
    rawList = parsed;
  } else if (parsed && typeof parsed === 'object') {
    if (Array.isArray(parsed.days)) rawList = parsed.days;
    else if (Array.isArray(parsed.cases)) rawList = parsed.cases;
    else if (Array.isArray(parsed.items)) rawList = parsed.items;
    else if (parsed.day !== undefined || parsed.jour !== undefined || parsed.title !== undefined || parsed.titre !== undefined) {
      rawList = [parsed];
    }

    if (parsed.settings && typeof parsed.settings === 'object') {
      rawSettings = parsed.settings;
    }
  }

  if (!rawList || rawList.length === 0) {
    throw new Error(
      'Aucune case trouvée dans ce JSON. Utilisez une liste [...] ou un objet { "days": [...] }.'
    );
  }

  const baseByDay = new Map<number, AdventDay>();
  baseDays.forEach((d) => {
    if (d && d.day >= 1 && d.day <= 24) {
      baseByDay.set(d.day, d);
    }
  });

  const warnings: string[] = [];
  const mergedByDay = new Map<number, AdventDay>();

  rawList.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') {
      warnings.push(`Élément #${index + 1} ignoré (format d’objet attendu).`);
      return;
    }

    const rawDayVal = pickFirstDefined(entry, ['day', 'jour', 'numero', 'num']);
    const dayNum =
      rawDayVal !== undefined && rawDayVal !== null && String(rawDayVal).trim() !== ''
        ? Number(rawDayVal)
        : index + 1;

    if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 24) {
      warnings.push(
        `Élément #${index + 1} ignoré (numéro de jour "${rawDayVal}" invalide, attendu entre 1 et 24).`
      );
      return;
    }

    const existing: AdventDay = baseByDay.get(dayNum) || {
      id: `day-${dayNum}`,
      day: dayNum,
      title: `Surprise du ${dayNum === 1 ? '1er' : dayNum} décembre`,
      message: '',
      accessType: 'public',
      isDraft: false,
      doorTheme: 'rose',
    };

    const rawTitle = clampString(
      pickFirstDefined(entry, ['title', 'titre']),
      200
    );
    const rawSubtitle = clampString(
      pickFirstDefined(entry, ['subtitle', 'sousTitre', 'sous_titre']),
      300
    );
    const rawMessage = clampString(
      pickFirstDefined(entry, ['message', 'texte', 'contenu', 'description']),
      8000
    );
    const rawImageUrl = clampString(
      pickFirstDefined(entry, ['imageUrl', 'image', 'illustration']),
      800000
    );
    const rawRewardCode = clampString(
      pickFirstDefined(entry, [
        'rewardCode',
        'codePromo',
        'code_promo',
        'codeReduction',
        'code_reduction',
        'promoCode',
        'code',
      ]),
      160
    );
    const rawRewardLabel = clampString(
      pickFirstDefined(entry, [
        'rewardLabel',
        'libelleCode',
        'libelle_code',
        'libelleReduction',
        'promoLabel',
      ]),
      240
    );
    const rawFileUrl = clampString(
      pickFirstDefined(entry, ['rewardFileUrl', 'fichierUrl', 'fichier_url', 'fileUrl']),
      700000
    );
    const rawFileName = clampString(
      pickFirstDefined(entry, ['rewardFileName', 'fichierNom', 'fichier_nom', 'fileName']),
      260
    );
    const rawFileLabel = clampString(
      pickFirstDefined(entry, ['rewardFileLabel', 'libelleFichier', 'libelle_fichier', 'fileLabel']),
      240
    );
    const rawFileId = clampString(
      pickFirstDefined(entry, ['rewardFileId', 'fileId']),
      128
    );
    const rawFileMime = clampString(
      pickFirstDefined(entry, ['rewardFileMimeType', 'fileMimeType']),
      160
    );
    const rawVoiceGender = pickFirstDefined(entry, ['rewardVoiceGender', 'voixAudio']);
    const rawLinkedGameId = clampString(
      pickFirstDefined(entry, ['linkedGameId', 'jeuId', 'gameId']),
      128
    );
    const rawCtaLabel = clampString(
      pickFirstDefined(entry, ['ctaLabel', 'boutonTexte', 'bouton_texte']),
      200
    );
    const rawCtaUrl = clampString(
      pickFirstDefined(entry, ['ctaUrl', 'boutonUrl', 'bouton_url', 'lien', 'url']),
      1000
    );
    const rawAccess = pickFirstDefined(entry, ['accessType', 'acces', 'access']);
    const rawDraft = pickFirstDefined(entry, ['isDraft', 'brouillon', 'draft']);
    const rawTheme = pickFirstDefined(entry, ['doorTheme', 'couleur', 'theme', 'color']);
    const rawSurpriseType = pickFirstDefined(entry, [
      'surpriseType',
      'typeSurprise',
      'type_surprise',
      'rewardType',
      'typeGain',
      'type_gain',
      'type',
    ]);
    const rawWheelEnabled = pickFirstDefined(entry, ['wheelEnabled', 'roueActivee', 'roue', 'hasWheel']);
    const rawWheelTitle = clampString(
      pickFirstDefined(entry, ['wheelTitle', 'titreRoue', 'titre_roue']),
      200
    );
    const rawWheelDescription = clampString(
      pickFirstDefined(entry, ['wheelDescription', 'descriptionRoue', 'description_roue']),
      1000
    );
    const rawWheelData = pickFirstDefined<any>(entry, ['wheelData', 'roueConfig', 'roue_config', 'wheel']);

    const rawArticleData = pickFirstDefined<any>(entry, ['articleData', 'article']);
    const rawRecipeData = pickFirstDefined<any>(entry, ['recipeData', 'recipe', 'recette']);
    const rawQuizData = pickFirstDefined<any>(entry, ['quizData', 'quiz', 'quizz']);
    const rawPersonalityData = pickFirstDefined<any>(entry, [
      'personalityTestData',
      'personalityTest',
      'testPersonnalite',
      'personality_test',
    ]);
    const rawEmojiData = pickFirstDefined<any>(entry, ['emojiGameData', 'emojiGame', 'emoji_game', 'emojis']);
    const rawOrderGiftData = pickFirstDefined<any>(entry, [
      'orderGiftData',
      'orderGift',
      'cadeauCommande',
      'order_gift',
    ]);

    const parseBooleanOption = (val: unknown): boolean | undefined => {
      if (typeof val === 'boolean') return val;
      if (val === 'true') return true;
      if (val === 'false') return false;
      return undefined;
    };

    const normalizeWheelData = (rawObj: any, fallback?: WheelGameData): WheelGameData => {
      const base = fallback || createDefaultAdventWheelData();
      if (!rawObj || typeof rawObj !== 'object') return base;

      const rawSegs = Array.isArray(rawObj.segments)
        ? rawObj.segments
        : Array.isArray(rawObj.lots)
          ? rawObj.lots
          : null;

      let nextSegments: WheelSegment[] = base.segments;
      if (rawSegs && rawSegs.length >= 2) {
        const mapped: WheelSegment[] = rawSegs.slice(0, 32).map((seg: any, sIdx: number) => {
          const rawCap = seg?.maxWinners ?? seg?.gagnantsMax ?? seg?.maxGagnants;
          const parsedCap = Number(rawCap);
          const maxWinners =
            Number.isFinite(parsedCap) && parsedCap > 0 ? Math.floor(parsedCap) : undefined;
          return {
            id: String(seg?.id || `adv-w-${dayNum}-${sIdx + 1}`).slice(0, 64),
            label: String(seg?.label || seg?.titre || `Lot ${sIdx + 1}`).slice(0, 120),
            color: String(seg?.color || seg?.couleur || '#F472B6').slice(0, 32),
            textColor: String(seg?.textColor || '#FFFFFF').slice(0, 32),
            probability: Math.max(1, Math.min(100, Number(seg?.probability ?? seg?.poids ?? 15) || 15)),
            isWin: typeof seg?.isWin === 'boolean' ? seg.isWin : seg?.gagnant !== false,
            prizeCode: String(seg?.prizeCode || seg?.codePromo || seg?.code || '').slice(0, 80),
            prizeDetails: String(seg?.prizeDetails || seg?.details || '').slice(0, 300),
            deliveryMode: ['screen_and_email', 'email_only', 'screen_only'].includes(seg?.deliveryMode)
              ? seg.deliveryMode
              : 'screen_and_email',
            ...(maxWinners ? { maxWinners } : {}),
          };
        });
        if (mapped.length >= 2) nextSegments = mapped;
      }

      const validFreq = [
        'once_per_day',
        'once_per_week',
        'once_per_month',
        'once_per_account',
        'unlimited',
      ];
      const validAnon = ['100_percent_anonymous', 'require_email_after'];
      const validTiming = ['before', 'after', 'optional'];

      return {
        segments: nextSegments,
        frequencyLimit: validFreq.includes(rawObj.frequencyLimit)
          ? rawObj.frequencyLimit
          : base.frequencyLimit,
        isSurpriseMode:
          typeof rawObj.isSurpriseMode === 'boolean'
            ? rawObj.isSurpriseMode
            : base.isSurpriseMode,
        playTickSound:
          typeof rawObj.playTickSound === 'boolean'
            ? rawObj.playTickSound
            : base.playTickSound,
        spinDurationSeconds: Math.max(
          1,
          Math.min(60, Number(rawObj.spinDurationSeconds || base.spinDurationSeconds || 6))
        ),
        manualStop:
          typeof rawObj.manualStop === 'boolean' ? rawObj.manualStop : base.manualStop,
        varySpins:
          typeof rawObj.varySpins === 'boolean' ? rawObj.varySpins : base.varySpins,
        fullSpinsCount: Math.max(
          1,
          Math.min(20, Number(rawObj.fullSpinsCount || base.fullSpinsCount || 7))
        ),
        fairDistribution:
          typeof rawObj.fairDistribution === 'boolean'
            ? rawObj.fairDistribution
            : base.fairDistribution,
        singleSpinOnly:
          typeof rawObj.singleSpinOnly === 'boolean'
            ? rawObj.singleSpinOnly
            : base.singleSpinOnly,
        rememberResponses:
          typeof rawObj.rememberResponses === 'boolean'
            ? rawObj.rememberResponses
            : base.rememberResponses,
        singleAttemptOnly:
          typeof rawObj.singleAttemptOnly === 'boolean'
            ? rawObj.singleAttemptOnly
            : base.singleAttemptOnly,
        allowAnonymousPlay:
          typeof rawObj.allowAnonymousPlay === 'boolean'
            ? rawObj.allowAnonymousPlay
            : base.allowAnonymousPlay,
        anonymousMode: validAnon.includes(rawObj.anonymousMode)
          ? rawObj.anonymousMode
          : base.anonymousMode,
        requireEmailTiming: validTiming.includes(rawObj.requireEmailTiming)
          ? rawObj.requireEmailTiming
          : base.requireEmailTiming,
        preLaunchMessage:
          typeof rawObj.preLaunchMessage === 'string'
            ? rawObj.preLaunchMessage.slice(0, 400)
            : base.preLaunchMessage || '',
        spinButtonLabel:
          typeof rawObj.spinButtonLabel === 'string'
            ? rawObj.spinButtonLabel.slice(0, 120)
            : base.spinButtonLabel || 'Tourner la roue !',
      };
    };

    const parsedWheelFlag = parseBooleanOption(rawWheelEnabled);
    const explicitType = normalizeSurpriseTypeValue(rawSurpriseType);

    let resolvedType: AdventRewardType;
    if (explicitType) {
      resolvedType = explicitType;
    } else if (parsedWheelFlag === true || (rawWheelData && typeof rawWheelData === 'object')) {
      resolvedType = 'fortune_wheel';
    } else if (rawArticleData && typeof rawArticleData === 'object') {
      resolvedType = 'article';
    } else if (rawRecipeData && typeof rawRecipeData === 'object') {
      resolvedType = 'recipe';
    } else if (rawQuizData && typeof rawQuizData === 'object') {
      resolvedType = 'quiz';
    } else if (rawPersonalityData && typeof rawPersonalityData === 'object') {
      resolvedType = 'personality_test';
    } else if (rawEmojiData && typeof rawEmojiData === 'object') {
      resolvedType = 'emoji_game';
    } else if (rawOrderGiftData && typeof rawOrderGiftData === 'object') {
      resolvedType = 'order_gift';
    } else if (rawRewardCode && rawRewardCode.trim().length > 0) {
      resolvedType = 'promo_code';
    } else if (parsedWheelFlag === false) {
      resolvedType = 'standard';
    } else {
      resolvedType = getEffectiveAdventSurpriseType(existing);
    }

    const existingType = getEffectiveAdventSurpriseType(existing);
    const typeChangedFromExisting = Boolean(
      explicitType ||
        parsedWheelFlag !== undefined ||
        rawWheelData ||
        rawArticleData ||
        rawRecipeData ||
        rawQuizData ||
        rawPersonalityData ||
        rawEmojiData ||
        rawOrderGiftData
    ) && resolvedType !== existingType;

    const effectiveRawArticleData =
      rawArticleData ||
      (resolvedType === 'article' &&
      (entry.innerTitle !== undefined || entry.richContent !== undefined)
        ? entry
        : undefined);

    const wheelActive = resolvedType === 'fortune_wheel';

    const finalTitle =
      rawTitle !== undefined && rawTitle.trim().length > 0
        ? rawTitle.trim()
        : existing.title || `Case ${dayNum}`;

    const voiceGender =
      rawVoiceGender === 'male' || rawVoiceGender === 'female'
        ? rawVoiceGender
        : existing.rewardVoiceGender;

    const merged: AdventDay = {
      id: `day-${dayNum}`,
      day: dayNum,
      title: finalTitle,
      subtitle:
        rawSubtitle !== undefined
          ? rawSubtitle.trim()
          : typeChangedFromExisting
            ? ''
            : existing.subtitle || '',
      message:
        rawMessage !== undefined
          ? rawMessage
          : typeChangedFromExisting
            ? ''
            : existing.message || '',
      imageUrl:
        rawImageUrl !== undefined
          ? rawImageUrl.trim()
          : typeChangedFromExisting
            ? ''
            : existing.imageUrl || '',
      rewardType: resolvedType,
      surpriseType: resolvedType,
      wheelEnabled: wheelActive,
      ...(wheelActive
        ? {
            wheelTitle:
              rawWheelTitle !== undefined ? rawWheelTitle.trim() : existing.wheelTitle || '',
            wheelDescription:
              rawWheelDescription !== undefined
                ? rawWheelDescription.trim()
                : existing.wheelDescription || '',
            wheelData: normalizeWheelData(rawWheelData, existing.wheelData),
          }
        : {}),
      ...(resolvedType === 'article'
        ? { articleData: normalizeArticleData(effectiveRawArticleData, existing.articleData) }
        : {}),
      ...(resolvedType === 'recipe'
        ? { recipeData: normalizeRecipeData(rawRecipeData, existing.recipeData) }
        : {}),
      ...(resolvedType === 'quiz'
        ? { quizData: normalizeQuizData(rawQuizData, dayNum, existing.quizData) }
        : {}),
      ...(resolvedType === 'personality_test'
        ? {
            personalityTestData: normalizePersonalityTestData(
              rawPersonalityData,
              dayNum,
              existing.personalityTestData
            ),
          }
        : {}),
      ...(resolvedType === 'emoji_game'
        ? { emojiGameData: normalizeEmojiGameData(rawEmojiData, dayNum, existing.emojiGameData) }
        : {}),
      ...(resolvedType === 'order_gift'
        ? { orderGiftData: normalizeOrderGiftData(rawOrderGiftData, existing.orderGiftData) }
        : {}),
      rewardCode:
        resolvedType === 'order_gift'
          ? ''
          : rawRewardCode !== undefined
            ? rawRewardCode.trim()
            : typeChangedFromExisting
              ? ''
              : existing.rewardCode || '',
      rewardLabel:
        resolvedType === 'order_gift'
          ? ''
          : rawRewardLabel !== undefined
            ? rawRewardLabel.trim()
            : typeChangedFromExisting
              ? ''
              : existing.rewardLabel || '',
      rewardFileUrl:
        rawFileUrl !== undefined
          ? rawFileUrl.trim()
          : typeChangedFromExisting
            ? ''
            : existing.rewardFileUrl || '',
      rewardFileName:
        rawFileName !== undefined
          ? rawFileName.trim()
          : typeChangedFromExisting
            ? ''
            : existing.rewardFileName || '',
      rewardFileLabel:
        rawFileLabel !== undefined
          ? rawFileLabel.trim()
          : typeChangedFromExisting
            ? ''
            : existing.rewardFileLabel || '',
      rewardFileId:
        rawFileId !== undefined
          ? rawFileId.trim()
          : typeChangedFromExisting
            ? ''
            : existing.rewardFileId || '',
      rewardFileMimeType:
        rawFileMime !== undefined
          ? rawFileMime.trim()
          : typeChangedFromExisting
            ? ''
            : existing.rewardFileMimeType || '',
      ...(voiceGender ? { rewardVoiceGender: voiceGender } : {}),
      linkedGameId:
        rawLinkedGameId !== undefined
          ? rawLinkedGameId.trim()
          : typeChangedFromExisting
            ? ''
            : existing.linkedGameId || '',
      ctaLabel:
        rawCtaLabel !== undefined
          ? rawCtaLabel.trim()
          : typeChangedFromExisting
            ? ''
            : existing.ctaLabel || '',
      ctaUrl:
        rawCtaUrl !== undefined
          ? rawCtaUrl.trim()
          : typeChangedFromExisting
            ? ''
            : existing.ctaUrl || '',
      accessType: normalizeAccessType(rawAccess, existing.accessType || 'public'),
      isDraft:
        typeof rawDraft === 'boolean'
          ? rawDraft
          : rawDraft === 'true'
            ? true
            : rawDraft === 'false'
              ? false
              : Boolean(existing.isDraft),
      doorTheme: normalizeTheme(rawTheme, existing.doorTheme || 'rose'),
      updatedAt: Date.now(),
    };

    mergedByDay.set(dayNum, merged);
  });

  const finalDays = Array.from(mergedByDay.values()).sort((a, b) => a.day - b.day);
  if (finalDays.length === 0) {
    throw new Error('Aucune case valide (jours 1 à 24) n’a pu être importée.');
  }

  let settingsPatch: Partial<AdventCalendarSettings> | undefined;
  if (rawSettings && typeof rawSettings === 'object') {
    const patch: Partial<AdventCalendarSettings> = {};
    if (typeof rawSettings.eyebrow === 'string') {
      patch.eyebrow = rawSettings.eyebrow.slice(0, 160);
    }
    if (typeof rawSettings.heroTitle === 'string' && rawSettings.heroTitle.trim()) {
      patch.heroTitle = rawSettings.heroTitle.trim().slice(0, 240);
    }
    if (typeof rawSettings.heroSubtitle === 'string') {
      patch.heroSubtitle = rawSettings.heroSubtitle.slice(0, 1000);
    }
    if (typeof rawSettings.heroImageUrl === 'string') {
      patch.heroImageUrl = rawSettings.heroImageUrl.slice(0, 800000);
    }
    if (typeof rawSettings.year === 'number' && rawSettings.year >= 2024 && rawSettings.year <= 2100) {
      patch.year = rawSettings.year;
    }
    if (typeof rawSettings.month === 'number' && rawSettings.month >= 1 && rawSettings.month <= 12) {
      patch.month = rawSettings.month;
    }
    if (['allow_past_days', 'strict_date', 'preview_all'].includes(rawSettings.unlockMode)) {
      patch.unlockMode = rawSettings.unlockMode as AdventUnlockMode;
    }
    if (typeof rawSettings.soundEnabled === 'boolean') {
      patch.soundEnabled = rawSettings.soundEnabled;
    }
    if (Array.isArray(rawSettings.doorOrder) && rawSettings.doorOrder.length === 24) {
      const nums = rawSettings.doorOrder.map(Number);
      const unique = new Set(nums);
      if (
        unique.size === 24 &&
        nums.every((n: number) => Number.isInteger(n) && n >= 1 && n <= 24)
      ) {
        patch.doorOrder = nums;
      }
    }
    if (Object.keys(patch).length > 0) {
      settingsPatch = patch;
    }
  }

  return {
    days: finalDays,
    settingsPatch,
    summary: {
      total: finalDays.length,
      withCode: finalDays.filter((d) => Boolean(d.rewardCode)).length,
      withFile: finalDays.filter((d) => Boolean(d.rewardFileUrl || d.rewardFileId)).length,
      withGame: finalDays.filter((d) => Boolean(d.linkedGameId)).length,
      withWheel: finalDays.filter((d) => getEffectiveAdventSurpriseType(d) === 'fortune_wheel').length,
      withArticle: finalDays.filter((d) => getEffectiveAdventSurpriseType(d) === 'article').length,
      withRecipe: finalDays.filter((d) => getEffectiveAdventSurpriseType(d) === 'recipe').length,
      withQuiz: finalDays.filter((d) => getEffectiveAdventSurpriseType(d) === 'quiz').length,
      withPersonalityTest: finalDays.filter(
        (d) => getEffectiveAdventSurpriseType(d) === 'personality_test'
      ).length,
      withEmojiGame: finalDays.filter((d) => getEffectiveAdventSurpriseType(d) === 'emoji_game').length,
      withOrderGift: finalDays.filter((d) => getEffectiveAdventSurpriseType(d) === 'order_gift').length,
      withImage: finalDays.filter((d) => Boolean(d.imageUrl)).length,
      withLink: finalDays.filter((d) => Boolean(d.ctaUrl)).length,
      subscribersOnly: finalDays.filter((d) => d.accessType === 'subscribers').length,
      drafts: finalDays.filter((d) => d.isDraft).length,
    },
    warnings,
  };
}
