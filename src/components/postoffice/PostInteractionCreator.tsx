import React, { useState } from 'react';
import {
  Lock,
  MailOpen,
  KeyRound,
  Stamp,
  Save,
  Eye,
  X,
  Plus,
  Trash2,
  Check,
  Copy,
  Sparkles,
  FileDown,
  Upload,
  Feather,
  FileText,
} from 'lucide-react';
import {
  PostInteraction,
  PostInteractionType,
  PostResultPage,
  PostAlternateResult,
} from '../../types';
import { PostInteractionPlayer, PostalSignatureBlock } from './PostInteractionPlayer';
import { getPublicBaseUrl } from '../../utils/categoriesAndUrls';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { inferMimeType, saveRewardFileToFirestore } from '../../utils/rewardFiles';

interface PostInteractionCreatorProps {
  initialInteraction?: PostInteraction | null;
  onSave: (interaction: PostInteraction) => void;
  onCancel: () => void;
}

const INTERACTION_TYPE_OPTIONS: {
  id: PostInteractionType;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'vault_code',
    label: 'Coffre à code',
    subtitle: 'Code à 4 chiffres (ou 3 à 8) ouvrant une page résultat',
    icon: <Lock className="w-5 h-5" />,
  },
  {
    id: 'envelope_reveal',
    label: 'Enveloppe cachetée',
    subtitle: 'Pli scellé à la cire à décacheter au clic ou avec code',
    icon: <MailOpen className="w-5 h-5" />,
  },
  {
    id: 'secret_letter',
    label: 'Mot secret',
    subtitle: 'Mot ou phrase secrète trouvée dans le courrier papier',
    icon: <KeyRound className="w-5 h-5" />,
  },
  {
    id: 'postal_stamp',
    label: 'Tampon du guichet',
    subtitle: 'Tampon postal du mois révélant une carte souvenir',
    icon: <Stamp className="w-5 h-5" />,
  },
  {
    id: 'municipal_report',
    label: 'Rapport municipal',
    subtitle: 'Rapport d’enquête officiel de Valbrume (validé côté serveur)',
    icon: <FileText className="w-5 h-5" />,
  },
];

const MONTHS_SUGGESTIONS = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

