import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Star,
  Trash2,
  X,
  XCircle,
  Settings as SettingsIcon,
  Sparkles,
} from 'lucide-react';
import {
  ShopOrder,
  ShopProduct,
  ShopProductReview,
  ShopReminderLog,
  ShopReviewAutomationSettings,
  ShopStoreSettings,
} from '../../../types';
import {
  buildOrderEmailVariables,
  deleteShopReview,
  loadShopReviews,
  saveShopReminderLog,
  saveShopReview,
  sendShopTemplateEmail,
} from '../../../utils/shopDataService';

interface ShopBVReviewsTabProps {
  products: ShopProduct[];
  orders: ShopOrder[];
  reminderLogs?: ShopReminderLog[];
  settings: ShopStoreSettings;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  onSaveReminderLog?: (log: ShopReminderLog) => Promise<void> | void;
  showToast: (msg: string) => void;
}

export const ShopBVReviewsTab: React.FC<ShopBVReviewsTabProps> = ({
  products,
  orders,
  reminderLogs = [],
  settings,
  onSaveSettings,
  onSaveReminderLog,
  showToast,
}) => {
  const [reviews, setReviews] = useState<ShopProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'pending' | 'rejected'>('all');
  const [productFilter, setProductFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Automated review settings
  const reviewSettings: ShopReviewAutomationSettings = settings.reviewSettings || {
    enabled: true,
    delayDays: 7,
    templateKey: 'review_request_7d',
    autoPublishVerified: true,
    allowPublicReviews: true,
  };

  const [autoEnabled, setAutoEnabled] = useState(reviewSettings.enabled ?? true);
  const [delayDays, setDelayDays] = useState(reviewSettings.delayDays || 7);
  const [savingSettings, setSavingSettings] = useState(false);
  const [checkingEligible, setCheckingEligible] = useState(false);

  // New review modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newProductId, setNewProductId] = useState(products[0]?.id || '');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerEmail, setNewCustomerEmail] = useState('');
  const [newRating, setNewRating] = useState(5);
  const [newTitle, setNewTitle] = useState('');
  const [newComment, setNewComment] = useState('');
  const [newStatus, setNewStatus] = useState<'published' | 'pending'>('published');
  const [newIsVerified, setNewIsVerified] = useState(true);
  const [newScheduleDays, setNewScheduleDays] = useState('0'); // 0 = now

  // Reply modal state
  const [replyReview, setReplyReview] = useState<ShopProductReview | null>(null);
  const [replyText, setReplyText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const reloadReviews = async () => {
    setLoading(true);
    try {
      const list = await loadShopReviews();
      setReviews(list);
    } catch (e) {
      console.warn('Error loading reviews:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reloadReviews();
  }, []);

  const avgRating = useMemo(() => {
    const published = reviews.filter((r) => r.status === 'published');
    if (published.length === 0) return 5.0;
    const sum = published.reduce((acc, r) => acc + (r.rating || 5), 0);
    return Math.round((sum / published.length) * 10) / 10;
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (productFilter !== 'all' && r.productId !== productFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const prod = products.find((p) => p.id === r.productId);
        const match =
          (r.customerName || '').toLowerCase().includes(q) ||
          (r.customerEmail || '').toLowerCase().includes(q) ||
          (r.comment || '').toLowerCase().includes(q) ||
          (r.title || '').toLowerCase().includes(q) ||
          (prod?.name || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [reviews, statusFilter, productFilter, search, products]);

  const handleSaveAutomationSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    const updated: ShopReviewAutomationSettings = {
      ...reviewSettings,
      enabled: autoEnabled,
      delayDays: Number(delayDays) || 7,
    };
    await onSaveSettings({
      ...settings,
      reviewSettings: updated,
      updatedAt: Date.now(),
    });
    setSavingSettings(false);
    showToast('Paramètres de relance automatique enregistrés.');
  };

  const handleTriggerReviewReminders = async () => {
    setCheckingEligible(true);
    const now = Date.now();
    const thresholdMs = (Number(delayDays) || 7) * 24 * 3600 * 1000;
    
    // Find delivered / completed orders that are at least delayDays old
    const eligibleOrders = orders.filter((o) => {
      if (o.fulfillmentStatus !== 'delivered') return false;
      if (!o.customer?.email) return false;
      const orderAge = now - (o.updatedAt || o.createdAt || 0);
      if (orderAge < thresholdMs) return false;

      // Check if reminder already sent for this order
      const alreadySent = reminderLogs.some(
        (log) => log.templateKey === 'review_request_7d' && log.orderNumber === o.orderNumber
      );
      return !alreadySent;
    });

    if (eligibleOrders.length === 0) {
      setCheckingEligible(false);
      showToast(`Toutes les commandes livrées ont déjà reçu leur relance ou n’ont pas encore atteint J+${delayDays}.`);
      return;
    }

    let sentCount = 0;
    for (const ord of eligibleOrders) {
      try {
        const itemsList = (ord.items || []).map((it) => it.name).join(', ');
        const vars = buildOrderEmailVariables(ord, {
          articles_commandes: itemsList,
          lien_avis: `https://stickyandkawaii.eu/#boutique?tab=review&order=${ord.orderNumber}`,
        });

        await sendShopTemplateEmail({
          settings,
          templateKey: 'review_request_7d',
          to: ord.customer.email,
          variables: vars,
          isTest: Boolean(ord.isTestOrder),
        });

        const log: ShopReminderLog = {
          id: `rem_rev_${ord.id}_${Date.now()}`,
          cartId: ord.id,
          orderNumber: ord.orderNumber,
          customerEmail: ord.customer.email,
          customerName: ord.customer.fullName,
          templateKey: 'review_request_7d',
          status: 'sent',
          sentAt: Date.now(),
          metadata: { delayDays, isReviewRequest: true },
        };
        await saveShopReminderLog(log);
        onSaveReminderLog?.(log);
        sentCount++;
      } catch (e) {
        console.error('Error sending review reminder:', e);
      }
    }

    setCheckingEligible(false);
    showToast(`${sentCount} e-mail(s) de relance d’avis (J+${delayDays}) envoyé(s) avec succès !`);
  };

  const handleCreateReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const prod = products.find((p) => p.id === newProductId);
    const scheduleOffset = (parseInt(newScheduleDays, 10) || 0) * 24 * 3600 * 1000;
    const now = Date.now();
    const targetDate = now + scheduleOffset;

    const newRev: ShopProductReview = {
      id: `rev_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      productId: newProductId,
      productName: prod?.name || 'Produit atelier',
      customerName: newCustomerName.trim() || 'Ami(e) de l’atelier',
      customerEmail: newCustomerEmail.trim() || 'client@stickyandkawaii.eu',
      rating: newRating,
      title: newTitle.trim() || undefined,
      comment: newComment.trim(),
      status: scheduleOffset > 0 ? 'pending' : newStatus,
      isVerifiedBuyer: newIsVerified,
      scheduledFor: scheduleOffset > 0 ? targetDate : undefined,
      createdAt: now,
      updatedAt: now,
    };

    await saveShopReview(newRev);
    setReviews((prev) => [newRev, ...prev]);
    setShowAddModal(false);
    setNewComment('');
    setNewTitle('');
    showToast(
      scheduleOffset > 0
        ? `Avis programmé pour publication dans ${newScheduleDays} jour(s).`
        : 'Avis client ajouté avec succès !'
    );
  };

  const handleUpdateStatus = async (review: ShopProductReview, nextStatus: 'published' | 'pending' | 'rejected') => {
    const updated: ShopProductReview = { ...review, status: nextStatus, updatedAt: Date.now() };
    await saveShopReview(updated);
    setReviews((prev) => prev.map((r) => (r.id === review.id ? updated : r)));
    showToast(`Avis marqué comme « ${nextStatus} ».`);
  };

  const handleDelete = async (revId: string) => {
    await deleteShopReview(revId);
    setReviews((prev) => prev.filter((r) => r.id !== revId));
    setConfirmDeleteId(null);
    showToast('Avis supprimé.');
  };

  const handleSaveReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyReview) return;
    const updated: ShopProductReview = {
      ...replyReview,
      replyFromAdmin: replyText.trim(),
      replyAt: Date.now(),
      updatedAt: Date.now(),
    };
    await saveShopReview(updated);
    setReviews((prev) => prev.map((r) => (r.id === replyReview.id ? updated : r)));
    setReplyReview(null);
    setReplyText('');
    showToast('Réponse officielle de l’atelier enregistrée et affichée sous l’avis.');
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white border border-[#E5DDD0] rounded-2xl shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5C534A]">Note moyenne globale</span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
          </div>
          <p className="font-editorial text-2xl font-bold text-[#1E1B18] flex items-center gap-1.5">
            <span>{avgRating}</span>
            <span className="text-xs text-[#8E8478] font-sans font-normal">/ 5</span>
          </p>
          <p className="text-[11px] text-[#8E8478]">Sur tous les avis publiés</p>
        </div>

        <div className="p-5 bg-white border border-[#E5DDD0] rounded-2xl shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5C534A]">Avis publiés</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="font-editorial text-2xl font-bold text-emerald-800">
            {reviews.filter((r) => r.status === 'published').length}
          </p>
          <p className="text-[11px] text-[#8E8478]">Visibles sur la boutique</p>
        </div>

        <div className="p-5 bg-white border border-[#E5DDD0] rounded-2xl shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5C534A]">En attente / programmés</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-editorial text-2xl font-bold text-amber-800">
            {reviews.filter((r) => r.status === 'pending').length}
          </p>
          <p className="text-[11px] text-[#8E8478]">À modérer ou planifiés</p>
        </div>

        <div className="p-5 bg-white border border-[#E5DDD0] rounded-2xl shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5C534A]">Relance auto J+7</span>
            <Send className="w-4 h-4 text-[#C83E4D]" />
          </div>
          <p className="font-editorial text-lg font-bold text-[#21463A]">
            {autoEnabled ? `Active (J+${delayDays})` : 'Désactivée'}
          </p>
          <p className="text-[11px] text-[#8E8478]">7 jours après commande livrée</p>
        </div>
      </div>

      {/* AUTOMATION CARD: Post-Delivery J+7 Reviews */}
      <div className="bg-gradient-to-br from-[#FFF9F5] via-white to-[#FDF4F5] border border-[#E5DDD0] rounded-[26px] p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5DDD0]/70 pb-4">
          <div className="space-y-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#C83E4D] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Sollicitation automatique d’avis clients
            </span>
            <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#1E1B18]">
              Relance par e-mail 7 jours après la livraison
            </h3>
            <p className="text-xs text-[#5C534A] max-w-2xl leading-relaxed">
              Dès qu’une commande passe en statut <strong>« Livrée / Terminée »</strong>, le système attend exactement{' '}
              <strong>{delayDays} jours</strong> pour envoyer un mot doux invitant le client à noter ses créations et partager ses impressions.
            </p>
          </div>
          <button
            type="button"
            onClick={handleTriggerReviewReminders}
            disabled={checkingEligible}
            className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-2 shadow-2xs whitespace-nowrap"
          >
            {checkingEligible ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>Vérifier &amp; envoyer les relances J+{delayDays}</span>
          </button>
        </div>

        {/* Configuration strip */}
        <form onSubmit={handleSaveAutomationSettings} className="flex flex-wrap items-center gap-4 text-xs">
          <label className="flex items-center gap-2 font-semibold text-[#1E1B18] cursor-pointer">
            <input
              type="checkbox"
              checked={autoEnabled}
              onChange={(e) => setAutoEnabled(e.target.checked)}
              className="rounded border-[#D6CEC2] text-[#C83E4D]"
            />
            <span>Activer la relance automatique après commande terminée</span>
          </label>

          <div className="flex items-center gap-2">
            <span className="text-[#5C534A]">Délai après livraison :</span>
            <input
              type="number"
              min={1}
              max={30}
              value={delayDays}
              onChange={(e) => setDelayDays(Number(e.target.value))}
              className="w-16 px-2.5 py-1 bg-white border border-[#D6CEC2] rounded-lg text-center font-bold"
            />
            <span className="text-[#5C534A]">jours</span>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="px-4 py-1.5 bg-[#1E1B18] hover:bg-[#3A342E] text-white font-bold rounded-lg cursor-pointer"
          >
            {savingSettings ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </form>
      </div>

      {/* Reviews Controls & Filters */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par client, mot clé, produit..."
              className="w-full pl-9 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
            />
          </div>

          {/* Status filter */}
          <div className="flex items-center gap-1 bg-[#FAF7F2] p-1 border border-[#D6CEC2] rounded-xl text-xs">
            {(
              [
                { id: 'all', label: 'Tous' },
                { id: 'published', label: 'Publiés' },
                { id: 'pending', label: 'En attente' },
                { id: 'rejected', label: 'Rejetés' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                  statusFilter === f.id
                    ? 'bg-white text-[#C83E4D] shadow-2xs font-bold'
                    : 'text-[#5C534A] hover:text-[#1E1B18]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Product selector */}
          <select
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs max-w-xs"
          >
            <option value="all">Tous les produits</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ Programmer ou ajouter un avis</span>
        </button>
      </div>

      {/* Reviews List */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
        {filteredReviews.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#5C534A] space-y-2">
            <MessageSquare className="w-8 h-8 text-[#8E8478] mx-auto" />
            <p>Aucun avis ne correspond aux critères sélectionnés.</p>
          </div>
        ) : (
          filteredReviews.map((rev) => {
            const prod = products.find((p) => p.id === rev.productId);
            return (
              <div key={rev.id} className="p-5 space-y-3 hover:bg-[#FAF7F2]/50 transition-colors">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="flex text-amber-400">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-4 h-4 ${
                              s <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-stone-300'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-bold text-sm text-[#1E1B18]">{rev.title || 'Avis vérifié'}</span>
                      {rev.isVerifiedBuyer && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          Acheteur vérifié
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          rev.status === 'published'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : rev.status === 'pending'
                            ? 'bg-amber-50 text-amber-900 border border-amber-200'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}
                      >
                        {rev.status === 'published'
                          ? 'Publié'
                          : rev.status === 'pending'
                          ? 'En attente'
                          : 'Rejeté'}
                      </span>
                    </div>

                    <p className="text-xs text-[#5C534A]">
                      Par <strong>{rev.customerName}</strong> ({rev.customerEmail}) · Produit :{' '}
                      <strong className="text-[#C83E4D]">{prod?.name || rev.productName || 'Produit'}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {rev.status !== 'published' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(rev, 'published')}
                        className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Publier
                      </button>
                    )}
                    {rev.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(rev, 'rejected')}
                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Rejeter
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setReplyReview(rev);
                        setReplyText(rev.replyFromAdmin || '');
                      }}
                      className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-[#1E1B18] text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      {rev.replyFromAdmin ? 'Modifier réponse' : 'Répondre'}
                    </button>
                    {confirmDeleteId === rev.id ? (
                      <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg px-2 py-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => handleDelete(rev.id)}
                          className="font-bold text-[#C83E4D] hover:underline cursor-pointer"
                        >
                          Confirmer
                        </button>
                        <span className="text-stone-400">|</span>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-stone-600 hover:underline cursor-pointer"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(rev.id)}
                        className="p-1.5 text-stone-400 hover:text-[#C83E4D] cursor-pointer"
                        title="Supprimer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Comment body */}
                <p className="text-xs text-[#1E1B18] leading-relaxed bg-[#FAF7F2] p-3 rounded-xl border border-[#E5DDD0]/60 select-text">
                  « {rev.comment} »
                </p>

                {/* Admin Reply */}
                {rev.replyFromAdmin && (
                  <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-xs space-y-1">
                    <p className="font-bold text-[#532989] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Réponse de l’atelier Sticky &amp; Kawaii :</span>
                    </p>
                    <p className="text-[#3A225D]">{rev.replyFromAdmin}</p>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* MODAL: ADD / SCHEDULE REVIEW */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateReview}
            className="w-full max-w-lg bg-white border border-[#E5DDD0] rounded-[28px] p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-3">
              <h3 className="font-editorial text-xl font-bold text-[#1E1B18]">
                Programmer ou ajouter un avis produit
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg hover:bg-stone-100 text-[#5C534A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-[#1E1B18]">Produit concerné *</span>
                <select
                  required
                  value={newProductId}
                  onChange={(e) => setNewProductId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl font-semibold"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-[#1E1B18]">Nom de l’auteur *</span>
                  <input
                    type="text"
                    required
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                    placeholder="Camille D."
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[#1E1B18]">E-mail</span>
                  <input
                    type="email"
                    value={newCustomerEmail}
                    onChange={(e) => setNewCustomerEmail(e.target.value)}
                    placeholder="camille@exemple.fr"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-[#1E1B18]">Note (1 à 5 étoiles)</span>
                  <div className="flex items-center gap-1 pt-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setNewRating(s)}
                        className="cursor-pointer p-0.5"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            s <= newRating ? 'fill-amber-400 text-amber-400' : 'text-stone-300'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="font-bold text-sm ml-2">{newRating}/5</span>
                  </div>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-[#1E1B18]">Date de publication</span>
                  <select
                    value={newScheduleDays}
                    onChange={(e) => setNewScheduleDays(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                  >
                    <option value="0">Immédiatement</option>
                    <option value="1">Dans 1 jour</option>
                    <option value="3">Dans 3 jours</option>
                    <option value="7">Dans 7 jours</option>
                    <option value="14">Dans 14 jours</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-[#1E1B18]">Titre de l’avis (facultatif)</span>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Trop mignon, envoi rapide et soigné !"
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[#1E1B18]">Commentaire client *</span>
                <textarea
                  rows={4}
                  required
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Racontez le ressenti sur la texture du papier, la découpe des stickers..."
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                />
              </label>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newIsVerified}
                  onChange={(e) => setNewIsVerified(e.target.checked)}
                  className="rounded border-[#D6CEC2] text-[#C83E4D]"
                />
                <span className="text-[#5C534A]">Afficher le badge « Acheteur vérifié »</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5DDD0]">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 border border-[#D6CEC2] rounded-xl text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Enregistrer l’avis
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: REPLY TO REVIEW */}
      {replyReview && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveReply}
            className="w-full max-w-md bg-white border border-[#E5DDD0] rounded-[28px] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-3">
              <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                Répondre à {replyReview.customerName}
              </h3>
              <button
                type="button"
                onClick={() => setReplyReview(null)}
                className="p-1 rounded-lg hover:bg-stone-100 text-[#5C534A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-[#FAF7F2] rounded-xl text-xs text-[#5C534A] italic">
              « {replyReview.comment} »
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Réponse publique de l’atelier</span>
              <textarea
                rows={4}
                required
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Merci infiniment pour ce doux retour ! Ravie que les créations te plaisent..."
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReplyReview(null)}
                className="px-4 py-2 border border-[#D6CEC2] rounded-xl text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Enregistrer la réponse
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
