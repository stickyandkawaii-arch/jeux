import React, { useEffect, useRef, useState } from 'react';
import {
  Mail,
  Send,
  Copy,
  Check,
  ChevronDown,
  MapPin,
  Clock,
  Inbox,
  CheckCircle2,
  AlertCircle,
  Trash2,
  User,
  RefreshCw,
  Edit3,
  Upload,
  Download,
  Code2,
  RotateCcw,
  Plus,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { navigateToPath } from '../../utils/appRouter';
import {
  CHRISTMAS_PAGE_BG,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';
import {
  ContactFaqItem,
  ContactMessage,
  ContactPageSettings,
  ContactTopic,
  ShopStoreSettings,
  ShopSupportTicket,
  SupportTicketReason,
} from '../../types';
import { DEFAULT_CONTACT_SETTINGS } from '../../data/defaultContactSettings';
import { SUPPORT_TICKET_REASONS } from '../../data/defaultLegalContent';
import { sendShopTemplateEmail } from '../../utils/shopDataService';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import {
  db,
  collection,
  doc,
  setDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  handleFirestoreError,
  OperationType,
  auth,
} from '../../firebase';
import atelierContactImg from '../../assets/images/atelier_contact_letter_1796814329092.jpg';

export interface ContactPageProps {
  currentUserEmail: string;
  isSubscriber: boolean;
  settings?: ContactPageSettings;
  shopSettings?: ShopStoreSettings;
  onSaveSettings?: (next: ContactPageSettings) => Promise<void> | void;
  onCreateSupportTicket?: (ticket: ShopSupportTicket) => Promise<void> | void;
  onOpenRetraction?: () => void;
  onOpenTracking?: () => void;
  onSwitchToHome: () => void;
  onSwitchToMailClub: () => void;
  onSwitchToPostOffice: () => void;
  onSwitchToGames: () => void;
  onSwitchToAdvent?: () => void;
  onAdminAccess?: () => void;
}

const TOPIC_OPTIONS: { id: ContactTopic; label: string; placeholderSubject: string }[] = [
  {
    id: 'commande',
    label: 'Commande boutique',
    placeholderSubject: 'Ex : Suivi ou question sur ma commande boutique',
  },
  {
    id: 'mailclub',
    label: 'Mail Club Sticky',
    placeholderSubject: 'Ex : Abonnement ou envoi du mois du Mail Club',
  },
  {
    id: 'jeux',
    label: 'Bureau de Poste & Jeux',
    placeholderSubject: 'Ex : Code secret ou accès à un jeu / coffre',
  },
  {
    id: 'pro',
    label: 'Collaboration / Pro',
    placeholderSubject: 'Ex : Partenariat, papeterie sur mesure ou boutique',
  },
  {
    id: 'autre',
    label: 'Autre question',
    placeholderSubject: 'Ex : Renseignement sur une illustration ou création',
  },
];

function getTopicLabel(topic: ContactTopic): string {
  return TOPIC_OPTIONS.find((t) => t.id === topic)?.label || 'Autre question';
}

function normalizeContactSettings(raw?: ContactPageSettings): ContactPageSettings {
  const merged: ContactPageSettings = {
    ...DEFAULT_CONTACT_SETTINGS,
    ...(raw || {}),
  };
  merged.faqItems = Array.isArray(raw?.faqItems)
    ? raw!.faqItems.map((item, idx) => ({
        id: item.id || `faq-${idx + 1}`,
        question: item.question || '',
        answer: item.answer || '',
      }))
    : DEFAULT_CONTACT_SETTINGS.faqItems.map((item) => ({ ...item }));
  return merged;
}

export const ContactPage: React.FC<ContactPageProps> = ({
  currentUserEmail,
  isSubscriber,
  settings,
  shopSettings,
  onSaveSettings,
  onCreateSupportTicket,
  onOpenRetraction,
  onOpenTracking,
  onSwitchToHome,
  onSwitchToMailClub,
  onSwitchToPostOffice,
  onSwitchToGames,
  onSwitchToAdvent,
  onAdminAccess,
}) => {
  const isAdmin = isAdminEmail(currentUserEmail);
  const activeSettings = normalizeContactSettings(settings);

  const [activeView, setActiveView] = useState<'form' | 'edit' | 'inbox'>('form');
  const [topic, setTopic] = useState<ContactTopic>('commande');
  const [reason, setReason] = useState<SupportTicketReason>('demande_renseignements');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(currentUserEmail || '');
  const [orderNumber, setOrderNumber] = useState('');
  const [productName, setProductName] = useState('');
  const [attachments, setAttachments] = useState<{ name: string; mimeType: string; dataUrl: string }[]>([]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<ContactMessage | null>(null);
  const [emailCopied, setEmailCopied] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [imgError, setImgError] = useState(false);

  // Admin editor state
  const [draft, setDraft] = useState<ContactPageSettings>(() => normalizeContactSettings(settings));
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [uploadingAtelierImg, setUploadingAtelierImg] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const faqJsonFileRef = useRef<HTMLInputElement | null>(null);
  const [showFaqPasteBox, setShowFaqPasteBox] = useState(false);
  const [faqPastedJson, setFaqPastedJson] = useState('');
  const [faqJsonNotice, setFaqJsonNotice] = useState<string | null>(null);
  const [faqJsonError, setFaqJsonError] = useState<string | null>(null);

  // Admin inbox state
  const [inboxMessages, setInboxMessages] = useState<ContactMessage[]>([]);
  const [inboxFilter, setInboxFilter] = useState<'all' | 'new' | 'replied'>('all');
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [inboxError, setInboxError] = useState<string | null>(null);

  useEffect(() => {
    if (currentUserEmail && !email) {
      setEmail(currentUserEmail);
    }
  }, [currentUserEmail, email]);

  useEffect(() => {
    if (activeView !== 'edit') {
      setDraft(normalizeContactSettings(settings));
    }
  }, [settings, activeView]);

  useEffect(() => {
    setImgError(false);
  }, [activeSettings.atelierImageUrl]);

  const loadAdminInbox = async () => {
    if (!isAdmin) return;
    setLoadingInbox(true);
    setInboxError(null);

    const map = new Map<string, ContactMessage>();

    try {
      const res = await fetch('/api/contact-messages');
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.messages)) {
          data.messages.forEach((m: ContactMessage) => {
            if (m && m.id) map.set(m.id, m);
          });
        }
      }
    } catch (e) {
      // Server route may be unavailable on static host; Firestore handles it below.
    }

    if (auth.currentUser?.emailVerified) {
      try {
        const q = query(
          collection(db, 'contact_messages'),
          limit(100)
        );
        const snap = await getDocs(q);
        snap.docs.forEach((d) => {
          const item = d.data() as ContactMessage;
          if (item && item.id) {
            const existing = map.get(item.id);
            if (!existing || (item.updatedAt || item.createdAt) >= (existing.updatedAt || existing.createdAt)) {
              map.set(item.id, item);
            }
          }
        });
      } catch (err: any) {
        console.warn('Firestore contact_messages read notice:', err?.message || err);
        if (map.size === 0) {
          setInboxError(
            "Connectez-vous avec votre compte Google administrateur pour consulter les messages synchronisés dans le cloud."
          );
        }
      }
    }

    const sorted = Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    setInboxMessages(sorted);
    setLoadingInbox(false);
  };

  useEffect(() => {
    if (isAdmin) {
      loadAdminInbox();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const directEmailAddress = activeSettings.directEmail.trim() || DEFAULT_CONTACT_SETTINGS.directEmail;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(directEmailAddress);
      setEmailCopied(true);
      setTimeout(() => setEmailCopied(false), 2200);
    } catch (e) {
      setEmailCopied(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (honeypot.trim()) {
      setSubmittedMessage({
        id: `msg-${Date.now()}`,
        name: name.trim() || 'Visiteur',
        email: email.trim(),
        topic,
        subject: subject.trim() || 'Message',
        message: message.trim(),
        status: 'new',
        createdAt: Date.now(),
      });
      return;
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanOrder = orderNumber.trim();
    const selectedReasonObj =
      SUPPORT_TICKET_REASONS.find((r) => r.id === reason) || SUPPORT_TICKET_REASONS[0];
    const cleanSubject = (subject.trim() || selectedReasonObj.label).slice(0, 200);
    const cleanMessage = message.trim();

    if (!cleanName || cleanName.length > 120) {
      setFormError('Merci d’indiquer ton prénom ou nom (120 caractères maximum).');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 200) {
      setFormError('Merci de saisir une adresse e-mail valide pour recevoir la réponse.');
      return;
    }
    if (cleanOrder.length > 80) {
      setFormError('La référence de commande ne doit pas dépasser 80 caractères.');
      return;
    }
    if (cleanMessage.length < 10) {
      setFormError('Ton message est trop court (au moins 10 caractères pour bien te répondre).');
      return;
    }
    if (cleanMessage.length > 4000) {
      setFormError('Ton message dépasse la limite de 4 000 caractères.');
      return;
    }

    setIsSubmitting(true);

    const now = Date.now();
    const recordId = `msg_${now}_${Math.random().toString(36).slice(2, 8)}`;

    const payload: ContactMessage = {
      id: recordId,
      name: cleanName,
      email: cleanEmail,
      topic,
      ...(cleanOrder ? { orderNumber: cleanOrder } : {}),
      subject: cleanSubject,
      message: cleanMessage,
      status: 'new',
      createdAt: now,
    };

    const ticketRef = `SAV-${new Date(now).getFullYear()}${String(new Date(now).getMonth() + 1).padStart(2, '0')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const supportTicket: ShopSupportTicket = {
      id: `tkt_${now}_${Math.random().toString(36).slice(2, 6)}`,
      reference: ticketRef,
      reason,
      status: 'nouvelle_demande',
      customerName: cleanName,
      customerEmail: cleanEmail.toLowerCase(),
      ...(cleanOrder ? { orderNumber: cleanOrder.toUpperCase() } : {}),
      ...(productName.trim() ? { productName: productName.trim() } : {}),
      subject: cleanSubject,
      message: cleanMessage,
      ...(attachments.length > 0 ? { attachments } : {}),
      replies: [],
      createdAt: now,
      updatedAt: now,
    };

    if (onCreateSupportTicket) {
      try {
        await onCreateSupportTicket(supportTicket);
      } catch (e) {
        console.warn('Support ticket save warning:', e);
      }
    }

    // Send automatic receipt email to customer + notification to admin
    void sendShopTemplateEmail({
      settings: shopSettings,
      templateKey: 'contact_confirmation',
      to: cleanEmail,
      variables: {
        nom_client: cleanName,
        reference_ticket: ticketRef,
        motif: selectedReasonObj.label,
      },
    });

    let savedServer = false;
    let savedFirestore = false;

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.success) savedServer = true;
      }
    } catch (err) {
      // Fallback handled by Firestore below
    }

    try {
      await setDoc(doc(db, 'contact_messages', recordId), payload);
      savedFirestore = true;
    } catch (err) {
      if (!savedServer) {
        try {
          handleFirestoreError(err, OperationType.CREATE, `contact_messages/${recordId}`);
        } catch (logged) {
          console.error(logged);
        }
      }
    }

    setIsSubmitting(false);

    if (!savedServer && !savedFirestore && !onCreateSupportTicket) {
      setFormError(
        `L’envoi n’a pas pu aboutir pour le moment. Tu peux m’écrire directement à ${directEmailAddress}.`
      );
      return;
    }

    setSubmittedMessage({ ...payload, id: ticketRef });
    setAttachments([]);
    setProductName('');
    if (isAdmin) {
      setInboxMessages((prev) => [payload, ...prev]);
    }
  };

  const handleToggleMessageStatus = async (item: ContactMessage) => {
    const nextStatus: 'new' | 'replied' = item.status === 'new' ? 'replied' : 'new';
    const updatedAt = Date.now();

    setInboxMessages((prev) =>
      prev.map((m) => (m.id === item.id ? { ...m, status: nextStatus, updatedAt } : m))
    );

    try {
      await fetch(`/api/contact-messages/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus, updatedAt }),
      });
    } catch (e) {}

    if (auth.currentUser?.emailVerified) {
      try {
        await updateDoc(doc(db, 'contact_messages', item.id), {
          status: nextStatus,
          updatedAt,
        });
      } catch (e) {
        console.warn('Unable to update Firestore contact message status:', e);
      }
    }
  };

  const handleDeleteMessage = async (id: string) => {
    setInboxMessages((prev) => prev.filter((m) => m.id !== id));

    try {
      await fetch(`/api/contact-messages/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch (e) {}

    if (auth.currentUser?.emailVerified) {
      try {
        await deleteDoc(doc(db, 'contact_messages', id));
      } catch (e) {
        console.warn('Unable to delete Firestore contact message:', e);
      }
    }
  };

  const resetFormForNewMessage = () => {
    setSubmittedMessage(null);
    setSubject('');
    setOrderNumber('');
    setMessage('');
    setFormError(null);
  };

  // Admin editor handlers
  const handleAtelierImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditorError(null);
    setUploadingAtelierImg(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1400, 0.86);
      setDraft((prev) => ({
        ...prev,
        atelierImageUrl: dataUrl,
        hideAtelierImage: false,
      }));
    } catch (err: any) {
      setEditorError(err?.message || "Impossible d'importer l'image.");
    } finally {
      setUploadingAtelierImg(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddFaqItem = () => {
    if (draft.faqItems.length >= 60) {
      setEditorError('La FAQ est limitée à 60 questions maximum.');
      return;
    }
    const newItem: ContactFaqItem = {
      id: `faq-${Date.now()}`,
      question: 'Nouvelle question fréquente',
      answer: 'Votre réponse détaillée ici.',
    };
    setDraft((prev) => ({
      ...prev,
      faqItems: [...prev.faqItems, newItem],
    }));
  };

  const handleExportFaqJson = () => {
    const payload = {
      _commentaire:
        'Modèle JSON FAQ (page Me contacter · Sticky & Kawaii). Modifie les questions/réponses puis importe ce fichier.',
      faqTitle: draft.faqTitle || DEFAULT_CONTACT_SETTINGS.faqTitle,
      faqSubtitle: draft.faqSubtitle || DEFAULT_CONTACT_SETTINGS.faqSubtitle || '',
      faqItems: draft.faqItems.map((it) => ({
        question: it.question,
        answer: it.answer,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sticky-kawaii-contact-faq.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setFaqJsonError(null);
    setFaqJsonNotice('Fichier JSON FAQ téléchargé.');
  };

  const applyImportedFaqJson = (rawText: string) => {
    setFaqJsonError(null);
    setFaqJsonNotice(null);
    const trimmed = String(rawText || '').trim();
    if (!trimmed) {
      setFaqJsonError('Le fichier ou texte JSON est vide.');
      return;
    }
    let parsed: any;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err: any) {
      setFaqJsonError(`JSON invalide : ${err?.message || 'vérifie la syntaxe JSON.'}`);
      return;
    }

    const extracted: ContactFaqItem[] = [];
    const pushRawItem = (entry: any, idx: number) => {
      if (!entry || typeof entry !== 'object') return;
      const question = String(entry.question || entry.q || '').trim();
      const answer = String(entry.answer || entry.reponse || entry.réponse || entry.a || '').trim();
      if (!question || !answer) return;
      extracted.push({
        id: String(entry.id || `faq-imp-${Date.now()}-${idx + 1}`),
        question,
        answer,
      });
    };

    let nextTitle = draft.faqTitle;
    let nextSubtitle = draft.faqSubtitle;

    if (Array.isArray(parsed)) {
      const looksLikeCategories = parsed.some(
        (entry) => entry && typeof entry === 'object' && (Array.isArray(entry.items) || Array.isArray(entry.questions))
      );
      if (looksLikeCategories) {
        parsed.forEach((cat: any) => {
          const list = Array.isArray(cat?.items) ? cat.items : Array.isArray(cat?.questions) ? cat.questions : [];
          list.forEach((entry: any, i: number) => pushRawItem(entry, extracted.length + i));
        });
      } else {
        parsed.forEach((entry: any, i: number) => pushRawItem(entry, i));
      }
    } else if (parsed && typeof parsed === 'object') {
      if (typeof parsed.faqTitle === 'string' && parsed.faqTitle.trim()) {
        nextTitle = parsed.faqTitle.trim();
      } else if (typeof parsed.title === 'string' && parsed.title.trim()) {
        nextTitle = parsed.title.trim();
      }
      if (typeof parsed.faqSubtitle === 'string') {
        nextSubtitle = parsed.faqSubtitle.trim();
      } else if (typeof parsed.subtitle === 'string') {
        nextSubtitle = parsed.subtitle.trim();
      }

      if (Array.isArray(parsed.faqItems)) {
        parsed.faqItems.forEach((entry: any, i: number) => pushRawItem(entry, i));
      } else if (Array.isArray(parsed.items)) {
        parsed.items.forEach((entry: any, i: number) => pushRawItem(entry, i));
      } else if (Array.isArray(parsed.questions)) {
        parsed.questions.forEach((entry: any, i: number) => pushRawItem(entry, i));
      } else if (Array.isArray(parsed.categories)) {
        parsed.categories.forEach((cat: any) => {
          const list = Array.isArray(cat?.items) ? cat.items : Array.isArray(cat?.questions) ? cat.questions : [];
          list.forEach((entry: any, i: number) => pushRawItem(entry, extracted.length + i));
        });
      }
    }

    if (extracted.length === 0) {
      setFaqJsonError(
        'Aucune question valide trouvée. Chaque entrée doit contenir "question" et "answer" (ou "reponse").'
      );
      return;
    }

    const limited = extracted.slice(0, 60);
    setDraft((prev) => ({
      ...prev,
      faqTitle: nextTitle,
      faqSubtitle: nextSubtitle,
      faqItems: limited,
    }));
    setFaqJsonNotice(
      `${limited.length} question${limited.length > 1 ? 's' : ''} importée${limited.length > 1 ? 's' : ''} — pense à cliquer sur « Enregistrer » pour sauvegarder.`
    );
    setShowFaqPasteBox(false);
    setFaqPastedJson('');
  };

  const handleImportFaqJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      applyImportedFaqJson(text);
    } catch {
      setFaqJsonError('Impossible de lire ce fichier JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const handleUpdateFaqItem = (index: number, field: 'question' | 'answer', value: string) => {
    setDraft((prev) => ({
      ...prev,
      faqItems: prev.faqItems.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  const handleMoveFaqItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draft.faqItems.length) return;
    setDraft((prev) => {
      const next = [...prev.faqItems];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, faqItems: next };
    });
  };

  const handleDeleteFaqItem = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      faqItems: prev.faqItems.filter((_, idx) => idx !== index),
    }));
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditorError(null);
    setSaveNotice(null);

    if (!draft.heroTitle.trim()) {
      setEditorError("Le titre principal de l'introduction ne peut pas être vide.");
      return;
    }
    if (!draft.directEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.directEmail.trim())) {
      setEditorError("Merci d'indiquer une adresse e-mail directe valide.");
      return;
    }

    const cleanedFaq = draft.faqItems
      .filter((item) => item.question.trim() || item.answer.trim())
      .slice(0, 25)
      .map((item, idx) => ({
        id: item.id || `faq-${idx + 1}`,
        question: item.question.trim() || `Question ${idx + 1}`,
        answer: item.answer.trim(),
      }));

    const payload: ContactPageSettings = {
      ...draft,
      heroEyebrow: (draft.heroEyebrow || '').trim(),
      heroTitle: draft.heroTitle.trim(),
      heroSubtitle: draft.heroSubtitle.trim(),
      formTitle: (draft.formTitle || '').trim(),
      formSubtitle: (draft.formSubtitle || '').trim(),
      formResponseNote: (draft.formResponseNote || '').trim(),
      atelierImageUrl: (draft.atelierImageUrl || '').trim(),
      atelierCaption: (draft.atelierCaption || '').trim(),
      coordinatesTitle: (draft.coordinatesTitle || '').trim(),
      coordinatesSubtitle: (draft.coordinatesSubtitle || '').trim(),
      directEmail: draft.directEmail.trim(),
      responseHoursText: (draft.responseHoursText || '').trim(),
      locationText: (draft.locationText || '').trim(),
      faqTitle: (draft.faqTitle || '').trim(),
      faqSubtitle: (draft.faqSubtitle || '').trim(),
      faqItems: cleanedFaq,
      updatedAt: Date.now(),
    };

    setIsSavingSettings(true);
    try {
      if (onSaveSettings) {
        await onSaveSettings(payload);
      }
      setDraft(payload);
      setSaveNotice('Modifications enregistrées et publiées.');
      setTimeout(() => setSaveNotice(null), 3500);
    } catch (err: any) {
      setEditorError(err?.message || "Erreur lors de l'enregistrement.");
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleResetDefaults = async () => {
    const fresh: ContactPageSettings = {
      ...DEFAULT_CONTACT_SETTINGS,
      faqItems: DEFAULT_CONTACT_SETTINGS.faqItems.map((item) => ({ ...item })),
      updatedAt: Date.now(),
    };
    setDraft(fresh);
    setConfirmReset(false);
    setIsSavingSettings(true);
    try {
      if (onSaveSettings) {
        await onSaveSettings(fresh);
      }
      setSaveNotice('Contenu réinitialisé aux valeurs par défaut.');
      setTimeout(() => setSaveNotice(null), 3500);
    } finally {
      setIsSavingSettings(false);
    }
  };

  const currentTopicConfig = TOPIC_OPTIONS.find((t) => t.id === topic) || TOPIC_OPTIONS[0];
  const filteredInbox = inboxMessages.filter((m) =>
    inboxFilter === 'all' ? true : m.status === inboxFilter
  );
  const unreadCount = inboxMessages.filter((m) => m.status === 'new').length;
  const resolvedAtelierImg =
    activeSettings.atelierImageUrl && activeSettings.atelierImageUrl.trim()
      ? activeSettings.atelierImageUrl.trim()
      : atelierContactImg;
  const resolvedDraftAtelierImg =
    draft.atelierImageUrl && draft.atelierImageUrl.trim()
      ? draft.atelierImageUrl.trim()
      : atelierContactImg;
  const hasVisibleFaq =
    activeSettings.showFaq !== false && activeSettings.faqItems.length > 0;

  return (
    <div className={`min-h-screen ${CHRISTMAS_PAGE_BG} font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip`}>
      <OfficialShopHeader
        currentUserEmail={currentUserEmail}
        isSubscriber={isSubscriber}
        onOpenHome={onSwitchToHome}
        onOpenMailClub={onSwitchToMailClub}
        onOpenPostOffice={onSwitchToPostOffice}
        onOpenAdvent={onSwitchToAdvent}
        onOpenGames={onSwitchToGames}
        onOpenContact={() => {
          setActiveView('form');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Unified 3-Zone Editorial Sub-Menu */}
      <div className="bg-white/95 border-b border-[#D4E0DC]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-3 lg:py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 lg:gap-8">
          <span className="font-editorial text-base sm:text-lg font-semibold text-[#21463A] truncate min-w-0 flex-1 lg:flex-initial lg:shrink-0">
            Contact &amp; Atelier
          </span>

          <div className="shrink-0 order-2 lg:order-3 flex items-center gap-2">
            {currentUserEmail && (
              <span
                title={currentUserEmail}
                className="text-xs font-medium text-[#5C534A] hidden sm:flex items-center gap-1.5 max-w-[160px] sm:max-w-[240px]"
              >
                <User className="w-3.5 h-3.5 text-[#C83E4D] shrink-0" />
                <span className="truncate">{currentUserEmail}</span>
              </span>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  if (typeof (window as any).__onOpenShopBV === 'function') {
                    (window as any).__onOpenShopBV();
                  } else if (typeof (window as any).__onOpenShop === 'function') {
                    (window as any).__onOpenShop('bv');
                  } else {
                    navigateToPath('/bv');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#532989] hover:bg-[#411E6E] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-2xs"
                title="Bureau Admin (BV)"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#F3D27A] shrink-0" />
                <span>Bureau Admin (BV)</span>
              </button>
            )}
          </div>

          <nav className="order-3 lg:order-2 w-full lg:w-auto lg:flex-1 lg:min-w-0 flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-center gap-x-4 gap-y-2 sm:gap-x-6 pt-2.5 lg:pt-0 border-t border-[#E5DDD0]/70 lg:border-t-0 lg:overflow-x-auto no-scrollbar text-xs sm:text-sm font-medium text-[#5C534A]">
            <button
              type="button"
              onClick={() => setActiveView('form')}
              className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                activeView === 'form'
                  ? 'text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]'
                  : 'hover:text-[#1E1B18]'
              }`}
            >
              Écrire à l’atelier
            </button>

            {hasVisibleFaq && (
              <button
                type="button"
                onClick={() => {
                  setActiveView('form');
                  setTimeout(() => {
                    document.getElementById('contact-faq')?.scrollIntoView({ behavior: 'smooth' });
                  }, 40);
                }}
                className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 hover:text-[#1E1B18] transition-colors"
              >
                Questions fréquentes
              </button>
            )}

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(normalizeContactSettings(settings));
                    setEditorError(null);
                    setSaveNotice(null);
                    setActiveView('edit');
                  }}
                  className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 flex items-center gap-1.5 transition-colors ${
                    activeView === 'edit'
                      ? 'text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]'
                      : 'hover:text-[#1E1B18]'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5 shrink-0" />
                  <span>Modifier le contenu</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('inbox');
                    loadAdminInbox();
                  }}
                  className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 flex items-center gap-1.5 transition-colors ${
                    activeView === 'inbox'
                      ? 'text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]'
                      : 'hover:text-[#1E1B18]'
                  }`}
                >
                  <Inbox className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Boîte de réception <span className="tabular-nums">({unreadCount})</span>
                  </span>
                </button>
              </>
            )}
          </nav>
        </div>
      </div>

      <FestivePineGarland />

      <main className="flex-1 w-full">
        {activeView === 'edit' && isAdmin ? (
          /* ADMIN PAGE CONTENT EDITOR */
          <section className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#C83E4D] mb-1">
                  Administration · Éditeur de la page Contactez-moi
                </p>
                <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18]">
                  Personnaliser le contenu de la page Contact
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveView('form')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Voir la page publique</span>
                </button>
              </div>
            </div>

            {editorError && (
              <div
                role="alert"
                className="bg-rose-50 border border-rose-200 text-rose-900 rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 text-[#C83E4D] shrink-0" />
                <span>{editorError}</span>
              </div>
            )}

            {saveNotice && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{saveNotice}</span>
              </div>
            )}

            <form onSubmit={handleSaveEditor} className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Intro & Form + Coordinates */}
                <div className="lg:col-span-7 space-y-6">
                  {/* Block 1: Intro */}
                  <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-4 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5DDD0]">
                      <h2 className="font-editorial text-lg font-bold text-[#1E1B18]">
                        1. Introduction de la page
                      </h2>
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#5C534A] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.showHeroIntro !== false}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, showHeroIntro: e.target.checked }))
                          }
                          className="rounded border-[#D6CEC2] text-[#C83E4D] focus:ring-[#C83E4D]"
                        />
                        <span>Afficher cette section</span>
                      </label>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#1E1B18]">
                        Sur-titre (optionnel)
                      </label>
                      <input
                        type="text"
                        maxLength={160}
                        value={draft.heroEyebrow || ''}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, heroEyebrow: e.target.value }))
                        }
                        placeholder="Ex : Sticky & Kawaii · Atelier de Calais"
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#1E1B18]">
                        Titre principal *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={240}
                        value={draft.heroTitle}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, heroTitle: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#1E1B18]">
                        Texte d’introduction
                      </label>
                      <textarea
                        rows={3}
                        maxLength={1600}
                        value={draft.heroSubtitle}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, heroSubtitle: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text leading-relaxed"
                      />
                    </div>
                  </div>

                  {/* Block 2: Form & Direct Coordinates */}
                  <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-4 shadow-2xs">
                    <h2 className="font-editorial text-lg font-bold text-[#1E1B18] pb-3 border-b border-[#E5DDD0]">
                      2. Textes du formulaire & Coordonnées directes
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[#1E1B18]">
                          Titre du formulaire
                        </label>
                        <input
                          type="text"
                          maxLength={160}
                          value={draft.formTitle || ''}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, formTitle: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[#1E1B18]">
                          Note sous le bouton d’envoi
                        </label>
                        <input
                          type="text"
                          maxLength={240}
                          value={draft.formResponseNote || ''}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, formResponseNote: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#1E1B18]">
                        Sous-titre du formulaire
                      </label>
                      <input
                        type="text"
                        maxLength={400}
                        value={draft.formSubtitle || ''}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, formSubtitle: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text"
                      />
                    </div>

                    <div className="pt-3 border-t border-[#E5DDD0] grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[#1E1B18]">
                          Titre de l’encadré coordonnées
                        </label>
                        <input
                          type="text"
                          maxLength={160}
                          value={draft.coordinatesTitle || ''}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, coordinatesTitle: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[#1E1B18]">
                          Adresse e-mail affichée *
                        </label>
                        <input
                          type="email"
                          required
                          maxLength={200}
                          value={draft.directEmail}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, directEmail: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#1E1B18]">
                        Sous-titre des coordonnées
                      </label>
                      <input
                        type="text"
                        maxLength={400}
                        value={draft.coordinatesSubtitle || ''}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, coordinatesSubtitle: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[#1E1B18]">
                          Délai & horaires de réponse
                        </label>
                        <input
                          type="text"
                          maxLength={400}
                          value={draft.responseHoursText || ''}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, responseHoursText: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[#1E1B18]">
                          Localisation de l’atelier
                        </label>
                        <input
                          type="text"
                          maxLength={400}
                          value={draft.locationText || ''}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, locationText: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right column: Atelier Photo & Caption */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-4 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5DDD0]">
                      <h2 className="font-editorial text-lg font-bold text-[#1E1B18]">
                        3. Photo & légende de l’atelier
                      </h2>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            hideAtelierImage: !prev.hideAtelierImage,
                          }))
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                          draft.hideAtelierImage
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-[#FAF7F2] border-[#D6CEC2] text-[#1E1B18] hover:bg-[#EFEAE1]'
                        }`}
                      >
                        {draft.hideAtelierImage ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Bloc photo masqué</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Bloc photo visible</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#FAF7F2] aspect-[4/3]">
                      <img
                        src={resolvedDraftAtelierImg}
                        alt="Aperçu de la photo de l’atelier"
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover transition-opacity ${
                          draft.hideAtelierImage ? 'opacity-35 grayscale' : 'opacity-100'
                        }`}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleAtelierImageUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingAtelierImg}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1E1B18] hover:bg-[#35302B] text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {uploadingAtelierImg ? 'Importation...' : 'Importer une image'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            atelierImageUrl: '',
                            hideAtelierImage: false,
                          }))
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Image d’origine</span>
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#1E1B18]">
                        Ou lien d’image personnalisé (URL)
                      </label>
                      <input
                        type="text"
                        value={draft.atelierImageUrl || ''}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, atelierImageUrl: e.target.value }))
                        }
                        placeholder="https://..."
                        className="w-full px-3.5 py-2 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-xs text-[#1E1B18] focus:outline-none select-text"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#1E1B18]">
                        Légende sous la photo
                      </label>
                      <textarea
                        rows={3}
                        maxLength={600}
                        value={draft.atelierCaption || ''}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, atelierCaption: e.target.value }))
                        }
                        placeholder="Laissez vide pour ne pas afficher de légende."
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text leading-relaxed"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Block 4: FAQ */}
              <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5DDD0]">
                  <h2 className="font-editorial text-lg font-bold text-[#1E1B18]">
                    4. Questions fréquentes (FAQ)
                  </h2>
                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#5C534A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.showFaq !== false}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, showFaq: e.target.checked }))
                        }
                        className="rounded border-[#D6CEC2] text-[#C83E4D] focus:ring-[#C83E4D]"
                      />
                      <span>Afficher la FAQ sur la page</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleExportFaqJson}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#21463A] hover:bg-[#17332A] text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Exporter JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => faqJsonFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#B82E3D] hover:bg-[#992230] text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Importer JSON</span>
                    </button>
                    <input
                      ref={faqJsonFileRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportFaqJsonFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setShowFaqPasteBox((v) => !v);
                        setFaqJsonError(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>{showFaqPasteBox ? 'Fermer JSON' : 'Coller JSON'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAddFaqItem}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Ajouter une question</span>
                    </button>
                  </div>
                </div>

                {faqJsonError && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-[#B82E3D]">
                    {faqJsonError}
                  </div>
                )}

                {faqJsonNotice && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-[#EEF6F3] border border-[#BBD6CB] text-xs font-semibold text-[#21463A]">
                    {faqJsonNotice}
                  </div>
                )}

                {showFaqPasteBox && (
                  <div className="rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] p-3.5 space-y-2.5">
                    <label className="block text-xs font-semibold text-[#21463A]">
                      Colle ton JSON FAQ (format exporté ou liste de questions/réponses) :
                    </label>
                    <textarea
                      rows={6}
                      value={faqPastedJson}
                      onChange={(e) => setFaqPastedJson(e.target.value)}
                      placeholder='{"faqTitle":"Questions fréquentes","faqItems":[{"question":"...","answer":"..."}]}'
                      className="w-full p-2.5 rounded-lg border border-[#D6CEC2] bg-white font-mono text-xs text-[#1E1B18] focus:outline-none focus:border-[#21463A] select-text"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowFaqPasteBox(false);
                          setFaqPastedJson('');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs font-semibold text-[#5C534A] cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="button"
                        disabled={!faqPastedJson.trim()}
                        onClick={() => applyImportedFaqJson(faqPastedJson)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#17332A] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                      >
                        Charger ce JSON
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#1E1B18]">
                      Titre de la section FAQ
                    </label>
                    <input
                      type="text"
                      maxLength={160}
                      value={draft.faqTitle || ''}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, faqTitle: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#1E1B18]">
                      Sous-titre de la section FAQ
                    </label>
                    <input
                      type="text"
                      maxLength={400}
                      value={draft.faqSubtitle || ''}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, faqSubtitle: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  {draft.faqItems.length === 0 ? (
                    <p className="text-xs text-[#5C534A] py-4 text-center bg-[#FAF7F2] rounded-xl border border-[#E5DDD0]">
                      Aucune question fréquente pour le moment. Cliquez sur « Ajouter une question ».
                    </p>
                  ) : (
                    draft.faqItems.map((faq, idx) => (
                      <div
                        key={faq.id || idx}
                        className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#5C534A] tabular-nums">
                            Question #{idx + 1}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleMoveFaqItem(idx, -1)}
                              disabled={idx === 0}
                              aria-label="Monter la question"
                              className="p-1.5 bg-white border border-[#D6CEC2] rounded-lg text-[#5C534A] hover:text-[#1E1B18] disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveFaqItem(idx, 1)}
                              disabled={idx === draft.faqItems.length - 1}
                              aria-label="Descendre la question"
                              className="p-1.5 bg-white border border-[#D6CEC2] rounded-lg text-[#5C534A] hover:text-[#1E1B18] disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteFaqItem(idx)}
                              aria-label="Supprimer cette question"
                              className="p-1.5 bg-white border border-[#D6CEC2] rounded-lg text-[#5C534A] hover:text-[#C83E4D] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={faq.question}
                          onChange={(e) => handleUpdateFaqItem(idx, 'question', e.target.value)}
                          placeholder="Intitulé de la question"
                          className="w-full px-3.5 py-2 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-lg text-sm font-medium text-[#1E1B18] focus:outline-none select-text"
                        />

                        <textarea
                          rows={3}
                          value={faq.answer}
                          onChange={(e) => handleUpdateFaqItem(idx, 'answer', e.target.value)}
                          placeholder="Réponse affichée lors du dépliage"
                          className="w-full px-3.5 py-2 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-lg text-sm text-[#1E1B18] focus:outline-none select-text leading-relaxed"
                        />
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Action bar */}
              <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
                <div>
                  {confirmReset ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-[#5C534A]">
                        Rétablir tous les textes et la FAQ d’origine ?
                      </span>
                      <button
                        type="button"
                        onClick={handleResetDefaults}
                        className="px-3 py-1.5 bg-[#C83E4D] text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Confirmer
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Annuler
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-semibold text-[#5C534A] hover:text-[#1E1B18] rounded-xl cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Réinitialiser par défaut</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveView('form')}
                    className="px-4 py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs sm:text-sm font-semibold text-[#1E1B18] rounded-xl cursor-pointer"
                  >
                    Fermer l’éditeur
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingSettings}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {isSavingSettings ? 'Enregistrement...' : 'Enregistrer les modifications'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </section>
        ) : activeView === 'inbox' && isAdmin ? (
          /* ADMIN INBOX VIEW */
          <section className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#C83E4D] mb-1">
                  Administration · Atelier Sticky & Kawaii
                </p>
                <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18]">
                  Messages reçus ({inboxMessages.length})
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center p-1 bg-white border border-[#E5DDD0] rounded-xl">
                  {(
                    [
                      { id: 'all', label: `Tous (${inboxMessages.length})` },
                      { id: 'new', label: `Nouveaux (${unreadCount})` },
                      {
                        id: 'replied',
                        label: `Traités (${inboxMessages.length - unreadCount})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInboxFilter(tab.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                        inboxFilter === tab.id
                          ? 'bg-[#1E1B18] text-white'
                          : 'text-[#5C534A] hover:text-[#1E1B18]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={loadAdminInbox}
                  disabled={loadingInbox}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingInbox ? 'animate-spin' : ''}`} />
                  <span>Actualiser</span>
                </button>
              </div>
            </div>

            {inboxError && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{inboxError}</span>
              </div>
            )}

            {loadingInbox && inboxMessages.length === 0 ? (
              <div className="bg-white border border-[#E5DDD0] rounded-2xl p-10 text-center text-sm text-[#5C534A]">
                Chargement des messages de l’atelier...
              </div>
            ) : filteredInbox.length === 0 ? (
              <div className="bg-white border border-[#E5DDD0] rounded-2xl p-10 text-center space-y-2">
                <p className="font-editorial text-lg font-semibold text-[#1E1B18]">
                  Aucun message dans cette vue
                </p>
                <p className="text-xs text-[#5C534A]">
                  Les prochains messages envoyés depuis la page Contactez-moi apparaîtront ici.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredInbox.map((item) => (
                  <article
                    key={item.id}
                    className="bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4 select-text"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C534A]">
                          <span
                            className={`font-semibold ${
                              item.status === 'new' ? 'text-[#C83E4D]' : 'text-emerald-700'
                            }`}
                          >
                            {item.status === 'new' ? 'Nouveau' : 'Traité'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{getTopicLabel(item.topic)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {new Date(item.createdAt).toLocaleString('fr-FR', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </span>
                          {item.orderNumber && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-[#1E1B18]">
                                Réf. {item.orderNumber}
                              </span>
                            </>
                          )}
                        </div>
                        <h2 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                          {item.subject}
                        </h2>
                        <p className="text-xs text-[#5C534A]">
                          De <strong className="text-[#1E1B18]">{item.name}</strong> ({item.email})
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <a
                          href={`mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent(
                            `Re: ${item.subject}`
                          )}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-semibold rounded-lg transition-colors"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Répondre</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleToggleMessageStatus(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{item.status === 'new' ? 'Marquer traité' : 'Rouvrir'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(item.id)}
                          aria-label="Supprimer le message"
                          className="p-2 text-[#5C534A] hover:text-[#C83E4D] hover:bg-[#FAF7F2] rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E5DDD0]/80 text-sm text-[#1E1B18] whitespace-pre-wrap leading-relaxed">
                      {item.message}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : (
          /* PUBLIC EDITORIAL CONTACT PAGE */
          <>
            {activeSettings.showHeroIntro !== false ? (
              <section className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 pt-10 pb-8">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    {activeSettings.heroEyebrow && (
                      <p className="text-xs font-semibold tracking-wide text-[#C83E4D] mb-2">
                        {activeSettings.heroEyebrow}
                      </p>
                    )}
                    <h1 className="font-editorial text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#1E1B18] leading-tight text-balance">
                      {activeSettings.heroTitle}
                    </h1>
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraft(normalizeContactSettings(settings));
                        setEditorError(null);
                        setSaveNotice(null);
                        setActiveView('edit');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#C83E4D]" />
                      <span>Modifier cette page</span>
                    </button>
                  )}
                </div>

                {activeSettings.heroSubtitle && (
                  <p className="mt-3 text-sm sm:text-base text-[#5C534A] leading-relaxed w-full">
                    {activeSettings.heroSubtitle}
                  </p>
                )}
              </section>
            ) : (
              <div className="pt-8">
                {isAdmin && (
                  <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 pb-4 flex items-center justify-between gap-3">
                    <span className="text-xs text-[#5C534A]">
                      L’introduction de la page est actuellement masquée pour les visiteurs.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDraft(normalizeContactSettings(settings));
                        setActiveView('edit');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer shrink-0"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#C83E4D]" />
                      <span>Modifier cette page</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Balanced 2-Column Workspace */}
            <section className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 pb-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* LEFT: CORRESPONDENCE FORM */}
              <div className="relative lg:col-span-7 bg-white border border-[#D4E0DC] rounded-2xl p-6 sm:p-8 shadow-2xs overflow-hidden">
                <HollySprigCorner className="top-3 right-3 opacity-80" />
                {submittedMessage ? (
                  <div className="py-6 space-y-6 select-text">
                    <div className="flex items-start gap-4">
                      <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-emerald-700">
                          Message bien envoyé · Réf.{' '}
                          <span className="font-postal-mono tabular-nums">
                            {submittedMessage.id.slice(0, 14).toUpperCase()}
                          </span>
                        </p>
                        <h2 className="font-editorial text-2xl font-bold text-[#21463A]">
                          Merci {submittedMessage.name}, ton courrier est arrivé !
                        </h2>
                        <p className="text-sm text-[#5C534A] leading-relaxed">
                          Je te répondrai à l’adresse{' '}
                          <strong className="text-[#1E1B18]">{submittedMessage.email}</strong> sous
                          24 à 48 heures ouvrées.
                        </p>
                      </div>
                    </div>

                    <div className="bg-[#F3F8F6] border border-[#D4E0DC] rounded-xl p-5 space-y-2 text-sm">
                      <div className="flex items-center gap-2 text-xs text-[#5C534A]">
                        <span>{getTopicLabel(submittedMessage.topic)}</span>
                        {submittedMessage.orderNumber && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Référence : {submittedMessage.orderNumber}</span>
                          </>
                        )}
                      </div>
                      <p className="font-semibold text-[#1E1B18]">{submittedMessage.subject}</p>
                      <p className="text-[#5C534A] whitespace-pre-wrap leading-relaxed">
                        {submittedMessage.message}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={resetFormForNewMessage}
                        className="px-5 py-2.5 bg-[#21463A] hover:bg-[#B82E3D] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                      >
                        Envoyer un autre message
                      </button>
                      <button
                        type="button"
                        onClick={onSwitchToHome}
                        className="px-5 py-2.5 bg-[#F3F8F6] hover:bg-[#E4EFEA] border border-[#D4E0DC] text-[#21463A] text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                      >
                        Retourner à l’accueil
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                    <div className="pr-14">
                      <h2 className="font-editorial text-xl font-bold text-[#21463A]">
                        {activeSettings.formTitle || DEFAULT_CONTACT_SETTINGS.formTitle}
                      </h2>
                      {activeSettings.formSubtitle && (
                        <p className="text-xs text-[#5C534A] mt-1">{activeSettings.formSubtitle}</p>
                      )}
                    </div>

                    {/* 15 Exact Customer Service Reasons Dropdown + Quick Shortcuts */}
                    <div className="space-y-2.5">
                      <label htmlFor="contact-reason" className="block text-xs font-semibold text-[#1E1B18]">
                        Motif de ta demande *
                      </label>
                      <select
                        id="contact-reason"
                        value={reason}
                        onChange={(e) => {
                          const nextReason = e.target.value as SupportTicketReason;
                          setReason(nextReason);
                          const obj = SUPPORT_TICKET_REASONS.find((r) => r.id === nextReason);
                          if (obj && !subject.trim()) setSubject(obj.label);
                          if (
                            nextReason.includes('commande') ||
                            nextReason.includes('produit_') ||
                            nextReason.includes('retourner') ||
                            nextReason.includes('retractation') ||
                            nextReason.includes('remboursement') ||
                            nextReason.includes('paiement')
                          ) {
                            setTopic('commande');
                          } else if (nextReason === 'question_club_sticky') {
                            setTopic('mailclub');
                          } else {
                            setTopic('autre');
                          }
                        }}
                        className="w-full px-3.5 py-2.5 bg-[#F3F8F6] focus:bg-white border border-[#D4E0DC] focus:border-[#21463A] rounded-xl text-sm text-[#1E1B18] focus:outline-none cursor-pointer"
                      >
                        {SUPPORT_TICKET_REASONS.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.label}
                          </option>
                        ))}
                      </select>

                      {reason === 'droit_retractation' && onOpenRetraction && (
                        <div className="p-3 rounded-xl bg-[#FFF5F6] border border-[#F5C2C7] text-xs text-[#9E2434] flex flex-wrap items-center justify-between gap-2">
                          <span>Tu peux exercer ton droit de rétractation en 2 clics sur la page légale dédiée :</span>
                          <button
                            type="button"
                            onClick={onOpenRetraction}
                            className="px-3 py-1.5 rounded-lg bg-[#B82E3D] text-white font-bold cursor-pointer"
                          >
                            Exercer mon droit de rétractation →
                          </button>
                        </div>
                      )}

                      {reason === 'suivre_commande' && onOpenTracking && (
                        <div className="p-3 rounded-xl bg-[#F3F8F6] border border-[#D4E0DC] text-xs text-[#21463A] flex flex-wrap items-center justify-between gap-2">
                          <span>Consulte directement le suivi de ton colis :</span>
                          <button
                            type="button"
                            onClick={onOpenTracking}
                            className="px-3 py-1.5 rounded-lg bg-[#21463A] text-white font-bold cursor-pointer"
                          >
                            Suivre ma commande →
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Name & Email row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label htmlFor="contact-name" className="block text-xs font-semibold text-[#1E1B18]">
                          Prénom &amp; Nom *
                        </label>
                        <input
                          id="contact-name"
                          type="text"
                          required
                          maxLength={120}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Ex : Camille Martin"
                          className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] placeholder:text-[#8E8478] focus:outline-none focus:ring-2 focus:ring-[#C83E4D]/20 select-text min-h-[44px]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="contact-email" className="block text-xs font-semibold text-[#1E1B18]">
                          Adresse e-mail *
                        </label>
                        <input
                          id="contact-email"
                          type="email"
                          required
                          maxLength={200}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="toi@exemple.com"
                          className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] placeholder:text-[#8E8478] focus:outline-none focus:ring-2 focus:ring-[#C83E4D]/20 select-text min-h-[44px]"
                        />
                      </div>
                    </div>

                    {/* Subject & Dynamic Order / Product fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label htmlFor="contact-subject" className="block text-xs font-semibold text-[#1E1B18]">
                          Objet du message *
                        </label>
                        <input
                          id="contact-subject"
                          type="text"
                          required
                          maxLength={200}
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          placeholder={currentTopicConfig.placeholderSubject}
                          className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] placeholder:text-[#8E8478] focus:outline-none focus:ring-2 focus:ring-[#C83E4D]/20 select-text min-h-[44px]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="contact-order" className="block text-xs font-semibold text-[#1E1B18]">
                          N° de commande {SUPPORT_TICKET_REASONS.find((r) => r.id === reason)?.needsOrderNumber ? '(recommandé)' : '(optionnel)'}
                        </label>
                        <input
                          id="contact-order"
                          type="text"
                          maxLength={80}
                          value={orderNumber}
                          onChange={(e) => setOrderNumber(e.target.value)}
                          placeholder="Ex : SK-202612-AB12"
                          className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] placeholder:text-[#8E8478] focus:outline-none focus:ring-2 focus:ring-[#C83E4D]/20 select-text min-h-[44px]"
                        />
                      </div>
                    </div>

                    {(reason === 'question_produit' || reason === 'produit_endommage' || reason === 'produit_manquant_incorrect') && (
                      <div className="space-y-1.5">
                        <label htmlFor="contact-product" className="block text-xs font-semibold text-[#1E1B18]">
                          Produit concerné (facultatif)
                        </label>
                        <input
                          id="contact-product"
                          type="text"
                          maxLength={140}
                          value={productName}
                          onChange={(e) => setProductName(e.target.value)}
                          placeholder="Nom de l’article ou référence"
                          className="w-full px-3.5 py-2.5 bg-[#F3F8F6] focus:bg-white border border-[#D4E0DC] focus:border-[#21463A] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text"
                        />
                      </div>
                    )}

                    {/* Optional Photo / Proof Attachment */}
                    {SUPPORT_TICKET_REASONS.find((r) => r.id === reason)?.suggestsAttachment && (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[#1E1B18]">
                          Joindre une photo ou justificatif (facultatif, max 3 images)
                        </label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f || attachments.length >= 3) return;
                            try {
                              const dataUrl = await compressImageFileToDataUrl(f, 1000, 0.8);
                              setAttachments((prev) => [...prev, { name: f.name, mimeType: f.type || 'image/jpeg', dataUrl }]);
                            } catch {
                              setFormError('Impossible de charger cette image.');
                            }
                            e.target.value = '';
                          }}
                          className="block w-full text-xs text-[#5C534A] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-[#D6CEC2] file:bg-[#FAF7F2] file:text-xs file:font-bold file:text-[#1E1B18] cursor-pointer"
                        />
                        {attachments.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {attachments.map((att, i) => (
                              <span
                                key={att.name + i}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#E5DDD0] text-xs"
                              >
                                <span className="truncate max-w-[150px]">{att.name}</span>
                                <button
                                  type="button"
                                  onClick={() => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                                  className="text-[#C83E4D] font-bold cursor-pointer"
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Message body */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="contact-message" className="block text-xs font-semibold text-[#1E1B18]">
                          Ton message *
                        </label>
                        <span className="text-[11px] text-[#8E8478] tabular-nums">
                          {message.length} / 4000
                        </span>
                      </div>
                      <textarea
                        id="contact-message"
                        required
                        rows={6}
                        maxLength={4000}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Décris ta question ou ta demande avec un maximum de précisions..."
                        className="w-full px-3.5 py-3 bg-[#FAF7F2] focus:bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] placeholder:text-[#8E8478] focus:outline-none focus:ring-2 focus:ring-[#C83E4D]/20 select-text leading-relaxed resize-y"
                      />
                    </div>

                    {/* Invisible anti-bot honeypot */}
                    <div className="hidden" aria-hidden="true">
                      <label htmlFor="contact-company">Site web</label>
                      <input
                        id="contact-company"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        value={honeypot}
                        onChange={(e) => setHoneypot(e.target.value)}
                      />
                    </div>

                    {formError && (
                      <div
                        role="alert"
                        className="bg-rose-50 border border-rose-200 text-rose-900 rounded-xl px-4 py-3 text-xs font-medium flex items-start gap-2.5"
                      >
                        <AlertCircle className="w-4 h-4 text-[#C83E4D] shrink-0 mt-0.5" />
                        <span>{formError}</span>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
                      >
                        {isSubmitting ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>Envoi en cours...</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" />
                            <span>Envoyer mon message</span>
                          </>
                        )}
                      </button>

                      {activeSettings.formResponseNote && (
                        <p className="text-xs text-[#5C534A]">{activeSettings.formResponseNote}</p>
                      )}
                    </div>
                  </form>
                )}
              </div>

              {/* RIGHT: ATELIER VISUAL & DIRECT COORDINATES */}
              <aside className="lg:col-span-5 space-y-6">
                {!activeSettings.hideAtelierImage && (
                  <div className="bg-white border border-[#E5DDD0] rounded-2xl overflow-hidden shadow-2xs">
                    {!imgError ? (
                      <div className="aspect-[4/3] w-full bg-[#FAF7F2] overflow-hidden">
                        <img
                          src={resolvedAtelierImg}
                          alt="Bureau d’illustration et de papeterie Sticky & Kawaii"
                          referrerPolicy="no-referrer"
                          onError={() => setImgError(true)}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[4/3] w-full bg-[#FAF7F2] flex flex-col items-center justify-center p-6 text-center">
                        <Mail className="w-10 h-10 text-[#C83E4D] mb-2" />
                        <p className="font-editorial text-lg font-semibold text-[#1E1B18]">
                          Atelier Sticky & Kawaii
                        </p>
                      </div>
                    )}
                    {activeSettings.atelierCaption && (
                      <div className="px-6 py-4 border-t border-[#E5DDD0]">
                        <p className="text-xs text-[#5C534A] leading-relaxed">
                          {activeSettings.atelierCaption}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <div className="bg-[#F3F8F6] border border-[#D4E0DC] rounded-2xl p-6 space-y-5">
                  <div>
                    <h3 className="font-editorial text-lg font-bold text-[#21463A]">
                      {activeSettings.coordinatesTitle || DEFAULT_CONTACT_SETTINGS.coordinatesTitle}
                    </h3>
                    {activeSettings.coordinatesSubtitle && (
                      <p className="text-xs text-[#5C534A] mt-1">
                        {activeSettings.coordinatesSubtitle}
                      </p>
                    )}
                  </div>

                  <div className="space-y-3.5 text-sm">
                    <div className="flex items-center justify-between gap-3 bg-white border border-[#E5DDD0] rounded-xl px-4 py-3">
                      <a
                        href={`mailto:${encodeURIComponent(directEmailAddress)}`}
                        className="font-semibold text-[#1E1B18] hover:text-[#C83E4D] truncate select-all"
                      >
                        {directEmailAddress}
                      </a>
                      <button
                        type="button"
                        onClick={handleCopyEmail}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18] cursor-pointer shrink-0 transition-colors"
                      >
                        {emailCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Copié</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copier</span>
                          </>
                        )}
                      </button>
                    </div>

                    {activeSettings.responseHoursText && (
                      <div className="flex items-start gap-3 text-xs text-[#5C534A]">
                        <Clock className="w-4 h-4 text-[#C83E4D] shrink-0 mt-0.5" />
                        <span>{activeSettings.responseHoursText}</span>
                      </div>
                    )}

                    {activeSettings.locationText && (
                      <div className="flex items-start gap-3 text-xs text-[#5C534A]">
                        <MapPin className="w-4 h-4 text-[#C83E4D] shrink-0 mt-0.5" />
                        <span>{activeSettings.locationText}</span>
                      </div>
                    )}
                  </div>
                </div>
              </aside>
            </section>

            {/* FAQ ACCORDION */}
            {hasVisibleFaq && (
              <section id="contact-faq" className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 pb-16">
                <div className="mb-5">
                  <h2 className="font-editorial text-2xl font-bold text-[#1E1B18]">
                    {activeSettings.faqTitle || DEFAULT_CONTACT_SETTINGS.faqTitle}
                  </h2>
                  {activeSettings.faqSubtitle && (
                    <p className="text-xs sm:text-sm text-[#5C534A] mt-1">
                      {activeSettings.faqSubtitle}
                    </p>
                  )}
                </div>

                <div className="bg-white border border-[#E5DDD0] rounded-2xl divide-y divide-[#E5DDD0] shadow-2xs overflow-hidden">
                  {activeSettings.faqItems.map((faq, idx) => {
                    const isOpen = openFaqIndex === idx;
                    return (
                      <div key={faq.id || `${idx}-${faq.question}`}>
                        <button
                          type="button"
                          onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                          className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#FAF7F2]/70 transition-colors cursor-pointer"
                        >
                          <span className="font-editorial text-sm sm:text-base font-semibold text-[#1E1B18]">
                            {faq.question}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#5C534A] shrink-0 transition-transform duration-200 ${
                              isOpen ? 'rotate-180 text-[#C83E4D]' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-6 pb-5 pt-0.5 text-sm text-[#5C534A] whitespace-pre-wrap leading-relaxed select-text">
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <Footer onAdminClick={onAdminAccess} />
    </div>
  );
};
