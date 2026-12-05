import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  X,
  FileText,
  Download,
  Copy,
  Check,
  Plus,
  Trash2,
  Edit3,
  RotateCcw,
  FileDown,
  FileCode2,
  CheckSquare,
  Square,
  Sparkles,
  Calendar,
} from 'lucide-react';

export interface ChangelogEntry {
  id: string;
  section: string;
  title: string;
  description: string;
  dateLabel: string;
  included: boolean;
  isCustom?: boolean;
}

const STORAGE_KEY_ENTRIES = 'sticky_admin_changelog_entries_v1';
const STORAGE_KEY_META = 'sticky_admin_changelog_meta_v1';

interface ChangelogMeta {
  docTitle: string;
  periodLabel: string;
  authorNote: string;
}

const DEFAULT_META: ChangelogMeta = {
  docTitle: 'Journal des changements — Depuis le Bureau de Poste jusqu’à aujourd’hui',
  periodLabel: 'Du Bureau de Poste Virtuel (#poste) au 5 décembre 2026',
  authorNote:
    'Récapitulatif complet des évolutions, corrections et nouvelles fonctionnalités déployées sur le Studio Sticky & Kawaii.',
};

const DEFAULT_ENTRIES: ChangelogEntry[] = [
  {
    id: 'poste-base',
    section: '1. Bureau de Poste Virtuel (#poste)',
    title: 'Portail Mail Club & Interactions postales',
    description:
      'Création du portail dédié (#poste / #p=CODE) avec 4 types d’interactions : coffre à code, enveloppe cachetée à la cire, lettre à mot secret et tampon postal du mois, avec pages résultats personnalisables et codes alternatifs.',
    dateLabel: 'Base Bureau de Poste',
    included: true,
  },
  {
    id: 'poste-reward-files',
    section: '1. Bureau de Poste Virtuel (#poste)',
    title: 'Stockage Firestore des fichiers récompenses & Aperçu PDF/Audio',
    description:
      'Sauvegarde fiable des fichiers (PDF, images, ZIP, audio) découpés en base64 dans Firestore (collection post_reward_files) et visionneuse intégrée (RewardPreviewModal) avec zoom PDF.js et lecture vocale.',
    dateLabel: 'Post-Bureau de Poste',
    included: true,
  },
  {
    id: 'avent-portal',
    section: '2. Calendrier de l’Avent (#avent)',
    title: 'Création complète du Calendrier de l’Avent 24 cases',
    description:
      'Portail dédié (#avent et #avent/1..24) avec 24 cases personnalisables, 5 thèmes visuels (rose, crimson, forest, gold, navy), ordre fixe ou mélangé, carillon festif, confettis, bandeau configurable et modes de déverrouillage (strict, jours passés, prévisualisation).',
    dateLabel: 'Nouveau module',
    included: true,
  },
  {
    id: 'avent-logs-access',
    section: '2. Calendrier de l’Avent (#avent)',
    title: 'Contrôle d’accès Abonnés, Brouillons & Statistiques d’ouverture',
    description:
      'Gestion par case de l’accès Public ou Réservé abonnés, mode brouillon, suivi des ouvertures en base (advent_logs) et tableau de statistiques Admin.',
    dateLabel: 'Nouveau module',
    included: true,
  },
  {
    id: 'avent-9-surprises',
    section: '3. Surprises & Éditeurs du Calendrier de l’Avent',
    title: '9 types de surprises interactives & éditeurs dédiés',
    description:
      'Ajout des surprises : Classique, Code Promo (copie rapide), Roue de la Fortune intégrée par case, Article d’atelier riche, Recette de cuisine, Quiz QCM avec paliers, Test de personnalité à profils, Jeu d’émojis (tolérant aux fautes/accents) et Cadeau Commande Boutique + lien vers un jeu du Studio.',
    dateLabel: 'Enrichissement Avent',
    included: true,
  },
  {
    id: 'avent-recipe-pdf',
    section: '3. Surprises & Éditeurs du Calendrier de l’Avent',
    title: 'Export PDF illustré A4 des recettes de l’Avent',
    description:
      'Génération et téléchargement d’une fiche recette A4 mise en page (ingrédients, étapes, temps, portions, astuce et visuel) directement depuis la case recette (recipePdfExport).',
    dateLabel: 'Enrichissement Avent',
    included: true,
  },
  {
    id: 'avent-wheel-config',
    section: '3. Surprises & Éditeurs du Calendrier de l’Avent',
    title: 'Roue de la Fortune par case & modes de participation',
    description:
      'Configuration avancée par case (segments, probabilités, mode mystère, limite de gagnants, participation anonyme ou e-mail avant/après, envoi par e-mail et réinitialisation de test Admin).',
    dateLabel: 'Enrichissement Avent',
    included: true,
  },
  {
    id: 'avent-json-import',
    section: '4. Import / Export JSON du Calendrier',
    title: 'Importation / Exportation JSON & modèle complet 24 jours',
    description:
      'Modale d’import/export JSON permettant de télécharger un modèle pré-rempli ou un exemple complet des 24 jours, de coller/importer un fichier JSON et de normaliser automatiquement les champs.',
    dateLabel: 'Productivité Admin',
    included: true,
  },
  {
    id: 'avent-visitor-fix',
    section: '5. Fiabilisation Visiteurs & Contenus par défaut',
    title: 'Affichage complet des surprises pour les visiteurs non-admin',
    description:
      'Remplissage complet des 24 cases par défaut (defaultAdventDays) et ajout de contenus structurés de secours (AdventSurpriseRenderer) pour que recettes, quiz, tests, émojis, articles et cadeaux s’affichent même sans session Admin.',
    dateLabel: 'Correctif critique',
    included: true,
  },
  {
    id: 'nav-domain-bridge',
    section: '6. Navigation, En-tête & Liens Domaine',
    title: 'Navigation unifiée (#avent / #poste) & script pont stickyandkawaii.eu',
    description:
      'Bascule directe entre Studio Jeux, Calendrier de l’Avent et Bureau de Poste dans le menu (desktop/mobile), prise en charge des routes hash et pathname (/avent, /poste), synchronisation postMessage et script pont copiable dans le générateur de liens.',
    dateLabel: 'Navigation & Domaine',
    included: true,
  },
  {
    id: 'firebase-rules-auth',
    section: '7. Firestore, Règles de sécurité & Auth Google',
    title: 'Règles Firestore étendues & finalisation Firebase Auth',
    description:
      'Ajout des règles de sécurité et schémas pour post_reward_files, advent_days, advent_settings, advent_logs et wheel_spins ; finalisation Firebase du projet et message clair affichant le domaine exact en cas d’erreur auth/unauthorized-domain.',
    dateLabel: 'Sécurité & Auth',
    included: true,
  },
];

