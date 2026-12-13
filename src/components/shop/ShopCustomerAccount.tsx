import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  User,
  AlertCircle,
  Award,
  Gift,
} from 'lucide-react';
import { getOrCreateLoyaltyAccount, loadLoyaltyAccounts } from '../../utils/loyaltyService';
import {
  auth,
  createUserWithEmailAndPassword,
  firebaseSignOut,
  googleProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from '../../firebase';
import {
  ShopCustomerProfile,
  ShopCustomerSavedAddress,
  ShopNewsletterSubscriber,
  ShopOrder,
} from '../../types';
import {
  ORDER_STATUS_META,
  formatPriceCents,
} from '../../data/defaultShopSettings';
import { isAdminEmail } from '../../utils/categoriesAndUrls';

interface ShopCustomerAccountProps {
  currentUserEmail: string;
  currentUserUid?: string;
  customerProfile: ShopCustomerProfile | null;
  newsletterSub: ShopNewsletterSubscriber | null;
  orders: ShopOrder[];
  cartCount: number;
  currency?: string;
  onSaveCustomerProfile: (profile: ShopCustomerProfile) => Promise<void> | void;
  onUpdateNewsletter: (params: {
    email: string;
    firstName?: string;
    lastName?: string;
    subscribed: boolean;
    source: ShopNewsletterSubscriber['source'];
    unsubReason?: string;
  }) => Promise<void> | void;
  onOpenBV?: () => void;
  onOpenCart?: () => void;
  onBackToShop: () => void;
}

export const ShopCustomerAccount: React.FC<ShopCustomerAccountProps> = ({
  currentUserEmail,
  currentUserUid,
  customerProfile,
  newsletterSub,
  orders,
  cartCount,
  currency = 'EUR',
  onSaveCustomerProfile,
  onUpdateNewsletter,
  onOpenBV,
  onOpenCart,
  onBackToShop,
}) => {
  const isSignedIn = Boolean(currentUserEmail);
  const isAdmin = isAdminEmail(currentUserEmail);

  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [firstNameInput, setFirstNameInput] = useState('');
  const [lastNameInput, setLastNameInput] = useState('');
  const [birthDateInput, setBirthDateInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [addressLine1Input, setAddressLine1Input] = useState('');
  const [addressLine2Input, setAddressLine2Input] = useState('');
  const [postalCodeInput, setPostalCodeInput] = useState('');
  const [cityInput, setCityInput] = useState('');
  const [countryCodeInput, setCountryCodeInput] = useState<'FR' | 'BE' | 'CH' | 'LU' | 'EU' | 'WORLD'>('FR');
  const [newsletterOptInSignup, setNewsletterOptInSignup] = useState(false); // STRICTEMENT NON COCHÉE PAR DÉFAUT (RGPD)
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);

  const [activeSubTab, setActiveSubTab] = useState<'profile' | 'orders' | 'loyalty' | 'newsletter'>('profile');

  // Profile & Address edit state
  const [firstName, setFirstName] = useState(customerProfile?.firstName || '');
  const [lastName, setLastName] = useState(customerProfile?.lastName || '');
  const [phone, setPhone] = useState(customerProfile?.phone || '');
  const [birthDate, setBirthDate] = useState(customerProfile?.birthDate || '');
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  const [showAddAddress, setShowAddAddress] = useState(false);
  const [newAddr, setNewAddr] = useState<Omit<ShopCustomerSavedAddress, 'id'>>({
    label: 'Maison',
    fullName: customerProfile?.fullName || '',
    phone: customerProfile?.phone || '',
    addressLine1: '',
    addressLine2: '',
    postalCode: '',
    city: '',
    countryCode: 'FR',
    isDefault: (customerProfile?.savedAddresses?.length || 0) === 0,
  });

  const customerOrders = useMemo(() => {
    const lowEmail = (currentUserEmail || '').trim().toLowerCase();
    return orders
      .filter((o) => {
        if (currentUserUid && o.customerUid && o.customerUid === currentUserUid) return true;
        return (o.customer?.email || '').trim().toLowerCase() === lowEmail;
      })
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [orders, currentUserEmail, currentUserUid]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    if (!emailInput.trim() || !passwordInput) {
      setAuthError('Merci de saisir votre e-mail et votre mot de passe.');
      return;
    }
    setAuthBusy(true);
    try {
      await signInWithEmailAndPassword(auth, emailInput.trim(), passwordInput);
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setAuthError('E-mail ou mot de passe incorrect.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError('La connexion par e-mail/mot de passe doit être activée dans Firebase Authentication.');
      } else {
        setAuthError(err?.message || 'Impossible de vous connecter pour le moment.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    if (!firstNameInput.trim() || !emailInput.trim() || passwordInput.length < 6) {
      setAuthError('Prénom, e-mail valide et mot de passe (6 caractères minimum) requis.');
      return;
    }
    if (!addressLine1Input.trim() || !postalCodeInput.trim() || !cityInput.trim()) {
      setAuthError('Merci de renseigner votre adresse de livraison (rue, code postal et ville).');
      return;
    }
    setAuthBusy(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, emailInput.trim(), passwordInput);
      const now = Date.now();
      const cleanEmail = emailInput.trim().toLowerCase();
      const shippingAddr = {
        fullName: `${firstNameInput.trim()} ${lastNameInput.trim()}`.trim(),
        phone: phoneInput.trim(),
        addressLine1: addressLine1Input.trim(),
        addressLine2: addressLine2Input.trim() || undefined,
        postalCode: postalCodeInput.trim(),
        city: cityInput.trim(),
        countryCode: countryCodeInput,
      };
      const savedAddress: ShopCustomerSavedAddress = {
        id: `addr_${now}`,
        label: 'Adresse de livraison principale',
        fullName: shippingAddr.fullName,
        phone: shippingAddr.phone,
        addressLine1: shippingAddr.addressLine1,
        addressLine2: shippingAddr.addressLine2,
        postalCode: shippingAddr.postalCode,
        city: shippingAddr.city,
        countryCode: shippingAddr.countryCode,
        isDefault: true,
      };

      const newProfile: ShopCustomerProfile = {
        id: cleanEmail.replace(/[^a-z0-9@._-]/g, '_'),
        uid: cred.user.uid,
        email: cleanEmail,
        firstName: firstNameInput.trim(),
        lastName: lastNameInput.trim(),
        fullName: `${firstNameInput.trim()} ${lastNameInput.trim()}`.trim(),
        phone: phoneInput.trim(),
        ...(birthDateInput.trim() ? { birthDate: birthDateInput.trim() } : {}),
        shippingAddress: shippingAddr,
        savedAddresses: [savedAddress],
        newsletterSubscribed: newsletterOptInSignup,
        newsletterOptIn: newsletterOptInSignup,
        ...(newsletterOptInSignup ? { newsletterConsentAt: now, newsletterSource: 'account_signup' } : {}),
        abandonedCartEmailOptIn: newsletterOptInSignup,
        ...(newsletterOptInSignup ? { abandonedCartOptInAt: now } : {}),
        createdAt: now,
        updatedAt: now,
      };
      await onSaveCustomerProfile(newProfile);
      try {
        getOrCreateLoyaltyAccount(cleanEmail, newProfile.fullName);
      } catch (e) {}

      if (newsletterOptInSignup) {
        await onUpdateNewsletter({
          email: cleanEmail,
          firstName: firstNameInput.trim(),
          lastName: lastNameInput.trim(),
          subscribed: true,
          source: 'account_signup',
        });
      }
      try {
        await sendEmailVerification(cred.user);
      } catch (e) {}
      setAuthInfo('Compte créé avec succès ! +50 points de fidélité vous ont été crédités.');
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/email-already-in-use') {
        setAuthError('Un compte existe déjà avec cet e-mail. Essayez de vous connecter ou réinitialisez votre mot de passe.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError('La création de compte e-mail/mot de passe nécessite son activation dans la console Firebase Auth.');
      } else {
        setAuthError(err?.message || 'Erreur lors de la création du compte.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    if (!emailInput.trim()) {
      setAuthError('Saisissez votre adresse e-mail.');
      return;
    }
    setAuthBusy(true);
    try {
      await sendPasswordResetEmail(auth, emailInput.trim());
      setAuthInfo('Si un compte existe avec cet e-mail, un lien de réinitialisation vient d’être envoyé.');
    } catch (err: any) {
      setAuthError(err?.message || 'Impossible d’envoyer l’e-mail de réinitialisation.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      setAuthError(err?.message || 'Connexion Google annulée ou bloquée.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveProfileDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserEmail) return;
    const now = Date.now();
    const cleanEmail = currentUserEmail.trim().toLowerCase();
    const base: ShopCustomerProfile = customerProfile || {
      id: cleanEmail.replace(/[^a-z0-9@._-]/g, '_'),
      ...(currentUserUid ? { uid: currentUserUid } : {}),
      email: cleanEmail,
      savedAddresses: [],
      newsletterOptIn: false,
      abandonedCartEmailOptIn: false,
      createdAt: now,
      updatedAt: now,
    };
    const next: ShopCustomerProfile = {
      ...base,
      ...(currentUserUid ? { uid: currentUserUid } : {}),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      fullName: `${firstName.trim()} ${lastName.trim()}`.trim() || base.fullName,
      phone: phone.trim(),
      ...(birthDate.trim() ? { birthDate: birthDate.trim() } : { birthDate: '' }),
      updatedAt: now,
    };
    await onSaveCustomerProfile(next);
    setProfileSavedMsg('Vos informations ont été enregistrées.');
    setTimeout(() => setProfileSavedMsg(null), 2500);
  };

  const handleAddSavedAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddr.fullName.trim() || !newAddr.addressLine1.trim() || !newAddr.postalCode.trim() || !newAddr.city.trim()) {
      return;
    }
    const now = Date.now();
    const cleanEmail = currentUserEmail.trim().toLowerCase();
    const base: ShopCustomerProfile = customerProfile || {
      id: cleanEmail.replace(/[^a-z0-9@._-]/g, '_'),
      ...(currentUserUid ? { uid: currentUserUid } : {}),
      email: cleanEmail,
      savedAddresses: [],
      newsletterOptIn: false,
      abandonedCartEmailOptIn: false,
      createdAt: now,
      updatedAt: now,
    };
    const created: ShopCustomerSavedAddress = {
      ...newAddr,
      id: `addr_${now}`,
    };
    const prevList = base.savedAddresses || [];
    const nextList = created.isDefault
      ? [...prevList.map((a) => ({ ...a, isDefault: false })), created]
      : [...prevList, created];

    await onSaveCustomerProfile({
      ...base,
      savedAddresses: nextList,
      updatedAt: now,
    });
    setShowAddAddress(false);
    setNewAddr({
      label: 'Livraison',
      fullName: base.fullName || '',
      phone: base.phone || '',
      addressLine1: '',
      addressLine2: '',
      postalCode: '',
      city: '',
      countryCode: 'FR',
      isDefault: false,
    });
  };

  const handleRemoveAddress = async (addrId: string) => {
    if (!customerProfile) return;
    await onSaveCustomerProfile({
      ...customerProfile,
      savedAddresses: (customerProfile.savedAddresses || []).filter((a) => a.id !== addrId),
      updatedAt: Date.now(),
    });
  };

  // =========================================================================
  // LOGGED-OUT VIEW: LOGIN / SIGNUP / RESET
  // =========================================================================
  if (!isSignedIn) {
    return (
      <div className="max-w-[680px] mx-auto px-4 sm:px-8 py-10 space-y-6">
        <div className="bg-white border border-[#E5DDD0] rounded-[28px] p-6 sm:p-8 shadow-sm space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] text-[#C83E4D] flex items-center justify-center mx-auto">
              <User className="w-6 h-6" />
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#6E3B63]">
              {authMode === 'signup'
                ? 'Créer mon compte client'
                : authMode === 'reset'
                ? 'Mot de passe oublié'
                : 'Me connecter à mon compte'}
            </h1>
            <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
              Retrouvez votre historique de commandes, vos adresses enregistrées, votre panier et vos préférences newsletter.
            </p>
          </div>

          {authError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-[#C83E4D] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {authInfo && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-[#21463A] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authInfo}</span>
            </div>
          )}

          {authMode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Adresse e-mail</span>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="vous@exemple.com"
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Mot de passe</span>
                <input
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                />
              </label>
              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-60 text-white text-sm font-bold rounded-full cursor-pointer inline-flex items-center justify-center gap-2"
              >
                {authBusy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                <span>Se connecter</span>
              </button>
            </form>
          )}

          {authMode === 'signup' && (
            <form onSubmit={handleSignup} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1B18]">Prénom *</span>
                  <input
                    type="text"
                    required
                    value={firstNameInput}
                    onChange={(e) => setFirstNameInput(e.target.value)}
                    placeholder="Camille"
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1B18]">Nom</span>
                  <input
                    type="text"
                    value={lastNameInput}
                    onChange={(e) => setLastNameInput(e.target.value)}
                    placeholder="Dupont"
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">
                  Date d’anniversaire{' '}
                  <span className="font-normal text-[#7D746A]">(facultatif · pour recevoir un code promo cadeau ce jour-là)</span>
                </span>
                <input
                  type="date"
                  value={birthDateInput}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setBirthDateInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text tabular-nums"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Adresse e-mail *</span>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="vous@exemple.com"
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Mot de passe (min. 6 caractères) *</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                />
              </label>

              <div className="pt-2 border-t border-[#E5DDD0] space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#6E3B63] uppercase tracking-wider">
                  <Truck className="w-4 h-4 text-[#C83E4D]" />
                  <span>Adresse de livraison par défaut</span>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1B18]">Adresse (numéro et rue) *</span>
                  <input
                    type="text"
                    required
                    value={addressLine1Input}
                    onChange={(e) => setAddressLine1Input(e.target.value)}
                    placeholder="12 rue des Cerisiers"
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1B18]">Complément d'adresse (bâtiment, étage...)</span>
                  <input
                    type="text"
                    value={addressLine2Input}
                    onChange={(e) => setAddressLine2Input(e.target.value)}
                    placeholder="Bât. B, Appt 42, Digicode 1234"
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">Code postal *</span>
                    <input
                      type="text"
                      required
                      value={postalCodeInput}
                      onChange={(e) => setPostalCodeInput(e.target.value)}
                      placeholder="75001"
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">Ville *</span>
                    <input
                      type="text"
                      required
                      value={cityInput}
                      onChange={(e) => setCityInput(e.target.value)}
                      placeholder="Paris"
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">Pays *</span>
                    <select
                      value={countryCodeInput}
                      onChange={(e) => setCountryCodeInput(e.target.value as any)}
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none"
                    >
                      <option value="FR">France métropolitaine</option>
                      <option value="BE">Belgique</option>
                      <option value="CH">Suisse</option>
                      <option value="LU">Luxembourg</option>
                      <option value="EU">Autre Union Européenne</option>
                      <option value="WORLD">International (Monde)</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">Téléphone portable (livraison) *</span>
                    <input
                      type="tel"
                      required
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="06 12 34 56 78"
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                    />
                  </label>
                </div>
              </div>

              {/* RGPD : CASE FACULTATIVE NON COCHÉE PAR DÉFAUT */}
              <label className="flex items-start gap-2.5 p-3 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl text-xs text-[#5C534A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newsletterOptInSignup}
                  onChange={(e) => setNewsletterOptInSignup(e.target.checked)}
                  className="mt-0.5 rounded border-[#D6CEC2] text-[#C83E4D] focus:ring-[#C83E4D]"
                />
                <span>
                  Je souhaite recevoir la newsletter Sticky &amp; Kawaii (nouvelles collections, ventes flash).{' '}
                  <span className="text-[#8E8478]">(Facultatif · désinscription en 1 clic à tout moment)</span>
                </span>
              </label>

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-60 text-white text-sm font-bold rounded-full cursor-pointer inline-flex items-center justify-center gap-2"
              >
                {authBusy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>Créer mon compte</span>
              </button>
            </form>
          )}

          {authMode === 'reset' && (
            <form onSubmit={handlePasswordReset} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Votre adresse e-mail</span>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="vous@exemple.com"
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                />
              </label>
              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 bg-[#1E1B18] hover:bg-[#532989] disabled:opacity-60 text-white text-sm font-bold rounded-full cursor-pointer"
              >
                Envoyer le lien de réinitialisation
              </button>
            </form>
          )}

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#E5DDD0]" />
            <span className="px-3 text-[11px] font-semibold text-[#8E8478] uppercase">ou</span>
            <div className="flex-grow border-t border-[#E5DDD0]" />
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={handleGoogleSignIn}
            className="w-full py-2.5 px-4 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-semibold rounded-full cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <span>Continuer avec Google</span>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DDD0] text-xs">
            {authMode !== 'login' ? (
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                  setAuthInfo(null);
                }}
                className="text-[#C83E4D] font-semibold hover:underline cursor-pointer"
              >
                Déjà client(e) ? Se connecter
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setAuthError(null);
                  setAuthInfo(null);
                }}
                className="text-[#C83E4D] font-semibold hover:underline cursor-pointer"
              >
                Nouveau client ? Créer un compte
              </button>
            )}
            {authMode === 'login' && (
              <button
                type="button"
                onClick={() => {
                  setAuthMode('reset');
                  setAuthError(null);
                  setAuthInfo(null);
                }}
                className="text-[#5C534A] hover:underline cursor-pointer"
              >
                Mot de passe oublié ?
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // AUTHENTICATED CUSTOMER ACCOUNT AREA
  // =========================================================================
  const isNewsletterActive = Boolean(
    newsletterSub ? newsletterSub.subscribed : customerProfile?.newsletterOptIn
  );
  const isCartOptIn = Boolean(customerProfile?.abandonedCartEmailOptIn);

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-8 py-8 space-y-6">
      {/* Header Card */}
      <div className="bg-white border border-[#E5DDD0] rounded-[26px] p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#C83E4D]">Mon Compte Boutique</p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#6E3B63]">
            Bonjour{customerProfile?.firstName ? ` ${customerProfile.firstName}` : ''} !
          </h1>
          <p className="text-xs text-[#5C534A] select-all">{currentUserEmail}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cartCount > 0 && onOpenCart && (
            <button
              type="button"
              onClick={onOpenCart}
              className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-full cursor-pointer"
            >
              Retrouver mon panier ({cartCount})
            </button>
          )}
          {isAdmin && onOpenBV && (
            <button
              type="button"
              onClick={onOpenBV}
              className="px-4 py-2 bg-[#1E1B18] hover:bg-[#532989] text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Bureau de Vente (BV)</span>
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              try { await firebaseSignOut(auth); } catch (e) {}
              try { localStorage.removeItem('gazette_user_email'); } catch (e) {}
              window.location.reload();
            }}
            className="px-4 py-2 bg-white hover:bg-rose-50 border border-[#D6CEC2] text-[#C83E4D] text-xs font-semibold rounded-full cursor-pointer inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Déconnexion</span>
          </button>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'profile', label: 'Mes informations & Adresses', icon: MapPin },
            { id: 'orders', label: `Mes commandes (${customerOrders.length})`, icon: Package },
            { id: 'loyalty', label: 'Programme Fidélité', icon: Sparkles },
            { id: 'newsletter', label: 'Newsletter & Préférences RGPD', icon: Mail },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold border transition-colors cursor-pointer inline-flex items-center gap-2 ${
                active
                  ? 'bg-[#C83E4D] text-white border-[#C83E4D]'
                  : 'bg-white text-[#5C534A] border-[#E5DDD0] hover:text-[#1E1B18]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: PROFILE & ADDRESSES */}
      {activeSubTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveProfileDetails}
            className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs"
          >
            <h2 className="font-editorial text-lg font-bold text-[#1E1B18]">Mes coordonnées</h2>
            {profileSavedMsg && (
              <p className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-[#21463A]">
                {profileSavedMsg}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Prénom</span>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Nom</span>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Téléphone</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="06 00 00 00 00"
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">
                Date d’anniversaire{' '}
                <span className="font-normal text-[#7D746A]">(pour recevoir votre cadeau promo)</span>
              </span>
              <input
                type="date"
                value={birthDate}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text tabular-nums"
              />
            </label>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-bold rounded-full cursor-pointer"
            >
              Enregistrer mes informations
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-editorial text-lg font-bold text-[#1E1B18]">
                Carnet d’adresses ({customerProfile?.savedAddresses?.length || 0})
              </h2>
              <button
                type="button"
                onClick={() => setShowAddAddress((v) => !v)}
                className="px-3.5 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter une adresse</span>
              </button>
            </div>

            {showAddAddress && (
              <form onSubmit={handleAddSavedAddress} className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={newAddr.label}
                    onChange={(e) => setNewAddr((p) => ({ ...p, label: e.target.value }))}
                    placeholder="Libellé (ex : Maison, Bureau)"
                    className="px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={newAddr.fullName}
                    onChange={(e) => setNewAddr((p) => ({ ...p, fullName: e.target.value }))}
                    placeholder="Nom complet destinataire *"
                    className="px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={newAddr.addressLine1}
                  onChange={(e) => setNewAddr((p) => ({ ...p, addressLine1: e.target.value }))}
                  placeholder="Adresse postale *"
                  className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={newAddr.postalCode}
                    onChange={(e) => setNewAddr((p) => ({ ...p, postalCode: e.target.value }))}
                    placeholder="Code postal *"
                    className="px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={newAddr.city}
                    onChange={(e) => setNewAddr((p) => ({ ...p, city: e.target.value }))}
                    placeholder="Ville *"
                    className="px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs"
                  />
                  <select
                    value={newAddr.countryCode}
                    onChange={(e) => setNewAddr((p) => ({ ...p, countryCode: e.target.value as any }))}
                    className="px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs"
                  >
                    <option value="FR">France</option>
                    <option value="BE">Belgique</option>
                    <option value="CH">Suisse</option>
                    <option value="LU">Luxembourg</option>
                    <option value="EU">Union Européenne</option>
                    <option value="WORLD">Monde</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddAddress(false)}
                    className="px-3 py-1.5 text-xs font-semibold text-[#5C534A] cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-[#C83E4D] text-white text-xs font-bold rounded-full cursor-pointer"
                  >
                    Enregistrer l’adresse
                  </button>
                </div>
              </form>
            )}

            {(customerProfile?.savedAddresses || []).length === 0 ? (
              <p className="text-xs text-[#5C534A] py-4">
                Aucune adresse enregistrée pour le moment. Vous pouvez en ajouter une ici ou lors de votre prochaine commande.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(customerProfile?.savedAddresses || []).map((addr) => (
                  <div
                    key={addr.id}
                    className="p-3.5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl text-xs space-y-1 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#6E3B63]">{addr.label}</span>
                        {addr.isDefault && (
                          <span className="text-[10px] font-bold text-[#21463A]">Par défaut</span>
                        )}
                      </div>
                      <p className="font-semibold text-[#1E1B18] mt-1">{addr.fullName}</p>
                      <p className="text-[#5C534A]">{addr.addressLine1}</p>
                      {addr.addressLine2 && <p className="text-[#5C534A]">{addr.addressLine2}</p>}
                      <p className="text-[#5C534A]">
                        {addr.postalCode} {addr.city} ({addr.countryCode})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveAddress(addr.id)}
                      className="self-end text-[11px] text-[#C83E4D] hover:underline inline-flex items-center gap-1 pt-2 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Supprimer</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ORDER HISTORY */}
      {activeSubTab === 'orders' && (
        <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
          <h2 className="font-editorial text-xl font-bold text-[#1E1B18]">Historique de mes commandes</h2>
          {customerOrders.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-[#5C534A]">Vous n’avez pas encore passé de commande avec ce compte.</p>
              <button
                type="button"
                onClick={onBackToShop}
                className="px-5 py-2 bg-[#C83E4D] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Découvrir la boutique
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {customerOrders.map((ord) => {
                const stMeta = ORDER_STATUS_META[ord.fulfillmentStatus] || ORDER_STATUS_META.pending_payment;
                return (
                  <div
                    key={ord.id}
                    className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-postal-mono font-bold text-sm text-[#1E1B18]">
                          {ord.orderNumber}
                        </span>
                        <span className="text-[#5C534A]">
                          · {new Date(ord.createdAt).toLocaleDateString('fr-FR')}
                        </span>
                        {ord.isTestOrder && (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded-md font-bold text-[10px]">
                            COMMANDE TEST (AUCUN DÉBIT)
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2.5 py-1 rounded-full font-bold border ${stMeta.badgeClass}`}>
                          {stMeta.label}
                        </span>
                        <span className="font-editorial font-bold text-sm text-[#C83E4D] tabular-nums">
                          {formatPriceCents(ord.totalCents, ord.currency)}
                        </span>
                      </div>
                    </div>

                    <div className="divide-y divide-[#E5DDD0]/60 border-t border-[#E5DDD0]/60 pt-2">
                      {(ord.items || []).map((it, i) => (
                        <div key={i} className="py-1.5 flex justify-between gap-2">
                          <span className="text-[#1E1B18]">
                            {it.name} {it.variantLabel ? `(${it.variantLabel})` : ''} × {it.quantity}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {formatPriceCents(it.lineTotalCents, ord.currency)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {ord.trackingNumber && (
                      <div className="pt-2 border-t border-[#E5DDD0]/60 flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#21463A]">
                          <Truck className="w-3.5 h-3.5" />
                          <span>Suivi colis : {ord.trackingNumber}</span>
                        </span>
                        {ord.trackingUrl && (
                          <a
                            href={ord.trackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#C83E4D] font-bold hover:underline"
                          >
                            Suivre mon colis →
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: PROGRAMME DE FIDELITE */}
      {activeSubTab === 'loyalty' && (() => {
        const loyaltyAcc = getOrCreateLoyaltyAccount(currentUserEmail, customerProfile?.fullName || customerProfile?.firstName);
        const pts = loyaltyAcc.points || 0;
        const total = loyaltyAcc.totalPointsEarned || 0;
        const tier = loyaltyAcc.tier || 'Curieux';
        const nextTarget = tier === 'Curieux' ? 250 : tier === 'Explorateur' ? 750 : 1500;
        const progressPct = Math.min(100, Math.round((total / nextTarget) * 100));

        return (
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-[#FFF9F5] via-white to-[#FDF4F5] border border-[#E5DDD0] rounded-[28px] p-6 sm:p-8 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5DDD0]/70 pb-5">
                <div className="space-y-1">
                  <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#C83E4D] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Programme Fidélité Sticky &amp; Kawaii
                  </span>
                  <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18]">
                    Mes Points &amp; Avantages
                  </h2>
                  <p className="text-xs text-[#5C534A]">
                    Cumulez des points sur chaque commande et débloquez des surprises exclusives !
                  </p>
                </div>
                <div className="text-left sm:text-right bg-white p-4 rounded-2xl border border-[#E5DDD0] shadow-2xs">
                  <p className="text-[11px] font-semibold text-[#5C534A]">Solde de points disponible</p>
                  <p className="font-editorial text-3xl sm:text-4xl font-bold text-[#C83E4D] tabular-nums">
                    {pts} <span className="text-sm font-sans font-semibold text-[#8E8478]">pts</span>
                  </p>
                  <p className="text-[11px] font-bold text-[#21463A] mt-0.5">
                    Rang : {tier}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-[#5C534A]">
                  <span>Progression statut : <strong>{tier}</strong></span>
                  <span>{total} / {nextTarget} points gagnés à vie</span>
                </div>
                <div className="w-full h-3 bg-[#E5DDD0]/50 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#C83E4D] to-amber-500 rounded-full transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#8E8478]">
                  Plus que {Math.max(0, nextTarget - total)} points pour atteindre le palier suivant !
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-white border border-[#E5DDD0] rounded-2xl space-y-1 text-xs">
                <div className="w-8 h-8 rounded-xl bg-rose-50 text-[#C83E4D] flex items-center justify-center font-bold">1€</div>
                <p className="font-bold text-[#1E1B18] pt-1">1 € = 10 Points</p>
                <p className="text-[#5C534A]">Chaque commande passée sur la boutique crédite automatiquement votre cagnotte.</p>
              </div>
              <div className="p-4 bg-white border border-[#E5DDD0] rounded-2xl space-y-1 text-xs">
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                  <Gift className="w-4 h-4" />
                </div>
                <p className="font-bold text-[#1E1B18] pt-1">Bons d'achat &amp; Cadeaux</p>
                <p className="text-[#5C534A]">Échangez vos points contre 5€, 10€ de remise ou des planches de stickers offertes.</p>
              </div>
              <div className="p-4 bg-white border border-[#E5DDD0] rounded-2xl space-y-1 text-xs">
                <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                  <Award className="w-4 h-4" />
                </div>
                <p className="font-bold text-[#1E1B18] pt-1">Bonus Mail Club</p>
                <p className="text-[#5C534A]">Les abonnés du Mail Club reçoivent un bonus mensuel et des cadeaux réservés.</p>
              </div>
            </div>

            <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
              <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">Historique de mes points</h3>
              {(!loyaltyAcc.history || loyaltyAcc.history.length === 0) ? (
                <p className="text-xs text-[#5C534A]">Aucun mouvement de points pour l'instant.</p>
              ) : (
                <div className="divide-y divide-[#E5DDD0] border border-[#E5DDD0] rounded-2xl overflow-hidden">
                  {loyaltyAcc.history.map((h) => (
                    <div key={h.id} className="p-3 bg-[#FAF7F2] flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-[#1E1B18]">{h.description}</p>
                        <p className="text-[11px] text-[#8E8478]">{new Date(h.createdAt).toLocaleDateString('fr-FR')}</p>
                      </div>
                      <span className={`font-bold tabular-nums text-sm ${h.points >= 0 ? 'text-[#21463A]' : 'text-[#C83E4D]'}`}>
                        {h.points >= 0 ? `+${h.points}` : h.points} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* TAB 3: NEWSLETTER & RGPD */}
      {activeSubTab === 'newsletter' && (
        <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-5 shadow-2xs max-w-2xl">
          <h2 className="font-editorial text-xl font-bold text-[#1E1B18]">
            Newsletter &amp; Communications RGPD
          </h2>

          <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl flex items-start justify-between gap-4">
            <div className="space-y-1 text-xs">
              <p className="font-bold text-[#1E1B18]">Newsletter Sticky &amp; Kawaii</p>
              <p className="text-[#5C534A] leading-relaxed">
                Nouvelles collections, réassorts et ventes flash.{' '}
                {isNewsletterActive && (newsletterSub?.consentTimestamp || customerProfile?.newsletterOptInAt) && (
                  <span className="block text-[11px] text-[#21463A] mt-1">
                    Inscrit(e) le{' '}
                    {new Date(
                      newsletterSub?.consentTimestamp || customerProfile?.newsletterOptInAt || Date.now()
                    ).toLocaleDateString('fr-FR')}
                    .
                  </span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const nextSubscribed = !isNewsletterActive;
                await onUpdateNewsletter({
                  email: currentUserEmail,
                  firstName: customerProfile?.firstName,
                  lastName: customerProfile?.lastName,
                  subscribed: nextSubscribed,
                  source: 'account_profile',
                  ...(!nextSubscribed ? { unsubReason: 'Désinscription depuis Mon Compte' } : {}),
                });
              }}
              className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer shrink-0 ${
                isNewsletterActive
                  ? 'bg-rose-50 border border-rose-200 text-[#C83E4D] hover:bg-rose-100'
                  : 'bg-[#21463A] text-white hover:bg-[#19372D]'
              }`}
            >
              {isNewsletterActive ? 'Me désinscrire' : 'M’inscrire'}
            </button>
          </div>

          <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl flex items-start justify-between gap-4">
            <div className="space-y-1 text-xs">
              <p className="font-bold text-[#1E1B18]">Rappels e-mail si panier non finalisé</p>
              <p className="text-[#5C534A] leading-relaxed">
                Si activé, vous autorisez l’atelier à vous envoyer un rappel ponctuel pour retrouver votre panier.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!customerProfile) return;
                const nextOpt = !isCartOptIn;
                await onSaveCustomerProfile({
                  ...customerProfile,
                  abandonedCartEmailOptIn: nextOpt,
                  ...(nextOpt ? { abandonedCartOptInAt: Date.now() } : { abandonedCartOptOutAt: Date.now() }),
                  updatedAt: Date.now(),
                });
              }}
              className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer shrink-0 ${
                isCartOptIn
                  ? 'bg-emerald-50 border border-emerald-200 text-[#21463A]'
                  : 'bg-white border border-[#D6CEC2] text-[#5C534A]'
              }`}
            >
              {isCartOptIn ? 'Autorisé (désactiver)' : 'Désactivé (activer)'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// Public Newsletter Standalone Card (bottom of boutique only — NEVER added to HomePage)
export const ShopNewsletterPublicBox: React.FC<{
  onSubscribe: (params: {
    email: string;
    firstName?: string;
    subscribed: boolean;
    source: ShopNewsletterSubscriber['source'];
  }) => Promise<void> | void;
}> = ({ onSubscribe }) => {
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [consentChecked, setConsentChecked] = useState(false); // JAMAIS précochée
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrMsg('Merci de saisir une adresse e-mail valide.');
      return;
    }
    if (!consentChecked) {
      setErrMsg('Veuillez cocher la case d’accord ci-dessous pour valider votre inscription.');
      return;
    }
    await onSubscribe({
      email: email.trim().toLowerCase(),
      firstName: firstName.trim(),
      subscribed: true,
      source: 'footer_form',
    });
    setDoneMsg('Merci ! Votre inscription à la newsletter est bien enregistrée.');
    setEmail('');
    setFirstName('');
    setConsentChecked(false);
  };

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 pb-8">
      <div className="bg-white border border-[#E5DDD0] rounded-[26px] p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-2xs">
        <div className="space-y-1 max-w-xl">
          <p className="text-xs font-bold uppercase tracking-wider text-[#C83E4D] inline-flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5" />
            <span>Newsletter de l’atelier</span>
          </p>
          <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#6E3B63]">
            Recevez nos nouvelles créations et ventes flash
          </h2>
          <p className="text-xs text-[#5C534A] leading-relaxed">
            Inscription libre et volontaire. Zéro spam, désinscription en un clic depuis chaque message ou votre compte client.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 max-w-xl space-y-2.5">
          {doneMsg && (
            <p className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-[#21463A]">
              {doneMsg}
            </p>
          )}
          {errMsg && (
            <p className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-[#C83E4D]">
              {errMsg}
            </p>
          )}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Prénom (optionnel)"
              className="sm:w-36 px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-xs select-text"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="votre@email.fr"
              className="flex-1 px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-xs select-text"
            />
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-full cursor-pointer whitespace-nowrap"
            >
              M’inscrire
            </button>
          </div>
          <label className="flex items-start gap-2 text-[11px] text-[#5C534A] cursor-pointer">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5 rounded border-[#D6CEC2] text-[#C83E4D]"
            />
            <span>
              J’accepte de recevoir la newsletter Sticky &amp; Kawaii par e-mail (conformément au RGPD).
            </span>
          </label>
        </form>
      </div>
    </section>
  );
};
