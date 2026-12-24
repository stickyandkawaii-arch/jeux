import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cloud,
  CloudDownload,
  CloudUpload,
  Database,
  FileDown,
  FileText,
  FileUp,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { formatLastSyncTime } from '../../../services/cloudSync';
import { lazyWithRetry } from '../../../utils/lazyWithRetry';
const AdminChangelogModal = lazyWithRetry(() =>
  import('../../AdminChangelogModal').then((m) => ({ default: m.AdminChangelogModal }))
);
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../../../firebase';
import {
  ContactPageSettings,
  HomePageSettings,
  MailClubPageSettings,
  ShopCustomerProfile,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopProduct,
  ShopReturnCase,
  ShopStoreSettings,
  ShopSubscription,
  ShopSupportTicket,
} from '../../../types';
import {
  BVCloudBackupRecord,
  BVCloudBackupSnapshotData,
  createBVCloudBackup,
  deleteBVCloudBackup,
  listBVCloudBackups,
  loadBVCloudBackupPayload,
  pushLiveSiteSettingsToCloud,
} from '../../../utils/bvCloudBackupService';
import {
  estimateDataUrlBytes,
  formatBytesCompact,
  recompressDataUrlToFastWebp,
} from '../../../utils/imageUpload';

export interface ShopBVCloudBackupTabProps {
  homeSettings: HomePageSettings;
  shopSettings: ShopStoreSettings;
  mailClubSettings: MailClubPageSettings;
  contactSettings: ContactPageSettings;
  products: ShopProduct[];
  orders: ShopOrder[];
  customers: ShopCustomerProfile[];
  newsletterSubscribers: ShopNewsletterSubscriber[];
  subscriptions: ShopSubscription[];
  supportTickets: ShopSupportTicket[];
  returnCases: ShopReturnCase[];
  isFirebaseAuthed: boolean;
  currentUserEmail?: string;
  onSaveProduct: (product: ShopProduct) => Promise<void> | void;
  onRestoreFromCloudBackup: (
    snapshot: BVCloudBackupSnapshotData,
    onProgress?: (percent: number, label: string) => void
  ) => Promise<void>;
  onNotify: (msg: string) => void;
  allDocsWeightStats?: {
    totalBytes: number;
    totalImages: number;
    heavyImages: number;
    breakdown: {
      homeBytes: number;
      settingsBytes: number;
      productsBytes: number;
      gamesAndClubBytes: number;
    };
  };
  onOptimizeAllFirestoreDocs?: (
    onProgress?: (done: number, total: number, label: string, savedBytes: number) => void
  ) => Promise<{ updatedDocsCount: number; savedBytes: number; details: string[] }>;
  lastSyncTime?: number | null;
  isSyncingCloud?: boolean;
  isRestoringCloud?: boolean;
  onManualCloudSync?: () => Promise<void>;
  onManualCloudRestore?: () => Promise<void>;
  onExportGamesJson?: () => void;
  onImportGamesJson?: (file: File) => Promise<void>;
  onOpenFooterPagesEditor?: () => void;
}

const formatFrenchDateTime = (ts: number): string => {
  if (!ts) return 'Date inconnue';
  try {
    return new Date(ts).toLocaleString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(ts).toISOString();
  }
};

