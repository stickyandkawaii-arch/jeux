import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  FileJson,
  Gift,
  Mail,
  Plus,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  HomeGiftFinderConfig,
  HomeGiftFinderProfile,
  HomeGiftFinderQuestion,
  HomePageSettings,
  ShopProduct,
  SiteThemeMode,
} from '../../types';
import { useSiteTheme } from '../../utils/siteTheme';
import { formatPriceCents } from '../../data/defaultShopSettings';
import {
  getDefaultGiftFinderConfig,
  resolveGiftFinderConfig,
  resolveRecommendedProductForProfile,
} from '../../data/defaultGiftFinder';
import { CandyCaneRibbonTrim, HollySprigCorner } from '../common/ChristmasThemeDecor';
import { auth, googleProvider, signInWithPopup } from '../../firebase';
import type { HomeCloudSaveResult } from '../../utils/homeSettingsCloud';

export interface HomeGiftFinderCardProps {
  homeSettings: HomePageSettings;
  shopProducts: ShopProduct[];
  currency?: string;
  isAdmin?: boolean;
  onSaveHomeSettings: (next: HomePageSettings) => Promise<HomeCloudSaveResult | void> | HomeCloudSaveResult | void;
  onOpenShopProduct?: (slugOrId: string) => void;
  onSwitchToShop?: () => void;
  onSwitchToMailClub?: () => void;
}

/**
 * Original theme-adaptive centerpiece emblem (ZERO snow globe!):
 * - Noël: Wax-Sealed Crimson & Gold Enchanted Gift Parcel with satin bow & golden star seal
 * - Hiver: Frosted Silver Winter Compass Medallion
 * - Classique: Lavender & Gold Wax-Sealed Atelier Envelope
 */
