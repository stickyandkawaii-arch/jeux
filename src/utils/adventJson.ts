import {
  AdventCalendarSettings,
  AdventDay,
  AdventDoorTheme,
  AdventRewardType,
  AdventUnlockMode,
  WheelGameData,
  WheelSegment,
} from '../types';
import { createDefaultAdventWheelData } from '../data/defaultAdventDays';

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

export function buildAdventExportPayload(
  days: AdventDay[],
  settings: AdventCalendarSettings
): AdventJsonExportBundle {
  const sorted = [...days]
    .filter((d) => d && d.day >= 1 && d.day <= 24)
    .sort((a, b) => a.day - b.day)
    .map((d) => {
      const wheelOn = Boolean(d.wheelEnabled || d.rewardType === 'fortune_wheel');
      return {
        id: d.id || `day-${d.day}`,
        day: d.day,
        title: d.title || `Case ${d.day}`,
        subtitle: d.subtitle || '',
        message: d.message || '',
        imageUrl: d.imageUrl || '',
        rewardType: (wheelOn ? 'fortune_wheel' : 'standard') as AdventRewardType,
        wheelEnabled: wheelOn,
        ...(wheelOn
          ? {
              wheelTitle: d.wheelTitle || '',
              wheelDescription: d.wheelDescription || '',
              wheelData: d.wheelData || createDefaultAdventWheelData(),
            }
          : {}),
        rewardCode: d.rewardCode || '',
        rewardLabel: d.rewardLabel || '',
        rewardFileUrl: d.rewardFileUrl || '',
        rewardFileName: d.rewardFileName || '',
        rewardFileLabel: d.rewardFileLabel || '',
        rewardFileId: d.rewardFileId || '',
        rewardFileMimeType: d.rewardFileMimeType || '',
        linkedGameId: d.linkedGameId || '',
        ctaLabel: d.ctaLabel || '',
        ctaUrl: d.ctaUrl || '',
        accessType: d.accessType || 'public',
        isDraft: Boolean(d.isDraft),
        doorTheme: d.doorTheme || 'rose',
      };
    });

  return {
    version: 1,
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
  if (bundle.days.length > 0 && !bundle.days[0].rewardCode) {
    bundle.days[0] = {
      ...bundle.days[0],
      rewardCode: 'EXEMPLE-NOEL15',
      rewardLabel: '-15% sur la boutique Sticky & Kawaii',
    };
  }
  return bundle;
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
    let dayNum =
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
    const rawRewardType = pickFirstDefined(entry, ['rewardType', 'typeGain', 'type_gain']);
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
        const mapped: WheelSegment[] = rawSegs.slice(0, 32).map((seg: any, sIdx: number) => ({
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
        }));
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
    const wheelFromType =
      typeof rawRewardType === 'string' &&
      ['fortune_wheel', 'roue', 'wheel'].includes(rawRewardType.trim().toLowerCase());
    const wheelActive =
      parsedWheelFlag !== undefined
        ? parsedWheelFlag
        : rawRewardType !== undefined
          ? wheelFromType
          : rawWheelData && typeof rawWheelData === 'object'
            ? true
            : Boolean(existing.wheelEnabled || existing.rewardType === 'fortune_wheel');

    const finalTitle =
      rawTitle !== undefined && rawTitle.trim().length > 0
        ? rawTitle.trim()
        : existing.title || `Case ${dayNum}`;

    const merged: AdventDay = {
      id: `day-${dayNum}`,
      day: dayNum,
      title: finalTitle,
      subtitle: rawSubtitle !== undefined ? rawSubtitle.trim() : existing.subtitle || '',
      message: rawMessage !== undefined ? rawMessage : existing.message || '',
      imageUrl: rawImageUrl !== undefined ? rawImageUrl.trim() : existing.imageUrl || '',
      rewardType: wheelActive ? 'fortune_wheel' : 'standard',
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
      rewardCode:
        rawRewardCode !== undefined ? rawRewardCode.trim() : existing.rewardCode || '',
      rewardLabel:
        rawRewardLabel !== undefined ? rawRewardLabel.trim() : existing.rewardLabel || '',
      rewardFileUrl:
        rawFileUrl !== undefined ? rawFileUrl.trim() : existing.rewardFileUrl || '',
      rewardFileName:
        rawFileName !== undefined ? rawFileName.trim() : existing.rewardFileName || '',
      rewardFileLabel:
        rawFileLabel !== undefined ? rawFileLabel.trim() : existing.rewardFileLabel || '',
      rewardFileId:
        rawFileId !== undefined ? rawFileId.trim() : existing.rewardFileId || '',
      rewardFileMimeType:
        rawFileMime !== undefined
          ? rawFileMime.trim()
          : existing.rewardFileMimeType || '',
      linkedGameId:
        rawLinkedGameId !== undefined
          ? rawLinkedGameId.trim()
          : existing.linkedGameId || '',
      ctaLabel: rawCtaLabel !== undefined ? rawCtaLabel.trim() : existing.ctaLabel || '',
      ctaUrl: rawCtaUrl !== undefined ? rawCtaUrl.trim() : existing.ctaUrl || '',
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
      withWheel: finalDays.filter((d) => Boolean(d.wheelEnabled || d.rewardType === 'fortune_wheel')).length,
      withImage: finalDays.filter((d) => Boolean(d.imageUrl)).length,
      withLink: finalDays.filter((d) => Boolean(d.ctaUrl)).length,
      subscribersOnly: finalDays.filter((d) => d.accessType === 'subscribers').length,
      drafts: finalDays.filter((d) => d.isDraft).length,
    },
    warnings,
  };
}