interface AdminChangelogModalProps {
  onClose: () => void;
}

export const AdminChangelogModal: React.FC<AdminChangelogModalProps> = ({ onClose }) => {
  const [entries, setEntries] = useState<ChangelogEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ENTRIES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_ENTRIES;
  });

  const [meta, setMeta] = useState<ChangelogMeta>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_META);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return {
            docTitle: parsed.docTitle || DEFAULT_META.docTitle,
            periodLabel: parsed.periodLabel || DEFAULT_META.periodLabel,
            authorNote: parsed.authorNote ?? DEFAULT_META.authorNote,
          };
        }
      }
    } catch {}
    return DEFAULT_META;
  });

  const [newSection, setNewSection] = useState('8. Ajouts & Notes personnalisées');
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newDateLabel, setNewDateLabel] = useState(
    new Date().toLocaleDateString('fr-FR')
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editSection, setEditSection] = useState('');
  const [editDateLabel, setEditDateLabel] = useState('');

  const [copied, setCopied] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ENTRIES, JSON.stringify(entries));
    } catch {}
  }, [entries]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_META, JSON.stringify(meta));
    } catch {}
  }, [meta]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const includedEntries = useMemo(
    () => entries.filter((e) => e.included),
    [entries]
  );

  const groupedIncluded = useMemo(() => {
    const map = new Map<string, ChangelogEntry[]>();
    includedEntries.forEach((item) => {
      const sec = item.section.trim() || 'Autres changements';
      if (!map.has(sec)) map.set(sec, []);
      map.get(sec)!.push(item);
    });
    return Array.from(map.entries());
  }, [includedEntries]);

  const handleToggleInclude = (id: string) => {
    setEntries((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, included: !item.included } : item
      )
    );
  };

  const handleSelectAll = (value: boolean) => {
    setEntries((prev) => prev.map((item) => ({ ...item, included: value })));
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const entry: ChangelogEntry = {
      id: `custom-${Date.now()}`,
      section: newSection.trim() || '8. Ajouts & Notes personnalisées',
      title: newTitle.trim(),
      description: newDescription.trim(),
      dateLabel: newDateLabel.trim() || new Date().toLocaleDateString('fr-FR'),
      included: true,
      isCustom: true,
    };
    setEntries((prev) => [...prev, entry]);
    setNewTitle('');
    setNewDescription('');
  };

  const startEdit = (entry: ChangelogEntry) => {
    setEditingId(entry.id);
    setEditTitle(entry.title);
    setEditDescription(entry.description);
    setEditSection(entry.section);
    setEditDateLabel(entry.dateLabel);
  };

  const saveEdit = () => {
    if (!editingId || !editTitle.trim()) return;
    setEntries((prev) =>
      prev.map((item) =>
        item.id === editingId
          ? {
              ...item,
              title: editTitle.trim(),
              description: editDescription.trim(),
              section: editSection.trim() || item.section,
              dateLabel: editDateLabel.trim() || item.dateLabel,
            }
          : item
      )
    );
    setEditingId(null);
  };

  const handleDeleteEntry = (id: string) => {
    setEntries((prev) => prev.filter((item) => item.id !== id));
  };

  const handleResetDefaults = () => {
    if (
      window.confirm(
        'Réinitialiser la liste avec les changements d’origine ? Vos ajouts personnalisés seront effacés.'
      )
    ) {
      setEntries(DEFAULT_ENTRIES);
      setMeta(DEFAULT_META);
      setEditingId(null);
    }
  };

  const buildMarkdownText = (): string => {
    const lines: string[] = [];
    lines.push(`# ${meta.docTitle}`);
    lines.push('');
    lines.push(`**Période :** ${meta.periodLabel}`);
    lines.push(
      `**Exporté le :** ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
    );
    if (meta.authorNote.trim()) {
      lines.push('');
      lines.push(`> ${meta.authorNote.trim()}`);
    }
    lines.push('');
    lines.push(`---`);
    lines.push('');

    groupedIncluded.forEach(([sectionName, items]) => {
      lines.push(`## ${sectionName}`);
      lines.push('');
      items.forEach((item) => {
        const badge = item.dateLabel ? ` *(${item.dateLabel})*` : '';
        lines.push(`- **${item.title}**${badge}`);
        if (item.description.trim()) {
          lines.push(`  ${item.description.trim()}`);
        }
      });
      lines.push('');
    });

    return lines.join('\n');
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(buildMarkdownText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  const handleDownloadMarkdown = () => {
    const md = buildMarkdownText();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `changements-sticky-kawaii-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadWordHtml = () => {
    const escapeHtml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const sectionsHtml = groupedIncluded
      .map(([sec, items]) => {
        const itemsHtml = items
          .map(
            (item) => `
          <li style="margin-bottom:10px;">
            <strong style="color:#4C2882;">${escapeHtml(item.title)}</strong>
            ${
              item.dateLabel
                ? ` <span style="color:#BE123C;font-size:12px;">(${escapeHtml(item.dateLabel)})</span>`
                : ''
            }
            ${
              item.description.trim()
                ? `<div style="color:#334155;font-size:13px;margin-top:3px;">${escapeHtml(item.description)}</div>`
                : ''
            }
          </li>`
          )
          .join('');
        return `
        <h2 style="color:#BE123C;border-bottom:1px solid #FECDD3;padding-bottom:4px;margin-top:22px;font-size:16px;">
          ${escapeHtml(sec)}
        </h2>
        <ul style="padding-left:20px;margin-top:8px;">${itemsHtml}</ul>`;
      })
      .join('');

    const htmlDoc = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(meta.docTitle)}</title>
</head>
<body style="font-family:Arial,Helvetica,sans-serif;max-width:820px;margin:32px auto;color:#1E293B;line-height:1.5;">
  <h1 style="color:#4C2882;margin-bottom:6px;font-size:22px;">${escapeHtml(meta.docTitle)}</h1>
  <p style="color:#64748B;font-size:13px;margin:0 0 8px 0;">
    <strong>Période :</strong> ${escapeHtml(meta.periodLabel)} &nbsp;|&nbsp;
    <strong>Exporté le :</strong> ${new Date().toLocaleDateString('fr-FR')}
  </p>
  ${
    meta.authorNote.trim()
      ? `<p style="background:#FFF0F3;border-left:4px solid #FF758F;padding:10px 14px;font-size:13px;color:#4A2E35;">${escapeHtml(meta.authorNote)}</p>`
      : ''
  }
  ${sectionsHtml}
</body>
</html>`;

    const blob = new Blob([htmlDoc], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `changements-sticky-kawaii-${new Date().toISOString().slice(0, 10)}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = () => {
    setIsExportingPdf(true);
    try {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 16;
      const contentWidth = pageWidth - margin * 2;
      let y = 18;

      const ensureSpace = (needed: number) => {
        if (y + needed > pageHeight - 16) {
          pdf.addPage();
          y = 18;
        }
      };

      // Title
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(16);
      pdf.setTextColor(76, 40, 130);
      const titleLines = pdf.splitTextToSize(meta.docTitle, contentWidth);
      pdf.text(titleLines, margin, y);
      y += titleLines.length * 7 + 2;

      // Meta
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text(
        `Période : ${meta.periodLabel}  •  Exporté le ${new Date().toLocaleDateString('fr-FR')}`,
        margin,
        y
      );
      y += 6;

      if (meta.authorNote.trim()) {
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(10);
        pdf.setTextColor(74, 46, 53);
        const noteLines = pdf.splitTextToSize(meta.authorNote.trim(), contentWidth);
        ensureSpace(noteLines.length * 5 + 4);
        pdf.text(noteLines, margin, y);
        y += noteLines.length * 5 + 4;
      }

      pdf.setDrawColor(254, 205, 211);
      pdf.line(margin, y, pageWidth - margin, y);
      y += 7;

      groupedIncluded.forEach(([sectionName, items]) => {
        ensureSpace(16);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(12);
        pdf.setTextColor(190, 18, 60);
        const secLines = pdf.splitTextToSize(sectionName, contentWidth);
        pdf.text(secLines, margin, y);
        y += secLines.length * 5.5 + 2;

        items.forEach((item) => {
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(10);
          pdf.setTextColor(30, 41, 59);
          const headingText = item.dateLabel
            ? `• ${item.title} (${item.dateLabel})`
            : `• ${item.title}`;
          const headLines = pdf.splitTextToSize(headingText, contentWidth - 4);
          const descLines = item.description.trim()
            ? pdf.splitTextToSize(item.description.trim(), contentWidth - 8)
            : [];
          ensureSpace(headLines.length * 4.8 + descLines.length * 4.5 + 4);

          pdf.text(headLines, margin + 2, y);
          y += headLines.length * 4.8 + 1;

          if (descLines.length > 0) {
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(9.2);
            pdf.setTextColor(71, 85, 105);
            pdf.text(descLines, margin + 6, y);
            y += descLines.length * 4.4 + 2.5;
          } else {
            y += 2;
          }
        });

        y += 3;
      });

      pdf.save(
        `changements-sticky-kawaii-${new Date().toISOString().slice(0, 10)}.pdf`
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-changelog-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#FFF9FB] border-2 border-[#FECDD3] rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="bg-white border-b border-[#FFE3E8] px-5 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FF758F] to-[#7C3AED] text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="admin-changelog-title"
                className="font-black text-slate-800 text-base sm:text-lg truncate"
              >
                Document des Changements & Export
              </h2>
              <p className="text-xs text-slate-500 font-medium truncate">
                Tous les changements depuis le Bureau de Poste jusqu’à aujourd’hui ({includedEntries.length}/{entries.length} inclus)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Export Action Bar */}
        <div className="bg-[#F5EEFE]/80 border-b border-purple-200/70 px-5 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf || includedEntries.length === 0}
              className="px-3.5 py-2 rounded-xl text-xs font-black bg-[#E11D48] hover:bg-[#BE123C] text-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <FileDown className="w-4 h-4" />
              <span>{isExportingPdf ? 'Génération PDF...' : 'Exporter PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadWordHtml}
              disabled={includedEntries.length === 0}
              className="px-3.5 py-2 rounded-xl text-xs font-black bg-purple-600 hover:bg-purple-700 text-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>Exporter Word (.doc)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              disabled={includedEntries.length === 0}
              className="px-3.5 py-2 rounded-xl text-xs font-black bg-white hover:bg-purple-50 text-purple-800 border border-purple-200 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <FileCode2 className="w-4 h-4 text-purple-600" />
              <span>Exporter Markdown (.md)</span>
            </button>

            <button
              type="button"
              onClick={handleCopyMarkdown}
              disabled={includedEntries.length === 0}
              className="px-3.5 py-2 rounded-xl text-xs font-black bg-white hover:bg-rose-50 text-slate-700 border border-stone-200 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {copied ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Copy className="w-4 h-4 text-slate-500" />
              )}
              <span>{copied ? 'Copié !' : 'Copier le texte'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => handleSelectAll(true)}
              className="text-purple-700 hover:underline cursor-pointer"
            >
              Tout cocher
            </button>
            <span className="text-stone-300">•</span>
            <button
              type="button"
              onClick={() => handleSelectAll(false)}
              className="text-slate-500 hover:underline cursor-pointer"
            >
              Tout décocher
            </button>
            <span className="text-stone-300">•</span>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="text-amber-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Réinitialiser</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Document Header Settings */}
          <div className="bg-white rounded-2xl border border-[#FFE3E8] p-4 shadow-2xs space-y-3">
            <div className="flex items-center gap-2 text-xs font-black text-[#E11D48] uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>En-tête du document exporté</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Titre du document
                </label>
                <input
                  type="text"
                  value={meta.docTitle}
                  onChange={(e) => setMeta({ ...meta, docTitle: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-bold text-slate-800 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-purple-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Période indiquée
                </label>
                <input
                  type="text"
                  value={meta.periodLabel}
                  onChange={(e) => setMeta({ ...meta, periodLabel: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-bold text-slate-800 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-purple-400"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Introduction / Note globale
              </label>
              <textarea
                rows={2}
                value={meta.authorNote}
                onChange={(e) => setMeta({ ...meta, authorNote: e.target.value })}
                className="w-full px-3 py-2 text-xs font-medium text-slate-700 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-purple-400"
              />
            </div>
          </div>

          {/* Add Custom Change Form */}
          <form
            onSubmit={handleAddEntry}
            className="bg-gradient-to-r from-purple-50/70 to-pink-50/70 rounded-2xl border border-purple-200 p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-black text-purple-900 uppercase tracking-wider">
              <Plus className="w-4 h-4 text-purple-600" />
              <span>Indiquer un changement ou une note personnelle</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                placeholder="Catégorie (ex: 8. Boutique / Design)"
                value={newSection}
                onChange={(e) => setNewSection(e.target.value)}
                className="px-3 py-2 text-xs font-semibold bg-white border border-purple-200 rounded-xl focus:outline-none focus:border-purple-500"
              />
              <input
                type="text"
                required
                placeholder="Titre du changement *"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="px-3 py-2 text-xs font-bold bg-white border border-purple-200 rounded-xl focus:outline-none focus:border-purple-500"
              />
              <input
                type="text"
                placeholder="Date ou repère"
                value={newDateLabel}
                onChange={(e) => setNewDateLabel(e.target.value)}
                className="px-3 py-2 text-xs font-semibold bg-white border border-purple-200 rounded-xl focus:outline-none focus:border-purple-500"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <textarea
                rows={2}
                placeholder="Détails du changement effectué (facultatif)..."
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                className="flex-1 px-3 py-2 text-xs font-medium bg-white border border-purple-200 rounded-xl focus:outline-none focus:border-purple-500"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-black shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter au document</span>
              </button>
            </div>
          </form>

          {/* Entries List */}
          <div className="space-y-2.5">
            {entries.map((entry) => {
              const isEditing = editingId === entry.id;
              return (
                <div
                  key={entry.id}
                  className={`rounded-2xl border p-3.5 transition-all ${
                    entry.included
                      ? 'bg-white border-[#FFE3E8] shadow-2xs'
                      : 'bg-stone-50/70 border-stone-200 opacity-65'
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={editSection}
                          onChange={(e) => setEditSection(e.target.value)}
                          className="px-2.5 py-1.5 text-xs font-semibold bg-stone-50 border border-stone-300 rounded-lg"
                          placeholder="Section"
                        />
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="px-2.5 py-1.5 text-xs font-bold bg-stone-50 border border-stone-300 rounded-lg"
                          placeholder="Titre"
                        />
                        <input
                          type="text"
                          value={editDateLabel}
                          onChange={(e) => setEditDateLabel(e.target.value)}
                          className="px-2.5 py-1.5 text-xs font-semibold bg-stone-50 border border-stone-300 rounded-lg"
                          placeholder="Repère / Date"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-stone-50 border border-stone-300 rounded-lg"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1 text-xs font-bold text-slate-600 hover:bg-stone-100 rounded-lg cursor-pointer"
                        >
                          Annuler
                        </button>
                        <button
                          type="button"
                          onClick={saveEdit}
                          className="px-3 py-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer"
                        >
                          Enregistrer
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => handleToggleInclude(entry.id)}
                        className="mt-0.5 text-purple-600 hover:text-purple-800 cursor-pointer shrink-0"
                        title={
                          entry.included
                            ? 'Inclus dans l’export (cliquer pour exclure)'
                            : 'Exclu de l’export (cliquer pour inclure)'
                        }
                      >
                        {entry.included ? (
                          <CheckSquare className="w-5 h-5" />
                        ) : (
                          <Square className="w-5 h-5 text-slate-400" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
                            {entry.section}
                          </span>
                          {entry.dateLabel && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-[#BE123C] border border-rose-200 inline-flex items-center gap-1">
                              <Calendar className="w-2.5 h-2.5" />
                              {entry.dateLabel}
                            </span>
                          )}
                          {entry.isCustom && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                              Ajout perso
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-extrabold text-slate-800">
                          {entry.title}
                        </h3>
                        {entry.description && (
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            {entry.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(entry)}
                          className="p-1.5 text-slate-400 hover:text-purple-700 hover:bg-purple-50 rounded-lg transition-colors cursor-pointer"
                          title="Modifier cet élément"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Supprimer cet élément"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