const ThemeGiftFinderEmblem: React.FC<{ theme: SiteThemeMode; revealed?: boolean }> = ({
  theme,
  revealed = false,
}) => {
  if (theme === 'hiver') {
    return (
      <svg
        viewBox="0 0 132 112"
        className={`w-28 h-24 sm:w-32 sm:h-28 mx-auto select-none transition-transform duration-500 ${
          revealed ? 'scale-105' : ''
        }`}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="gfHiverGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#9ED0F2" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#9ED0F2" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="66" cy="56" r="50" fill="url(#gfHiverGlow)" />
        <circle cx="66" cy="56" r="36" fill="#FFFFFF" stroke="#2B6E9E" strokeWidth="2.5" />
        <circle
          cx="66"
          cy="56"
          r="29"
          fill="#F2F9FD"
          stroke="#7CB9E2"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
        {/* 8-point Winter Compass Star */}
        <path
          d="M66 22 L72 50 L100 56 L72 62 L66 90 L60 62 L32 56 L60 50 Z"
          fill="#1D5B8A"
        />
        <path
          d="M66 32 L69 53 L90 56 L69 59 L66 80 L63 59 L42 56 L63 53 Z"
          fill="#62A3D1"
        />
        <circle cx="66" cy="56" r="6" fill="#FFFFFF" stroke="#1D5B8A" strokeWidth="2" />
        <circle cx="24" cy="24" r="2.2" fill="#5D9BC7" opacity="0.7" />
        <circle cx="110" cy="28" r="2.5" fill="#5D9BC7" opacity="0.7" />
        <circle cx="105" cy="88" r="2" fill="#89BFE4" opacity="0.8" />
      </svg>
    );
  }

  if (theme === 'classique') {
    return (
      <svg
        viewBox="0 0 132 112"
        className={`w-28 h-24 sm:w-32 sm:h-28 mx-auto select-none transition-transform duration-500 ${
          revealed ? 'scale-105' : ''
        }`}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="gfClassicGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#D7BEF0" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#D7BEF0" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="66" cy="56" r="50" fill="url(#gfClassicGlow)" />
        {/* Stationery envelope */}
        <rect
          x="22"
          y="30"
          width="88"
          height="58"
          rx="10"
          fill="#FFFDF9"
          stroke="#6B3FA0"
          strokeWidth="2.4"
        />
        <path
          d="M24 34 L66 64 L108 34"
          fill="#F5EEFC"
          stroke="#6B3FA0"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M24 84 L52 58 M108 84 L80 58" stroke="#CBB1E8" strokeWidth="1.5" />
        {/* Golden wax seal */}
        <circle cx="66" cy="61" r="12" fill="#D4A645" stroke="#9E7422" strokeWidth="1.5" />
        <circle cx="66" cy="61" r="8.5" fill="none" stroke="#FFF4C9" strokeWidth="1" opacity="0.8" />
        <path
          d="M66 55 L67.6 59.3 L72 60.5 L67.6 61.7 L66 66 L64.4 61.7 L60 60.5 L64.4 59.3 Z"
          fill="#FFFDF5"
        />
      </svg>
    );
  }

  // NOËL: Hand-crafted Enchanted Christmas Gift Parcel with Crimson Satin Bow & Golden Wax Seal
  return (
    <svg
      viewBox="0 0 144 116"
      className={`w-32 h-24 sm:w-36 sm:h-28 mx-auto select-none transition-transform duration-500 ${
        revealed ? 'scale-105' : ''
      }`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="gfNoelGlow" cx="50%" cy="52%" r="50%">
          <stop offset="0%" stopColor="#F5D37A" stopOpacity="0.46" />
          <stop offset="65%" stopColor="#D62839" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#F5D37A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gfBoxBody" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFDF8" />
          <stop offset="100%" stopColor="#F5E8CE" />
        </linearGradient>
        <linearGradient id="gfRibbon" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#D63244" />
          <stop offset="100%" stopColor="#9B1B2A" />
        </linearGradient>
        <radialGradient id="gfWaxSeal" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFE699" />
          <stop offset="60%" stopColor="#D9A438" />
          <stop offset="100%" stopColor="#9E6E16" />
        </radialGradient>
      </defs>

      <circle cx="72" cy="60" r="54" fill="url(#gfNoelGlow)" />

      {/* Decorative twinkle stars around parcel */}
      <path d="M20 30 L22 36 L28 38 L22 40 L20 46 L18 40 L12 38 L18 36 Z" fill="#D9A438" opacity="0.85" />
      <path d="M124 24 L125.8 29 L131 30.8 L125.8 32.6 L124 37.6 L122.2 32.6 L117 30.8 L122.2 29 Z" fill="#C83E4D" opacity="0.8" />
      <circle cx="122" cy="84" r="2.6" fill="#215847" opacity="0.7" />
      <circle cx="22" cy="86" r="2.2" fill="#D9A438" opacity="0.75" />

      {/* Soft ground shadow */}
      <ellipse cx="72" cy="102" rx="44" ry="6" fill="#1D3B31" opacity="0.12" />

      {/* Parcel Box Base */}
      <rect
        x="34"
        y="46"
        width="76"
        height="54"
        rx="9"
        fill="url(#gfBoxBody)"
        stroke="#C99A3B"
        strokeWidth="2"
      />
      {/* Subtle pine-green craft stripe pattern inside box */}
      <line x1="46" y1="48" x2="46" y2="98" stroke="#215847" strokeWidth="1" opacity="0.14" />
      <line x1="98" y1="48" x2="98" y2="98" stroke="#215847" strokeWidth="1" opacity="0.14" />

      {/* Parcel Lid */}
      <rect
        x="29"
        y="34"
        width="86"
        height="16"
        rx="6"
        fill="#21463A"
        stroke="#C99A3B"
        strokeWidth="1.8"
      />
      {/* Lid highlight */}
      <line x1="36" y1="38.5" x2="108" y2="38.5" stroke="#538A75" strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />

      {/* Vertical Crimson Satin Ribbon */}
      <rect x="64" y="34" width="16" height="66" fill="url(#gfRibbon)" />
      {/* Horizontal Crimson Ribbon on box */}
      <rect x="34" y="66" width="76" height="11" fill="url(#gfRibbon)" opacity="0.92" />
      {/* Gold trim lines along ribbon */}
      <line x1="66" y1="35" x2="66" y2="99" stroke="#F5D37A" strokeWidth="0.9" opacity="0.75" />
      <line x1="78" y1="35" x2="78" y2="99" stroke="#F5D37A" strokeWidth="0.9" opacity="0.75" />

      {/* Generous Festive Satin Bow on Top */}
      <path
        d="M72 34 C58 14, 38 14, 42 27 C45 35, 60 35, 72 34 Z"
        fill="#C8283A"
        stroke="#8B1624"
        strokeWidth="1.3"
      />
      <path
        d="M72 34 C86 14, 106 14, 102 27 C99 35, 84 35, 72 34 Z"
        fill="#D63244"
        stroke="#8B1624"
        strokeWidth="1.3"
      />
      <path
        d="M72 34 C62 20, 49 20, 50 27"
        fill="none"
        stroke="#F7D783"
        strokeWidth="1.1"
        opacity="0.7"
      />
      <path
        d="M72 34 C82 20, 95 20, 94 27"
        fill="none"
        stroke="#F7D783"
        strokeWidth="1.1"
        opacity="0.7"
      />
      <circle cx="72" cy="33" r="5.5" fill="#A91D2D" stroke="#F5D37A" strokeWidth="1.2" />

      {/* Golden Embossed Wax Seal at ribbon intersection */}
      <circle cx="72" cy="71.5" r="12.5" fill="url(#gfWaxSeal)" stroke="#8B5F11" strokeWidth="1.3" />
      <circle cx="72" cy="71.5" r="9" fill="none" stroke="#FFF4C9" strokeWidth="0.9" opacity="0.85" />
      <path
        d="M72 65 L73.7 69.6 L78.5 71.5 L73.7 73.4 L72 78 L70.3 73.4 L65.5 71.5 L70.3 69.6 Z"
        fill="#FFFDF5"
      />

      {/* Tiny craft gift tag peeking from ribbon */}
      <g transform="translate(88, 52) rotate(14)">
        <rect x="0" y="0" width="22" height="14" rx="3" fill="#FFFDF7" stroke="#C99A3B" strokeWidth="1.1" />
        <circle cx="4" cy="7" r="1.4" fill="#B82E3D" />
        <line x1="8" y1="5.2" x2="18" y2="5.2" stroke="#21463A" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        <line x1="8" y1="9" x2="15" y2="9" stroke="#B82E3D" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
      </g>
    </svg>
  );
};

const sanitizeGiftFinderConfig = (
  raw: unknown,
  fallbackTheme: SiteThemeMode
): HomeGiftFinderConfig | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, any>;
  if (!Array.isArray(obj.profiles) || obj.profiles.length === 0) return null;
  if (!Array.isArray(obj.questions) || obj.questions.length === 0) return null;

  const base = getDefaultGiftFinderConfig(fallbackTheme);

  const profiles: HomeGiftFinderProfile[] = obj.profiles
    .filter((p: any) => p && typeof p === 'object')
    .map((p: any, idx: number) => {
      const fb = p.fallbackAction;
      const fallbackAction: HomeGiftFinderProfile['fallbackAction'] =
        fb === 'giftcard' || fb === 'mailclub' || fb === 'shop' ? fb : 'shop';
      return {
        id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : `prof_${idx + 1}`,
        name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : `Profil ${idx + 1}`,
        tagline: typeof p.tagline === 'string' ? p.tagline : '',
        recommendationPitch:
          typeof p.recommendationPitch === 'string' ? p.recommendationPitch : '',
        productId: typeof p.productId === 'string' ? p.productId : '',
        fallbackAction,
      };
    });

  if (profiles.length === 0) return null;
  const validProfileIds = new Set(profiles.map((p) => p.id));
  const defaultProfileId = profiles[0].id;

  const questions: HomeGiftFinderQuestion[] = obj.questions
    .filter((q: any) => q && typeof q === 'object' && Array.isArray(q.options) && q.options.length > 0)
    .map((q: any, qIdx: number) => ({
      id: typeof q.id === 'string' && q.id.trim() ? q.id.trim() : `q_${qIdx + 1}`,
      question:
        typeof q.question === 'string' && q.question.trim()
          ? q.question.trim()
          : `Question ${qIdx + 1}`,
      options: q.options
        .filter((o: any) => o && typeof o === 'object')
        .map((o: any, oIdx: number) => ({
          id: typeof o.id === 'string' && o.id.trim() ? o.id.trim() : `opt_${qIdx + 1}_${oIdx + 1}`,
          label:
            typeof o.label === 'string' && o.label.trim()
              ? o.label.trim()
              : `Option ${oIdx + 1}`,
          profileId:
            typeof o.profileId === 'string' && validProfileIds.has(o.profileId)
              ? o.profileId
              : defaultProfileId,
        })),
    }))
    .filter((q) => q.options.length > 0);

  if (questions.length === 0) return null;

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : base.enabled,
    badge: typeof obj.badge === 'string' ? obj.badge : base.badge,
    title: typeof obj.title === 'string' ? obj.title : base.title,
    subtitle: typeof obj.subtitle === 'string' ? obj.subtitle : base.subtitle,
    ctaLabel: typeof obj.ctaLabel === 'string' ? obj.ctaLabel : base.ctaLabel,
    profiles,
    questions,
  };
};

