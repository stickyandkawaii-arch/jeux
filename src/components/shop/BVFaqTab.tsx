import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clipboard,
  Code2,
  Download,
  ExternalLink,
  HelpCircle,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { ShopFaqCategory, ShopFaqSettings, ShopStoreSettings } from '../../types';
import {
  DEFAULT_FAQ_CATEGORIES,
  DEFAULT_FAQ_SETTINGS,
  broadcastFaqSettingsUpdate,
  buildFaqExportPayload,
  parseFaqImportJson,
  resolveFaqSettings,
} from '../../data/defaultFaqContent';
import { navigateToPath } from '../../utils/appRouter';

export interface BVFaqTabProps {
  settings: ShopStoreSettings;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  showToast: (msg: string) => void;
}

export const BVFaqTab: React.FC<BVFaqTabProps> = ({ settings, onSaveSettings, showToast }) => {
  const [draft, setDraft] = useState<ShopFaqSettings>(() => resolveFaqSettings(settings));
  const [saving, setSaving] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pastedJson, setPastedJson] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(resolveFaqSettings(settings));
  }, [settings?.faqSettings]);

  const totalQuestions = useMemo(
    () => draft.categories.reduce((sum, c) => sum + c.items.length, 0),
    [draft.categories]
  );

  const persistFaq = async (nextFaq: ShopFaqSettings, toastMessage: string) => {
    setSaving(true);
    try {
      const cleaned: ShopFaqSettings = {
        ...nextFaq,
        menuLabel: (nextFaq.menuLabel || 'FAQ').trim() || 'FAQ',
        eyebrow: (nextFaq.eyebrow || DEFAULT_FAQ_SETTINGS.eyebrow || 'Foire aux questions').trim(),
        title: (nextFaq.title || DEFAULT_FAQ_SETTINGS.title || 'Questions fréquentes').trim(),
        subtitle: (nextFaq.subtitle || '').trim(),
        updatedAt: Date.now(),
      };
      setDraft(cleaned);
      broadcastFaqSettingsUpdate(cleaned);
      await onSaveSettings({
        ...settings,
        faqSettings: cleaned,
        updatedAt: Date.now(),
      });
      showToast(toastMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async () => {
    const nextEnabled = !draft.enabled;
    const nextFaq: ShopFaqSettings = {
      ...draft,
      enabled: nextEnabled,
      showInMenu: nextEnabled ? draft.showInMenu : false,
    };
    await persistFaq(
      nextFaq,
      nextEnabled ? 'Page FAQ activée !' : 'Page FAQ désactivée (masquée du menu).'
    );
  };

  const handleToggleShowInMenu = async () => {
    const nextShow = !draft.showInMenu;
    const nextFaq: ShopFaqSettings = {
      ...draft,
      enabled: nextShow ? true : draft.enabled,
      showInMenu: nextShow,
    };
    await persistFaq(
      nextFaq,
      nextShow
        ? `Lien « ${nextFaq.menuLabel || 'FAQ'} » ajouté au menu après « Blog » !`
        : 'Lien FAQ retiré du menu principal.'
    );
  };

  const handleExportTemplateJson = () => {
    const payload = buildFaqExportPayload(draft);
    const jsonString = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sticky-kawaii-faq-modele.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Modèle JSON FAQ téléchargé !');
  };

  const handleCopyJson = async () => {
    try {
      const payload = buildFaqExportPayload(draft);
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      showToast('Modèle JSON copié dans le presse-papiers.');
    } catch {
      showToast('Impossible de copier automatiquement — utilise le bouton Exporter.');
    }
  };

  const applyImportedJson = async (rawText: string) => {
    setImportError(null);
    setImportSuccess(null);
    const result = parseFaqImportJson(rawText, draft);
    if (result.ok === false) {
      setImportError(result.error);
      return;
    }
    await persistFaq(
      result.faq,
      `FAQ importée : ${result.categoryCount} catégories et ${result.itemCount} questions enregistrées.`
    );
    setImportSuccess(
      `Import réussi : ${result.categoryCount} catégories et ${result.itemCount} questions chargées et enregistrées.`
    );
    setShowPasteBox(false);
    setPastedJson('');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await applyImportedJson(text);
    } catch {
      setImportError('Impossible de lire ce fichier JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const handleResetDefault = async () => {
    const resetFaq: ShopFaqSettings = {
      ...draft,
      eyebrow: DEFAULT_FAQ_SETTINGS.eyebrow,
      title: DEFAULT_FAQ_SETTINGS.title,
      subtitle: DEFAULT_FAQ_SETTINGS.subtitle,
      categories: DEFAULT_FAQ_CATEGORIES.map((c) => ({
        ...c,
        items: c.items.map((it) => ({ ...it })),
      })),
    };
    await persistFaq(resetFaq, 'Modèle FAQ par défaut restauré.');
  };

  const updateCategory = (catId: string, updater: (cat: ShopFaqCategory) => ShopFaqCategory) => {
    setDraft((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === catId ? updater(c) : c)),
    }));
  };

  const addCategory = () => {
    const id = `cat_${Date.now()}`;
    setDraft((prev) => ({
      ...prev,
      categories: [
        ...prev.categories,
        {
          id,
          title: 'Nouvelle catégorie',
          description: '',
          items: [
            {
              id: `faq_${Date.now()}`,
              question: 'Nouvelle question ?',
              answer: 'Ta réponse ici.',
            },
          ],
        },
      ],
    }));
  };

  const deleteCategory = (catId: string) => {
    setDraft((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== catId),
    }));
  };

  const openFaqPreview = () => {
    if (typeof (window as any).__onOpenFaq === 'function') {
      (window as any).__onOpenFaq();
    } else {
      navigateToPath('/faq');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. ACTIVATION & MENU INTEGRATION */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-editorial text-xl font-bold text-[#21463A] flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#B82E3D]" />
              <span>Page FAQ — Activation &amp; Menu</span>
            </h2>
            <p className="text-xs text-[#5C534A]">
              Prépare ta FAQ à ton rythme via JSON, puis active-la et affiche-la en un clic dans le
              menu principal juste après « Blog ».
            </p>
          </div>

          <button
            type="button"
            onClick={openFaqPreview}
            className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E0D4C1] text-xs font-bold text-[#21463A] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#B82E3D]" />
            <span>Voir la page FAQ</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Toggle 1: Enable FAQ Page */}
          <div className="rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2]/65 p-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[#1E1B18]">Activer la page FAQ</p>
              <p className="text-xs text-[#5C534A]">
                {draft.enabled
                  ? 'La page /faq est publique et accessible aux visiteurs.'
                  : 'Désactivée : seul l’admin peut la prévisualiser.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.enabled}
              disabled={saving}
              onClick={handleToggleEnabled}
              className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
                draft.enabled ? 'bg-[#21463A]' : 'bg-[#D6CFC3]'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  draft.enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Toggle 2: Show in Navigation Menu after Blog */}
          <div className="rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2]/65 p-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[#1E1B18]">
                Afficher dans le menu après « Blog »
              </p>
              <p className="text-xs text-[#5C534A]">
                {draft.enabled && draft.showInMenu
                  ? `Visible dans le menu : BLOG · ${(draft.menuLabel || 'FAQ').toUpperCase()} · ME CONTACTER`
                  : 'Masquée du menu principal (active en 1 clic quand tu es prête).'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(draft.enabled && draft.showInMenu)}
              disabled={saving}
              onClick={handleToggleShowInMenu}
              className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
                draft.enabled && draft.showInMenu ? 'bg-[#B82E3D]' : 'bg-[#D6CFC3]'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  draft.enabled && draft.showInMenu ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* 2. JSON EXPORT & IMPORT */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="font-editorial text-lg font-bold text-[#21463A] flex items-center gap-2">
              <Code2 className="w-5 h-5 text-[#C99A3B]" />
              <span>Export / Import JSON de la FAQ</span>
            </h3>
            <p className="text-xs text-[#5C534A]">
              Exporte le fichier modèle JSON pour voir la structure exacte, modifie tes catégories
              et questions/réponses, puis importe-le ici. Actuellement :{' '}
              <strong>{draft.categories.length} catégories</strong> ·{' '}
              <strong>{totalQuestions} questions</strong>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportTemplateJson}
            className="px-4 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-2xs"
          >
            <Download className="w-4 h-4 text-[#FBE192]" />
            <span>Exporter le modèle JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={saving}
            className="px-4 py-2.5 rounded-xl bg-[#B82E3D] hover:bg-[#992230] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-2xs"
          >
            <Upload className="w-4 h-4 text-[#FBE192]" />
            <span>Importer un fichier JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => {
              setShowPasteBox((v) => !v);
              setImportError(null);
            }}
            className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E0D4C1] text-[#1E1B18] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Code2 className="w-4 h-4 text-[#21463A]" />
            <span>{showPasteBox ? 'Fermer la zone JSON' : 'Coller du JSON'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyJson}
            className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#E0D4C1] text-[#5C534A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Clipboard className="w-3.5 h-3.5" />
            <span>Copier le modèle</span>
          </button>

          <button
            type="button"
            onClick={handleResetDefault}
            disabled={saving}
            className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-rose-50 border border-[#E0D4C1] text-[#5C534A] hover:text-[#B82E3D] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ml-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Modèle par défaut</span>
          </button>
        </div>

        {importError && (
          <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-[#B82E3D]">
            {importError}
          </div>
        )}

        {importSuccess && (
          <div className="px-4 py-3 rounded-xl bg-[#EEF6F3] border border-[#BBD6CB] text-xs font-semibold text-[#21463A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{importSuccess}</span>
          </div>
        )}

        {showPasteBox && (
          <div className="space-y-2.5 pt-2 border-t border-[#EFE8DC]">
            <label className="block text-xs font-semibold text-[#21463A]">
              Colle ton JSON FAQ ci-dessous (format du modèle exporté) :
            </label>
            <textarea
              rows={8}
              value={pastedJson}
              onChange={(e) => setPastedJson(e.target.value)}
              placeholder='{"title":"Questions fréquentes","categories":[{"title":"Commandes","items":[{"question":"...","answer":"..."}]}]}'
              className="w-full p-3 rounded-xl border border-[#DDD4C6] bg-[#FAF9F6] font-mono text-xs text-[#1E1B18] focus:bg-white focus:border-[#21463A] focus:outline-none select-text"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPasteBox(false);
                  setPastedJson('');
                }}
                className="px-3.5 py-2 rounded-xl border border-[#E5DDD0] text-xs font-semibold text-[#5C534A] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={saving || !pastedJson.trim()}
                onClick={() => applyImportedJson(pastedJson)}
                className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#17332A] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                Importer &amp; enregistrer ce JSON
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. HEADER COPY & INLINE QUICK EDITOR */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-editorial text-lg font-bold text-[#21463A]">
            Textes de la page &amp; aperçu des questions ({totalQuestions})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addCategory}
              className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E0D4C1] text-xs font-bold text-[#21463A] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ajouter une catégorie</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => persistFaq(draft, 'Modifications de la FAQ enregistrées !')}
              className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#17332A] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Save className="w-3.5 h-3.5 text-[#FBE192]" />
              <span>{saving ? 'Enregistrement…' : 'Enregistrer la FAQ'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#21463A]">Libellé dans le menu</span>
            <input
              type="text"
              value={draft.menuLabel || 'FAQ'}
              onChange={(e) => setDraft((p) => ({ ...p, menuLabel: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-[#DDD4C6] text-xs sm:text-sm select-text"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#21463A]">Sur-titre</span>
            <input
              type="text"
              value={draft.eyebrow || ''}
              onChange={(e) => setDraft((p) => ({ ...p, eyebrow: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-[#DDD4C6] text-xs sm:text-sm select-text"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#21463A]">Titre principal</span>
            <input
              type="text"
              value={draft.title || ''}
              onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-[#DDD4C6] text-xs sm:text-sm font-semibold select-text"
            />
          </label>
          <label className="block space-y-1 md:col-span-3">
            <span className="text-xs font-semibold text-[#21463A]">Sous-titre</span>
            <input
              type="text"
              value={draft.subtitle || ''}
              onChange={(e) => setDraft((p) => ({ ...p, subtitle: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-[#DDD4C6] text-xs sm:text-sm select-text"
            />
          </label>
        </div>

        <div className="space-y-4">
          {draft.categories.map((cat) => (
            <div
              key={cat.id}
              className="rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2]/55 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={cat.title}
                  onChange={(e) =>
                    updateCategory(cat.id, (c) => ({ ...c, title: e.target.value }))
                  }
                  placeholder="Titre de la catégorie"
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-[#DDD4C6] bg-white text-sm font-bold text-[#1D3B31] select-text"
                />
                <input
                  type="text"
                  value={cat.description || ''}
                  onChange={(e) =>
                    updateCategory(cat.id, (c) => ({ ...c, description: e.target.value }))
                  }
                  placeholder="Courte description (facultatif)"
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-[#DDD4C6] bg-white text-xs text-[#5C534A] select-text"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateCategory(cat.id, (c) => ({
                      ...c,
                      items: [
                        ...c.items,
                        {
                          id: `faq_${Date.now()}_${c.items.length + 1}`,
                          question: 'Nouvelle question ?',
                          answer: 'Ta réponse ici.',
                        },
                      ],
                    }))
                  }
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#D4E0DC] text-xs font-bold text-[#21463A] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Question</span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteCategory(cat.id)}
                  className="p-1.5 rounded-xl bg-white hover:bg-rose-50 border border-[#E5DDD0] text-[#7D746A] hover:text-[#B82E3D] cursor-pointer"
                  title="Supprimer cette catégorie"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5">
                {cat.items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-white border border-[#EAE2D6] p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={item.question}
                        onChange={(e) =>
                          updateCategory(cat.id, (c) => ({
                            ...c,
                            items: c.items.map((it) =>
                              it.id === item.id ? { ...it, question: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="Question"
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E5DDD0] text-xs sm:text-sm font-semibold text-[#1E1B18] select-text"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateCategory(cat.id, (c) => ({
                            ...c,
                            items: c.items.filter((it) => it.id !== item.id),
                          }))
                        }
                        className="p-1.5 rounded-lg text-[#7D746A] hover:text-[#B82E3D] hover:bg-rose-50 cursor-pointer"
                        title="Supprimer cette question"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={item.answer}
                      onChange={(e) =>
                        updateCategory(cat.id, (c) => ({
                          ...c,
                          items: c.items.map((it) =>
                            it.id === item.id ? { ...it, answer: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder="Réponse"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5DDD0] text-xs text-[#4A423B] leading-relaxed select-text"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
