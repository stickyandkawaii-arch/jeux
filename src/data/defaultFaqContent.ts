import { ShopFaqCategory, ShopFaqItem, ShopFaqSettings, ShopStoreSettings } from '../types';

export const FAQ_SETTINGS_STORAGE_KEY = 'sk_shop_faq_settings_v1';

export const DEFAULT_FAQ_CATEGORIES: ShopFaqCategory[] = [
  {
    id: 'cat_commandes',
    title: 'Commandes & Paiement',
    description: 'Tout savoir pour passer commande en toute sérénité.',
    items: [
      {
        id: 'faq_cmd_1',
        question: 'Quels moyens de paiement sont acceptés sur la boutique ?',
        answer:
          'Tu peux régler tes commandes par carte bancaire (CB, Visa, Mastercard, Apple Pay / Google Pay via SumUp) ou via PayPal. Tous les paiements sont entièrement chiffrés et sécurisés.',
      },
      {
        id: 'faq_cmd_2',
        question: 'Puis-je modifier ou annuler ma commande après validation ?',
        answer:
          'Tant que ta commande n’a pas encore été préparée ou expédiée, contacte-moi au plus vite via la page « Me contacter » en indiquant ton numéro de commande afin que je puisse faire le nécessaire.',
      },
      {
        id: 'faq_cmd_3',
        question: 'Où trouver ma facture ?',
        answer:
          'Ta confirmation de commande est envoyée automatiquement par e-mail après paiement, et tu peux également retrouver l’historique de tes commandes et factures dans ton espace client.',
      },
    ],
  },
  {
    id: 'cat_livraison',
    title: 'Livraison & Suivi',
    description: 'Délais de préparation, frais de port et suivi de ton courrier.',
    items: [
      {
        id: 'faq_liv_1',
        question: 'Quels sont les délais de préparation et d’expédition ?',
        answer:
          'Chaque commande est préparée avec soin à l’atelier sous 2 à 4 jours ouvrés (hors périodes de lancement ou fêtes où un léger délai supplémentaire peut s’appliquer).',
      },
      {
        id: 'faq_liv_2',
        question: 'Comment suivre mon colis ou ma lettre suivie ?',
        answer:
          'Dès l’expédition, tu reçois un e-mail avec ton numéro de suivi. Tu peux aussi suivre l’avancement à tout moment depuis la page « Suivre ma commande » en bas du site.',
      },
      {
        id: 'faq_liv_3',
        question: 'Livrez-vous à l’international ?',
        answer:
          'Oui ! Les frais et zones de livraison disponibles (France, Belgique, Suisse, Europe et international) s’affichent automatiquement dans ton panier selon le poids de ta commande.',
      },
    ],
  },
  {
    id: 'cat_mailclub',
    title: 'Le Mail Club',
    description: 'Fonctionnement de l’abonnement mensuel illustré.',
    items: [
      {
        id: 'faq_mc_1',
        question: 'Comment fonctionne le Mail Club Sticky & Kawaii ?',
        answer:
          'Chaque mois, tu reçois directement dans ta boîte aux lettres une enveloppe illustrée pleine de papeterie exclusive (stickers, cartes, surprises de l’atelier) autour d’un nouveau thème.',
      },
      {
        id: 'faq_mc_2',
        question: 'Jusqu’à quelle date puis-je m’abonner pour recevoir le thème du mois suivant ?',
        answer:
          'Les inscriptions pour le club du mois suivant restent ouvertes jusqu’au dernier jour du mois en cours (la date limite exacte est affichée dans le bandeau en haut du site).',
      },
      {
        id: 'faq_mc_3',
        question: 'L’abonnement est-il sans engagement ?',
        answer:
          'Oui, tu peux gérer ou suspendre ton abonnement facilement depuis ton espace client, en toute liberté.',
      },
    ],
  },
  {
    id: 'cat_cadeaux_retours',
    title: 'Cartes cadeaux & Retours',
    description: 'Offrir une carte cadeau ou exercer ton droit de rétractation.',
    items: [
      {
        id: 'faq_cr_1',
        question: 'Comment utiliser une carte cadeau Sticky & Kawaii ?',
        answer:
          'Il suffit de saisir le code unique indiqué sur la carte cadeau dans le champ « Code promo / Carte cadeau » au moment de valider ton panier. Elle est valable sur toute la boutique.',
      },
      {
        id: 'faq_cr_2',
        question: 'Mon colis est arrivé abîmé ou il manque un article, que faire ?',
        answer:
          'Écris-moi rapidement via la page « Me contacter » avec ton numéro de commande et une photo du colis ou des articles concernés : je trouverai toujours une solution rapide avec toi.',
      },
      {
        id: 'faq_cr_3',
        question: 'Comment demander un retour ou exercer mon droit de rétractation ?',
        answer:
          'Tu disposes d’un délai légal de 14 jours après réception pour demander un retour sur les articles non ouverts et en parfait état, directement via le lien « Droit de rétractation » en bas de page.',
      },
    ],
  },
];

