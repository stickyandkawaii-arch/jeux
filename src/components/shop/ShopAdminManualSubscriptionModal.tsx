import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Calendar,
  Check,
  Eye,
  Gift,
  Loader2,
  Mail,
  MapPin,
  Search,
  Trophy,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  MailClubFormula,
  MailClubPageSettings,
  ShopCustomerProfile,
  ShopStoreSettings,
  ShopSubscription,
  ShopSubscriptionGiftReason,
  ShopSubscriptionPlanType,
} from '../../types';
import { DEFAULT_MAIL_CLUB_SETTINGS } from '../../data/defaultMailClubSettings';
import { formatPriceCents } from '../../data/defaultShopSettings';
import { DEFAULT_EMAIL_TEMPLATES } from '../../data/defaultLegalContent';
import {
  addMonthsToMonthKey,
  formatMonthKeyLabel,
  getCurrentMonthKey,
} from '../../utils/mailClubExclusivesService';
import {
  GIFT_REASON_OPTIONS,
  getGiftReasonMetadata,
  parseFormulaPriceCents,
  buildSubscriptionEmailVariables,
  sendShopTemplateEmail,
} from '../../utils/shopDataService';
import { replaceVisiteurWithVoyageur } from '../../utils/mailClubEdition';

interface ShopAdminManualSubscriptionModalProps {
  customers: ShopCustomerProfile[];
  initialCustomer?: ShopCustomerProfile | null;
  mailClubSettings?: MailClubPageSettings;
  storeSettings: ShopStoreSettings;
  onSaveSubscription: (sub: ShopSubscription) => Promise<void> | void;
  onSaveCustomer?: (customer: ShopCustomerProfile) => Promise<void> | void;
  onClose: () => void;
  showToast: (msg: string) => void;
}

type AttributionMode = 'gift' | 'cash';
type CustomerSourceMode = 'existing' | 'new';
type DurationOption = '1' | '2' | '3' | '6' | '12' | 'ongoing';

function parseMonthKeyParts(monthKey: string): { year: number; month: number } {
  const [y, m] = monthKey.split('-').map((n) => parseInt(n, 10));
  return { year: y || new Date().getFullYear(), month: m || new Date().getMonth() + 1 };
}

function getEndOfMonthMs(monthKey: string): number {
  const { year, month } = parseMonthKeyParts(monthKey);
  return new Date(year, month, 0, 23, 59, 59, 999).getTime();
}