export const HomeGiftFinderCard: React.FC<HomeGiftFinderCardProps> = ({
  homeSettings,
  shopProducts,
  currency = 'EUR',
  isAdmin = false,
  onSaveHomeSettings,
  onOpenShopProduct,
  onSwitchToShop,
  onSwitchToMailClub,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const isHiver = siteTheme === 'hiver';

  const config = useMemo(
    () => resolveGiftFinderConfig(siteTheme, homeSettings?.giftFinderByTheme),
    [siteTheme, homeSettings?.giftFinderByTheme]
  );

  // Interactive Quiz State
  const [stage, setStage] = useState<'intro' | 'quiz' | 'result'>('intro');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);

  // Admin Editor Modal State
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingTheme, setEditingTheme] = useState<SiteThemeMode>(siteTheme);
  const [editorTab, setEditorTab] = useState<'profiles' | 'questions' | 'texts' | 'json'>('profiles');
  const [editorDraft, setEditorDraft] = useState<HomeGiftFinderConfig>(() => config);
  const [savingEditor, setSavingEditor] = useState(false);

  // JSON Import/Export State
  const [jsonScope, setJsonScope] = useState<'current' | 'all'>('current');
  const [jsonText, setJsonText] = useState('');
  const [jsonFeedback, setJsonFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [saveError, setSaveError] = useState<{
    message: string;
    notAuthed?: boolean;
  } | null>(null);
  const [reconnectingAdmin, setReconnectingAdmin] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [stagedThemesDraft, setStagedThemesDraft] = useState<
    Partial<Record<SiteThemeMode, HomeGiftFinderConfig>>
  >({});
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);

  const buildAllThemesPayload = (
    overrideTheme: SiteThemeMode,
    overrideDraft: HomeGiftFinderConfig,
    staged: Partial<Record<SiteThemeMode, HomeGiftFinderConfig>>
  ): Record<SiteThemeMode, HomeGiftFinderConfig> => {
    const merged: Partial<Record<SiteThemeMode, HomeGiftFinderConfig>> = {
      ...(homeSettings?.giftFinderByTheme || {}),
      ...staged,
      [overrideTheme]: overrideDraft,
    };
    return {
      noel: resolveGiftFinderConfig('noel', merged),
      hiver: resolveGiftFinderConfig('hiver', merged),
      classique: resolveGiftFinderConfig('classique', merged),
    };
  };

  const syncJsonText = (
    scope: 'current' | 'all',
    theme: SiteThemeMode,
    draft: HomeGiftFinderConfig,
    staged: Partial<Record<SiteThemeMode, HomeGiftFinderConfig>>
  ) => {
    const payload =
      scope === 'all' ? buildAllThemesPayload(theme, draft, staged) : draft;
    setJsonText(JSON.stringify(payload, null, 2));
  };

  const openEditor = () => {
    const initialDraft = resolveGiftFinderConfig(siteTheme, homeSettings.giftFinderByTheme);
    setEditingTheme(siteTheme);
    setEditorDraft(initialDraft);
    setStagedThemesDraft({});
    setEditorTab('profiles');
    setJsonScope('current');
    setJsonFeedback(null);
    setSaveError(null);
    setCopiedJson(false);
    syncJsonText('current', siteTheme, initialDraft, {});
    setIsEditorOpen(true);
  };

  const switchEditorTheme = (nextTheme: SiteThemeMode) => {
    const nextStaged: Partial<Record<SiteThemeMode, HomeGiftFinderConfig>> = {
      ...stagedThemesDraft,
      [editingTheme]: editorDraft,
    };
    const nextDraft =
      nextStaged[nextTheme] || resolveGiftFinderConfig(nextTheme, homeSettings.giftFinderByTheme);
    setStagedThemesDraft(nextStaged);
    setEditingTheme(nextTheme);
    setEditorDraft(nextDraft);
    setJsonFeedback(null);
    if (editorTab === 'json') {
      syncJsonText(jsonScope, nextTheme, nextDraft, nextStaged);
    }
  };

  const handleSelectEditorTab = (tab: 'profiles' | 'questions' | 'texts' | 'json') => {
    setEditorTab(tab);
    if (tab === 'json') {
      setJsonFeedback(null);
      syncJsonText(jsonScope, editingTheme, editorDraft, stagedThemesDraft);
    }
  };

  const handleChangeJsonScope = (nextScope: 'current' | 'all') => {
    setJsonScope(nextScope);
    setJsonFeedback(null);
    syncJsonText(nextScope, editingTheme, editorDraft, stagedThemesDraft);
  };

  const handleExportJsonFile = () => {
    const payload =
      jsonScope === 'all'
        ? buildAllThemesPayload(editingTheme, editorDraft, stagedThemesDraft)
        : editorDraft;
    const formatted = JSON.stringify(payload, null, 2);
    const blob = new Blob([formatted], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      jsonScope === 'all'
        ? 'atelier-des-lutins-tous-themes.json'
        : `atelier-des-lutins-${editingTheme}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setJsonFeedback({
      type: 'success',
      message: `Fichier JSON exporté (${jsonScope === 'all' ? 'tous les thèmes' : `thème ${editingTheme}`}).`,
    });
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonText);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      setJsonFeedback({
        type: 'error',
        message: 'Impossible de copier automatiquement. Sélectionne le texte manuellement.',
      });
    }
  };

  const parseJsonPayload = (
    rawText: string
  ):
    | {
        ok: true;
        nextDraft: HomeGiftFinderConfig;
        nextStaged: Partial<Record<SiteThemeMode, HomeGiftFinderConfig>>;
        scope: 'current' | 'all';
        successMessage: string;
      }
    | { ok: false; error: string } => {
    try {
      const rawParsed = JSON.parse(rawText);
      if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
        return {
          ok: false,
          error: 'Format JSON invalide : un objet JSON est attendu.',
        };
      }

      // Unwrap if user pasted a { giftFinderByTheme: { ... } } wrapper
      const parsed =
        rawParsed.giftFinderByTheme &&
        typeof rawParsed.giftFinderByTheme === 'object' &&
        !Array.isArray(rawParsed.giftFinderByTheme)
          ? rawParsed.giftFinderByTheme
          : rawParsed;

      // Check if multi-theme payload (contains noel / hiver / classique keys)
      const themeKeys: SiteThemeMode[] = ['noel', 'hiver', 'classique'];
      const hasMultiTheme = themeKeys.some(
        (k) => parsed[k] && typeof parsed[k] === 'object' && Array.isArray(parsed[k].profiles)
      );

      if (hasMultiTheme) {
        const nextStaged: Partial<Record<SiteThemeMode, HomeGiftFinderConfig>> = {
          ...stagedThemesDraft,
        };
        const importedNames: string[] = [];
        themeKeys.forEach((k) => {
          if (parsed[k]) {
            const sanitized = sanitizeGiftFinderConfig(parsed[k], k);
            if (sanitized) {
              nextStaged[k] = sanitized;
              importedNames.push(k);
            }
          }
        });

        if (importedNames.length === 0) {
          return {
            ok: false,
            error:
              'Aucun thème valide trouvé dans le JSON (chaque thème doit contenir "profiles" et "questions").',
          };
        }

        const nextCurrent = nextStaged[editingTheme] || editorDraft;
        return {
          ok: true,
          nextDraft: nextCurrent,
          nextStaged,
          scope: 'all',
          successMessage: `Import réussi pour les thèmes : ${importedNames.join(', ')}. Clique sur « Enregistrer le quiz » pour valider.`,
        };
      }

      // Single-theme config payload
      const sanitizedSingle = sanitizeGiftFinderConfig(parsed, editingTheme);
      if (!sanitizedSingle) {
        return {
          ok: false,
          error:
            'JSON incomplet : vérifie que les tableaux "profiles" et "questions" (avec leurs options) ne sont pas vides.',
        };
      }

      return {
        ok: true,
        nextDraft: sanitizedSingle,
        nextStaged: { ...stagedThemesDraft, [editingTheme]: sanitizedSingle },
        scope: 'current',
        successMessage: `Configuration importée pour le thème « ${editingTheme} » (${sanitizedSingle.profiles.length} profils, ${sanitizedSingle.questions.length} questions). Clique sur « Enregistrer le quiz » pour sauvegarder.`,
      };
    } catch (err: any) {
      return {
        ok: false,
        error: `Erreur de syntaxe JSON : ${err?.message || 'vérifie les virgules et guillemets.'}`,
      };
    }
  };

  const applyJsonPayload = (rawText: string): boolean => {
    const parsed = parseJsonPayload(rawText);
    if ('error' in parsed) {
      setJsonFeedback({ type: 'error', message: parsed.error });
      return false;
    }
    setStagedThemesDraft(parsed.nextStaged);
    setEditorDraft(parsed.nextDraft);
    setJsonScope(parsed.scope);
    if (parsed.scope === 'all') {
      syncJsonText('all', editingTheme, parsed.nextDraft, parsed.nextStaged);
    } else {
      setJsonText(JSON.stringify(parsed.nextDraft, null, 2));
    }
    setJsonFeedback({ type: 'success', message: parsed.successMessage });
    setSaveError(null);
    return true;
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setJsonText(content);
      applyJsonPayload(content);
    };
    reader.onerror = () => {
      setJsonFeedback({
        type: 'error',
        message: 'Impossible de lire ce fichier JSON.',
      });
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleSaveEditor = async () => {
    setSaveError(null);
    let effectiveDraft = editorDraft;
    let effectiveStaged = stagedThemesDraft;

    // Auto-apply raw JSON text if the admin edited/pasted JSON and clicked Save directly
    if (editorTab === 'json' && jsonText.trim().length > 0) {
      const parsed = parseJsonPayload(jsonText);
      if ('error' in parsed) {
        setJsonFeedback({ type: 'error', message: parsed.error });
        setSaveError({ message: parsed.error });
        return;
      }
      effectiveDraft = parsed.nextDraft;
      effectiveStaged = parsed.nextStaged;
      setEditorDraft(effectiveDraft);
      setStagedThemesDraft(effectiveStaged);
    }

    setSavingEditor(true);
    try {
      const nextByTheme: Partial<Record<SiteThemeMode, HomeGiftFinderConfig>> = {
        ...(homeSettings.giftFinderByTheme || {}),
        ...effectiveStaged,
        [editingTheme]: effectiveDraft,
      };
      const result = await onSaveHomeSettings({
        ...homeSettings,
        giftFinderByTheme: nextByTheme,
        updatedAt: Date.now(),
      });

      if (result && typeof result === 'object' && result.cloudSaved === false) {
        setSaveError({
          message:
            result.error ||
            'Enregistré uniquement sur cet appareil : connectez votre compte Google Admin pour publier aux visiteurs.',
          notAuthed: result.notAuthed,
        });
        return;
      }

      setIsEditorOpen(false);
      setStage('intro');
      setQuestionIndex(0);
      setAnswers([]);
    } finally {
      setSavingEditor(false);
    }
  };

  const handleReconnectAdminAndSave = async () => {
    setReconnectingAdmin(true);
    try {
      await signInWithPopup(auth, googleProvider);
      await handleSaveEditor();
    } catch {
      setSaveError({
        message: 'Connexion Google Admin annulée ou bloquée par le navigateur.',
        notAuthed: true,
      });
    } finally {
      setReconnectingAdmin(false);
    }
  };

  const handleStartQuiz = () => {
    setAnswers([]);
    setQuestionIndex(0);
    setStage('quiz');
  };

  const handleSelectOption = (profileId: string) => {
    const nextAnswers = [...answers.slice(0, questionIndex), profileId];
    setAnswers(nextAnswers);
    if (questionIndex + 1 < config.questions.length) {
      setQuestionIndex(questionIndex + 1);
    } else {
      setStage('result');
    }
  };

  const handlePrevQuestion = () => {
    if (questionIndex > 0) {
      setQuestionIndex(questionIndex - 1);
    } else {
      setStage('intro');
    }
  };

  const winningResult = useMemo(() => {
    if (stage !== 'result' || config.profiles.length === 0) return null;
    const tally: Record<string, number> = {};
    answers.forEach((pid) => {
      tally[pid] = (tally[pid] || 0) + 1;
    });
    let bestProfile: HomeGiftFinderProfile = config.profiles[0];
    let bestIndex = 0;
    let bestScore = -1;
    config.profiles.forEach((prof, idx) => {
      const score = tally[prof.id] || 0;
      if (score > bestScore) {
        bestScore = score;
        bestProfile = prof;
        bestIndex = idx;
      }
    });
    const product = resolveRecommendedProductForProfile(bestProfile, shopProducts, bestIndex);
    return { profile: bestProfile, product };
  }, [stage, answers, config.profiles, shopProducts]);

  const currentQuestion = config.questions[questionIndex];

  const handleOpenGiftCard = () => {
    if (typeof (window as any).__onOpenGiftCard === 'function') {
      (window as any).__onOpenGiftCard();
    } else {
      onSwitchToShop?.();
    }
  };

  if (!config.enabled && !isAdmin) {
    return null;
  }

  return (
    <>
      <div
        className={`relative h-full rounded-[26px] shadow-sm overflow-hidden flex flex-col ${
          isNoel
            ? 'bg-gradient-to-b from-[#FFFDF9] via-[#FDF5E7] to-[#F8ECE1] border-2 border-[#C99A3B]/60'
            : isHiver
              ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F2F9FD] to-[#E9F3FA] border border-[#BFD6E8]'
              : 'bg-gradient-to-b from-[#FFFFFF] via-[#FAF6FE] to-[#F2E9FB] border border-[#DACAEF]'
        }`}
      >
        <CandyCaneRibbonTrim className="shrink-0" />
        {isNoel && <HollySprigCorner className="top-3 right-2.5 opacity-85" />}

        {/* Subtle Admin Edit Trigger */}
        {isAdmin && (
          <button
            type="button"
            onClick={openEditor}
            className="absolute top-4 left-4 z-20 px-2.5 py-1.5 rounded-xl bg-white/95 hover:bg-[#EEF6F3] border border-[#D8C7A8] text-[11px] font-bold text-[#21463A] inline-flex items-center gap-1 shadow-2xs cursor-pointer transition-colors"
            title="Paramétrer les questions et les produits conseillés"
          >
            <Settings className="w-3.5 h-3.5 text-[#B82E3D]" />
            <span>Configurer</span>
          </button>
        )}

        <div className="relative z-10 flex-1 flex flex-col justify-between p-5 sm:p-6 pt-7 sm:pt-8">
          {/* STAGE 1: INTRO */}
          {stage === 'intro' && (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-2.5 sm:space-y-3.5 py-1">
              <div className="scale-100 sm:scale-105 origin-center my-0.5">
                <ThemeGiftFinderEmblem theme={siteTheme} />
              </div>

              <div className="space-y-1 sm:space-y-1.5 max-w-sm px-1">
                <p
                  className={`text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.14em] ${
                    isNoel ? 'text-[#B82E3D]' : isHiver ? 'text-[#1D5B8A]' : 'text-[#6B3FA0]'
                  }`}
                >
                  {config.badge}
                </p>
                <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#1D3B31] leading-tight">
                  {config.title}
                </h2>
                <p className="text-xs sm:text-[13px] text-[#5C534A] leading-relaxed">
                  {config.subtitle}
                </p>
              </div>

               <div className="w-full max-w-xs pt-0.5 sm:pt-1 space-y-2">
                <button
                  type="button"
                  onClick={handleStartQuiz}
                  className={`w-full py-2.5 sm:py-3 px-4 sm:px-5 rounded-xl text-white text-xs sm:text-sm font-bold shadow-sm hover:shadow transition-all cursor-pointer inline-flex items-center justify-center gap-2 border ${
                    isNoel
                      ? 'bg-gradient-to-r from-[#B82E3D] to-[#981F2D] hover:from-[#9F2433] hover:to-[#7E1824] border-[#E6C26E]/80'
                      : isHiver
                        ? 'bg-gradient-to-r from-[#1D5B8A] to-[#154569] hover:from-[#164B73] hover:to-[#103654] border-[#8EC0E3]/70'
                        : 'bg-gradient-to-r from-[#6B3FA0] to-[#553082] hover:from-[#5D368C] hover:to-[#47266E] border-[#C9AEE8]/70'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-[#FBE192] shrink-0" />
                  <span>Essayer</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          )}

          {/* STAGE 2: PERSONALITY QUIZ */}
          {stage === 'quiz' && currentQuestion && (
            <div className="flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pt-3">
                  <button
                    type="button"
                    onClick={handlePrevQuestion}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#5C534A] hover:text-[#1D3B31] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Retour</span>
                  </button>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#B82E3D] tabular-nums">
                    Question {questionIndex + 1} / {config.questions.length}
                  </span>
                </div>

                <div className="w-full h-1.5 rounded-full bg-[#EADEC8] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isNoel ? 'bg-[#B82E3D]' : isHiver ? 'bg-[#1D5B8A]' : 'bg-[#6B3FA0]'
                    }`}
                    style={{
                      width: `${Math.round(((questionIndex + 1) / Math.max(1, config.questions.length)) * 100)}%`,
                    }}
                  />
                </div>

                <h3 className="font-editorial text-lg sm:text-xl font-bold text-[#1D3B31] leading-snug pt-1">
                  {currentQuestion.question}
                </h3>
              </div>

              <div className="space-y-2 flex-1 flex flex-col justify-center">
                {currentQuestion.options.map((opt, idx) => {
                  const letters = ['A', 'B', 'C', 'D', 'E'];
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectOption(opt.profileId)}
                      className={`group w-full text-left px-3.5 py-3 rounded-xl bg-white/95 hover:bg-white border transition-all cursor-pointer flex items-center gap-3 shadow-2xs hover:shadow-xs ${
                        isNoel
                          ? 'border-[#E4D1B0] hover:border-[#B82E3D]'
                          : isHiver
                            ? 'border-[#C5DCEF] hover:border-[#1D5B8A]'
                            : 'border-[#DFD0F2] hover:border-[#6B3FA0]'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center shrink-0 transition-colors ${
                          isNoel
                            ? 'bg-[#FDF4E4] text-[#B82E3D] group-hover:bg-[#B82E3D] group-hover:text-white'
                            : isHiver
                              ? 'bg-[#EAF4FB] text-[#1D5B8A] group-hover:bg-[#1D5B8A] group-hover:text-white'
                              : 'bg-[#F4ECFC] text-[#6B3FA0] group-hover:bg-[#6B3FA0] group-hover:text-white'
                        }`}
                      >
                        {letters[idx] || idx + 1}
                      </span>
                      <span className="text-xs sm:text-[13px] font-semibold text-[#1E1B18] leading-snug flex-1">
                        {opt.label}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#9B8F83] group-hover:text-[#B82E3D] group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STAGE 3: ENCHANTED GIFT REVEAL */}
          {stage === 'result' && winningResult && (
            <div className="flex-1 flex flex-col justify-between space-y-3.5 pt-1">
              <div className="text-center space-y-1">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#B82E3D] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#C99A3B]" />
                  <span>Idée trouvée pour toi</span>
                </p>
                <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#1D3B31] leading-tight">
                  {winningResult.profile.name}
                </h3>
                <p className="text-xs text-[#5C534A] leading-relaxed max-w-sm mx-auto">
                  {winningResult.profile.recommendationPitch}
                </p>
              </div>

              {/* Recommended Product / Gift Card / Mail Club Showcase with "Pourquoi ce choix ?" banner */}
              {winningResult.product ? (
                <div className="rounded-2xl bg-white border-2 border-[#E4CFA8] p-3.5 shadow-sm space-y-2.5">
                  <div className="flex items-center gap-3">
                    {winningResult.product.imageUrl ? (
                      <img
                        src={winningResult.product.imageUrl}
                        alt={winningResult.product.title}
                        className="w-20 h-20 sm:w-22 sm:h-22 rounded-xl object-cover border border-[#EFE5D5] shrink-0 bg-[#FAF7F2] shadow-2xs"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-xl bg-[#FDF5E7] border border-[#E6D4B2] flex items-center justify-center shrink-0">
                        <Gift className="w-8 h-8 text-[#B82E3D]" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#FFF2E5] text-[#8A5009] text-[10px] font-bold uppercase tracking-wider">
                        Coup de cœur de l’atelier
                      </span>
                      <p className="font-editorial text-sm sm:text-base font-bold text-[#1D3B31] line-clamp-2 leading-snug">
                        {winningResult.product.title}
                      </p>
                      <p className="text-sm font-extrabold text-[#B82E3D] tabular-nums">
                        {formatPriceCents(winningResult.product.priceCents, currency)}
                      </p>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#FAF6EE] border border-[#E6DCB8] text-[11px] text-[#5C534A] leading-snug">
                    <strong className="text-[#21463A]">Pourquoi ce choix : </strong>
                    D’après tes réponses à la personnalité, tu cherches une attention douce et inspirante qui correspond exactement à l’univers de {winningResult.profile.name}. Ce produit est le cadeau idéal à glisser dans la hotte !
                  </div>
                </div>
              ) : winningResult.profile.fallbackAction === 'mailclub' ? (
                <div className="rounded-2xl bg-white border-2 border-[#E4CFA8] p-3.5 shadow-sm space-y-2.5">
                  <div className="flex items-center gap-3.5">
                    <div className="w-14 h-14 rounded-2xl bg-[#EEF6F3] border border-[#C6DED4] flex items-center justify-center text-[#21463A] shrink-0">
                      <Mail className="w-7 h-7" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="font-editorial text-base font-bold text-[#1D3B31]">
                        Le Mail Club Sticky &amp; Kawaii
                      </p>
                      <p className="text-xs text-[#5C534A] leading-snug">
                        Une enveloppe illustrée pleine de papeterie exclusive chaque mois dans la boîte aux lettres.
                      </p>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#FAF6EE] border border-[#E6DCB8] text-[11px] text-[#5C534A] leading-snug">
                    <strong className="text-[#21463A]">Pourquoi ce choix : </strong>
                    Parce que tu aimes les surprises durables qui durent toute l’année, l’abonnement mensuel du Mail Club est le cadeau parfait !
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-white border-2 border-[#E4CFA8] p-3.5 shadow-sm space-y-2.5">
                  <div className="flex items-center gap-3.5">
                    <div className="w-14 h-14 rounded-2xl bg-[#FFF4F5] border border-[#F0C8CD] flex items-center justify-center text-[#B82E3D] shrink-0">
                      <Gift className="w-7 h-7" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="font-editorial text-base font-bold text-[#1D3B31]">
                        La Carte Cadeau Sticky &amp; Kawaii
                      </p>
                      <p className="text-xs text-[#5C534A] leading-snug">
                        De 10 € à 50 € — prête à offrir, valable sur toute la boutique !
                      </p>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#FAF6EE] border border-[#E6DCB8] text-[11px] text-[#5C534A] leading-snug">
                    <strong className="text-[#21463A]">Pourquoi ce choix : </strong>
                    Pour laisser la liberté totale de choisir parmi toutes les créations de l’atelier tout en faisant plaisir à coup sûr.
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {winningResult.product ? (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenShopProduct?.(winningResult.product!.slug || winningResult.product!.id)
                    }
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#B82E3D] to-[#981F2D] hover:from-[#9F2433] hover:to-[#7E1824] text-white border border-[#E6C26E]/80 text-xs sm:text-sm font-bold shadow-sm cursor-pointer inline-flex items-center justify-center gap-2 transition-all"
                  >
                    <ShoppingBag className="w-4 h-4 text-[#FBE192]" />
                    <span>Découvrir ce cadeau</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : winningResult.profile.fallbackAction === 'mailclub' ? (
                  <button
                    type="button"
                    onClick={() => onSwitchToMailClub?.()}
                    className="w-full py-3 px-4 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-white border border-[#C99A3B]/60 text-xs sm:text-sm font-bold shadow-sm cursor-pointer inline-flex items-center justify-center gap-2 transition-all"
                  >
                    <Mail className="w-4 h-4 text-[#FBE192]" />
                    <span>Découvrir le Mail Club</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleOpenGiftCard}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#B82E3D] to-[#981F2D] hover:from-[#9F2433] hover:to-[#7E1824] text-white border border-[#E6C26E]/80 text-xs sm:text-sm font-bold shadow-sm cursor-pointer inline-flex items-center justify-center gap-2 transition-all"
                  >
                    <Gift className="w-4 h-4 text-[#FBE192]" />
                    <span>Commander une carte cadeau</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={handleStartQuiz}
                    className="text-xs font-semibold text-[#5C534A] hover:text-[#1D3B31] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Refaire le quiz</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSwitchToShop?.()}
                    className="text-xs font-semibold text-[#21463A] hover:text-[#B82E3D] hover:underline cursor-pointer"
                  >
                    Voir toute la boutique →
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ADMIN CONFIGURATION MODAL */}
      {isAdmin && isEditorOpen && (
        <div
          className="fixed inset-0 z-[130] bg-[#1E1B18]/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 select-text"
          role="dialog"
          aria-modal="true"
          onClick={() => setIsEditorOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[88dvh] bg-white rounded-[24px] border border-[#E5DDD0] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 bg-[#21463A] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="space-y-0.5">
                <h3 className="font-editorial text-lg font-bold flex items-center gap-2">
                  <Gift className="w-5 h-5 text-[#FBE192]" />
                  <span>Configurer le module « Pas d’idée de cadeau ? »</span>
                </h3>
                <p className="text-[11px] text-[#DCEAE4]">
                  Personnalise les profils, les produits proposés et les questions pour chaque thème
                  du site.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Theme Selector + Editor Tabs */}
            <div className="px-5 py-3 bg-[#FAF7F2] border-b border-[#E5DDD0] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#5C534A] mr-1">Thème :</span>
                {(
                  [
                    { id: 'noel', label: 'Noël' },
                    { id: 'hiver', label: 'Hiver' },
                    { id: 'classique', label: 'Classique' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => switchEditorTheme(t.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      editingTheme === t.id
                        ? 'bg-[#B82E3D] text-white'
                        : 'bg-white border border-[#E0D4C1] text-[#1E1B18] hover:bg-[#EFEAE1]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'profiles', label: `Profils & Produits (${editorDraft.profiles.length})` },
                    { id: 'questions', label: `Questions (${editorDraft.questions.length})` },
                    { id: 'texts', label: 'Textes' },
                    { id: 'json', label: 'JSON' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectEditorTab(tab.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1 ${
                      editorTab === tab.id
                        ? 'bg-[#21463A] text-white'
                        : 'bg-white border border-[#E0D4C1] text-[#5C534A] hover:text-[#1E1B18]'
                    }`}
                  >
                    {tab.id === 'json' && <FileJson className="w-3.5 h-3.5" />}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {editorTab === 'profiles' && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-[#5C534A]">
                      Associe chaque profil de personnalité à un vrai produit de ta boutique (ou à
                      la Carte Cadeau / au Mail Club).
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setEditorDraft((prev) => ({
                          ...prev,
                          profiles: [
                            ...prev.profiles,
                            {
                              id: `prof_${Date.now()}`,
                              name: 'Nouveau profil',
                              tagline: 'Courte description',
                              recommendationPitch: 'Pourquoi ce produit lui ira à merveille…',
                              productId: '',
                              fallbackAction: 'shop',
                            },
                          ],
                        }))
                      }
                      className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#DFD2BE] text-xs font-bold text-[#21463A] inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Profil</span>
                    </button>
                  </div>

                  {editorDraft.profiles.map((prof) => (
                    <div
                      key={prof.id}
                      className="rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2]/60 p-4 space-y-3"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={prof.name}
                          onChange={(e) =>
                            setEditorDraft((prev) => ({
                              ...prev,
                              profiles: prev.profiles.map((p) =>
                                p.id === prof.id ? { ...p, name: e.target.value } : p
                              ),
                            }))
                          }
                          placeholder="Nom du profil"
                          className="flex-1 px-3 py-1.5 rounded-xl border border-[#DDD4C6] bg-white text-sm font-bold text-[#1D3B31]"
                        />
                        {editorDraft.profiles.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditorDraft((prev) => ({
                                ...prev,
                                profiles: prev.profiles.filter((p) => p.id !== prof.id),
                              }))
                            }
                            className="p-1.5 rounded-lg text-[#7D746A] hover:text-[#B82E3D] hover:bg-rose-50 cursor-pointer"
                            title="Supprimer ce profil"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold text-[#21463A]">
                            Produit conseillé dans la boutique
                          </span>
                          <select
                            value={
                              prof.productId
                                ? prof.productId
                                : prof.fallbackAction === 'giftcard'
                                  ? '__giftcard__'
                                  : prof.fallbackAction === 'mailclub'
                                    ? '__mailclub__'
                                    : ''
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditorDraft((prev) => ({
                                ...prev,
                                profiles: prev.profiles.map((p) => {
                                  if (p.id !== prof.id) return p;
                                  if (val === '__giftcard__') {
                                    return { ...p, productId: '', fallbackAction: 'giftcard' };
                                  }
                                  if (val === '__mailclub__') {
                                    return { ...p, productId: '', fallbackAction: 'mailclub' };
                                  }
                                  return { ...p, productId: val, fallbackAction: 'shop' };
                                }),
                              }));
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-[#DDD4C6] bg-white text-xs font-semibold text-[#1E1B18]"
                          >
                            <option value="">Automatique (produit actif de la boutique)</option>
                            <option value="__giftcard__">🎁 Carte Cadeau Sticky &amp; Kawaii</option>
                            <option value="__mailclub__">💌 Abonnement Le Mail Club</option>
                            {shopProducts
                              .filter((p) => p && p.id !== 'gift-card-virtual')
                              .map((sp) => (
                                <option key={sp.id} value={sp.id}>
                                  {sp.title} ({formatPriceCents(sp.priceCents, currency)})
                                </option>
                              ))}
                          </select>
                        </label>

                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold text-[#21463A]">
                            Phrase d’accroche personnalisée
                          </span>
                          <input
                            type="text"
                            value={prof.recommendationPitch}
                            onChange={(e) =>
                              setEditorDraft((prev) => ({
                                ...prev,
                                profiles: prev.profiles.map((p) =>
                                  p.id === prof.id
                                    ? { ...p, recommendationPitch: e.target.value }
                                    : p
                                ),
                              }))
                            }
                            className="w-full px-3 py-2 rounded-xl border border-[#DDD4C6] bg-white text-xs text-[#1E1B18]"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {editorTab === 'questions' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-[#5C534A]">
                      Modifie les questions et associe chaque réponse à l’un de tes profils.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setEditorDraft((prev) => ({
                          ...prev,
                          questions: [
                            ...prev.questions,
                            {
                              id: `q_${Date.now()}`,
                              question: 'Nouvelle question de personnalité ?',
                              options: prev.profiles.slice(0, 3).map((p, idx) => ({
                                id: `opt_${Date.now()}_${idx}`,
                                label: `Réponse pour ${p.name}`,
                                profileId: p.id,
                              })),
                            },
                          ],
                        }))
                      }
                      className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#DFD2BE] text-xs font-bold text-[#21463A] inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Question</span>
                    </button>
                  </div>

                  {editorDraft.questions.map((q, qIdx) => (
                    <div
                      key={q.id}
                      className="rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2]/60 p-4 space-y-3"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-[#B82E3D] shrink-0">
                          Q{qIdx + 1}
                        </span>
                        <input
                          type="text"
                          value={q.question}
                          onChange={(e) =>
                            setEditorDraft((prev) => ({
                              ...prev,
                              questions: prev.questions.map((item) =>
                                item.id === q.id ? { ...item, question: e.target.value } : item
                              ),
                            }))
                          }
                          className="flex-1 px-3 py-1.5 rounded-xl border border-[#DDD4C6] bg-white text-sm font-bold text-[#1D3B31]"
                        />
                        {editorDraft.questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditorDraft((prev) => ({
                                ...prev,
                                questions: prev.questions.filter((item) => item.id !== q.id),
                              }))
                            }
                            className="p-1.5 rounded-lg text-[#7D746A] hover:text-[#B82E3D] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="space-y-2">
                        {q.options.map((opt) => (
                          <div key={opt.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                            <input
                              type="text"
                              value={opt.label}
                              onChange={(e) =>
                                setEditorDraft((prev) => ({
                                  ...prev,
                                  questions: prev.questions.map((item) =>
                                    item.id === q.id
                                      ? {
                                          ...item,
                                          options: item.options.map((o) =>
                                            o.id === opt.id ? { ...o, label: e.target.value } : o
                                          ),
                                        }
                                      : item
                                  ),
                                }))
                              }
                              className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-[#DDD4C6] bg-white text-xs text-[#1E1B18]"
                            />
                            <select
                              value={opt.profileId}
                              onChange={(e) =>
                                setEditorDraft((prev) => ({
                                  ...prev,
                                  questions: prev.questions.map((item) =>
                                    item.id === q.id
                                      ? {
                                          ...item,
                                          options: item.options.map((o) =>
                                            o.id === opt.id ? { ...o, profileId: e.target.value } : o
                                          ),
                                        }
                                      : item
                                  ),
                                }))
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-[#DDD4C6] bg-white text-xs font-semibold text-[#21463A]"
                            >
                              {editorDraft.profiles.map((p) => (
                                <option key={p.id} value={p.id}>
                                  → {p.name}
                                </option>
                              ))}
                            </select>
                            {q.options.length > 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditorDraft((prev) => ({
                                    ...prev,
                                    questions: prev.questions.map((item) =>
                                      item.id === q.id
                                        ? {
                                            ...item,
                                            options: item.options.filter((o) => o.id !== opt.id),
                                          }
                                        : item
                                    ),
                                  }))
                                }
                                className="p-1 text-[#7D746A] hover:text-[#B82E3D] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setEditorDraft((prev) => ({
                              ...prev,
                              questions: prev.questions.map((item) =>
                                item.id === q.id
                                  ? {
                                      ...item,
                                      options: [
                                        ...item.options,
                                        {
                                          id: `opt_${Date.now()}`,
                                          label: 'Nouvelle réponse',
                                          profileId: prev.profiles[0]?.id || 'creatif',
                                        },
                                      ],
                                    }
                                  : item
                              ),
                            }))
                          }
                          className="text-[11px] font-bold text-[#21463A] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Ajouter un choix</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {editorTab === 'texts' && (
                <div className="space-y-3">
                  <label className="flex items-center gap-2.5 text-xs font-bold text-[#1E1B18] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editorDraft.enabled}
                      onChange={(e) =>
                        setEditorDraft((prev) => ({ ...prev, enabled: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#21463A]"
                    />
                    <span>Afficher ce module sur l’accueil pour le thème sélectionné</span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#21463A]">Sur-titre</span>
                      <input
                        type="text"
                        value={editorDraft.badge}
                        onChange={(e) =>
                          setEditorDraft((prev) => ({ ...prev, badge: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD4C6] text-xs"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#21463A]">Bouton de lancement</span>
                      <input
                        type="text"
                        value={editorDraft.ctaLabel}
                        onChange={(e) =>
                          setEditorDraft((prev) => ({ ...prev, ctaLabel: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD4C6] text-xs"
                      />
                    </label>
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-xs font-bold text-[#21463A]">Titre principal</span>
                      <input
                        type="text"
                        value={editorDraft.title}
                        onChange={(e) =>
                          setEditorDraft((prev) => ({ ...prev, title: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD4C6] text-sm font-bold"
                      />
                    </label>
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-xs font-bold text-[#21463A]">Description</span>
                      <textarea
                        rows={2}
                        value={editorDraft.subtitle}
                        onChange={(e) =>
                          setEditorDraft((prev) => ({ ...prev, subtitle: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD4C6] text-xs"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditorDraft(getDefaultGiftFinderConfig(editingTheme))}
                    className="px-3 py-1.5 rounded-xl border border-[#E0D4C1] text-xs font-semibold text-[#5C534A] hover:text-[#B82E3D] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Réinitialiser le thème « {editingTheme} » par défaut</span>
                  </button>
                </div>
              )}

              {editorTab === 'json' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2] p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <p className="text-xs font-bold text-[#21463A] flex items-center gap-1.5">
                          <FileJson className="w-4 h-4 text-[#B82E3D]" />
                          <span>Import / Export JSON de l’Atelier des Lutins</span>
                        </p>
                        <p className="text-[11px] text-[#5C534A]">
                          Exporte la configuration actuelle en fichier JSON, modifie-la ou importe un fichier JSON (thème actif ou tous les thèmes).
                        </p>
                      </div>

                      <div className="inline-flex rounded-xl bg-white border border-[#E0D4C1] p-0.5">
                        <button
                          type="button"
                          onClick={() => handleChangeJsonScope('current')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                            jsonScope === 'current'
                              ? 'bg-[#21463A] text-white'
                              : 'text-[#5C534A] hover:text-[#1E1B18]'
                          }`}
                        >
                          Thème « {editingTheme} »
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChangeJsonScope('all')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                            jsonScope === 'all'
                              ? 'bg-[#21463A] text-white'
                              : 'text-[#5C534A] hover:text-[#1E1B18]'
                          }`}
                        >
                          Tous les thèmes
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleExportJsonFile}
                        className="px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 text-[#FBE192]" />
                        <span>Exporter (.json)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => jsonFileInputRef.current?.click()}
                        className="px-3.5 py-2 rounded-xl bg-[#B82E3D] hover:bg-[#981F2D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#FBE192]" />
                        <span>Importer (.json)</span>
                      </button>
                      <input
                        ref={jsonFileInputRef}
                        type="file"
                        accept=".json,application/json"
                        onChange={handleImportJsonFile}
                        className="hidden"
                      />

                      <button
                        type="button"
                        onClick={handleCopyJson}
                        className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFEAE1] border border-[#DFD2BE] text-[#1E1B18] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        {copiedJson ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#21463A]" />
                            <span className="text-[#21463A]">Copié !</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-[#5C534A]" />
                            <span>Copier le JSON</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {jsonFeedback && (
                    <div
                      className={`p-3 rounded-xl text-xs font-semibold border ${
                        jsonFeedback.type === 'success'
                          ? 'bg-[#EEF6F3] border-[#B9D8CC] text-[#21463A]'
                          : 'bg-rose-50 border-rose-200 text-[#B82E3D]'
                      }`}
                    >
                      {jsonFeedback.message}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-[#21463A]">
                        Contenu JSON (modifiable ou à coller directement)
                      </label>
                      <button
                        type="button"
                        onClick={() => applyJsonPayload(jsonText)}
                        className="px-3 py-1.5 rounded-lg bg-[#EEF6F3] hover:bg-[#21463A] text-[#21463A] hover:text-white border border-[#C6DED4] text-xs font-bold transition-colors cursor-pointer"
                      >
                        Appliquer le JSON
                      </button>
                    </div>
                    <textarea
                      rows={13}
                      value={jsonText}
                      onChange={(e) => setJsonText(e.target.value)}
                      spellCheck={false}
                      className="w-full p-3 rounded-2xl border border-[#DDD4C6] bg-[#FCFBF8] font-mono text-[11px] leading-relaxed text-[#1E1B18] focus:outline-none focus:border-[#21463A]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 bg-[#FAF7F2] border-t border-[#E5DDD0] space-y-2.5 shrink-0">
              {saveError && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <span className="font-semibold leading-snug">{saveError.message}</span>
                  {saveError.notAuthed && (
                    <button
                      type="button"
                      disabled={reconnectingAdmin || savingEditor}
                      onClick={handleReconnectAdminAndSave}
                      className="px-3 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#17332A] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-[#FBE192]" />
                      <span>
                        {reconnectingAdmin ? 'Connexion…' : 'Connecter Google Admin & publier'}
                      </span>
                    </button>
                  )}
                </div>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#DFD2BE] bg-white text-xs font-bold text-[#5C534A] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={savingEditor}
                  onClick={handleSaveEditor}
                  className="px-5 py-2 rounded-xl bg-[#21463A] hover:bg-[#17332A] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Save className="w-4 h-4 text-[#FBE192]" />
                  <span>{savingEditor ? 'Enregistrement…' : 'Enregistrer le quiz'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