export const DEFAULT_FAQ_SETTINGS: ShopFaqSettings = {
  enabled: false,
  showInMenu: false,
  menuLabel: 'FAQ',
  eyebrow: 'Foire aux questions',
  title: 'Questions fréquentes',
  subtitle:
    'Retrouve ici toutes les réponses sur la boutique, le Mail Club, les livraisons, les cartes cadeaux et nos créations illustrées.',
  categories: DEFAULT_FAQ_CATEGORIES,
};

function sanitizeCategories(rawCats: unknown): ShopFaqCategory[] {
  if (!Array.isArray(rawCats)) return [];
  const out: ShopFaqCategory[] = [];
  rawCats.forEach((c: any, cIdx: number) => {
    if (!c || typeof c !== 'object') return;
    const title = String(c.title || c.categorie || c.category || c.nom || '').trim();
    const rawItems = Array.isArray(c.items)
      ? c.items
      : Array.isArray(c.questions)
        ? c.questions
        : [];
    const items: ShopFaqItem[] = [];
    rawItems.forEach((it: any, iIdx: number) => {
      if (!it || typeof it !== 'object') return;
      const question = String(it.question || it.q || it.titre || '').trim();
      const answer = String(it.answer || it.reponse || it.réponse || it.a || it.texte || '').trim();
      if (!question || !answer) return;
      items.push({
        id: String(it.id || `faq_${cIdx + 1}_${iIdx + 1}`),
        question,
        answer,
      });
    });
    if (title || items.length > 0) {
      out.push({
        id: String(c.id || `cat_${cIdx + 1}`),
        title: title || `Catégorie ${cIdx + 1}`,
        description: c.description ? String(c.description).trim() : undefined,
        items,
      });
    }
  });
  return out;
}

export function resolveFaqSettings(settings?: ShopStoreSettings): ShopFaqSettings {
  let cached: Partial<ShopFaqSettings> | null = null;
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(FAQ_SETTINGS_STORAGE_KEY);
      if (raw) cached = JSON.parse(raw);
    } catch {
      // ignore storage errors
    }
  }

  const source = settings?.faqSettings || cached || null;
  if (!source) {
    return {
      ...DEFAULT_FAQ_SETTINGS,
      categories: DEFAULT_FAQ_CATEGORIES.map((c) => ({
        ...c,
        items: c.items.map((it) => ({ ...it })),
      })),
    };
  }

  const categories = Array.isArray(source.categories)
    ? sanitizeCategories(source.categories)
    : DEFAULT_FAQ_CATEGORIES;

  return {
    enabled: Boolean(source.enabled),
    showInMenu: Boolean(source.showInMenu),
    menuLabel: (source.menuLabel || DEFAULT_FAQ_SETTINGS.menuLabel || 'FAQ').trim(),
    eyebrow: (source.eyebrow || DEFAULT_FAQ_SETTINGS.eyebrow || 'Foire aux questions').trim(),
    title: (source.title || DEFAULT_FAQ_SETTINGS.title || 'Questions fréquentes').trim(),
    subtitle: (source.subtitle || DEFAULT_FAQ_SETTINGS.subtitle || '').trim(),
    categories,
    updatedAt: source.updatedAt,
  };
}

export function broadcastFaqSettingsUpdate(next: ShopFaqSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(FAQ_SETTINGS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('sk-faq-settings-updated', { detail: next }));
  } catch {
    // ignore storage errors
  }
}