export const ShopAdminManualSubscriptionModal: React.FC<ShopAdminManualSubscriptionModalProps> = ({
  customers,
  initialCustomer = null,
  mailClubSettings,
  storeSettings,
  onSaveSubscription,
  onSaveCustomer,
  onClose,
  showToast,
}) => {
  const currency = storeSettings.currency || 'EUR';
  const formulas: MailClubFormula[] = useMemo(() => {
    const raw =
      Array.isArray(mailClubSettings?.formulas) && mailClubSettings.formulas.length > 0
        ? mailClubSettings.formulas
        : DEFAULT_MAIL_CLUB_SETTINGS.formulas;
    return raw.map((f) => ({ ...f, name: replaceVisiteurWithVoyageur(f.name) }));
  }, [mailClubSettings]);

  const currentMonthKey = getCurrentMonthKey();
  const nextMonthKey = addMonthsToMonthKey(currentMonthKey, 1);
  const afterNextMonthKey = addMonthsToMonthKey(currentMonthKey, 2);

  const initialFull = initialCustomer
    ? (initialCustomer.fullName || `${initialCustomer.firstName || ''} ${initialCustomer.lastName || ''}`).trim()
    : '';
  const initialParts = initialFull ? initialFull.split(/\s+/) : [];

  const [mode, setMode] = useState<AttributionMode>('gift');
  const [customerMode, setCustomerMode] = useState<CustomerSourceMode>(
    initialCustomer || customers.length > 0 ? 'existing' : 'new'
  );
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(initialCustomer?.id || '');

  // Editable customer / shipping details (prefilled when picking existing customer)
  const [firstName, setFirstName] = useState(
    initialCustomer?.firstName || initialParts[0] || ''
  );
  const [lastName, setLastName] = useState(
    initialCustomer?.lastName || (initialParts.length > 1 ? initialParts.slice(1).join(' ') : '')
  );
  const [email, setEmail] = useState(initialCustomer?.email || '');
  const [phone, setPhone] = useState(
    initialCustomer?.phone || initialCustomer?.shippingAddress?.phone || ''
  );
  const [addressLine1, setAddressLine1] = useState(
    initialCustomer?.shippingAddress?.addressLine1 || ''
  );
  const [addressLine2, setAddressLine2] = useState(
    initialCustomer?.shippingAddress?.addressLine2 || ''
  );
  const [postalCode, setPostalCode] = useState(initialCustomer?.shippingAddress?.postalCode || '');
  const [city, setCity] = useState(initialCustomer?.shippingAddress?.city || '');
  const [countryCode, setCountryCode] = useState(
    initialCustomer?.shippingAddress?.countryCode || 'FR'
  );

  // Formula & duration
  const [formulaId, setFormulaId] = useState<string>(formulas[0]?.id || 'formula-voyageur');
  const [durationOption, setDurationOption] = useState<DurationOption>('1');
  const [startMonthKey, setStartMonthKey] = useState<string>(nextMonthKey);

  // Gift reason & personal message
  const [giftReason, setGiftReason] = useState<ShopSubscriptionGiftReason>('off_site_subscriber');
  const [giftPersonalMessage, setGiftPersonalMessage] = useState<string>('');
  const [showEmailPreview, setShowEmailPreview] = useState<boolean>(false);
  const [customSubject, setCustomSubject] = useState<string>('');
  const [customBody, setCustomBody] = useState<string>('');

  // Cash tracking (excluded from CA by default)
  const [excludeFromRevenue, setExcludeFromRevenue] = useState<boolean>(true);
  const [cashAmountInput, setCashAmountInput] = useState<string>('');
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState<boolean>(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const selectedFormula = useMemo(
    () => formulas.find((f) => f.id === formulaId) || formulas[0],
    [formulas, formulaId]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    const sorted = [...customers].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    if (!q) return sorted.slice(0, 25);
    return sorted
      .filter((c) => {
        const full = `${c.firstName || ''} ${c.lastName || ''} ${c.fullName || ''}`.toLowerCase();
        return (
          full.includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          (c.shippingAddress?.city || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 25);
  }, [customers, customerSearch]);

  const handleSelectExistingCustomer = (cust: ShopCustomerProfile) => {
    setSelectedCustomerId(cust.id);
    const full = (cust.fullName || `${cust.firstName || ''} ${cust.lastName || ''}`).trim();
    const parts = full.split(/\s+/);
    setFirstName(cust.firstName || parts[0] || '');
    setLastName(cust.lastName || (parts.length > 1 ? parts.slice(1).join(' ') : ''));
    setEmail(cust.email || '');
    setPhone(cust.phone || cust.shippingAddress?.phone || '');
    setAddressLine1(cust.shippingAddress?.addressLine1 || '');
    setAddressLine2(cust.shippingAddress?.addressLine2 || '');
    setPostalCode(cust.shippingAddress?.postalCode || '');
    setCity(cust.shippingAddress?.city || '');
    setCountryCode(cust.shippingAddress?.countryCode || 'FR');
    setErrorMsg('');
  };

  const handleModeSwitch = (nextMode: AttributionMode) => {
    setMode(nextMode);
    if (nextMode === 'gift') {
      setExcludeFromRevenue(true);
      setCashAmountInput('');
      setSendWelcomeEmail(true);
    } else {
      // Cash subscribers in town are often ongoing monthly without a card, and excluded from online CA by default
      setExcludeFromRevenue(true);
      setSendWelcomeEmail(false);
      setShowEmailPreview(false);
      if (!cashAmountInput && selectedFormula) {
        const base = parseFormulaPriceCents(selectedFormula);
        setCashAmountInput((base / 100).toFixed(2).replace('.', ','));
      }
    }
  };

  const isOngoing = durationOption === 'ongoing';
  const durationNum = isOngoing ? undefined : Math.max(1, parseInt(durationOption, 10) || 1);
  const endMonthKey =
    !isOngoing && durationNum ? addMonthsToMonthKey(startMonthKey, durationNum - 1) : '';
  const startMonthLabel = formatMonthKeyLabel(startMonthKey);
  const endMonthLabel = endMonthKey ? formatMonthKeyLabel(endMonthKey) : '';

  const activeGiftMeta = useMemo(() => getGiftReasonMetadata(giftReason), [giftReason]);
  const giftDurationLabel = isOngoing
    ? 'Accès continu (sans date de fin)'
    : `${durationNum || 1} mois`;
  const giftPeriodLabel = isOngoing
    ? `À partir de ${startMonthLabel}`
    : endMonthLabel && endMonthLabel !== startMonthLabel
    ? `De ${startMonthLabel} à ${endMonthLabel}`
    : startMonthLabel;

  const baseGiftTemplate =
    storeSettings.companySettings?.emailTemplates?.subscription_gifted ||
    DEFAULT_EMAIL_TEMPLATES.subscription_gifted;

  const fillPreviewVars = (raw: string) => {
    const prenom = firstName.trim() || 'toi';
    const personalLine = giftPersonalMessage.trim()
      ? `Petit mot de l'atelier : « ${giftPersonalMessage.trim()} »`
      : '';
    return raw
      .replace(/\{prenom\}/g, prenom)
      .replace(/\{formule\}/g, selectedFormula?.name || 'Formule Mail Club')
      .replace(/\{duree_offerte\}/g, giftDurationLabel)
      .replace(/\{periode_couverte\}/g, giftPeriodLabel)
      .replace(/\{motif_cadeau\}/g, activeGiftMeta.emailSentence)
      .replace(/\{message_perso\}/g, personalLine)
      .replace(/\{numero_abonnement\}/g, 'MC-OFFERT-...')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  };

  const effectiveGiftSubjectPreview = customSubject.trim() || fillPreviewVars(baseGiftTemplate.subject);
  const effectiveGiftBodyPreview = customBody.trim() || fillPreviewVars(baseGiftTemplate.body);

  const parsedCashCents = useMemo(() => {
    if (mode === 'gift') return 0;
    const clean = cashAmountInput.replace(/[^\d.,]/g, '').replace(',', '.');
    const val = parseFloat(clean);
    return Number.isFinite(val) && val >= 0 ? Math.round(val * 100) : 0;
  }, [mode, cashAmountInput]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanEmail = email.trim().toLowerCase();
    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
    if (!fullName) {
      setErrorMsg('Merci d’indiquer au moins le prénom ou nom de la personne.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Merci d’indiquer une adresse e-mail valide pour lier son compte client et ses accès.');
      return;
    }

    const line1 = addressLine1.trim() || 'Remise en main propre / Atelier';
    const cp = postalCode.trim() || '00000';
    const cityClean = city.trim() || 'Remise en main propre';
    const cc = (countryCode.trim() || 'FR').toUpperCase();

    setSubmitting(true);
    try {
      const now = Date.now();
      const matchedExisting = customers.find(
        (c) => c.id === selectedCustomerId || c.email.trim().toLowerCase() === cleanEmail
      );

      // Ensure customer profile exists / is updated
      if (onSaveCustomer) {
        const custProfile: ShopCustomerProfile = {
          ...(matchedExisting || {
            id: `cust_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
            email: cleanEmail,
            newsletterSubscribed: false,
            createdAt: now,
          }),
          firstName: firstName.trim() || fullName.split(/\s+/)[0] || fullName,
          lastName: lastName.trim() || fullName.split(/\s+/).slice(1).join(' '),
          fullName,
          email: cleanEmail,
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          shippingAddress: {
            fullName,
            phone: phone.trim() || undefined,
            addressLine1: line1,
            addressLine2: addressLine2.trim() || undefined,
            postalCode: cp,
            city: cityClean,
            countryCode: cc,
          },
          updatedAt: now,
        };
        await onSaveCustomer(custProfile);
      }

      const planType: ShopSubscriptionPlanType = isOngoing
        ? 'recurring_monthly'
        : durationNum === 1
          ? 'fixed_1_month'
          : durationNum === 3
            ? 'fixed_3_months'
            : 'custom_duration';

      const subId = `sub_${mode}_${now}_${Math.random().toString(36).slice(2, 6)}`;
      const subNumber = `${mode === 'gift' ? 'MC-OFFERT' : 'MC-ESP'}-${new Date(now)
        .toISOString()
        .slice(2, 10)
        .replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;

      const isGifted = mode === 'gift';
      const finalExcludeFromRevenue = isGifted ? true : excludeFromRevenue;
      const finalAmountCents = isGifted ? 0 : parsedCashCents;

      const nextBillingAt = isOngoing
        ? getEndOfMonthMs(startMonthKey)
        : getEndOfMonthMs(endMonthKey || startMonthKey);

      const defaultNote = isGifted
        ? `Abonnement offert (${activeGiftMeta.badgeLabel} · ${isOngoing ? 'continu' : `${durationNum} mois`}) — exclu du CA.`
        : `Abonné espèces / sans CB (${isOngoing ? 'mensuel continu' : `${durationNum} mois`})${
            finalExcludeFromRevenue ? ' — exclu du CA en ligne' : ''
          }.`;

      let newSub: ShopSubscription = {
        id: subId,
        subscriptionNumber: subNumber,
        formulaId: selectedFormula?.id || formulaId,
        formulaName: selectedFormula?.name || 'Formule Mail Club',
        amountCents: finalAmountCents,
        baseAmountCents: finalAmountCents,
        shippingCents: 0,
        shippingLabel: isGifted
          ? `Abonnement offert — ${activeGiftMeta.badgeLabel} (hors CA)`
          : 'Règlement espèces / remise locale (sans CB)',
        currency,
        interval: isOngoing ? 'month' : 'one_time',
        planType,
        ...(durationNum ? { durationMonths: durationNum } : {}),
        startMonthYear: startMonthKey,
        startMonthLabel,
        ...(endMonthLabel ? { endMonthLabel } : {}),
        status: 'active',
        cancelAtPeriodEnd: false,
        customerEmail: cleanEmail,
        ...(matchedExisting?.uid ? { customerUid: matchedExisting.uid } : {}),
        customer: {
          fullName,
          email: cleanEmail,
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          addressLine1: line1,
          ...(addressLine2.trim() ? { addressLine2: addressLine2.trim() } : {}),
          postalCode: cp,
          city: cityClean,
          countryCode: cc,
        },
        paymentProvider: isGifted ? 'gift' : 'cash',
        isGifted,
        ...(isGifted ? { giftReason } : {}),
        ...(isGifted && giftPersonalMessage.trim()
          ? { giftPersonalMessage: giftPersonalMessage.trim() }
          : {}),
        excludeFromRevenue: finalExcludeFromRevenue,
        mandateAcceptedAt: now,
        startedAt: now,
        currentPeriodStartAt: now,
        nextBillingAt,
        lastChargedAt: now,
        billingHistory: [
          {
            id: `evt_${mode}_${now}`,
            type: 'initial',
            status: 'PAID',
            amountCents: finalAmountCents,
            paymentProvider: isGifted ? 'gift' : 'cash',
            transactionCode: isGifted ? 'OFFERT-ATELIER' : 'ESPECES-LOCAL',
            at: now,
          },
        ],
        adminNotes: adminNotes.trim() || defaultNote,
        createdAt: now,
        updatedAt: now,
      };

      let emailSent = false;
      if (sendWelcomeEmail) {
        const mailRes = await sendShopTemplateEmail({
          settings: storeSettings,
          templateKey: isGifted ? 'subscription_gifted' : 'subscription_confirmed',
          to: cleanEmail,
          variables: buildSubscriptionEmailVariables(newSub),
          ...(isGifted && customSubject.trim() ? { subjectOverride: customSubject.trim() } : {}),
          ...(isGifted && customBody.trim() ? { bodyOverride: customBody.trim() } : {}),
          isTest: false,
        }).catch(() => ({ sent: false }));
        emailSent = Boolean(mailRes?.sent);
        if (isGifted && emailSent) {
          newSub = { ...newSub, giftAnnouncementSentAt: now };
        }
      }

      await onSaveSubscription(newSub);

      showToast(
        isGifted
          ? sendWelcomeEmail
            ? emailSent
              ? `Abonnement offert créé et e-mail d’annonce envoyé à ${fullName} !`
              : `Abonnement offert créé pour ${fullName} (vérifie la configuration SMTP/Brevo pour l’e-mail).`
            : `Abonnement offert créé pour ${fullName} (${isOngoing ? 'continu' : `${durationNum} mois`}, hors CA) !`
          : `Abonné espèces ajouté pour ${fullName} (sans CB) !`
      );
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible d’enregistrer cet abonnement.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#1E1B18]/65 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-sub-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92dvh] bg-[#FCFBF8] rounded-[24px] border border-[#E5DDD0] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-[#21463A] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-xs text-[#F5DFB0] font-medium">
              Mail Club · Attribution sans carte bancaire
            </p>
            <h3
              id="manual-sub-modal-title"
              className="font-editorial text-lg sm:text-xl font-bold text-white leading-snug"
            >
              Offrir un abonnement ou ajouter un abonné espèces
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-[#B82E3D]">
              {errorMsg}
            </div>
          )}

          {/* 1. Attribution Type */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-[#1E1B18]">
              1. Type d’abonnement (sans CB)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleModeSwitch('gift')}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                  mode === 'gift'
                    ? 'bg-[#FFFDF9] border-[#B82E3D] ring-2 ring-[#B82E3D]/15'
                    : 'bg-white border-[#E5DDD0] hover:bg-[#FAF7F2]'
                }`}
              >
                <Gift className="w-5 h-5 text-[#B82E3D] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#1E1B18]">Abonnement offert</p>
                  <p className="text-xs text-[#5C534A] mt-0.5">
                    0,00 € · Jamais compté dans le CA ni le MRR. Débloque jeux, Avent &amp; exclusifs.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleModeSwitch('cash')}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                  mode === 'cash'
                    ? 'bg-[#FFFDF9] border-[#21463A] ring-2 ring-[#21463A]/15'
                    : 'bg-white border-[#E5DDD0] hover:bg-[#FAF7F2]'
                }`}
              >
                <Banknote className="w-5 h-5 text-[#21463A] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#1E1B18]">Abonné espèces / sans CB</p>
                  <p className="text-xs text-[#5C534A] mt-0.5">
                    Idéal pour les abonnés en ville qui règlent en espèces (aucun prélèvement CB).
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* 2. Customer Picker or New Customer */}
          <div className="space-y-3 pt-2 border-t border-[#EFE8DC]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1E1B18]">
                2. Bénéficiaire (compte client)
              </span>
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EFE9DD]">
                <button
                  type="button"
                  onClick={() => setCustomerMode('existing')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    customerMode === 'existing'
                      ? 'bg-white text-[#1E1B18] shadow-2xs'
                      : 'text-[#5C534A] hover:text-[#1E1B18]'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Client existant ({customers.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomerMode('new');
                    setSelectedCustomerId('');
                  }}
                  className={`px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    customerMode === 'new'
                      ? 'bg-white text-[#1E1B18] shadow-2xs'
                      : 'text-[#5C534A] hover:text-[#1E1B18]'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Nouveau client</span>
                </button>
              </div>
            </div>

            {customerMode === 'existing' && (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Rechercher un compte client par nom, e-mail ou ville…"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] focus:border-[#21463A] focus:outline-none"
                  />
                </div>

                {filteredCustomers.length === 0 ? (
                  <p className="text-xs text-[#6E655B] py-2">
                    Aucun compte client trouvé. Passe sur « Nouveau client » pour le créer directement ici.
                  </p>
                ) : (
                  <div className="max-h-36 overflow-y-auto border border-[#E5DDD0] rounded-xl bg-white divide-y divide-[#F2ECE2]">
                    {filteredCustomers.map((c) => {
                      const isSelected = selectedCustomerId === c.id;
                      const displayName =
                        c.fullName || `${c.firstName || ''} ${c.lastName || ''}`.trim() || c.email;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleSelectExistingCustomer(c)}
                          className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                            isSelected ? 'bg-[#EEF6F3]' : 'hover:bg-[#FAF7F2]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#1E1B18] truncate">{displayName}</p>
                            <p className="text-[11px] text-[#6E655B] truncate">
                              {c.email}
                              {c.shippingAddress?.city ? ` · ${c.shippingAddress.city}` : ''}
                            </p>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-[#21463A] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Editable identity & shipping address fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#37322D]">Prénom *</span>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Prénom"
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] focus:border-[#21463A] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#37322D]">Nom</span>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Nom de famille"
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] focus:border-[#21463A] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#37322D]">
                  Adresse e-mail (compte client) *
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="client@exemple.fr"
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] focus:border-[#21463A] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#37322D]">Téléphone (facultatif)</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="06..."
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] focus:border-[#21463A] focus:outline-none"
                />
              </label>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2.5">
              <p className="text-xs font-semibold text-[#21463A] inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#B82E3D]" />
                <span>Adresse postale (ou laisser vide pour remise en main propre)</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={addressLine1}
                  onChange={(e) => setAddressLine1(e.target.value)}
                  placeholder="Adresse (ex : 12 rue des Lilas)"
                  className="sm:col-span-2 w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18]"
                />
                <input
                  type="text"
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  placeholder="Complément d’adresse (facultatif)"
                  className="sm:col-span-2 w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18]"
                />
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="Code postal"
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18]"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Ville"
                    className="col-span-2 w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18]"
                  />
                  <input
                    type="text"
                    maxLength={2}
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value.toUpperCase())}
                    placeholder="FR"
                    className="w-full px-2.5 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-center font-semibold text-[#1E1B18]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 3. Formula & Duration */}
          <div className="space-y-3 pt-2 border-t border-[#EFE8DC]">
            <span className="block text-xs font-bold text-[#1E1B18]">
              3. Formule Mail Club &amp; durée
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#37322D]">Formule</span>
                <select
                  value={formulaId}
                  onChange={(e) => {
                    setFormulaId(e.target.value);
                    const f = formulas.find((item) => item.id === e.target.value);
                    if (mode === 'cash' && f) {
                      const base = parseFormulaPriceCents(f);
                      setCashAmountInput((base / 100).toFixed(2).replace('.', ','));
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold text-[#1E1B18]"
                >
                  {formulas.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.priceLabel})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#37322D]">Durée</span>
                <select
                  value={durationOption}
                  onChange={(e) => setDurationOption(e.target.value as DurationOption)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold text-[#1E1B18]"
                >
                  <option value="1">1 mois</option>
                  <option value="2">2 mois</option>
                  <option value="3">3 mois</option>
                  <option value="6">6 mois</option>
                  <option value="12">12 mois (1 an)</option>
                  <option value="ongoing">Mensuel continu (sans date de fin)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#37322D]">1er mois inclus</span>
                <select
                  value={startMonthKey}
                  onChange={(e) => setStartMonthKey(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold text-[#1E1B18]"
                >
                  <option value={currentMonthKey}>
                    {formatMonthKeyLabel(currentMonthKey)} (mois en cours)
                  </option>
                  <option value={nextMonthKey}>
                    {formatMonthKeyLabel(nextMonthKey)} (mois suivant · standard)
                  </option>
                  <option value={afterNextMonthKey}>
                    {formatMonthKeyLabel(afterNextMonthKey)}
                  </option>
                </select>
              </label>
            </div>

            {mode === 'cash' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center p-3.5 rounded-xl bg-white border border-[#E5DDD0]">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#37322D]">
                    Montant espèces (pour ton suivi · €)
                  </span>
                  <input
                    type="text"
                    value={cashAmountInput}
                    onChange={(e) => setCashAmountInput(e.target.value)}
                    placeholder="Ex : 12,00"
                    className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs font-semibold text-[#1E1B18]"
                  />
                </label>
                <label className="inline-flex items-start gap-2 text-xs text-[#37322D] cursor-pointer pt-2 sm:pt-4">
                  <input
                    type="checkbox"
                    checked={excludeFromRevenue}
                    onChange={(e) => setExcludeFromRevenue(e.target.checked)}
                    className="mt-0.5 rounded accent-[#21463A] w-4 h-4 cursor-pointer shrink-0"
                  />
                  <span>
                    <strong>Exclure du CA / MRR en ligne</strong> (coché par défaut pour ne pas
                    fausser le CA boutique)
                  </span>
                </label>
              </div>
            )}

            {/* Coverage summary */}
            <div className="px-4 py-3 rounded-xl bg-[#EEF6F3] border border-[#C6DAD2] text-xs text-[#1D3B31] flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-semibold">
                <Calendar className="w-4 h-4 text-[#21463A] shrink-0" />
                <span>
                  {isOngoing
                    ? `À partir de ${startMonthLabel} (continu, sans prélèvement CB)`
                    : durationNum === 1
                      ? `Mois couvert : ${startMonthLabel} (1 mois)`
                      : `Période couverte : ${startMonthLabel} → ${endMonthLabel} (${durationNum} mois)`}
                </span>
              </div>
              <span className="font-bold text-[#B82E3D]">
                {mode === 'gift'
                  ? '0,00 € · Exclu du CA'
                  : `${formatPriceCents(parsedCashCents, currency)}${
                      excludeFromRevenue ? ' · Exclu du CA en ligne' : ''
                    }`}
              </span>
            </div>
          </div>

          {/* 4. Gift reason, personal message & announcement email */}
          <div className="space-y-3 pt-2 border-t border-[#EFE8DC]">
            {mode === 'gift' && (
              <div className="space-y-2.5">
                <span className="block text-xs font-bold text-[#1E1B18]">
                  4. Motif de l’accès offert (précisé dans l’e-mail envoyé au client)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {GIFT_REASON_OPTIONS.map((opt) => {
                    const active = giftReason === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGiftReason(opt.id)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                          active
                            ? 'bg-[#FFF7F5] border-[#B82E3D] ring-2 ring-[#B82E3D]/15'
                            : 'bg-white border-[#E5DDD0] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#1E1B18]">
                          {opt.id === 'contest_prize' ? (
                            <Trophy className="w-3.5 h-3.5 text-[#C99A3B] shrink-0" />
                          ) : opt.id === 'off_site_subscriber' ? (
                            <UserCheck className="w-3.5 h-3.5 text-[#21463A] shrink-0" />
                          ) : (
                            <Gift className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                          )}
                          <span>{opt.label}</span>
                        </div>
                        <p className="text-[11px] text-[#5C534A] leading-snug">
                          {opt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#37322D]">
                    Message personnalisé inclus dans l’e-mail (facultatif)
                  </span>
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={giftPersonalMessage}
                    onChange={(e) => setGiftPersonalMessage(e.target.value)}
                    placeholder={
                      giftReason === 'contest_prize'
                        ? 'Ex : Bravo pour ta victoire au concours de Noël !'
                        : giftReason === 'off_site_subscriber'
                        ? 'Ex : Comme tu es déjà abonné(e) en direct, voici ton accès offert au site !'
                        : 'Ex : Merci infiniment pour ton soutien !'
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] resize-none"
                  />
                </label>
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#37322D]">
                Note interne (non visible par le client · facultatif)
              </span>
              <input
                type="text"
                maxLength={400}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder={
                  mode === 'gift'
                    ? 'Ex : Gagnante jeu concours Instagram / abonnée Patreon'
                    : 'Ex : Abonnée en ville — paiement espèces en main propre'
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18]"
              />
            </label>

            <div className="rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E1B18] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendWelcomeEmail}
                    onChange={(e) => setSendWelcomeEmail(e.target.checked)}
                    className="rounded accent-[#21463A] w-4 h-4 cursor-pointer"
                  />
                  <Mail className="w-3.5 h-3.5 text-[#21463A] shrink-0" />
                  <span>
                    {mode === 'gift'
                      ? 'Envoyer l’e-mail d’annonce au bénéficiaire (formule, durée & motif)'
                      : 'Envoyer un e-mail de bienvenue Mail Club au bénéficiaire'}
                  </span>
                </label>
                {mode === 'gift' && sendWelcomeEmail && (
                  <button
                    type="button"
                    onClick={() => setShowEmailPreview((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#D6CEC2] hover:bg-[#EEF6F3] text-[11px] font-bold text-[#21463A] cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    <span>{showEmailPreview ? 'Masquer l’aperçu' : 'Aperçu / modifier'}</span>
                  </button>
                )}
              </div>

              {mode === 'gift' && sendWelcomeEmail && showEmailPreview && (
                <div className="space-y-2 pt-2 border-t border-[#E5DDD0]">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#5C534A]">
                      Objet de l’e-mail (modifiable pour cet envoi)
                    </span>
                    <input
                      type="text"
                      value={customSubject}
                      onChange={(e) => setCustomSubject(e.target.value)}
                      placeholder={effectiveGiftSubjectPreview}
                      className="w-full px-3 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs text-[#1E1B18]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#5C534A]">
                      Contenu de l’e-mail (laisser vide pour utiliser le texte pré-rempli ci-dessous)
                    </span>
                    <textarea
                      rows={6}
                      value={customBody}
                      onChange={(e) => setCustomBody(e.target.value)}
                      placeholder={effectiveGiftBodyPreview}
                      className="w-full px-3 py-2 rounded-lg border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] leading-relaxed"
                    />
                  </label>
                  {!customBody.trim() && (
                    <div className="p-2.5 rounded-lg bg-white border border-[#E5DDD0] text-[11px] text-[#37322D] whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                      <p className="font-bold text-[#21463A] mb-1">
                        Objet : {effectiveGiftSubjectPreview}
                      </p>
                      {effectiveGiftBodyPreview}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-[#EFE8DC] flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#5C534A] cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-[#21463A] hover:bg-[#18352C] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : mode === 'gift' ? (
                <Gift className="w-3.5 h-3.5" />
              ) : (
                <Banknote className="w-3.5 h-3.5" />
              )}
              <span>
                {mode === 'gift' ? 'Offrir cet abonnement' : 'Ajouter cet abonné espèces'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