export const PostInteractionCreator: React.FC<PostInteractionCreatorProps> = ({
  initialInteraction,
  onSave,
  onCancel,
}) => {
  const isEditing = Boolean(initialInteraction);

  const [interactionType, setInteractionType] = useState<PostInteractionType>(
    initialInteraction?.interactionType || 'vault_code'
  );
  const [title, setTitle] = useState(initialInteraction?.title || '');
  const [monthLabel, setMonthLabel] = useState(initialInteraction?.monthLabel || 'Janvier');
  const [shortCode, setShortCode] = useState(() => {
    if (initialInteraction?.shortCode) return initialInteraction.shortCode;
    return `POST-${Math.floor(1000 + Math.random() * 9000)}`;
  });
  const [description, setDescription] = useState(initialInteraction?.description || '');
  const [accessType, setAccessType] = useState<'public' | 'subscribers'>(
    initialInteraction?.accessType || 'public'
  );
  const [accessTier, setAccessTier] = useState<'all' | 'voyageur' | 'resident'>(
    initialInteraction?.accessTier || 'all'
  );
  const [isDraft, setIsDraft] = useState<boolean>(initialInteraction?.isDraft ?? false);
  const [openButtonLabel, setOpenButtonLabel] = useState<string>(
    initialInteraction?.openButtonLabel || ''
  );

  // Mechanics config
  const [codeLength, setCodeLength] = useState<number>(
    initialInteraction?.config?.codeLength || 4
  );
  const [secretCode, setSecretCode] = useState<string>(
    initialInteraction?.config?.secretCode || '2026'
  );
  const [caseSensitive, setCaseSensitive] = useState<boolean>(
    initialInteraction?.config?.caseSensitive ?? false
  );
  const [maxAttempts, setMaxAttempts] = useState<number>(
    initialInteraction?.config?.maxAttempts ?? 0
  );
  const [wrongCodeMessage, setWrongCodeMessage] = useState<string>(
    initialInteraction?.config?.wrongCodeMessage || ''
  );
  const [vaultImageUrl, setVaultImageUrl] = useState<string>(
    initialInteraction?.config?.vaultImageUrl || ''
  );
  const [hideVaultImage, setHideVaultImage] = useState<boolean>(
    Boolean(initialInteraction?.config?.hideVaultImage)
  );
  const [lockLabel, setLockLabel] = useState<string>(
    initialInteraction?.config?.lockLabel || ''
  );
  const [submitLabel, setSubmitLabel] = useState<string>(
    initialInteraction?.config?.submitLabel || ''
  );
  const [sealColor, setSealColor] = useState<'crimson' | 'gold' | 'navy' | 'emerald'>(
    initialInteraction?.config?.sealColor || 'crimson'
  );
  const [envelopePrompt, setEnvelopePrompt] = useState<string>(
    initialInteraction?.config?.envelopePrompt || ''
  );
  const [requireCodeForEnvelope, setRequireCodeForEnvelope] = useState<boolean>(
    initialInteraction?.config?.requireCodeForEnvelope ?? false
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(
    initialInteraction?.config?.soundEnabled ?? true
  );

  // Result Page config
  const [resultPage, setResultPage] = useState<PostResultPage>(
    initialInteraction?.resultPage || {
      headline: '',
      subtitle: '',
      body: '',
      imageUrl: '',
      rewardFileUrl: '',
      rewardFileName: '',
      rewardFileLabel: '',
      rewardFileId: '',
      rewardFileMimeType: '',
      rewardLabel: '',
      rewardCode: '',
      ctaLabel: '',
      ctaUrl: '',
      stampTitle: 'Bureau de Poste · Mail Club',
      signatureName: '',
      signatureTitle: '',
      signatureImageUrl: '',
    }
  );

  // Optional alternate codes -> alternate results
  const [alternateResults, setAlternateResults] = useState<PostAlternateResult[]>(
    initialInteraction?.alternateResults || []
  );

  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewStartUnlocked, setPreviewStartUnlocked] = useState(false);
  const [isUploadingRewardFile, setIsUploadingRewardFile] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setResultPage((prev) => ({ ...prev, imageUrl: dataUrl }));
    } catch (err: any) {
      setFormError(err.message || 'Impossible de charger cette image.');
    }
  };

  const handleRewardFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setFormError('Le fichier ne doit pas dépasser 20 Mo.');
      return;
    }
    setFormError(null);
    setIsUploadingRewardFile(true);
    try {
      const mimeType = inferMimeType(file.name, file.type);
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Impossible de lire ce fichier.'));
        reader.readAsDataURL(file);
      });

      let serverUrl: string | undefined;
      let serverFileName: string = file.name;

      try {
        const res = await fetch('/api/upload-reward-file', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileName: file.name, dataUrl }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data?.success && data.url) {
            serverUrl = data.url;
            serverFileName = data.fileName || file.name;
          }
        }
      } catch {}

      let firestoreFileId: string | undefined;
      try {
        firestoreFileId = await saveRewardFileToFirestore(
          serverFileName,
          mimeType,
          dataUrl,
          file.size
        );
      } catch (fsErr) {
        console.warn('Firestore reward file backup skipped:', fsErr);
      }

      if (serverUrl || firestoreFileId) {
        setResultPage((prev) => ({
          ...prev,
          rewardFileUrl: serverUrl || (file.size <= 450 * 1024 ? dataUrl : ''),
          rewardFileName: serverFileName,
          rewardFileLabel: prev.rewardFileLabel || `Télécharger ${serverFileName}`,
          rewardFileId: firestoreFileId,
          rewardFileMimeType: mimeType,
        }));
        return;
      }

      if (file.size <= 450 * 1024) {
        setResultPage((prev) => ({
          ...prev,
          rewardFileUrl: dataUrl,
          rewardFileName: file.name,
          rewardFileLabel: prev.rewardFileLabel || `Télécharger ${file.name}`,
          rewardFileId: undefined,
          rewardFileMimeType: mimeType,
        }));
      } else {
        throw new Error('Échec de l’envoi du fichier sur le serveur.');
      }
    } catch (err: any) {
      setFormError(err.message || 'Impossible de téléverser ce fichier.');
    } finally {
      setIsUploadingRewardFile(false);
    }
  };

  const handleVaultImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 900, 0.86);
      setVaultImageUrl(dataUrl);
      setHideVaultImage(false);
    } catch (err: any) {
      setFormError(err.message || 'Impossible de charger cette image.');
    }
  };

  const handleSignatureImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 900, 0.9);
      setResultPage((prev) => ({ ...prev, signatureImageUrl: dataUrl }));
    } catch (err: any) {
      setFormError(err.message || 'Impossible de charger l’image de la signature.');
    }
  };

  const buildDraftObject = (): PostInteraction => {
    const cleanShortCode = (shortCode || 'POST01')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');

    const finalSecretCode =
      interactionType === 'vault_code'
        ? secretCode.replace(/\D/g, '').slice(0, codeLength).padEnd(codeLength, '0')
        : secretCode.trim();

    return {
      id:
        initialInteraction?.id ||
        `post-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      shortCode: cleanShortCode || `P${Date.now().toString().slice(-4)}`,
      title: title.trim() || `Interaction ${monthLabel}`,
      monthLabel: monthLabel.trim() || 'Mail Club',
      description: description.trim(),
      interactionType,
      accessType,
      accessTier: accessType === 'subscribers' ? accessTier : 'all',
      isDraft,
      openButtonLabel: openButtonLabel.trim() || undefined,
      createdAt: initialInteraction?.createdAt || Date.now(),
      updatedAt: Date.now(),
      config: {
        ...(initialInteraction?.config || {}),
        codeLength: interactionType === 'vault_code' ? codeLength : undefined,
        secretCode: interactionType === 'municipal_report' ? undefined : finalSecretCode,
        caseSensitive,
        maxAttempts: Number(maxAttempts) || 0,
        wrongCodeMessage: wrongCodeMessage.trim() || undefined,
        vaultImageUrl: vaultImageUrl.trim() || undefined,
        hideVaultImage: hideVaultImage || undefined,
        lockLabel: lockLabel.trim() || undefined,
        submitLabel: submitLabel.trim() || undefined,
        sealColor,
        envelopePrompt: envelopePrompt.trim() || undefined,
        requireCodeForEnvelope,
        soundEnabled,
      },
      resultPage: {
        headline: resultPage.headline.trim() || `Résultat · ${title.trim() || monthLabel}`,
        subtitle: resultPage.subtitle?.trim() || undefined,
        body: resultPage.body.trim(),
        imageUrl: resultPage.imageUrl?.trim() || undefined,
        rewardFileUrl: resultPage.rewardFileUrl?.trim() || undefined,
        rewardFileName: resultPage.rewardFileName?.trim() || undefined,
        rewardFileLabel: resultPage.rewardFileLabel?.trim() || undefined,
        rewardFileId: resultPage.rewardFileId?.trim() || undefined,
        rewardFileMimeType: resultPage.rewardFileMimeType?.trim() || undefined,
        rewardVoiceGender: resultPage.rewardVoiceGender || 'female',
        rewardLabel: resultPage.rewardLabel?.trim() || undefined,
        rewardCode: resultPage.rewardCode?.trim() || undefined,
        ctaLabel: resultPage.ctaLabel?.trim() || undefined,
        ctaUrl: resultPage.ctaUrl?.trim() || undefined,
        stampTitle: resultPage.stampTitle?.trim() || undefined,
        bodyFontStyle: resultPage.bodyFontStyle || undefined,
        signatureName: resultPage.signatureName?.trim() || undefined,
        signatureTitle: resultPage.signatureTitle?.trim() || undefined,
        signatureImageUrl: resultPage.signatureImageUrl?.trim() || undefined,
      },
      alternateResults: alternateResults
        .filter((a) => a.code.trim() !== '')
        .map((a) => ({
          ...a,
          resultPage: {
            ...a.resultPage,
            signatureName: a.resultPage.signatureName?.trim() || undefined,
            signatureTitle: a.resultPage.signatureTitle?.trim() || undefined,
            signatureImageUrl: a.resultPage.signatureImageUrl?.trim() || undefined,
          },
        })),
      stats: initialInteraction?.stats || { visitsCount: 0, unlocksCount: 0 },
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError('Veuillez donner un titre à cette interaction (ex : Le Coffre de Janvier).');
      return;
    }

    if (interactionType === 'vault_code') {
      const digitsOnly = secretCode.replace(/\D/g, '');
      if (digitsOnly.length !== codeLength) {
        setFormError(
          `Le code secret du coffre doit contenir exactement ${codeLength} chiffres.`
        );
        return;
      }
    }

    if (interactionType === 'secret_letter' && !secretCode.trim()) {
      setFormError('Veuillez définir le mot ou code secret à saisir par les membres.');
      return;
    }

    if (
      !resultPage.headline.trim() &&
      !resultPage.body.trim() &&
      !resultPage.imageUrl?.trim() &&
      !resultPage.rewardFileUrl?.trim() &&
      !resultPage.rewardFileId?.trim()
    ) {
      setFormError(
        'Veuillez renseigner un contenu pour la page de résultat (titre, message, image ou fichier à télécharger).'
      );
      return;
    }

    onSave(buildDraftObject());
  };

  const directUrl = `${getPublicBaseUrl()}poste/${encodeURIComponent(
    (shortCode || 'POST01').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '')
  )}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(directUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch (e) {}
  };

  return (
    <div className="max-w-5xl mx-auto font-postal-sans space-y-6">
      {/* Top Action Header */}
      <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#C83E4D]">
            Studio Bureau de Poste · Mail Club
          </p>
          <h2 className="font-editorial text-2xl font-semibold text-[#1E1B18]">
            {isEditing ? `Modifier : ${initialInteraction?.title}` : 'Créer une nouvelle interaction'}
          </h2>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setPreviewStartUnlocked(false);
              setShowPreviewModal(true);
            }}
            className="px-4 py-2.5 rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1E1B18] text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Eye className="w-4 h-4 text-[#2B4570]" />
            <span>Tester en direct</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl border border-[#E5DDD0] bg-white hover:bg-[#FAF7F2] text-[#5C534A] text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            Annuler
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {formError && (
          <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-semibold">
            {formError}
          </div>
        )}

        {/* STEP 1: INTERACTION TYPE */}
        <section className="bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 space-y-4">
          <h3 className="font-editorial text-lg font-semibold text-[#1E1B18]">
            1. Type d’interaction postale
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {INTERACTION_TYPE_OPTIONS.map((opt) => {
              const active = interactionType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setInteractionType(opt.id)}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer space-y-2 ${
                    active
                      ? 'bg-[#FAF7F2] border-[#C83E4D] ring-1 ring-[#C83E4D]'
                      : 'bg-white border-[#E5DDD0] hover:bg-[#FAF7F2]/60'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                      active ? 'bg-[#C83E4D] text-white' : 'bg-[#FAF7F2] text-[#5C534A]'
                    }`}
                  >
                    {opt.icon}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#1E1B18]">{opt.label}</div>
                    <p className="text-xs text-[#6E655B] leading-snug mt-0.5">{opt.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* STEP 2: GENERAL INFO & ACCESS */}
        <section className="bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 space-y-5">
          <h3 className="font-editorial text-lg font-semibold text-[#1E1B18]">
            2. Informations générales & Lien de partage
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#37322D]">
                Titre de l’interaction
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex : Le Coffre de Janvier"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-medium text-[#1E1B18] focus:outline-none focus:border-[#C83E4D]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#37322D]">
                Mois / Édition Mail Club
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={monthLabel}
                  onChange={(e) => setMonthLabel(e.target.value)}
                  placeholder="Ex : Janvier 2026"
                  className="flex-1 px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-medium text-[#1E1B18] focus:outline-none focus:border-[#C83E4D]"
                />
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setMonthLabel(e.target.value);
                  }}
                  className="px-3 py-2.5 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#37322D] cursor-pointer"
                >
                  <option value="">Mois...</option>
                  {MONTHS_SUGGESTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <label className="block text-xs font-semibold text-[#37322D]">
                Consigne affichée au visiteur
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex : Saisissez le code à 4 chiffres présent sur votre carte de Janvier pour ouvrir le coffre."
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm text-[#1E1B18] focus:outline-none focus:border-[#C83E4D]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#37322D]">
                Texte du bouton sur la carte
              </label>
              <input
                type="text"
                value={openButtonLabel}
                onChange={(e) => setOpenButtonLabel(e.target.value)}
                placeholder="Ouvrir ce guichet"
                maxLength={60}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-medium text-[#1E1B18] focus:outline-none focus:border-[#C83E4D]"
              />
              <p className="text-[11px] text-[#6E655B]">
                Laissez vide pour « Ouvrir ce guichet ».
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[#EFEAE1]">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#37322D]">
                Code du lien direct (pour QR code / courrier)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={shortCode}
                  onChange={(e) => setShortCode(e.target.value.toUpperCase())}
                  placeholder="JANVIER"
                  className="flex-1 px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-postal-mono font-semibold text-[#1E1B18] focus:outline-none focus:border-[#C83E4D]"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="px-3 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#37322D] cursor-pointer flex items-center gap-1"
                  title={directUrl}
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copié' : 'Lien'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#37322D]">Accès</label>
              <div className="flex bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DDD0]">
                <button
                  type="button"
                  onClick={() => setAccessType('public')}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    accessType === 'public'
                      ? 'bg-white text-[#1E1B18] shadow-2xs'
                      : 'text-[#6E655B]'
                  }`}
                >
                  Public (Ouvert)
                </button>
                <button
                  type="button"
                  onClick={() => setAccessType('subscribers')}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    accessType === 'subscribers'
                      ? 'bg-white text-[#1E1B18] shadow-2xs'
                      : 'text-[#6E655B]'
                  }`}
                >
                  Abonnés Club
                </button>
              </div>
              {accessType === 'subscribers' && (
                <select
                  value={accessTier}
                  onChange={(e) => setAccessTier(e.target.value as 'all' | 'voyageur' | 'resident')}
                  className="w-full mt-1.5 px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18]"
                >
                  <option value="all">Tous les abonnés Mail Club</option>
                  <option value="resident">Membres Résidents uniquement</option>
                </select>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#37322D]">Statut</label>
              <div className="flex bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DDD0]">
                <button
                  type="button"
                  onClick={() => setIsDraft(false)}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    !isDraft ? 'bg-[#047857] text-white' : 'text-[#6E655B]'
                  }`}
                >
                  Publiée
                </button>
                <button
                  type="button"
                  onClick={() => setIsDraft(true)}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    isDraft ? 'bg-[#B45309] text-white' : 'text-[#6E655B]'
                  }`}
                >
                  Brouillon
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* STEP 3: MECHANICS CONFIG */}
        <section className="bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 space-y-5">
          <h3 className="font-editorial text-lg font-semibold text-[#1E1B18]">
            3. Configuration du mécanisme
          </h3>

          {interactionType === 'vault_code' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#37322D]">
                    Nombre de chiffres
                  </label>
                  <select
                    value={codeLength}
                    onChange={(e) => {
                      const nextLen = Number(e.target.value);
                      setCodeLength(nextLen);
                      setSecretCode((prev) => prev.replace(/\D/g, '').slice(0, nextLen));
                    }}
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold text-[#1E1B18]"
                  >
                    {[3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={n}>
                        {n} chiffres
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#37322D]">
                    Combinaison secrète ({codeLength} chiffres)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={codeLength}
                    value={secretCode}
                    onChange={(e) =>
                      setSecretCode(e.target.value.replace(/\D/g, '').slice(0, codeLength))
                    }
                    placeholder={'0'.repeat(codeLength)}
                    className="w-full px-3.5 py-2.5 bg-[#1E1B18] text-[#FDE68A] border border-[#37322D] rounded-xl text-base font-postal-mono font-bold tracking-[0.35em] text-center focus:outline-none focus:border-[#C83E4D]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#37322D]">
                    Essais maximum (0 = illimité)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={maxAttempts}
                    onChange={(e) => setMaxAttempts(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-postal-mono text-[#1E1B18]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[#EFEAE1]">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-[#37322D]">
                      Image du coffre (URL ou fichier)
                    </label>
                  </div>
                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] text-xs font-semibold text-[#37322D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hideVaultImage}
                      onChange={(e) => setHideVaultImage(e.target.checked)}
                      className="rounded border-[#D6CEC2] accent-[#C83E4D]"
                    />
                    <span>Désactiver l’image (masquer le bloc de gauche)</span>
                  </label>
                  {!hideVaultImage && (
                    <>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={vaultImageUrl}
                          onChange={(e) => setVaultImageUrl(e.target.value)}
                          placeholder="Par défaut : coffre en laiton"
                          className="flex-1 min-w-0 px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
                        />
                        <label className="px-3 py-2 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#37322D] cursor-pointer whitespace-nowrap">
                          Importer
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleVaultImageUpload}
                            className="hidden"
                          />
                        </label>
                      </div>
                      {vaultImageUrl && (
                        <div className="mt-1.5 flex items-center gap-2.5">
                          <img
                            src={vaultImageUrl}
                            alt="Aperçu coffre"
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 object-cover rounded-lg border border-[#E5DDD0]"
                          />
                          <button
                            type="button"
                            onClick={() => setVaultImageUrl('')}
                            className="text-xs font-semibold text-[#C83E4D] hover:underline cursor-pointer"
                          >
                            Remettre l’image par défaut
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className={`space-y-1.5 ${hideVaultImage ? 'opacity-50' : ''}`}>
                  <label className="block text-xs font-semibold text-[#37322D]">
                    Texte sous le coffre (optionnel)
                  </label>
                  <input
                    type="text"
                    value={lockLabel}
                    disabled={hideVaultImage}
                    onChange={(e) => setLockLabel(e.target.value)}
                    placeholder={
                      hideVaultImage
                        ? 'Masqué avec le bloc de gauche'
                        : `Combinaison à ${codeLength} chiffres`
                    }
                    className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18] disabled:cursor-not-allowed"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#37322D]">
                    Texte du bouton de validation (optionnel)
                  </label>
                  <input
                    type="text"
                    value={submitLabel}
                    onChange={(e) => setSubmitLabel(e.target.value)}
                    placeholder="Ouvrir le coffre"
                    className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
                  />
                </div>
              </div>
            </div>
          )}

          {interactionType === 'secret_letter' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#37322D]">
                  Mot ou phrase secrète attendue
                </label>
                <input
                  type="text"
                  value={secretCode}
                  onChange={(e) => setSecretCode(e.target.value)}
                  placeholder="Ex : ESCARGOT"
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-postal-mono font-bold text-[#1E1B18]"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#37322D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={caseSensitive}
                    onChange={(e) => setCaseSensitive(e.target.checked)}
                    className="rounded border-[#D6CEC2]"
                  />
                  <span>Respecter majuscules / minuscules</span>
                </label>
              </div>
            </div>
          )}

          {(interactionType === 'envelope_reveal' || interactionType === 'postal_stamp') && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {interactionType === 'envelope_reveal' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#37322D]">
                    Couleur du sceau de cire
                  </label>
                  <select
                    value={sealColor}
                    onChange={(e) => setSealColor(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold text-[#1E1B18]"
                  >
                    <option value="crimson">Carmin classique</option>
                    <option value="gold">Or postal</option>
                    <option value="navy">Bleu nuit</option>
                    <option value="emerald">Émeraude</option>
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#37322D]">
                  Instruction sur le pli
                </label>
                <input
                  type="text"
                  value={envelopePrompt}
                  onChange={(e) => setEnvelopePrompt(e.target.value)}
                  placeholder="Ex : Cliquez sur le sceau pour ouvrir votre pli..."
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm text-[#1E1B18]"
                />
              </div>

              <div className="md:col-span-2 flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#37322D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requireCodeForEnvelope}
                    onChange={(e) => setRequireCodeForEnvelope(e.target.checked)}
                  />
                  <span>Demander aussi un code secret avant d’ouvrir</span>
                </label>

                {requireCodeForEnvelope && (
                  <input
                    type="text"
                    value={secretCode}
                    onChange={(e) => setSecretCode(e.target.value)}
                    placeholder="Code secret du pli..."
                    className="px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-postal-mono"
                  />
                )}
              </div>
            </div>
          )}

          {interactionType === 'municipal_report' && (
            <div className="p-4 rounded-xl bg-[#FAF6EE] border border-[#DFD2BA] space-y-1.5 text-xs text-[#37322D]">
              <p className="font-semibold text-[#21463A] flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#B82E3D]" />
                <span>Rapport d’enquête municipal sécurisé côté serveur</span>
              </p>
              <p className="text-[#5C534A] leading-relaxed">
                Les {initialInteraction?.config?.reportQuestions?.length || 9} points et leurs réponses attendues sont conservés sur le serveur (jamais exposés avant validation). Tu peux personnaliser le message de réussite et ajouter la signature du maire (texte calligraphié ou image) juste ci-dessous.
              </p>
            </div>
          )}

          <div className="pt-2 border-t border-[#EFEAE1] space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#37322D]">
                Message affiché si le code saisi est incorrect
              </label>
              <input
                type="text"
                value={wrongCodeMessage}
                onChange={(e) => setWrongCodeMessage(e.target.value)}
                placeholder="Ex : Ce code n’ouvre pas le coffre, vérifiez votre décryptage !"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm text-[#1E1B18]"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#37322D] cursor-pointer">
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
              />
              <span>Activer les effets sonores mécaniques (clics & ouverture)</span>
            </label>
          </div>
        </section>

        {/* STEP 4: RESULT PAGE BUILDER */}
        <section className="bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                4. Page de résultat (ce qui s’affiche à l’ouverture)
              </h3>
              <p className="text-xs text-[#6E655B]">
                Composez librement le résultat : texte, image + texte, et/ou fichier à télécharger en récompense.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setPreviewStartUnlocked(true);
                setShowPreviewModal(true);
              }}
              className="px-3.5 py-2 rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1E1B18] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5 text-[#C83E4D]" />
              <span>Aperçu du résultat</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#37322D]">
                Titre de la page de résultat
              </label>
              <input
                type="text"
                value={resultPage.headline}
                onChange={(e) =>
                  setResultPage((prev) => ({ ...prev, headline: e.target.value }))
                }
                placeholder="Ex : Bravo ! Le coffre de Janvier est ouvert !"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold text-[#1E1B18]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#37322D]">
                Sous-titre / Cachet souvenir
              </label>
              <input
                type="text"
                value={resultPage.subtitle || ''}
                onChange={(e) =>
                  setResultPage((prev) => ({
                    ...prev,
                    subtitle: e.target.value,
                    stampTitle: e.target.value || prev.stampTitle,
                  }))
                }
                placeholder="Ex : Mail Club · Courrier de Janvier 2026"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm text-[#1E1B18]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-[#37322D]">
                Texte / Histoire / Révélation (optionnel si image ou fichier seul)
              </label>
              <div className="inline-flex items-center gap-1 bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg p-0.5">
                {(
                  [
                    { id: 'handwritten', label: 'Manuscrit', fontClass: 'font-postal-handwritten text-[15px]' },
                    { id: 'cursive', label: 'Plume cursive', fontClass: 'font-postal-cursive text-[14px]' },
                    { id: 'standard', label: 'Classique', fontClass: 'text-[11px]' },
                  ] as const
                ).map((opt) => {
                  const activeFont =
                    resultPage.bodyFontStyle ||
                    (resultPage.signatureName?.trim() ? 'handwritten' : 'standard');
                  const isActive = activeFont === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setResultPage((prev) => ({ ...prev, bodyFontStyle: opt.id }))
                      }
                      className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer leading-tight ${
                        opt.fontClass
                      } ${
                        isActive
                          ? 'bg-[#122645] text-white shadow-2xs'
                          : 'text-[#5C534A] hover:text-[#1E1B18]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <textarea
              rows={5}
              value={resultPage.body}
              onChange={(e) => setResultPage((prev) => ({ ...prev, body: e.target.value }))}
              placeholder="Écrivez ici le message, le chapitre bonus, la surprise ou les instructions..."
              className={`w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-[#1E1B18] ${
                (resultPage.bodyFontStyle ||
                  (resultPage.signatureName?.trim() ? 'handwritten' : 'standard')) === 'handwritten'
                  ? 'font-postal-handwritten text-[21px] leading-[1.45]'
                  : (resultPage.bodyFontStyle ||
                        (resultPage.signatureName?.trim() ? 'handwritten' : 'standard')) === 'cursive'
                    ? 'font-postal-cursive text-[20px] leading-[1.55]'
                    : 'text-sm leading-relaxed'
              }`}
            />
          </div>

          {/* SIGNATURE DU MAIRE / SIGNATURE EN BAS DU TEXTE */}
          <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Feather className="w-4 h-4 text-[#1A2B4C]" />
                <div>
                  <h4 className="text-xs font-bold text-[#1E1B18]">
                    Signature en bas du texte (manuscrite ou image)
                  </h4>
                  <p className="text-[11px] text-[#6E655B]">
                    Utilise une signature calligraphiée ou importe l’image de la signature du maire.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setResultPage((prev) => ({
                      ...prev,
                      signatureName: 'Henri Delcourt',
                      signatureTitle: 'Maire de Valbrume',
                    }))
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[11px] font-semibold text-[#1A2B4C] cursor-pointer"
                >
                  Henri Delcourt
                </button>
                {(resultPage.signatureName ||
                  resultPage.signatureTitle ||
                  resultPage.signatureImageUrl) && (
                  <button
                    type="button"
                    onClick={() =>
                      setResultPage((prev) => ({
                        ...prev,
                        signatureName: '',
                        signatureTitle: '',
                        signatureImageUrl: '',
                      }))
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#FEF2F2] border border-[#E5DDD0] text-[11px] font-semibold text-[#C83E4D] cursor-pointer"
                  >
                    Effacer
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#5C534A]">
                  Nom de la signature manuscrite
                </label>
                <input
                  type="text"
                  value={resultPage.signatureName || ''}
                  onChange={(e) =>
                    setResultPage((prev) => ({ ...prev, signatureName: e.target.value }))
                  }
                  placeholder="Ex : Henri Delcourt"
                  className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#5C534A]">
                  Fonction / Mention sous la signature (optionnel)
                </label>
                <input
                  type="text"
                  value={resultPage.signatureTitle || ''}
                  onChange={(e) =>
                    setResultPage((prev) => ({ ...prev, signatureTitle: e.target.value }))
                  }
                  placeholder="Ex : Maire de Valbrume"
                  className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                />
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="block text-[11px] font-semibold text-[#5C534A]">
                Image de la signature (optionnel — PNG transparent recommandé)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={resultPage.signatureImageUrl || ''}
                  onChange={(e) =>
                    setResultPage((prev) => ({ ...prev, signatureImageUrl: e.target.value }))
                  }
                  placeholder="https://... ou importe une image de signature"
                  className="flex-1 min-w-[200px] px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                />
                <label className="px-3 py-2 bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#21463A] cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Importer signature</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleSignatureImageUpload}
                    className="hidden"
                  />
                </label>
                {resultPage.signatureImageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setResultPage((prev) => ({ ...prev, signatureImageUrl: '' }))
                    }
                    className="px-2.5 py-2 bg-white hover:bg-[#FEF2F2] border border-[#E5DDD0] rounded-lg text-xs font-semibold text-[#C83E4D] cursor-pointer"
                  >
                    Retirer l’image
                  </button>
                )}
              </div>
            </div>

            {(resultPage.signatureImageUrl?.trim() || resultPage.signatureName?.trim()) && (
              <div className="pt-2 border-t border-[#E5DDD0]/80 bg-[#FAF6EE] rounded-lg px-4 py-2">
                <PostalSignatureBlock
                  signatureName={resultPage.signatureName}
                  signatureTitle={resultPage.signatureTitle}
                  signatureImageUrl={resultPage.signatureImageUrl}
                  compact
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#EFEAE1]">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#37322D]">
                Image / Illustration sur la page résultat (URL ou fichier)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={resultPage.imageUrl || ''}
                  onChange={(e) =>
                    setResultPage((prev) => ({ ...prev, imageUrl: e.target.value }))
                  }
                  placeholder="https://... ou importer une image"
                  className="flex-1 px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
                />
                <label className="px-3 py-2 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#37322D] cursor-pointer whitespace-nowrap">
                  Importer
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
              {resultPage.imageUrl && (
                <div className="mt-2 flex items-center gap-3">
                  <img
                    src={resultPage.imageUrl}
                    alt="Aperçu"
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 object-cover rounded-lg border border-[#E5DDD0]"
                  />
                  <button
                    type="button"
                    onClick={() => setResultPage((prev) => ({ ...prev, imageUrl: '' }))}
                    className="text-xs font-semibold text-[#C83E4D] hover:underline cursor-pointer"
                  >
                    Retirer l’image
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#37322D]">
                Code bonus / mot de passe à copier (optionnel)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={resultPage.rewardLabel || ''}
                  onChange={(e) =>
                    setResultPage((prev) => ({ ...prev, rewardLabel: e.target.value }))
                  }
                  placeholder="Libellé (ex: Code cadeau)"
                  className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
                />
                <input
                  type="text"
                  value={resultPage.rewardCode || ''}
                  onChange={(e) =>
                    setResultPage((prev) => ({ ...prev, rewardCode: e.target.value }))
                  }
                  placeholder="Ex : JANVIER-VIP"
                  className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-postal-mono font-bold text-[#1E1B18]"
                />
              </div>
            </div>
          </div>

          {/* DOWNLOADABLE REWARD FILE BUILDER */}
          <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileDown className="w-4 h-4 text-[#C83E4D]" />
                <div>
                  <h4 className="text-xs font-bold text-[#1E1B18]">
                    Fichier récompense à télécharger (optionnel)
                  </h4>
                  <p className="text-[11px] text-[#6E655B]">
                    PDF, coloriage, fond d’écran, planche à imprimer, fichier ZIP, audio…
                  </p>
                </div>
              </div>

              <label className="px-3.5 py-2 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5 transition-colors whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {isUploadingRewardFile ? 'Envoi en cours...' : 'Importer un fichier'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.svg,.zip,.mp3,.wav,.txt,.doc,.docx"
                  onChange={handleRewardFileUpload}
                  disabled={isUploadingRewardFile}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#5C534A]">
                  Lien ou fichier enregistré
                </label>
                <input
                  type="text"
                  value={resultPage.rewardFileUrl || ''}
                  onChange={(e) =>
                    setResultPage((prev) => ({
                      ...prev,
                      rewardFileUrl: e.target.value,
                      rewardFileId: undefined,
                      rewardFileMimeType: undefined,
                    }))
                  }
                  placeholder="Importez un fichier ou collez son URL..."
                  className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#5C534A]">
                  Nom du fichier affiché
                </label>
                <input
                  type="text"
                  value={resultPage.rewardFileName || ''}
                  onChange={(e) =>
                    setResultPage((prev) => ({ ...prev, rewardFileName: e.target.value }))
                  }
                  placeholder="Ex : Surprise-Janvier.pdf"
                  className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#5C534A]">
                  Texte du bouton de téléchargement
                </label>
                <input
                  type="text"
                  value={resultPage.rewardFileLabel || ''}
                  onChange={(e) =>
                    setResultPage((prev) => ({ ...prev, rewardFileLabel: e.target.value }))
                  }
                  placeholder="Télécharger ma récompense"
                  className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                />
              </div>
            </div>

            {(resultPage.rewardFileUrl || resultPage.rewardFileId) && (
              <div className="flex items-center justify-between gap-3 bg-white border border-[#E5DDD0] rounded-lg px-3 py-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <FileDown className="w-4 h-4 text-[#047857] shrink-0" />
                  <span className="font-semibold text-[#1E1B18] truncate">
                    {resultPage.rewardFileName || 'Fichier prêt au téléchargement'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setResultPage((prev) => ({
                      ...prev,
                      rewardFileUrl: '',
                      rewardFileName: '',
                      rewardFileLabel: '',
                      rewardFileId: '',
                      rewardFileMimeType: '',
                    }))
                  }
                  className="text-xs font-semibold text-[#C83E4D] hover:underline cursor-pointer shrink-0"
                >
                  Retirer le fichier
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#37322D]">
                Texte d’un bouton lien externe (optionnel)
              </label>
              <input
                type="text"
                value={resultPage.ctaLabel || ''}
                onChange={(e) =>
                  setResultPage((prev) => ({ ...prev, ctaLabel: e.target.value }))
                }
                placeholder="Ex : Ouvrir le bonus en ligne"
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#37322D]">
                Lien de destination du bouton (URL)
              </label>
              <input
                type="url"
                value={resultPage.ctaUrl || ''}
                onChange={(e) =>
                  setResultPage((prev) => ({ ...prev, ctaUrl: e.target.value }))
                }
                placeholder="https://..."
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
              />
            </div>
          </div>

          {/* Optional Alternate Codes */}
          <div className="pt-4 border-t border-[#EFEAE1] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-[#1E1B18]">
                  Codes secrets alternatifs (optionnel)
                </h4>
                <p className="text-[11px] text-[#6E655B]">
                  Utile si un autre code doit ouvrir une page résultat différente dans la même interaction.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setAlternateResults((prev) => [
                    ...prev,
                    {
                      code: '',
                      resultPage: {
                        headline: 'Passage secret découvert !',
                        body: '',
                      },
                    },
                  ])
                }
                className="px-3 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18] flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter un code</span>
              </button>
            </div>

            {alternateResults.map((alt, idx) => (
              <div
                key={idx}
                className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#37322D]">
                    Variante #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setAlternateResults((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-xs text-[#C83E4D] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Supprimer</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={alt.code}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAlternateResults((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, code: val } : item))
                      );
                    }}
                    placeholder="Code alternatif (ex: 9999)"
                    className="px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs font-postal-mono"
                  />
                  <input
                    type="text"
                    value={alt.resultPage.headline}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAlternateResults((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, resultPage: { ...item.resultPage, headline: val } }
                            : item
                        )
                      );
                    }}
                    placeholder="Titre résultat alternatif"
                    className="sm:col-span-2 px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  value={alt.resultPage.body}
                  onChange={(e) => {
                    const val = e.target.value;
                    setAlternateResults((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, resultPage: { ...item.resultPage, body: val } }
                          : item
                      )
                    );
                  }}
                  placeholder="Message de cette page résultat alternative..."
                  className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={alt.resultPage.signatureName || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAlternateResults((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, resultPage: { ...item.resultPage, signatureName: val } }
                            : item
                        )
                      );
                    }}
                    placeholder="Signature en bas (ex : Henri Delcourt)"
                    className="px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs"
                  />
                  <input
                    type="text"
                    value={alt.resultPage.signatureTitle || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAlternateResults((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, resultPage: { ...item.resultPage, signatureTitle: val } }
                            : item
                        )
                      );
                    }}
                    placeholder="Mention (ex : Maire de Valbrume)"
                    className="px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* SUBMIT BAR */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setPreviewStartUnlocked(false);
              setShowPreviewModal(true);
            }}
            className="px-5 py-3 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#1E1B18] text-sm font-semibold rounded-xl cursor-pointer flex items-center gap-2"
          >
            <Eye className="w-4 h-4" />
            <span>Tester l’interaction</span>
          </button>

          <button
            type="submit"
            className="px-6 py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-semibold rounded-xl cursor-pointer flex items-center gap-2 shadow-xs"
          >
            <Save className="w-4 h-4" />
            <span>{isEditing ? 'Enregistrer les modifications' : 'Publier au Bureau de Poste'}</span>
          </button>
        </div>
      </form>

      {/* LIVE TEST PREVIEW MODAL */}
      {showPreviewModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowPreviewModal(false)}
        >
          <div
            className="w-full max-w-4xl my-auto relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#1E1B18] text-white px-4 py-2.5 rounded-t-2xl text-xs font-semibold">
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#FDE68A]" />
                <span>
                  {previewStartUnlocked ? (
                    'Aperçu de la page de résultat'
                  ) : (
                    <>
                      Aperçu en direct · Code configuré :{' '}
                      <span className="font-postal-mono text-[#FDE68A]">
                        {secretCode || '(aucun)'}
                      </span>
                    </>
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="p-1 hover:bg-white/10 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#FAF7F2] p-4 sm:p-6 rounded-b-2xl border-x border-b border-[#E5DDD0]">
              <PostInteractionPlayer
                interaction={buildDraftObject()}
                isPreview={true}
                initialUnlocked={previewStartUnlocked}
                onBack={() => setShowPreviewModal(false)}
                backLabel="Fermer l’aperçu"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