export const ShopBVCloudBackupTab: React.FC<ShopBVCloudBackupTabProps> = ({
  homeSettings,
  shopSettings,
  mailClubSettings,
  contactSettings,
  products,
  orders,
  customers,
  newsletterSubscribers,
  subscriptions,
  supportTickets,
  returnCases,
  isFirebaseAuthed,
  currentUserEmail,
  onSaveProduct,
  onRestoreFromCloudBackup,
  onNotify,
  allDocsWeightStats,
  onOptimizeAllFirestoreDocs,
  lastSyncTime = null,
  isSyncingCloud = false,
  isRestoringCloud = false,
  onManualCloudSync,
  onManualCloudRestore,
  onExportGamesJson,
  onImportGamesJson,
  onOpenFooterPagesEditor,
}) => {
  const [backups, setBackups] = useState<BVCloudBackupRecord[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [note, setNote] = useState('');

  const [isCreating, setIsCreating] = useState(false);
  const [isPublishingLive, setIsPublishingLive] = useState(false);
  const [syncingBackupId, setSyncingBackupId] = useState<string | null>(null);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [progress, setProgress] = useState<{ percent: number; label: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Games/Scores Cloud Sync + JSON + Changelog state (moved from footer into BV)
  const [confirmGamesRestoreOpen, setConfirmGamesRestoreOpen] = useState(false);
  const [isImportingGamesJson, setIsImportingGamesJson] = useState(false);
  const [showChangelogModal, setShowChangelogModal] = useState(false);
  const gamesJsonFileRef = useRef<HTMLInputElement>(null);

  // Image & Firestore document slimming state
  const [isOptimizingImages, setIsOptimizingImages] = useState(false);
  const [optimizeProgress, setOptimizeProgress] = useState<{
    done: number;
    total: number;
    savedBytes: number;
    label?: string;
  } | null>(null);

  const hasFirebaseUser = isFirebaseAuthed || Boolean(auth.currentUser);

  const loadBackupsList = useCallback(async () => {
    if (!auth.currentUser) {
      setBackups([]);
      return;
    }
    setIsLoadingList(true);
    setErrorMsg(null);
    try {
      const list = await listBVCloudBackups();
      setBackups(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de récupérer la liste des sauvegardes Cloud.'
      );
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (hasFirebaseUser) {
      loadBackupsList();
    }
  }, [hasFirebaseUser, loadBackupsList]);

  const handleGoogleAdminSignIn = async () => {
    setIsSigningIn(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setSuccessMsg('Connexion Google Admin réussie ! Vous pouvez maintenant sauvegarder et synchroniser.');
      await loadBackupsList();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Connexion Google annulée ou bloquée par le navigateur.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleCreateBackup = async () => {
    setIsCreating(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setProgress({ percent: 5, label: 'Initialisation…' });

    try {
      const snapshot: BVCloudBackupSnapshotData = {
        schemaVersion: 1,
        exportedAt: Date.now(),
        homeSettings,
        shopSettings,
        mailClubSettings,
        contactSettings,
        products,
        orders,
        customers,
        newsletterSubscribers,
        subscriptions,
        supportTickets,
        returnCases,
      };

      const created = await createBVCloudBackup(
        snapshot,
        note,
        currentUserEmail || auth.currentUser?.email || 'admin',
        (percent, label) => setProgress({ percent, label })
      );

      setBackups((prev) => [created, ...prev.filter((b) => b.id !== created.id)]);
      setNote('');
      setSuccessMsg(
        `Sauvegarde Cloud créée avec succès (${formatBytesCompact(created.totalBytes)} · ${created.counts.products} produits, page d’accueil synchronisée).`
      );
      onNotify('☁️ Sauvegarde Cloud enregistrée avec succès !');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erreur lors de la sauvegarde Cloud.'
      );
    } finally {
      setIsCreating(false);
      setProgress(null);
    }
  };

  const handleForcePublishLive = async () => {
    setIsPublishingLive(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await pushLiveSiteSettingsToCloud({
        homeSettings,
        shopSettings,
        mailClubSettings,
        contactSettings,
      });
      if (res.ok) {
        const hiddenCount = Array.isArray(homeSettings.hiddenSections)
          ? homeSettings.hiddenSections.length
          : 0;
        setSuccessMsg(
          `Page d’accueil (${hiddenCount} bloc${hiddenCount > 1 ? 's' : ''} masqué${hiddenCount > 1 ? 's' : ''}) et paramètres boutique publiés en direct dans le Cloud ! Les nouveaux visiteurs verront exactement cet état.`
        );
        onNotify('☁️ Page d’accueil & paramètres publiés sur le Cloud !');
      } else {
        setErrorMsg(res.errors.join(' · '));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la publication.');
    } finally {
      setIsPublishingLive(false);
    }
  };

  const handleConfirmRestore = async (record: BVCloudBackupRecord) => {
    setSyncingBackupId(record.id);
    setConfirmRestoreId(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    setProgress({ percent: 5, label: 'Téléchargement de la sauvegarde Cloud…' });

    try {
      const payload = await loadBVCloudBackupPayload(record, (pct, label) =>
        setProgress({ percent: Math.round(pct * 0.45), label })
      );
      await onRestoreFromCloudBackup(payload, (pct, label) =>
        setProgress({ percent: 45 + Math.round(pct * 0.55), label })
      );
      setSuccessMsg(
        `Synchronisation terminée depuis la sauvegarde du ${formatFrenchDateTime(record.createdAt)} ! Le site et le Cloud sont maintenant alignés.`
      );
      onNotify('✅ Site synchronisé avec la sauvegarde Cloud !');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erreur lors de la synchronisation.'
      );
    } finally {
      setSyncingBackupId(null);
      setProgress(null);
    }
  };

  const handleConfirmDelete = async (record: BVCloudBackupRecord) => {
    setDeletingId(record.id);
    setConfirmDeleteId(null);
    setErrorMsg(null);
    try {
      await deleteBVCloudBackup(record);
      setBackups((prev) => prev.filter((b) => b.id !== record.id));
      onNotify('Sauvegarde Cloud supprimée.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Impossible de supprimer cette sauvegarde.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  // Analyze product image weight
  const imageStats = useMemo(() => {
    let totalImageBytes = 0;
    let heavyProductsCount = 0;
    let totalEmbeddedCount = 0;

    for (const p of products) {
      let prodBytes = 0;
      const check = (u?: string) => {
        if (!u || !u.startsWith('data:image/')) return;
        totalEmbeddedCount += 1;
        const b = estimateDataUrlBytes(u);
        totalImageBytes += b;
        prodBytes += b;
      };
      check(p.imageUrl);
      if (Array.isArray(p.galleryUrls)) p.galleryUrls.forEach(check);
      if (Array.isArray(p.galleryItems)) p.galleryItems.forEach((gi) => check(gi?.url));
      if (Array.isArray(p.variants)) p.variants.forEach((v) => check(v?.imageUrl));

      if (prodBytes > 90 * 1024) {
        heavyProductsCount += 1;
      }
    }

    return { totalImageBytes, heavyProductsCount, totalEmbeddedCount };
  }, [products]);

  const handleOptimizeAllProductImages = async () => {
    if (isOptimizingImages || products.length === 0) return;
    setIsOptimizingImages(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    let savedBytes = 0;
    let updatedProductsCount = 0;
    setOptimizeProgress({ done: 0, total: products.length, savedBytes: 0 });

    try {
      for (let i = 0; i < products.length; i++) {
        const prod = products[i];
        let changed = false;
        let nextProd: ShopProduct = { ...prod };

        if (typeof prod.imageUrl === 'string' && prod.imageUrl.startsWith('data:image/')) {
          const before = estimateDataUrlBytes(prod.imageUrl);
          const afterUrl = await recompressDataUrlToFastWebp(prod.imageUrl, 860, 0.78);
          const after = estimateDataUrlBytes(afterUrl);
          if (afterUrl !== prod.imageUrl && after < before * 0.92) {
            nextProd.imageUrl = afterUrl;
            savedBytes += before - after;
            changed = true;
          }
        }

        if (Array.isArray(prod.galleryUrls) && prod.galleryUrls.length > 0) {
          const nextGallery: string[] = [];
          for (const gUrl of prod.galleryUrls) {
            if (typeof gUrl === 'string' && gUrl.startsWith('data:image/')) {
              const before = estimateDataUrlBytes(gUrl);
              const afterUrl = await recompressDataUrlToFastWebp(gUrl, 860, 0.78);
              const after = estimateDataUrlBytes(afterUrl);
              if (afterUrl !== gUrl && after < before * 0.92) {
                nextGallery.push(afterUrl);
                savedBytes += before - after;
                changed = true;
                continue;
              }
            }
            nextGallery.push(gUrl);
          }
          nextProd.galleryUrls = nextGallery;
        }

        if (Array.isArray(prod.galleryItems) && prod.galleryItems.length > 0) {
          const nextItems = [];
          for (const item of prod.galleryItems) {
            if (item && typeof item.url === 'string' && item.url.startsWith('data:image/')) {
              const before = estimateDataUrlBytes(item.url);
              const afterUrl = await recompressDataUrlToFastWebp(item.url, 860, 0.78);
              const after = estimateDataUrlBytes(afterUrl);
              if (afterUrl !== item.url && after < before * 0.92) {
                nextItems.push({ ...item, url: afterUrl });
                savedBytes += before - after;
                changed = true;
                continue;
              }
            }
            nextItems.push(item);
          }
          nextProd.galleryItems = nextItems;
        }

        if (Array.isArray(prod.variants) && prod.variants.length > 0) {
          const nextVariants = [];
          for (const v of prod.variants) {
            if (v && typeof v.imageUrl === 'string' && v.imageUrl.startsWith('data:image/')) {
              const before = estimateDataUrlBytes(v.imageUrl);
              const afterUrl = await recompressDataUrlToFastWebp(v.imageUrl, 860, 0.78);
              const after = estimateDataUrlBytes(afterUrl);
              if (afterUrl !== v.imageUrl && after < before * 0.92) {
                nextVariants.push({ ...v, imageUrl: afterUrl });
                savedBytes += before - after;
                changed = true;
                continue;
              }
            }
            nextVariants.push(v);
          }
          nextProd.variants = nextVariants;
        }

        if (changed) {
          await onSaveProduct(nextProd);
          updatedProductsCount += 1;
        }

        setOptimizeProgress({
          done: i + 1,
          total: products.length,
          savedBytes,
        });
      }

      if (updatedProductsCount > 0) {
        setSuccessMsg(
          `${updatedProductsCount} fiche${updatedProductsCount > 1 ? 's' : ''} produit optimisée${updatedProductsCount > 1 ? 's' : ''} en WebP ultra-léger (${formatBytesCompact(savedBytes)} économisés). Le chargement de la boutique est maintenant beaucoup plus rapide !`
        );
        onNotify(`⚡ ${updatedProductsCount} produits optimisés (${formatBytesCompact(savedBytes)} gagnés) !`);
      } else {
        setSuccessMsg('Toutes vos images produits sont déjà optimisées !');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erreur lors de l’optimisation des images.'
      );
    } finally {
      setIsOptimizingImages(false);
    }
  };

  const handleOptimizeAllSiteDocs = async () => {
    if (isOptimizingImages || !onOptimizeAllFirestoreDocs) return;
    setIsOptimizingImages(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setOptimizeProgress({ done: 0, total: 1, savedBytes: 0, label: 'Analyse des documents…' });
    try {
      const res = await onOptimizeAllFirestoreDocs((done, total, label, savedBytes) => {
        setOptimizeProgress({ done, total, savedBytes, label });
      });
      if (res.updatedDocsCount > 0) {
        const detailText = res.details.length > 0 ? ` (${res.details.join(', ')})` : '';
        setSuccessMsg(
          `${res.updatedDocsCount} document${res.updatedDocsCount > 1 ? 's' : ''} Firestore allégé${res.updatedDocsCount > 1 ? 's' : ''}${detailText} : ${formatBytesCompact(res.savedBytes)} économisés ! Tes quotas Firestore et la vitesse du site sont protégés.`
        );
        onNotify(`⚡ ${res.updatedDocsCount} docs allégés (${formatBytesCompact(res.savedBytes)} économisés) !`);
      } else {
        setSuccessMsg('Tous tes documents Firestore sont déjà légers et optimisés !');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erreur lors de l’allègement des documents.'
      );
    } finally {
      setIsOptimizingImages(false);
    }
  };

  const hiddenHomeCount = Array.isArray(homeSettings.hiddenSections)
    ? homeSettings.hiddenSections.length
    : 0;

  const handleGamesJsonImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onImportGamesJson) return;
    if (!file.name.endsWith('.json')) {
      setErrorMsg('Sélectionne un fichier au format .json.');
      return;
    }
    setIsImportingGamesJson(true);
    setErrorMsg(null);
    try {
      await onImportGamesJson(file);
      onNotify('✅ Importation JSON terminée !');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de l’importation JSON.');
    } finally {
      setIsImportingGamesJson(false);
      if (gamesJsonFileRef.current) gamesJsonFileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* HIDDEN INPUT FOR GAMES JSON IMPORT */}
      <input
        type="file"
        ref={gamesJsonFileRef}
        onChange={handleGamesJsonImport}
        accept=".json,application/json"
        className="hidden"
      />

      {/* SECTION 0: GAMES / SCORES CLOUD SYNC, JSON BACKUP, CHANGELOG & FOOTER PAGES (MOVED FROM FOOTER) */}
      <section className="bg-gradient-to-r from-[#FAF6EE] via-white to-[#F4F0FB] border border-[#DFD5C5] rounded-[22px] p-5 space-y-4 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 bg-white px-3.5 py-1.5 rounded-xl border border-[#DFD5C5] text-xs font-bold text-[#1E1B18] shadow-2xs">
              <Database className="w-4 h-4 text-[#532989] shrink-0" />
              <span>Dernière sauvegarde Cloud :</span>
              <span className="text-[#532989]">{formatLastSyncTime(lastSyncTime)}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 bg-[#F4F0FB] px-3 py-1.5 rounded-xl border border-[#D8C5ED] text-[11px] font-bold text-[#532989]">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>Sauvegardes auto quotidiennes à 12h00 &amp; 00h00</span>
            </div>
          </div>

          {onOpenFooterPagesEditor && (
            <button
              type="button"
              onClick={onOpenFooterPagesEditor}
              className="px-3.5 py-2 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE7D6] text-[#21463A] border border-[#C99A3B]/60 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 self-start lg:self-auto"
              title="Modifier les Mentions légales, CGV, Confidentialité, Cookies, Livraison et Paiement"
            >
              <FileText className="w-3.5 h-3.5 text-[#B82E3D]" />
              <span>Modifier les pages du footer</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onManualCloudSync && (
            <button
              type="button"
              onClick={onManualCloudSync}
              disabled={isSyncingCloud || isRestoringCloud || isImportingGamesJson}
              className="px-3.5 py-2 rounded-xl font-bold text-xs bg-[#532989] hover:bg-[#411E6E] text-white shadow-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Sauvegarder immédiatement tous les jeux et les scores sur le Cloud"
            >
              {isSyncingCloud ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CloudUpload className="w-3.5 h-3.5" />
              )}
              <span>{isSyncingCloud ? 'Sauvegarde…' : 'Sauvegarder Cloud'}</span>
            </button>
          )}

          {onManualCloudRestore && (
            <button
              type="button"
              onClick={() => setConfirmGamesRestoreOpen(true)}
              disabled={isSyncingCloud || isRestoringCloud || isImportingGamesJson}
              className="px-3.5 py-2 rounded-xl font-bold text-xs bg-white hover:bg-[#F4F0FB] text-[#532989] border border-[#D8C5ED] shadow-2xs transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Restaurer la dernière version jeux & scores depuis le Cloud"
            >
              {isRestoringCloud ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CloudDownload className="w-3.5 h-3.5" />
              )}
              <span>{isRestoringCloud ? 'Restauration…' : 'Restaurer Cloud'}</span>
            </button>
          )}

          {onExportGamesJson && (
            <button
              type="button"
              onClick={onExportGamesJson}
              disabled={isSyncingCloud || isRestoringCloud || isImportingGamesJson}
              className="px-3.5 py-2 rounded-xl font-bold text-xs bg-rose-50 hover:bg-rose-100 text-[#B82E3D] border border-rose-200 shadow-2xs transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Télécharger une copie complète des jeux et scores au format .json"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Exporter JSON</span>
            </button>
          )}

          {onImportGamesJson && (
            <button
              type="button"
              onClick={() => gamesJsonFileRef.current?.click()}
              disabled={isSyncingCloud || isRestoringCloud || isImportingGamesJson}
              className="px-3.5 py-2 rounded-xl font-bold text-xs bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 shadow-2xs transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Importer et restaurer un fichier de sauvegarde .json"
            >
              {isImportingGamesJson ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileUp className="w-3.5 h-3.5" />
              )}
              <span>{isImportingGamesJson ? 'Importation…' : 'Importer JSON'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowChangelogModal(true)}
            className="px-3.5 py-2 rounded-xl font-bold text-xs bg-white hover:bg-[#FAF6EE] text-[#21463A] border border-[#D4E0DC] shadow-2xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            title="Voir, compléter et exporter tous les changements"
          >
            <FileText className="w-3.5 h-3.5 text-[#532989]" />
            <span>Journal &amp; Export</span>
          </button>
        </div>

        {confirmGamesRestoreOpen && onManualCloudRestore && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-amber-950 font-medium">
              Récupérer la dernière version de tes jeux et scores depuis le Cloud pour synchroniser tes données locales ?
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmGamesRestoreOpen(false)}
                className="px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs font-bold text-[#37322D] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmGamesRestoreOpen(false);
                  await onManualCloudRestore();
                }}
                className="px-3 py-1.5 bg-[#532989] hover:bg-[#411E6E] text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                Confirmer la restauration
              </button>
            </div>
          </div>
        )}
      </section>

      {showChangelogModal && (
        <Suspense fallback={null}>
          <AdminChangelogModal onClose={() => setShowChangelogModal(false)} />
        </Suspense>
      )}

      {/* AUTH WARNING BANNER IF NOT FIREBASE AUTHED */}
      {!hasFirebaseUser && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-amber-950">
                Session Google Admin non active sur Firebase
              </h3>
              <p className="text-xs text-amber-900 leading-relaxed">
                Sans connexion Google Admin active, vos modifications (comme masquer un bloc de l’accueil) restent uniquement sur votre appareil et ne peuvent pas être enregistrées dans le Cloud.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleGoogleAdminSignIn}
            disabled={isSigningIn}
            className="px-4 py-2.5 bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-60"
          >
            {isSigningIn ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-[#FBE192]" />
            )}
            <span>Connecter Google Admin</span>
          </button>
        </div>
      )}

      {/* FEEDBACK MESSAGES */}
      {errorMsg && (
        <div className="bg-rose-50 border border-rose-300 text-rose-900 rounded-2xl px-4 py-3 text-xs font-semibold flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 rounded-2xl px-4 py-3 text-xs font-semibold flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* PROGRESS BAR */}
      {progress && (
        <div className="bg-white border border-[#21463A]/30 rounded-2xl p-4 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-[#21463A]">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{progress.label}</span>
            </span>
            <span className="tabular-nums">{progress.percent}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#EFEAE1] overflow-hidden">
            <div
              className="h-full bg-[#21463A] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(4, progress.percent))}%` }}
            />
          </div>
        </div>
      )}

      {/* SECTION 1: MANUAL CLOUD BACKUP + FORCE PUBLISH */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#E5DDD0] rounded-[22px] p-5 space-y-4 shadow-2xs">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#21463A]">
                <CloudUpload className="w-4 h-4" />
                <span>Sauvegarde Cloud manuelle</span>
              </div>
              <h2 className="font-editorial text-lg font-bold text-[#1E1B18]">
                Créer un point de sauvegarde complet
              </h2>
              <p className="text-xs text-[#5C534A] leading-relaxed">
                Enregistre dans le Cloud une copie complète de votre boutique, page d’accueil ({hiddenHomeCount} bloc{hiddenHomeCount > 1 ? 's' : ''} masqué{hiddenHomeCount > 1 ? 's' : ''}), produits ({products.length}), commandes ({orders.length}), clients ({customers.length}), Mail Club et réglages.
              </p>
            </div>
            {hasFirebaseUser && (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800 whitespace-nowrap shrink-0">
                Cloud connecté
              </span>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="bv-backup-note"
              className="block text-[11px] font-bold text-[#37322D]"
            >
              Nom / note de cette sauvegarde (optionnel)
            </label>
            <input
              id="bv-backup-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex : Avant lancement collection hiver, accueil à jour…"
              maxLength={200}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#D6CEC2] text-xs text-[#1E1B18] focus:outline-none focus:border-[#21463A]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleCreateBackup}
              disabled={isCreating || !hasFirebaseUser || Boolean(syncingBackupId)}
              className="px-4 py-2.5 bg-[#21463A] hover:bg-[#19362C] disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-2 shadow-2xs transition-colors"
            >
              {isCreating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CloudUpload className="w-4 h-4 text-[#FBE192]" />
              )}
              <span>Sauvegarder dans le Cloud</span>
            </button>

            <button
              type="button"
              onClick={handleForcePublishLive}
              disabled={isPublishingLive || !hasFirebaseUser || isCreating}
              title="Pousse immédiatement votre page d’accueil locale (blocs visibles/masqués) et paramètres boutique vers tous les visiteurs"
              className="px-3.5 py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] disabled:opacity-50 text-[#1E1B18] border border-[#D6CEC2] text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5 transition-colors"
            >
              {isPublishingLive ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#532989]" />
              )}
              <span>Publier l’accueil en direct</span>
            </button>
          </div>
        </section>

        {/* SECTION 3: 1-CLICK FIRESTORE DOCUMENT SLIMMER & IMAGE SPEED OPTIMIZER */}
        <section className="bg-white border border-[#E5DDD0] rounded-[22px] p-5 space-y-4 shadow-2xs">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#532989]">
              <Zap className="w-4 h-4" />
              <span>Poids des documents Firestore &amp; images</span>
            </div>
            <h2 className="font-editorial text-lg font-bold text-[#1E1B18]">
              Alléger les documents &amp; économiser tes quotas
            </h2>
            <p className="text-xs text-[#5C534A] leading-relaxed">
              Recompresse en <strong>WebP ultra-léger</strong> toutes les anciennes images intégrées (accueil, réglages, Mail Club, produits, jeux, Poste, Avent) et réécrit <strong>uniquement</strong> les documents allégés. Les nouvelles sauvegardes sont déjà allégées automatiquement.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5">
              <span className="block text-[10px] font-semibold text-[#5C534A]">
                Poids total site
              </span>
              <span className="font-editorial text-base font-bold text-[#1E1B18] tabular-nums">
                {formatBytesCompact(allDocsWeightStats?.totalBytes ?? imageStats.totalImageBytes)}
              </span>
            </div>
            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5">
              <span className="block text-[10px] font-semibold text-[#5C534A]">
                Images lourdes
              </span>
              <span
                className={`font-editorial text-base font-bold tabular-nums ${
                  (allDocsWeightStats?.heavyImages ?? imageStats.heavyProductsCount) > 0
                    ? 'text-[#C83E4D]'
                    : 'text-emerald-700'
                }`}
              >
                {allDocsWeightStats?.heavyImages ?? imageStats.heavyProductsCount}
              </span>
            </div>
            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5">
              <span className="block text-[10px] font-semibold text-[#5C534A]">
                Images intégrées
              </span>
              <span className="font-editorial text-base font-bold text-[#21463A] tabular-nums">
                {allDocsWeightStats?.totalImages ?? imageStats.totalEmbeddedCount}
              </span>
            </div>
          </div>

          {allDocsWeightStats && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5C534A] bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl px-3 py-2">
              <span>Accueil : <strong>{formatBytesCompact(allDocsWeightStats.breakdown.homeBytes)}</strong></span>
              <span>·</span>
              <span>Produits : <strong>{formatBytesCompact(allDocsWeightStats.breakdown.productsBytes)}</strong></span>
              <span>·</span>
              <span>Réglages/Club : <strong>{formatBytesCompact(allDocsWeightStats.breakdown.settingsBytes)}</strong></span>
              <span>·</span>
              <span>Jeux/Poste/Avent : <strong>{formatBytesCompact(allDocsWeightStats.breakdown.gamesAndClubBytes)}</strong></span>
            </div>
          )}

          {optimizeProgress && isOptimizingImages && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#532989]">
                <span className="truncate">
                  {optimizeProgress.label
                    ? `${optimizeProgress.label} (${optimizeProgress.done}/${optimizeProgress.total})`
                    : `Optimisation : ${optimizeProgress.done}/${optimizeProgress.total}…`}
                </span>
                <span className="shrink-0">{formatBytesCompact(optimizeProgress.savedBytes)} gagnés</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#EFEAE1] overflow-hidden">
                <div
                  className="h-full bg-[#532989] transition-all duration-200"
                  style={{
                    width: `${Math.round(
                      (optimizeProgress.done / Math.max(1, optimizeProgress.total)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {onOptimizeAllFirestoreDocs && (
              <button
                type="button"
                onClick={handleOptimizeAllSiteDocs}
                disabled={isOptimizingImages}
                className="px-4 py-2.5 bg-[#532989] hover:bg-[#401E6D] disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-2 shadow-2xs transition-colors"
              >
                {isOptimizingImages ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Zap className="w-4 h-4 text-[#FBE192]" />
                )}
                <span>
                  {isOptimizingImages
                    ? 'Allègement en cours…'
                    : 'Alléger tous les documents Firestore'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOptimizeAllProductImages}
              disabled={isOptimizingImages || products.length === 0}
              className="px-3.5 py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] disabled:opacity-50 text-[#1E1B18] border border-[#D6CEC2] text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-2 transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#532989]" />
              <span>Produits uniquement</span>
            </button>
          </div>
        </section>
      </div>

      {/* SECTION 2: LIST OF SAVED CLOUD SNAPSHOTS & SYNC */}
      <section className="bg-white border border-[#E5DDD0] rounded-[22px] p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#21463A]">
              <Cloud className="w-4 h-4" />
              <span>Historique Cloud & Synchronisation</span>
            </div>
            <h2 className="font-editorial text-lg font-bold text-[#1E1B18]">
              Sauvegardes disponibles ({backups.length})
            </h2>
          </div>

          <button
            type="button"
            onClick={loadBackupsList}
            disabled={isLoadingList || !hasFirebaseUser}
            className="px-3 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingList ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
        </div>

        {isLoadingList && backups.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#5C534A] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#21463A]" />
            <span>Chargement des sauvegardes Cloud…</span>
          </div>
        ) : backups.length === 0 ? (
          <div className="py-10 px-4 text-center bg-[#FAF7F2] border border-dashed border-[#D6CEC2] rounded-2xl space-y-1.5">
            <Cloud className="w-7 h-7 text-[#8E8478] mx-auto" />
            <p className="text-xs font-bold text-[#37322D]">
              Aucune sauvegarde Cloud manuelle pour le moment
            </p>
            <p className="text-[11px] text-[#5C534A]">
              Cliquez sur « Sauvegarder dans le Cloud » ci-dessus pour créer votre première sauvegarde complète.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {backups.map((b) => {
              const isRestoringThis = syncingBackupId === b.id;
              const isDeletingThis = deletingId === b.id;
              const isConfirmingRestore = confirmRestoreId === b.id;
              const isConfirmingDelete = confirmDeleteId === b.id;

              return (
                <div
                  key={b.id}
                  className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-4 space-y-3"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-[#21463A]">
                          {formatFrenchDateTime(b.createdAt)}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-[#E5DDD0] text-[10px] font-bold text-[#5C534A] tabular-nums">
                          {formatBytesCompact(b.totalBytes)}
                        </span>
                        {b.note && (
                          <span className="text-xs font-semibold text-[#1E1B18] truncate">
                            — {b.note}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#5C534A]">
                        <span>{b.counts?.products ?? 0} produits</span>
                        <span>·</span>
                        <span>{b.counts?.orders ?? 0} commandes</span>
                        <span>·</span>
                        <span>{b.counts?.customers ?? 0} clients</span>
                        <span>·</span>
                        <span>{b.counts?.subscriptions ?? 0} abonnements</span>
                        <span>·</span>
                        <span>
                          {b.counts?.hiddenHomeBlocks ?? 0} bloc
                          {(b.counts?.hiddenHomeBlocks ?? 0) > 1 ? 's' : ''} accueil masqué
                          {(b.counts?.hiddenHomeBlocks ?? 0) > 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          setConfirmRestoreId(isConfirmingRestore ? null : b.id);
                        }}
                        disabled={Boolean(syncingBackupId) || isCreating || isDeletingThis}
                        className="px-3.5 py-2 bg-[#21463A] hover:bg-[#19362C] disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                      >
                        {isRestoringThis ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CloudDownload className="w-3.5 h-3.5 text-[#FBE192]" />
                        )}
                        <span>Synchroniser avec cette save</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setConfirmRestoreId(null);
                          setConfirmDeleteId(isConfirmingDelete ? null : b.id);
                        }}
                        disabled={Boolean(syncingBackupId) || isCreating || isDeletingThis}
                        title="Supprimer cette sauvegarde"
                        className="p-2 bg-white hover:bg-rose-50 border border-[#D6CEC2] hover:border-rose-300 text-[#5C534A] hover:text-rose-700 rounded-xl cursor-pointer transition-colors disabled:opacity-50"
                      >
                        {isDeletingThis ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* INLINE RESTORE CONFIRMATION */}
                  {isConfirmingRestore && (
                    <div className="bg-white border-2 border-[#21463A]/35 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs text-[#1E1B18] leading-relaxed">
                        <strong>Confirmer la synchronisation ?</strong> L’accueil, les réglages boutique, les produits et les données du BV seront remplacés par cette sauvegarde (sur votre appareil ET dans le Cloud pour tous les visiteurs).
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmRestoreId(null)}
                          className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs font-bold text-[#37322D] cursor-pointer"
                        >
                          Annuler
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmRestore(b)}
                          className="px-3.5 py-1.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white rounded-lg text-xs font-bold cursor-pointer"
                        >
                          Oui, synchroniser maintenant
                        </button>
                      </div>
                    </div>
                  )}

                  {/* INLINE DELETE CONFIRMATION */}
                  {isConfirmingDelete && (
                    <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs text-rose-950 font-medium">
                        Supprimer définitivement cette sauvegarde du {formatFrenchDateTime(b.createdAt)} ?
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs font-bold text-[#37322D] cursor-pointer"
                        >
                          Annuler
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(b)}
                          className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                        >
                          Supprimer
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