export function buildFaqExportPayload(faq: ShopFaqSettings) {
  const categories = faq.categories.length > 0 ? faq.categories : DEFAULT_FAQ_CATEGORIES;
  return {
    _commentaire:
      'Modèle JSON FAQ Sticky & Kawaii. Modifie les textes puis importe ce fichier dans Configuration > FAQ.',
    eyebrow: faq.eyebrow || DEFAULT_FAQ_SETTINGS.eyebrow,
    title: faq.title || DEFAULT_FAQ_SETTINGS.title,
    subtitle: faq.subtitle || DEFAULT_FAQ_SETTINGS.subtitle,
    menuLabel: faq.menuLabel || 'FAQ',
    categories: categories.map((cat) => ({
      title: cat.title,
      ...(cat.description ? { description: cat.description } : {}),
      items: cat.items.map((item) => ({
        question: item.question,
        answer: item.answer,
      })),
    })),
  };
}

export function parseFaqImportJson(
  rawText: string,
  current: ShopFaqSettings
):
  | { ok: true; faq: ShopFaqSettings; categoryCount: number; itemCount: number }
  | { ok: false; error: string } {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Le fichier ou texte JSON est vide.' };
  }

  let parsed: any;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err: any) {
    return {
      ok: false,
      error: `JSON invalide : ${err?.message || 'vérifie les virgules et guillemets.'}`,
    };
  }

  let categories: ShopFaqCategory[] = [];
  let eyebrow = current.eyebrow || DEFAULT_FAQ_SETTINGS.eyebrow;
  let title = current.title || DEFAULT_FAQ_SETTINGS.title;
  let subtitle = current.subtitle || DEFAULT_FAQ_SETTINGS.subtitle;
  let menuLabel = current.menuLabel || 'FAQ';

  if (Array.isArray(parsed)) {
    const looksLikeCategories = parsed.some(
      (entry) => entry && typeof entry === 'object' && (Array.isArray(entry.items) || Array.isArray(entry.questions))
    );
    if (looksLikeCategories) {
      categories = sanitizeCategories(parsed);
    } else {
      // Flat array of { question, answer, category? }
      const grouped = new Map<string, ShopFaqItem[]>();
      parsed.forEach((entry: any, idx: number) => {
        if (!entry || typeof entry !== 'object') return;
        const question = String(entry.question || entry.q || '').trim();
        const answer = String(entry.answer || entry.reponse || entry.réponse || entry.a || '').trim();
        if (!question || !answer) return;
        const catName = String(entry.category || entry.categorie || entry.catégorie || 'Questions générales').trim();
        const list = grouped.get(catName) || [];
        list.push({ id: `faq_imp_${idx + 1}`, question, answer });
        grouped.set(catName, list);
      });
      let cIdx = 0;
      grouped.forEach((items, catTitle) => {
        cIdx += 1;
        categories.push({
          id: `cat_imp_${cIdx}`,
          title: catTitle,
          items,
        });
      });
    }
  } else if (parsed && typeof parsed === 'object') {
    if (typeof parsed.eyebrow === 'string' && parsed.eyebrow.trim()) eyebrow = parsed.eyebrow.trim();
    if (typeof parsed.title === 'string' && parsed.title.trim()) title = parsed.title.trim();
    if (typeof parsed.subtitle === 'string' && parsed.subtitle.trim()) subtitle = parsed.subtitle.trim();
    if (typeof parsed.menuLabel === 'string' && parsed.menuLabel.trim()) menuLabel = parsed.menuLabel.trim();

    if (Array.isArray(parsed.categories)) {
      categories = sanitizeCategories(parsed.categories);
    } else if (Array.isArray(parsed.faq)) {
      const subRes = parseFaqImportJson(JSON.stringify(parsed.faq), current);
      if (subRes.ok) {
        categories = subRes.faq.categories;
      }
    } else if (Array.isArray(parsed.items) || Array.isArray(parsed.questions)) {
      const subRes = parseFaqImportJson(JSON.stringify(parsed.items || parsed.questions), current);
      if (subRes.ok) {
        categories = subRes.faq.categories;
      }
    }
  } else {
    return {
      ok: false,
      error: 'Format JSON non reconnu. Utilise le modèle exporté (objet avec "categories").',
    };
  }

  const itemCount = categories.reduce((sum, c) => sum + c.items.length, 0);
  if (categories.length === 0 || itemCount === 0) {
    return {
      ok: false,
      error:
        'Aucune question/réponse valide trouvée. Chaque entrée doit contenir "question" et "answer" (ou "reponse").',
    };
  }

  return {
    ok: true,
    faq: {
      ...current,
      eyebrow,
      title,
      subtitle,
      menuLabel,
      categories,
      updatedAt: Date.now(),
    },
    categoryCount: categories.length,
    itemCount,
  };
}
