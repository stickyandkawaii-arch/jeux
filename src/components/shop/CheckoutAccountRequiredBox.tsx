import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  auth,
  createUserWithEmailAndPassword,
  googleProvider,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
} from '../../firebase';
import { ShopCustomerAddress, ShopCustomerProfile } from '../../types';
import { getOrCreateLoyaltyAccount } from '../../utils/loyaltyService';
import { useSiteTheme } from '../../utils/siteTheme';
import { CandyCaneRibbonTrim, HollySprigCorner } from '../common/ChristmasThemeDecor';

export interface SecurePasswordCheckResult {
  valid: boolean;
  score: number;
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
  };
  strengthLabel: 'Faible' | 'Moyen' | 'Bon' | 'Très sécurisé';
  errorMessage?: string;
}

export function validateSecurePassword(password: string): SecurePasswordCheckResult {
  const pwd = password || '';
  const checks = {
    minLength: pwd.length >= 8,
    hasUpper: /[A-Z]/.test(pwd),
    hasLower: /[a-z]/.test(pwd),
    hasNumber: /[0-9]/.test(pwd),
    hasSpecial: /[^A-Za-z0-9]/.test(pwd),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const valid =
    checks.minLength &&
    checks.hasUpper &&
    checks.hasLower &&
    checks.hasNumber &&
    checks.hasSpecial;

  const strengthLabel: SecurePasswordCheckResult['strengthLabel'] =
    score >= 5 ? 'Très sécurisé' : score >= 4 ? 'Bon' : score >= 2 ? 'Moyen' : 'Faible';

  let errorMessage: string | undefined;
  if (!valid) {
    errorMessage =
      'Ton mot de passe doit contenir au moins 8 caractères, 1 majuscule, 1 minuscule, 1 chiffre et 1 caractère spécial (ex : ! @ # ?).';
  }

  return { valid, score, checks, strengthLabel, errorMessage };
}

export async function authenticateOrRegisterCheckoutAccount(params: {
  mode: 'signup' | 'login';
  email: string;
  password: string;
  confirmPassword?: string;
  birthDate?: string;
  firstName?: string;
  lastName?: string;
  customer?: Partial<ShopCustomerAddress>;
  onSaveCustomerProfile?: (profile: ShopCustomerProfile) => Promise<void> | void;
}): Promise<{ uid: string; email: string }> {
  const cleanEmail = (params.email || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Merci d’indiquer une adresse e-mail valide pour ton compte client.');
  }

  if (params.mode === 'signup') {
    const check = validateSecurePassword(params.password);
    if (!check.valid) {
      throw new Error(check.errorMessage || 'Mot de passe trop faible.');
    }
    if (
      typeof params.confirmPassword === 'string' &&
      params.password !== params.confirmPassword
    ) {
      throw new Error('La confirmation du mot de passe ne correspond pas.');
    }

    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, params.password);
      const now = Date.now();
      const explicitFirst = (params.firstName || '').trim();
      const explicitLast = (params.lastName || '').trim();
      const fullName =
        `${explicitFirst} ${explicitLast}`.trim() ||
        (params.customer?.fullName || cleanEmail.split('@')[0]).trim();
      const parts = fullName.split(/\s+/);
      const firstName = explicitFirst || parts[0] || '';
      const lastName = explicitLast || parts.slice(1).join(' ');

      if (params.onSaveCustomerProfile) {
        const profile: ShopCustomerProfile = {
          id: `cust_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
          uid: cred.user.uid,
          email: cleanEmail,
          firstName,
          lastName,
          fullName,
          ...(params.customer?.phone ? { phone: params.customer.phone.trim() } : {}),
          ...(params.birthDate && params.birthDate.trim() ? { birthDate: params.birthDate.trim() } : {}),
          ...(params.customer?.addressLine1
            ? {
                shippingAddress: {
                  fullName,
                  phone: params.customer.phone?.trim() || '',
                  addressLine1: params.customer.addressLine1.trim(),
                  addressLine2: params.customer.addressLine2?.trim() || '',
                  postalCode: params.customer.postalCode?.trim() || '',
                  city: params.customer.city?.trim() || '',
                  countryCode: params.customer.countryCode || 'FR',
                },
              }
            : {}),
          newsletterSubscribed: false,
          createdAt: now,
          updatedAt: now,
        };
        await Promise.resolve(params.onSaveCustomerProfile(profile)).catch(() => {});
      }

      try {
        getOrCreateLoyaltyAccount(cleanEmail, fullName);
      } catch {
        // non-blocking
      }

      try {
        await sendEmailVerification(cred.user);
      } catch {
        // optional email verification
      }

      return { uid: cred.user.uid, email: cleanEmail };
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/email-already-in-use') {
        throw new Error(
          'Un compte existe déjà avec cet e-mail. Cliquez sur « J’ai déjà un compte » pour vous connecter.'
        );
      }
      if (code === 'auth/weak-password') {
        throw new Error('Mot de passe trop faible. Merci de choisir un mot de passe plus sécurisé.');
      }
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'La création par e-mail/mot de passe nécessite son activation dans Firebase Auth. Tu peux aussi utiliser « Continuer avec Google » ci-dessous.'
        );
      }
      throw new Error(err?.message || 'Impossible de créer ton compte client pour le moment.');
    }
  }

  // Login mode
  if (!params.password) {
    throw new Error('Merci de saisir ton mot de passe pour te connecter à ton compte client.');
  }
  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, params.password);
    return { uid: cred.user.uid, email: (cred.user.email || cleanEmail).toLowerCase() };
  } catch (err: any) {
    const code = err?.code || '';
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      throw new Error('Adresse e-mail ou mot de passe incorrect.');
    }
    if (code === 'auth/operation-not-allowed') {
      throw new Error(
        'La connexion par mot de passe nécessite son activation dans Firebase Auth. Tu peux utiliser « Continuer avec Google ».'
      );
    }
    throw new Error(err?.message || 'Connexion impossible pour le moment.');
  }
}

interface CheckoutAccountRequiredBoxProps {
  isLoggedIn: boolean;
  loggedInEmail?: string;
  allowGuest?: boolean;
  mode: 'guest' | 'signup' | 'login';
  onChangeMode: (m: 'guest' | 'signup' | 'login') => void;
  email: string;
  onChangeEmail: (value: string) => void;
  password: string;
  onChangePassword: (value: string) => void;
  confirmPassword: string;
  onChangeConfirmPassword: (value: string) => void;
  birthDate?: string;
  onChangeBirthDate?: (value: string) => void;
  disabled?: boolean;
  onGoogleSuccess?: (user: { uid: string; email: string; displayName?: string | null }) => void;
  reasonText?: string;
}

export const CheckoutAccountRequiredBox: React.FC<CheckoutAccountRequiredBoxProps> = ({
  isLoggedIn,
  loggedInEmail,
  allowGuest = false,
  mode,
  onChangeMode,
  email,
  onChangeEmail,
  password,
  onChangePassword,
  confirmPassword,
  onChangeConfirmPassword,
  birthDate = '',
  onChangeBirthDate,
  disabled = false,
  onGoogleSuccess,
  reasonText,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  const effectiveMode = !allowGuest && mode === 'guest' ? 'signup' : mode;

  const pwdCheck = validateSecurePassword(password);
  const passwordsMatch = Boolean(confirmPassword) && password === confirmPassword;

  const handleGoogleQuickSignIn = async () => {
    setGoogleError(null);
    setGoogleBusy(true);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      const userEmail = (res.user.email || '').trim().toLowerCase();
      if (userEmail) {
        onChangeEmail(userEmail);
      }
      onGoogleSuccess?.({
        uid: res.user.uid,
        email: userEmail,
        displayName: res.user.displayName,
      });
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        setGoogleError('Connexion Google annulée ou bloquée par le navigateur.');
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  if (isLoggedIn && loggedInEmail) {
    return (
      <section className="relative overflow-hidden rounded-[22px] border-2 border-[#21463A]/40 bg-[#EEF6F3] shadow-2xs">
        {isNoel && <CandyCaneRibbonTrim className="shrink-0" />}
        {isNoel && <HollySprigCorner className="top-1 right-1 !w-8 !h-8 opacity-75 pointer-events-none" />}
        <div className={`p-4 sm:p-5 flex items-start gap-3.5 ${isNoel ? 'pr-11 sm:pr-12' : ''}`}>
          <div className="w-10 h-10 rounded-2xl bg-[#21463A] text-white flex items-center justify-center shrink-0 shadow-xs">
            <CheckCircle2 className="w-5 h-5 text-[#FBE192]" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#21463A] text-white text-[10px] font-extrabold uppercase tracking-wider">
                Compte client connecté
              </span>
              <button
                type="button"
                onClick={() => auth.signOut()}
                className="text-[11px] font-bold text-[#B82E3D] hover:underline cursor-pointer"
              >
                Changer / Déconnexion
              </button>
            </div>
            <p className="text-sm sm:text-base font-bold text-[#1E1B18] break-all">{loggedInEmail}</p>
            <p className="text-xs text-[#425B51] leading-relaxed">
              Ta commande sera automatiquement rattachée à ton compte pour suivre son expédition et cumuler tes points fidélité.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Options de commande : Invité ou Compte client"
      className="relative overflow-hidden rounded-[24px] border-2 border-[#21463A] bg-gradient-to-br from-[#F2F8F5] via-[#FFFFFF] to-[#FAF6EE] shadow-sm"
    >
      {isNoel && <CandyCaneRibbonTrim className="shrink-0" />}
      {isNoel && <HollySprigCorner className="top-1 right-1 !w-8 !h-8 opacity-75 pointer-events-none" />}

      <div className="p-5 sm:p-6 space-y-4">

      {/* Distinct Header */}
      <div className={`flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#D4E0DC] ${isNoel ? 'pr-10 sm:pr-12' : ''}`}>
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[#21463A] text-[#FBE192] flex items-center justify-center shrink-0 shadow-xs">
            {effectiveMode === 'guest' ? <UserCheck className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
          </div>
          <div className="space-y-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#21463A] text-white text-[10px] font-extrabold uppercase tracking-wider">
              {allowGuest
                ? effectiveMode === 'guest'
                  ? 'Mode Invité · Commande rapide'
                  : 'Compte client · Optionnel'
                : 'Compte obligatoire · Abonnement'}
            </span>
            <h3 className="font-editorial text-lg font-bold text-[#21463A] leading-snug">
              {effectiveMode === 'guest'
                ? 'Commander en tant qu’invité (Sans compte)'
                : effectiveMode === 'signup'
                ? 'Création de ton compte client'
                : 'Connexion à ton compte client'}
            </h3>
            <p className="text-xs text-[#4B5550] leading-relaxed">
              {allowGuest
                ? effectiveMode === 'guest'
                  ? 'Aucun mot de passe ni création de compte requis. Renseigne simplement tes coordonnées ci-dessous pour recevoir ta confirmation et le suivi de commande.'
                  : effectiveMode === 'signup'
                  ? 'Définis un mot de passe sécurisé pour créer ton compte client, retrouver ton historique d’achats et cumuler tes points fidélité (optionnel).'
                  : 'Connecte-toi pour charger automatiquement tes coordonnées enregistrées.'
                : reasonText ||
                  'La commande en tant qu’invité est disponible sur les articles de la boutique, mais la création d’un compte client est obligatoire pour ton abonnement au Club Papeterie afin de pouvoir gérer tes expéditions mensuelles, mettre en pause ou résilier en toute autonomie.'}
            </p>
          </div>
        </div>
      </div>

      {/* Mode Switch: Invité / Créer un compte / J'ai déjà un compte */}
      <div className={`grid grid-cols-1 ${allowGuest ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2 p-1.5 rounded-xl bg-[#EAF2EE] border border-[#CFE0D8]`}>
        {allowGuest && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChangeMode('guest')}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
              effectiveMode === 'guest'
                ? 'bg-[#21463A] text-white shadow-xs'
                : 'text-[#21463A] hover:bg-white/60'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Mode Invité</span>
          </button>
        )}
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChangeMode('signup')}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
            effectiveMode === 'signup'
              ? 'bg-[#21463A] text-white shadow-xs'
              : 'text-[#21463A] hover:bg-white/60'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Créer mon compte {allowGuest ? '(Optionnel)' : ''}</span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChangeMode('login')}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
            effectiveMode === 'login'
              ? 'bg-[#21463A] text-white shadow-xs'
              : 'text-[#21463A] hover:bg-white/60'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>J’ai déjà un compte</span>
        </button>
      </div>

      {/* Mode Guest Content */}
      {effectiveMode === 'guest' && (
        <div className="p-4 rounded-2xl bg-white border border-[#D5E3DC] space-y-2.5 text-xs text-[#21463A] shadow-2xs">
          <div className="flex items-start gap-2.5">
            <Check className="w-4 h-4 text-[#21463A] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold text-[#21463A]">
                Mode Invité sélectionné · Aucun mot de passe requis
              </p>
              <p className="text-[#455F55] leading-relaxed text-[11.5px]">
                Tu peux commander immédiatement. Indique simplement ton adresse e-mail dans la section 1 ci-dessous pour recevoir le suivi de colis et ta facture.
              </p>
            </div>
          </div>
          <div className="pt-2 border-t border-[#EAEFEA] flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-[#687B73]">Envie de conserver tes informations et cumuler des points ?</span>
            <button
              type="button"
              onClick={() => onChangeMode('signup')}
              className="font-bold text-[#B82E3D] hover:underline cursor-pointer inline-flex items-center gap-1"
            >
              Créer un compte client (Optionnel) →
            </button>
          </div>
        </div>
      )}

      {/* Email + Secure Password Fields (for Signup or Login) */}
      {effectiveMode !== 'guest' && (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-bold text-[#1E1B18] inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#21463A]" />
              <span>Adresse e-mail de ton compte *</span>
            </span>
            <input
              type="email"
              required
              disabled={disabled}
              autoComplete="email"
              value={email}
              onChange={(e) => onChangeEmail(e.target.value)}
              placeholder="toi@exemple.fr"
              className="w-full px-3.5 py-2.5 bg-white border border-[#C6D6CF] focus:border-[#21463A] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
            />
          </label>

          <div className={`grid grid-cols-1 ${effectiveMode === 'signup' ? 'sm:grid-cols-2' : ''} gap-3`}>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18] inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#21463A]" />
                <span>{effectiveMode === 'signup' ? 'Mot de passe sécurisé *' : 'Ton mot de passe *'}</span>
              </span>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  required
                  disabled={disabled}
                  autoComplete={effectiveMode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => onChangePassword(e.target.value)}
                  placeholder={effectiveMode === 'signup' ? '8+ car., Maj, chiffre, symbole' : '••••••••'}
                  className="w-full pl-3.5 pr-10 py-2.5 bg-white border border-[#C6D6CF] focus:border-[#21463A] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C534A] hover:text-[#21463A] cursor-pointer"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            {effectiveMode === 'signup' && (
              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">Confirmer le mot de passe *</span>
                <div className="relative">
                  <input
                    type={showConfirmPwd ? 'text' : 'password'}
                    required
                    disabled={disabled}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => onChangeConfirmPassword(e.target.value)}
                    placeholder="Répète ton mot de passe"
                    className="w-full pl-3.5 pr-10 py-2.5 bg-white border border-[#C6D6CF] focus:border-[#21463A] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPwd((v) => !v)}
                    aria-label={showConfirmPwd ? 'Masquer la confirmation' : 'Afficher la confirmation'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C534A] hover:text-[#21463A] cursor-pointer"
                  >
                    {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {confirmPassword.length > 0 && (
                  <p
                    className={`text-[11px] font-semibold ${
                      passwordsMatch ? 'text-emerald-700' : 'text-[#B82E3D]'
                    }`}
                  >
                    {passwordsMatch
                      ? '✓ Les mots de passe correspondent'
                      : 'Les deux mots de passe ne sont pas identiques'}
                  </p>
                )}
              </label>
            )}
          </div>

          {/* Live Password Security Meter (Signup mode) */}
          {effectiveMode === 'signup' && (
            <div className="p-3 rounded-xl bg-white/90 border border-[#DCE6E1] space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-[#5C534A] inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#21463A]" />
                  <span>Sécurité du mot de passe</span>
                </span>
                <span
                  className={`font-bold ${
                    pwdCheck.score >= 5
                      ? 'text-emerald-700'
                      : pwdCheck.score >= 3
                      ? 'text-amber-700'
                      : 'text-[#B82E3D]'
                  }`}
                >
                  {password ? pwdCheck.strengthLabel : 'À définir'}
                </span>
              </div>

              <div className="h-1.5 rounded-full bg-[#ECE7DE] overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    pwdCheck.score >= 5
                      ? 'bg-emerald-600'
                      : pwdCheck.score >= 3
                      ? 'bg-amber-500'
                      : 'bg-[#B82E3D]'
                  }`}
                  style={{ width: `${(pwdCheck.score / 5) * 100}%` }}
                />
              </div>

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {[
                  { ok: pwdCheck.checks.minLength, label: '8+ caractères' },
                  { ok: pwdCheck.checks.hasUpper, label: '1 majuscule' },
                  { ok: pwdCheck.checks.hasLower, label: '1 minuscule' },
                  { ok: pwdCheck.checks.hasNumber, label: '1 chiffre' },
                  { ok: pwdCheck.checks.hasSpecial, label: '1 symbole (!@#?)' },
                ].map((rule) => (
                  <span
                    key={rule.label}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                      rule.ok
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-[#FAF7F2] text-[#6E655B] border-[#E5DDD0]'
                    }`}
                  >
                    {rule.ok && <Check className="w-2.5 h-2.5" />}
                    <span>{rule.label}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Optional birth date for birthday promo email */}
          {effectiveMode === 'signup' && onChangeBirthDate && (
            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">
                Date d’anniversaire{' '}
                <span className="font-normal text-[#5C534A]">(facultatif · pour recevoir un code promo cadeau ce jour-là)</span>
              </span>
              <input
                type="date"
                disabled={disabled}
                value={birthDate}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => onChangeBirthDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#C6D6CF] focus:border-[#21463A] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60 tabular-nums"
              />
            </label>
          )}

          {/* Allow switching back to Guest mode */}
          {allowGuest && (
            <div className="pt-1 flex items-center justify-end">
              <button
                type="button"
                onClick={() => onChangeMode('guest')}
                className="text-xs font-bold text-[#5C534A] hover:text-[#21463A] hover:underline cursor-pointer"
              >
                ← Préférer commander sans compte (Mode Invité)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Quick Google Auth Alternative */}
      {effectiveMode !== 'guest' && (
        <div className="pt-1 space-y-2">
          <div className="flex items-center gap-2.5 text-[11px] text-[#6E655B]">
            <span className="h-px flex-1 bg-[#D4E0DC]" />
            <span>ou connexion instantanée</span>
            <span className="h-px flex-1 bg-[#D4E0DC]" />
          </div>

          <button
            type="button"
            disabled={disabled || googleBusy}
            onClick={handleGoogleQuickSignIn}
            className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#C6D6CF] text-xs font-bold text-[#1E1B18] transition-colors cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span className="w-4 h-4 rounded-full bg-[#1A73E8] text-white text-[10px] font-black inline-flex items-center justify-center">
              G
            </span>
            <span>{googleBusy ? 'Connexion Google…' : 'Continuer avec mon compte Google'}</span>
          </button>

          {googleError && (
            <p className="text-[11px] font-semibold text-[#B82E3D] flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{googleError}</span>
            </p>
          )}
        </div>
      )}
      </div>
    </section>
  );
};
