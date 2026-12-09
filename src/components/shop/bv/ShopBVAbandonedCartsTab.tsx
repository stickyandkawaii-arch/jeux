import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import {
  ShopAutoReminderRule,
  ShopCartRecord,
  ShopEmailTemplate,
  ShopPromoCode,
  ShopReminderLog,
  ShopStoreSettings,
} from '../../../types';
import {
  DEFAULT_AUTO_REMINDER_RULES,
  DEFAULT_SHOP_EMAIL_TEMPLATES,
  formatPriceCents,
} from '../../../data/defaultShopSettings';
import { sanitizeRichHtml } from '../../../utils/htmlSanitizer';

interface ShopBVAbandonedCartsTabProps {
  carts: ShopCartRecord[];
  reminderLogs: ShopReminderLog[];
  settings: ShopStoreSettings;
  adminEmail: string;
  currency?: string;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  onSendManualReminder: (params: {
    cart: ShopCartRecord;
    subject: string;
    bodyHtml: string;
    attachedPromoCode?: string;
    testOnlyToEmail?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onRunAutoRemindersNow: () => Promise<{ sent: number; skipped: number; failed: number; note?: string }>;
}

const TEMPLATE_VARS = [
  '{{firstName}}',
  '{{cartItems}}',
  '{{cartTotal}}',
  '{{cartUrl}}',
  '{{promoCode}}',
  '{{promoExpiry}}',
  '{{unsubscribeUrl}}',
];

export const ShopBVAbandonedCartsTab: React.FC<ShopBVAbandonedCartsTabProps> = ({
  carts,
  reminderLogs,
  settings,
  adminEmail,
  currency = 'EUR',
  onSaveSettings,
  onSendManualReminder,
  onRunAutoRemindersNow,
}) => {
  const [subTab, setSubTab] = useState<'carts' | 'rules' | 'logs'>('carts');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'abandoned' | 'recovered' | 'converted'>('all');
  const [search, setSearch] = useState('');

  // Manual Reminder Modal State
  const [modalCart, setModalCart] = useState<ShopCartRecord | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [subjectDraft, setSubjectDraft] = useState('');
  const [bodyDraft, setBodyDraft] = useState('');
  const [attachedPromo, setAttachedPromo] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [sendingReminder, setSendingReminder] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Auto-reminder config draft
  const [timeoutMin, setTimeoutMin] = useState(String(settings.abandonedCartTimeoutMinutes ?? 45));
  const [maxReminders, setMaxReminders] = useState(String(settings.maxAutoRemindersPerCart ?? 2));
  const [autoEnabled, setAutoEnabled] = useState(Boolean(settings.autoRemindersEnabled));
  const [rules, setRules] = useState<ShopAutoReminderRule[]>(
    Array.isArray(settings.autoReminderRules) && settings.autoReminderRules.length > 0
      ? settings.autoReminderRules
      : DEFAULT_AUTO_REMINDER_RULES
  );
  const [templates, setTemplates] = useState<ShopEmailTemplate[]>(
    Array.isArray(settings.emailTemplates) && settings.emailTemplates.length > 0
      ? settings.emailTemplates
      : DEFAULT_SHOP_EMAIL_TEMPLATES
  );
  const [rulesFeedback, setRulesFeedback] = useState<string | null>(null);
  const [runningAuto, setRunningAuto] = useState(false);

  const timeoutMs = (Number(timeoutMin) || 45) * 60 * 1000;
  const now = Date.now();

  const normalizedCarts = useMemo(() => {
    return carts
      .map((c) => {
        const computedStatus =
          c.status === 'active' && now - c.lastActivityAt > timeoutMs ? 'abandoned' : c.status;
        return { ...c, computedStatus };
      })
      .filter((c) => {
        if (statusFilter !== 'all' && c.computedStatus !== statusFilter) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const hay = `${c.customerEmail || ''} ${c.customerName || ''} ${c.id}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.lastActivityAt - a.lastActivityAt);
  }, [carts, statusFilter, search, now, timeoutMs]);

  const interpolatePreview = (raw: string, cart: ShopCartRecord, promo: string): string => {
    const itemsHtml =
      '<ul>' +
      (cart.items || [])
        .map(
          (it) =>
            `<li>${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ''} × ${it.quantity} — ${formatPriceCents(
              it.unitPriceCents * it.quantity,
              currency
            )}</li>`
        )
        .join('') +
      '</ul>';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://stickyandkawaii.eu';
    const recoveryUrl = `${origin}/?recover=${encodeURIComponent(cart.id)}${
      promo ? `&promo=${encodeURIComponent(promo)}` : ''
    }#panier`;
    const unsubUrl = `${origin}/#newsletter-unsub?email=${encodeURIComponent(cart.customerEmail || '')}`;

    const getCartDisplayName = (c: ShopCartRecord) =>
      c.customerName || [c.customerFirstName, c.customerLastName].filter(Boolean).join(' ').trim();

    return raw
      .replace(/\{\{firstName\}\}/g, getCartDisplayName(cart) || 'l’atelier vous retrouve')
      .replace(/\{\{cartItemsHtml\}\}/g, itemsHtml)
      .replace(/\{\{cartItems\}\}/g, itemsHtml)
      .replace(/\{\{cartTotal\}\}/g, formatPriceCents(cart.subtotalCents, currency))
      .replace(/\{\{recoveryUrl\}\}/g, recoveryUrl)
      .replace(/\{\{cartUrl\}\}/g, recoveryUrl)
      .replace(/\{\{promoCode\}\}/g, promo || '(Aucun code)')
      .replace(/\{\{promoExpiry\}\}/g, '48 heures')
      .replace(/\{\{unsubscribeUrl\}\}/g, unsubUrl);
  };

  const openReminderModal = (cart: ShopCartRecord) => {
    const tpl = templates[0] || DEFAULT_SHOP_EMAIL_TEMPLATES[0];
    setModalCart(cart);
    setSelectedTemplateId(tpl.id);
    setSubjectDraft(tpl.subject);
    setBodyDraft(tpl.bodyHtml || tpl.htmlBody || '');
    setAttachedPromo('');
    setShowPreview(false);
    setSendFeedback(null);
  };

  return (
    <div className="space-y-6">
      {/* Header + SubTabs */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[#1E1B18] inline-flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-[#C83E4D]" />
              <span>Paniers abandonnés &amp; Relances e-mail</span>
            </h2>
            <p className="text-xs text-[#5C534A] mt-0.5">
              Suivi du tunnel réel avant paiement, relances manuelles avec modèle éditable et règles automatiques RGPD.
            </p>
          </div>
          <button
            type="button"
            disabled={runningAuto}
            onClick={async () => {
              setRunningAuto(true);
              setRulesFeedback(null);
              const res = await onRunAutoRemindersNow();
              setRulesFeedback(
                `Exécution terminée : ${res.sent} envoyé(s), ${res.skipped} ignoré(s) (RGPD/déjà converti), ${res.failed} erreur(s). ${
                  res.note || ''
                }`
              );
              setRunningAuto(false);
            }}
            className="px-4 py-2 bg-[#1E1B18] hover:bg-[#532989] disabled:opacity-60 text-white rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
          >
            {runningAuto ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>Exécuter les relances automatiques maintenant</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'carts', label: `Paniers suivis (${carts.length})` },
              { id: 'rules', label: 'Modèles & Règles automatiques' },
              { id: 'logs', label: `Journal des envois (${reminderLogs.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold border cursor-pointer ${
                subTab === t.id
                  ? 'bg-[#C83E4D] text-white border-[#C83E4D]'
                  : 'bg-[#FAF7F2] text-[#5C534A] border-[#E5DDD0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {rulesFeedback && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-[#21463A]">
            {rulesFeedback}
          </div>
        )}
      </div>

      {/* SUBTAB 1: CARTS LIST */}
      {subTab === 'carts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'Tous' },
                  { id: 'abandoned', label: 'Abandonnés' },
                  { id: 'active', label: 'En cours' },
                  { id: 'recovered', label: 'Récupérés' },
                  { id: 'converted', label: 'Commandés' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                    statusFilter === st.id
                      ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                      : 'bg-white text-[#5C534A] border-[#E5DDD0]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrer par e-mail ou nom..."
              className="px-3.5 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs min-w-[220px]"
            />
          </div>

          <div className="bg-white border border-[#E5DDD0] rounded-[24px] overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F2] border-b border-[#E5DDD0] text-[#5C534A] font-semibold">
                  <tr>
                    <th className="py-3 px-4">Visiteur / Client</th>
                    <th className="py-3 px-4">Statut &amp; Étape</th>
                    <th className="py-3 px-4">Contenu panier</th>
                    <th className="py-3 px-4">Montant</th>
                    <th className="py-3 px-4">Consentement RGPD</th>
                    <th className="py-3 px-4 text-right">Relance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DDD0]">
                  {normalizedCarts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[#5C534A]">
                        Aucun panier suivi pour le moment.
                      </td>
                    </tr>
                  ) : (
                    normalizedCarts.map((c) => {
                      const canSend =
                        Boolean(c.customerEmail) &&
                        Boolean(c.reminderConsent) &&
                        c.computedStatus !== 'converted' &&
                        c.computedStatus !== 'recovered';
                      return (
                        <tr key={c.id} className="hover:bg-[#FAF7F2]/60">
                          <td className="py-3 px-4">
                            <p className="font-bold text-[#1E1B18]">
                              {c.customerName || (c.customerEmail ? 'Visiteur identifié' : 'Visiteur anonyme')}
                            </p>
                            <p className="text-[#5C534A] select-all">{c.customerEmail || c.id}</p>
                            <p className="text-[10px] text-[#8E8478]">
                              Activité : {new Date(c.lastActivityAt).toLocaleString('fr-FR')}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                c.computedStatus === 'recovered' || c.computedStatus === 'converted'
                                  ? 'bg-emerald-50 text-[#21463A] border border-emerald-200'
                                  : c.computedStatus === 'abandoned'
                                  ? 'bg-amber-50 text-amber-900 border border-amber-300'
                                  : 'bg-stone-100 text-stone-700'
                              }`}
                            >
                              {c.computedStatus}
                            </span>
                            <p className="text-[11px] text-[#5C534A] mt-0.5">{c.stage}</p>
                          </td>
                          <td className="py-3 px-4">
                            {(c.items || []).map((it, i) => (
                              <p key={i} className="truncate max-w-[220px]">
                                {it.quantity}× {it.name}
                              </p>
                            ))}
                          </td>
                          <td className="py-3 px-4 font-bold tabular-nums">
                            {formatPriceCents(c.subtotalCents, currency)}
                          </td>
                          <td className="py-3 px-4">
                            {!c.customerEmail ? (
                              <span className="text-[#8E8478]">Pas d’e-mail</span>
                            ) : c.reminderConsent ? (
                              <span className="text-[#21463A] font-bold">Accord explicite OK</span>
                            ) : (
                              <span className="text-[#C83E4D] font-semibold">Sans opt-in relance</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              disabled={!c.customerEmail}
                              onClick={() => openReminderModal(c)}
                              className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer ${
                                canSend
                                  ? 'bg-[#C83E4D] hover:bg-[#A9313F] text-white'
                                  : 'bg-[#FAF7F2] border border-[#D6CEC2] text-[#5C534A]'
                              } disabled:opacity-40`}
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>Relancer</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: AUTO RULES & TEMPLATES */}
      {subTab === 'rules' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DDD0] pb-3">
              <h3 className="font-editorial text-lg font-bold text-[#1E1B18] inline-flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#532989]" />
                <span>Paramètres &amp; Règles automatiques (Cloudflare Cron + Manuel)</span>
              </h3>
              <button
                type="button"
                onClick={async () => {
                  await onSaveSettings({
                    ...settings,
                    abandonedCartTimeoutMinutes: Math.max(10, Number(timeoutMin) || 45),
                    maxAutoRemindersPerCart: Math.max(1, Math.min(5, Number(maxReminders) || 2)),
                    autoRemindersEnabled: autoEnabled,
                    autoReminderRules: rules,
                    emailTemplates: templates,
                  });
                  setRulesFeedback('Règles de relances et modèles d’e-mails enregistrés.');
                }}
                className="px-4 py-2 bg-[#21463A] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Enregistrer la configuration
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <label className="flex items-center gap-2.5 p-3 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoEnabled}
                  onChange={(e) => setAutoEnabled(e.target.checked)}
                />
                <span className="font-bold">Activer les relances automatiques</span>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold">Délai d’abandon (minutes sans activité)</span>
                <input
                  type="number"
                  min={15}
                  value={timeoutMin}
                  onChange={(e) => setTimeoutMin(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl tabular-nums"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold">Maximum de relances auto / panier</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={maxReminders}
                  onChange={(e) => setMaxReminders(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl tabular-nums"
                />
              </label>
            </div>

            <p className="text-[11px] text-[#5C534A] bg-[#FAF7F2] p-3 rounded-xl border border-[#E5DDD0]">
              Note technique hébergement gratuit : un Cron Cloudflare Workers horaire (<code>0 * * * *</code>) est configuré dans <code>wrangler.jsonc</code>. Pour exécuter sans intervention admin, ajoutez les secrets serveur <code>FIREBASE_CLIENT_EMAIL</code>, <code>FIREBASE_PRIVATE_KEY</code> et <code>BREVO_API_KEY</code> (ou utilisez le bouton d’exécution manuelle ci-dessus).
            </p>

            {/* Rules List */}
            <div className="space-y-3">
              {rules.map((rule, rIdx) => (
                <div
                  key={rule.id}
                  className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl grid grid-cols-1 sm:grid-cols-5 gap-3 items-end text-xs"
                >
                  <label className="sm:col-span-2 block space-y-1">
                    <span className="font-semibold">Nom de la règle</span>
                    <input
                      type="text"
                      value={rule.name}
                      onChange={(e) =>
                        setRules((prev) =>
                          prev.map((x, i) => (i === rIdx ? { ...x, name: e.target.value } : x))
                        )
                      }
                      className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold">Délai (minutes)</span>
                    <input
                      type="number"
                      min={15}
                      value={rule.delayMinutes}
                      onChange={(e) =>
                        setRules((prev) =>
                          prev.map((x, i) =>
                            i === rIdx ? { ...x, delayMinutes: Math.max(15, parseInt(e.target.value, 10) || 60) } : x
                          )
                        )
                      }
                      className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold">Modèle associé</span>
                    <select
                      value={rule.templateId}
                      onChange={(e) =>
                        setRules((prev) =>
                          prev.map((x, i) => (i === rIdx ? { ...x, templateId: e.target.value } : x))
                        )
                      }
                      className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl"
                    >
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={(e) =>
                          setRules((prev) =>
                            prev.map((x, i) => (i === rIdx ? { ...x, enabled: e.target.checked } : x))
                          )
                        }
                      />
                      <span>Active</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setRules((prev) => prev.filter((_, i) => i !== rIdx))}
                      className="p-1.5 text-[#C83E4D] hover:bg-rose-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setRules((prev) => [
                    ...prev,
                    {
                      id: `rule_${Date.now()}`,
                      name: `Relance ${prev.length + 1}`,
                      enabled: true,
                      delayMinutes: 1440,
                      templateId: templates[0]?.id || '',
                      stopOnOrderOrRecovery: true,
                      requireConsent: true,
                    },
                  ])
                }
                className="px-3.5 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter une étape de relance</span>
              </button>
            </div>
          </div>

          {/* Email Templates Editor */}
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
            <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
              Modèles d’e-mails ({templates.length})
            </h3>
            {templates.map((tpl, idx) => (
              <div key={tpl.id} className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={tpl.name}
                    onChange={(e) =>
                      setTemplates((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                      )
                    }
                    className="px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl font-bold"
                  />
                  <input
                    type="text"
                    value={tpl.subject}
                    onChange={(e) =>
                      setTemplates((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, subject: e.target.value } : x))
                      )
                    }
                    placeholder="Objet de l'e-mail"
                    className="px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl"
                  />
                </div>
                <textarea
                  rows={4}
                  value={tpl.bodyHtml}
                  onChange={(e) =>
                    setTemplates((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, bodyHtml: e.target.value } : x))
                    )
                  }
                  className="w-full p-3 bg-white border border-[#D6CEC2] rounded-xl font-postal-mono text-[11px]"
                />
                <div className="flex flex-wrap gap-1.5 items-center">
                  <span className="text-[11px] font-semibold text-[#5C534A]">Variables :</span>
                  {TEMPLATE_VARS.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() =>
                        setTemplates((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, bodyHtml: `${x.bodyHtml} ${v}` } : x))
                        )
                      }
                      className="px-2 py-0.5 bg-white border border-[#D6CEC2] rounded-md font-postal-mono text-[10px] hover:border-[#C83E4D] cursor-pointer"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 3: REMINDER LOGS */}
      {subTab === 'logs' && (
        <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 space-y-3 shadow-2xs text-xs">
          <p className="text-[11px] text-[#5C534A]">
            Note transparente : ce journal trace les envois réels (`sent`, `failed`, `skipped`, `test_preview`). Sans serveur de tracking pixel externe dédié, les « taux d’ouverture / clic » ne sont jamais inventés.
          </p>
          {reminderLogs.length === 0 ? (
            <p className="py-6 text-center text-[#5C534A]">Aucune relance envoyée pour l’instant.</p>
          ) : (
            <div className="divide-y divide-[#E5DDD0]">
              {reminderLogs.map((log) => (
                <div key={log.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#1E1B18]">{log.customerEmail}</p>
                    <p className="text-[#5C534A]">{log.subject}</p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        log.status === 'sent'
                          ? 'bg-emerald-50 text-[#21463A]'
                          : log.status === 'failed'
                          ? 'bg-rose-50 text-[#C83E4D]'
                          : 'bg-stone-100 text-stone-700'
                      }`}
                    >
                      {log.status} · {log.mode}
                    </span>
                    <p className="text-[10px] text-[#8E8478] mt-0.5">
                      {new Date(log.createdAt).toLocaleString('fr-FR')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MANUAL REMINDER MODAL */}
      {modalCart && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2 border-b border-[#E5DDD0] pb-3">
              <div>
                <h3 className="font-editorial text-xl font-bold text-[#6E3B63]">
                  Relancer le panier de {modalCart.customerEmail}
                </h3>
                <p className="text-xs text-[#5C534A]">
                  Montant : {formatPriceCents(modalCart.subtotalCents, currency)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalCart(null)}
                className="p-1.5 rounded-lg bg-[#FAF7F2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!modalCart.reminderConsent && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-950 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  Attention RGPD : ce client n’a pas coché l’accord explicite de rappel panier. Envoyez un e-mail test sur votre adresse admin pour prévisualiser, mais évitez toute relance commerciale non sollicitée.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold">Modèle</span>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => {
                    const tpl = templates.find((t) => t.id === e.target.value);
                    setSelectedTemplateId(e.target.value);
                    if (tpl) {
                      setSubjectDraft(tpl.subject);
                      setBodyDraft(tpl.bodyHtml || tpl.htmlBody || '');
                    }
                  }}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold">Joindre un code promo (optionnel)</span>
                <select
                  value={attachedPromo}
                  onChange={(e) => setAttachedPromo(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                >
                  <option value="">Aucun code promo</option>
                  {(settings.promoCodes || [])
                    .filter((p) => p.active)
                    .map((p: ShopPromoCode) => (
                      <option key={p.code} value={p.code}>
                        {p.code} ({(p.discountType || p.type) === 'percent' ? `-${p.value}%` : `-${(p.value / 100).toFixed(2)}€`})
                      </option>
                    ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Objet</span>
              <input
                type="text"
                value={subjectDraft}
                onChange={(e) => setSubjectDraft(e.target.value)}
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
              />
            </label>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Corps du message HTML</span>
                <button
                  type="button"
                  onClick={() => setShowPreview((v) => !v)}
                  className="text-[#532989] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{showPreview ? 'Revenir à l’éditeur' : 'Prévisualiser le rendu'}</span>
                </button>
              </div>
              {showPreview ? (
                <div
                  className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl prose prose-sm max-w-none"
                  dangerouslySetInnerHTML={{
                    __html: sanitizeRichHtml(interpolatePreview(bodyDraft, modalCart, attachedPromo)),
                  }}
                />
              ) : (
                <textarea
                  rows={6}
                  value={bodyDraft}
                  onChange={(e) => setBodyDraft(e.target.value)}
                  className="w-full p-3 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl font-postal-mono text-[11px]"
                />
              )}
            </div>

            {sendFeedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                  sendFeedback.type === 'ok'
                    ? 'bg-emerald-50 text-[#21463A]'
                    : 'bg-rose-50 text-[#C83E4D]'
                }`}
              >
                {sendFeedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <Clock className="w-4 h-4 shrink-0" />
                )}
                <span>{sendFeedback.text}</span>
              </div>
            )}

            <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-[#E5DDD0]">
              <button
                type="button"
                disabled={sendingReminder || !adminEmail}
                onClick={async () => {
                  setSendingReminder(true);
                  const res = await onSendManualReminder({
                    cart: modalCart,
                    subject: `[TEST] ${interpolatePreview(subjectDraft, modalCart, attachedPromo)}`,
                    bodyHtml: interpolatePreview(bodyDraft, modalCart, attachedPromo),
                    attachedPromoCode: attachedPromo || undefined,
                    testOnlyToEmail: adminEmail,
                  });
                  setSendingReminder(false);
                  setSendFeedback(
                    res.ok
                      ? { type: 'ok', text: `E-mail test envoyé à ${adminEmail}` }
                      : { type: 'err', text: res.error || 'Échec envoi test.' }
                  );
                }}
                className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-full text-xs font-semibold cursor-pointer"
              >
                Envoyer un test à mon adresse admin
              </button>

              <button
                type="button"
                disabled={sendingReminder || !modalCart.reminderConsent}
                onClick={async () => {
                  setSendingReminder(true);
                  const res = await onSendManualReminder({
                    cart: modalCart,
                    subject: interpolatePreview(subjectDraft, modalCart, attachedPromo),
                    bodyHtml: interpolatePreview(bodyDraft, modalCart, attachedPromo),
                    attachedPromoCode: attachedPromo || undefined,
                  });
                  setSendingReminder(false);
                  setSendFeedback(
                    res.ok
                      ? { type: 'ok', text: `Relance envoyée à ${modalCart.customerEmail}` }
                      : { type: 'err', text: res.error || 'Envoi impossible.' }
                  );
                }}
                className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-45 text-white rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Envoyer la relance au client</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
