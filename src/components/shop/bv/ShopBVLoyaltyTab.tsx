import React, { useEffect, useState } from 'react';
import {
  Award,
  Gift,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  User,
  Users,
  X,
  CheckCircle2,
  Settings as SettingsIcon,
} from 'lucide-react';
import { LoyaltyAccount, ShopLoyaltySettings, ShopStoreSettings } from '../../../types';
import {
  addLoyaltyPoints,
  fetchCloudLoyaltyAccounts,
  loadLoyaltyAccounts,
  saveLoyaltyAccounts,
} from '../../../utils/loyaltyService';

interface ShopBVLoyaltyTabProps {
  settings: ShopStoreSettings;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  showToast: (msg: string) => void;
}

export const ShopBVLoyaltyTab: React.FC<ShopBVLoyaltyTabProps> = ({
  settings,
  onSaveSettings,
  showToast,
}) => {
  const [accounts, setAccounts] = useState<LoyaltyAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Loyalty settings form
  const loyaltyConfig: ShopLoyaltySettings = settings.loyaltySettings || {
    enabled: true,
    pointsPerEur: 10,
    welcomeBonusPoints: 50,
    mailClubBonusPoints: 100,
    tierExplorateurPoints: 250,
    tierEmeritePoints: 750,
    rewardsCatalog: [
      {
        id: 'rew_disc_5',
        title: 'Bon d’achat de 5 €',
        pointsCost: 200,
        rewardType: 'discount_5',
        discountCents: 500,
        description: '5 € de réduction immédiate dès 20 € d’achats',
        active: true,
      },
      {
        id: 'rew_disc_10',
        title: 'Bon d’achat de 10 €',
        pointsCost: 400,
        rewardType: 'discount_10',
        discountCents: 1000,
        description: '10 € de réduction immédiate dès 35 € d’achats',
        active: true,
      },
      {
        id: 'rew_stickers',
        title: 'Planche de stickers surprise offerte',
        pointsCost: 150,
        rewardType: 'free_stickers',
        description: 'Une planche exclusive ajoutée avec amour dans ton prochain colis',
        active: true,
      },
      {
        id: 'rew_mailclub',
        title: '1 mois de Mail Club offert',
        pointsCost: 600,
        rewardType: 'free_mailclub_month',
        description: 'Reçois l’enveloppe illustrée du Mail Club du mois prochain gratuitement',
        active: true,
      },
    ],
  };

  const [pointsPerEur, setPointsPerEur] = useState(loyaltyConfig.pointsPerEur || 10);
  const [welcomeBonus, setWelcomeBonus] = useState(loyaltyConfig.welcomeBonusPoints || 50);
  const [mailClubBonus, setMailClubBonus] = useState(loyaltyConfig.mailClubBonusPoints || 100);
  const [tierExplorateur, setTierExplorateur] = useState(loyaltyConfig.tierExplorateurPoints || 250);
  const [tierEmerite, setTierEmerite] = useState(loyaltyConfig.tierEmeritePoints || 750);
  const [loyaltyEnabled, setLoyaltyEnabled] = useState(loyaltyConfig.enabled ?? true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Manual Points Modal
  const [selectedAcc, setSelectedAcc] = useState<LoyaltyAccount | null>(null);
  const [pointsInput, setPointsInput] = useState('50');
  const [reasonInput, setReasonInput] = useState('Geste commercial atelier');

  const reloadData = async () => {
    setLoading(true);
    const cloudAccs = await fetchCloudLoyaltyAccounts();
    setAccounts(cloudAccs);
    setLoading(false);
  };

  useEffect(() => {
    void reloadData();
  }, []);

  const totalPointsInCirculation = accounts.reduce((acc, a) => acc + (a.points || 0), 0);
  const curieuxCount = accounts.filter((a) => (a.tier || 'Curieux') === 'Curieux').length;
  const explorateurCount = accounts.filter((a) => a.tier === 'Explorateur').length;
  const emeriteCount = accounts.filter((a) => a.tier === 'Émérite').length;

  const filteredAccounts = accounts.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase().trim();
    return (
      a.email.toLowerCase().includes(q) ||
      (a.customerName || '').toLowerCase().includes(q) ||
      (a.tier || '').toLowerCase().includes(q)
    );
  });

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    const nextConfig: ShopLoyaltySettings = {
      ...loyaltyConfig,
      enabled: loyaltyEnabled,
      pointsPerEur: Number(pointsPerEur) || 10,
      welcomeBonusPoints: Number(welcomeBonus) || 50,
      mailClubBonusPoints: Number(mailClubBonus) || 100,
      tierExplorateurPoints: Number(tierExplorateur) || 250,
      tierEmeritePoints: Number(tierEmerite) || 750,
    };
    await onSaveSettings({
      ...settings,
      loyaltySettings: nextConfig,
      updatedAt: Date.now(),
    });
    setSavingSettings(false);
    showToast('Configuration du programme de fidélité enregistrée.');
  };

  const handleToggleReward = async (rewId: string) => {
    const nextRewards = loyaltyConfig.rewardsCatalog.map((r) =>
      r.id === rewId ? { ...r, active: !r.active } : r
    );
    await onSaveSettings({
      ...settings,
      loyaltySettings: { ...loyaltyConfig, rewardsCatalog: nextRewards },
      updatedAt: Date.now(),
    });
    showToast('Catalogue des récompenses mis à jour.');
  };

  const handleUpdateReward = async (
    rewId: string,
    patch: { pointsCost?: number; discountCents?: number; title?: string }
  ) => {
    const nextRewards = loyaltyConfig.rewardsCatalog.map((r) =>
      r.id === rewId ? { ...r, ...patch } : r
    );
    await onSaveSettings({
      ...settings,
      loyaltySettings: { ...loyaltyConfig, rewardsCatalog: nextRewards },
      updatedAt: Date.now(),
    });
    showToast('Récompense mise à jour (synchronisée avec le récapitulatif commande).');
  };

  const handleApplyPoints = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAcc) return;
    const val = parseInt(pointsInput, 10);
    if (isNaN(val) || val === 0) return;
    const updated = addLoyaltyPoints(
      selectedAcc.email,
      val,
      'manual_adjustment',
      reasonInput.trim() || 'Ajustement manuel',
      selectedAcc.customerName
    );
    setAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    setSelectedAcc(null);
    showToast(`${val > 0 ? `+${val}` : val} points appliqués à ${selectedAcc.customerName || selectedAcc.email}.`);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white border border-[#E5DDD0] rounded-2xl shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5C534A]">Membres inscrits</span>
            <Users className="w-4 h-4 text-[#C83E4D]" />
          </div>
          <p className="font-editorial text-2xl font-bold text-[#1E1B18]">{accounts.length}</p>
          <p className="text-[11px] text-[#8E8478]">Comptes avec cagnotte fidélité</p>
        </div>

        <div className="p-5 bg-white border border-[#E5DDD0] rounded-2xl shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5C534A]">Points en circulation</span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          <p className="font-editorial text-2xl font-bold text-amber-700 tabular-nums">
            {totalPointsInCirculation} <span className="text-xs font-sans font-normal">pts</span>
          </p>
          <p className="text-[11px] text-[#8E8478]">Prêts à être dépensés</p>
        </div>

        <div className="p-5 bg-white border border-[#E5DDD0] rounded-2xl shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5C534A]">Répartition des rangs</span>
            <Award className="w-4 h-4 text-purple-600" />
          </div>
          <p className="font-editorial text-lg font-bold text-[#1E1B18] flex items-center gap-2">
            <span>{curieuxCount} <small className="text-xs font-normal">Curieux</small></span>
            <span>· {explorateurCount} <small className="text-xs font-normal">Explo.</small></span>
            <span>· {emeriteCount} <small className="text-xs font-normal">Émérite</small></span>
          </p>
          <p className="text-[11px] text-[#8E8478]">Selon total points à vie</p>
        </div>

        <div className="p-5 bg-white border border-[#E5DDD0] rounded-2xl shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5C534A]">Règle d’acquisition</span>
            <Gift className="w-4 h-4 text-[#21463A]" />
          </div>
          <p className="font-editorial text-lg font-bold text-[#21463A]">
            1 € = {loyaltyConfig.pointsPerEur || 10} pts
          </p>
          <p className="text-[11px] text-[#8E8478]">+{loyaltyConfig.welcomeBonusPoints ?? 50} pts offerts dès inscription · hors frais de port</p>
        </div>
      </div>

      {/* Configuration Form & Rewards Catalog */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Settings Box */}
        <form
          onSubmit={handleSaveConfig}
          className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] p-6 shadow-2xs space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-3">
            <div className="flex items-center gap-2">
              <SettingsIcon className="w-4 h-4 text-[#C83E4D]" />
              <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                Paramètres du Programme
              </h3>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={loyaltyEnabled}
                onChange={(e) => setLoyaltyEnabled(e.target.checked)}
                className="rounded border-[#D6CEC2] text-[#C83E4D]"
              />
              <span>Actif</span>
            </label>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-bold text-[#1E1B18]">Points gagnés par euro dépensé</span>
              <input
                type="number"
                min={1}
                value={pointsPerEur}
                onChange={(e) => setPointsPerEur(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl font-bold"
              />
              <span className="text-[11px] text-[#8E8478]">Ex : 10 points pour 1 € dépensé (hors frais de port)</span>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-bold text-[#1E1B18]">Bonus inscription</span>
                <input
                  type="number"
                  min={0}
                  value={welcomeBonus}
                  onChange={(e) => setWelcomeBonus(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl font-bold"
                />
                <span className="text-[11px] text-[#8E8478]">Crédité dès création compte</span>
              </label>

              <label className="block space-y-1">
                <span className="font-bold text-[#1E1B18]">Bonus Mail Club</span>
                <input
                  type="number"
                  min={0}
                  value={mailClubBonus}
                  onChange={(e) => setMailClubBonus(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl font-bold"
                />
                <span className="text-[11px] text-[#8E8478]">Crédité chaque mois</span>
              </label>
            </div>

            <div className="pt-2 border-t border-[#E5DDD0] space-y-2">
              <p className="font-bold text-[#6E3B63] text-[11px] uppercase tracking-wider">
                Seuils des Paliers
              </p>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-[#1E1B18]">Palier Explorateur</span>
                  <input
                    type="number"
                    value={tierExplorateur}
                    onChange={(e) => setTierExplorateur(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl font-bold"
                  />
                  <span className="text-[11px] text-[#8E8478]">Dès {tierExplorateur} pts à vie</span>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-[#1E1B18]">Palier Émérite</span>
                  <input
                    type="number"
                    value={tierEmerite}
                    onChange={(e) => setTierEmerite(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl font-bold"
                  />
                  <span className="text-[11px] text-[#8E8478]">Dès {tierEmerite} pts à vie</span>
                </label>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="w-full py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            {savingSettings ? 'Enregistrement...' : 'Enregistrer la configuration'}
          </button>
        </form>

        {/* Rewards Catalog */}
        <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-[24px] p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-3">
            <div className="flex items-center gap-2">
              <Gift className="w-4 h-4 text-amber-600" />
              <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                Catalogue des Récompenses
              </h3>
            </div>
            <span className="text-xs text-[#5C534A]">Déblocables par les clients</span>
          </div>

          <div className="divide-y divide-[#E5DDD0] border border-[#E5DDD0] rounded-2xl overflow-hidden">
            {loyaltyConfig.rewardsCatalog.map((rew) => {
              const isDiscount =
                typeof rew.discountCents === 'number' ||
                rew.rewardType === 'discount_5' ||
                rew.rewardType === 'discount_10';
              const discountEur = Math.round(
                (rew.discountCents ?? (rew.rewardType === 'discount_10' ? 1000 : 500)) / 100
              );
              return (
                <div
                  key={rew.id}
                  className="p-4 bg-[#FAF7F2] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#1E1B18]">{rew.title}</span>
                      <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold bg-amber-100 text-amber-900 text-[11px]">
                        <input
                          type="number"
                          min={10}
                          step={10}
                          defaultValue={rew.pointsCost}
                          key={`${rew.id}-pts-${rew.pointsCost}`}
                          onBlur={(e) => {
                            const nextPts = Math.max(10, parseInt(e.target.value, 10) || rew.pointsCost);
                            if (nextPts !== rew.pointsCost) {
                              void handleUpdateReward(rew.id, { pointsCost: nextPts });
                            }
                          }}
                          className="w-14 bg-white/90 border border-amber-300 rounded px-1 py-0.5 text-center font-bold text-amber-950 focus:outline-none focus:border-amber-600"
                          title="Nombre de points requis"
                        />
                        <span>pts</span>
                      </label>
                      {isDiscount && (
                        <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 text-[11px]">
                          <span>-</span>
                          <input
                            type="number"
                            min={1}
                            step={1}
                            defaultValue={discountEur}
                            key={`${rew.id}-eur-${discountEur}`}
                            onBlur={(e) => {
                              const nextEur = Math.max(1, parseFloat(e.target.value) || discountEur);
                              const nextCents = Math.round(nextEur * 100);
                              if (nextCents !== rew.discountCents) {
                                void handleUpdateReward(rew.id, {
                                  discountCents: nextCents,
                                  title: `Bon d’achat de ${nextEur} €`,
                                });
                              }
                            }}
                            className="w-12 bg-white/90 border border-emerald-300 rounded px-1 py-0.5 text-center font-bold text-emerald-950 focus:outline-none focus:border-emerald-600"
                            title="Montant de la réduction en €"
                          />
                          <span>€</span>
                        </label>
                      )}
                    </div>
                    <p className="text-[#5C534A]">{rew.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleReward(rew.id)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer shrink-0 ${
                      rew.active
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-stone-100 border-stone-200 text-stone-500'
                    }`}
                  >
                    {rew.active ? 'Actif' : 'Inactif'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Customers Loyalty Accounts Table */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
              Cagnottes &amp; Soldes des Clients ({filteredAccounts.length})
            </h3>
            <p className="text-xs text-[#5C534A]">
              Consultez les points cumulés et ajustez les soldes manuellement en cas de geste SAV.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrer client..."
                className="w-full pl-8 pr-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
              />
            </div>
            <button
              type="button"
              onClick={reloadData}
              className="p-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs cursor-pointer"
              title="Rafraîchir"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {filteredAccounts.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#5C534A]">
            Aucun compte de fidélité trouvé.
          </div>
        ) : (
          <div className="border border-[#E5DDD0] rounded-2xl overflow-hidden divide-y divide-[#E5DDD0]">
            <div className="p-3 bg-[#FAF7F2] grid grid-cols-12 gap-2 text-[11px] font-bold text-[#5C534A] uppercase">
              <span className="col-span-4">Client</span>
              <span className="col-span-3">E-mail</span>
              <span className="col-span-2 text-center">Rang</span>
              <span className="col-span-2 text-right">Points Dispos</span>
              <span className="col-span-1 text-center">Action</span>
            </div>
            {filteredAccounts.map((acc) => (
              <div
                key={acc.id}
                className="p-3.5 bg-white hover:bg-[#FFFDFB] grid grid-cols-12 gap-2 items-center text-xs"
              >
                <div className="col-span-4 font-bold text-[#1E1B18] truncate">
                  {acc.customerName || acc.email.split('@')[0]}
                </div>
                <div className="col-span-3 text-[#5C534A] truncate">{acc.email}</div>
                <div className="col-span-2 text-center">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                    {acc.tier || 'Curieux'}
                  </span>
                </div>
                <div className="col-span-2 text-right font-editorial font-bold text-sm text-[#C83E4D] tabular-nums">
                  {acc.points || 0} pts
                </div>
                <div className="col-span-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAcc(acc);
                      setPointsInput('50');
                      setReasonInput('Geste commercial atelier');
                    }}
                    className="px-2 py-1 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-lg text-[11px] font-bold text-[#1E1B18] cursor-pointer"
                  >
                    + Pts
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Manual Points Adjustment Modal */}
      {selectedAcc && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleApplyPoints}
            className="w-full max-w-sm bg-white border border-[#E5DDD0] rounded-[28px] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-3">
              <h3 className="font-editorial text-lg font-bold text-[#1E1B18] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>Ajuster les points</span>
              </h3>
              <button
                type="button"
                onClick={() => setSelectedAcc(null)}
                className="p-1 rounded-lg hover:bg-stone-100 text-[#5C534A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#5C534A]">
              Client : <strong className="text-[#1E1B18]">{selectedAcc.customerName || selectedAcc.email}</strong>
              <br />
              Solde actuel : <strong className="text-[#C83E4D]">{selectedAcc.points || 0} pts</strong>
            </p>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Points à ajouter (ou retirer avec -)</span>
              <input
                type="number"
                required
                value={pointsInput}
                onChange={(e) => setPointsInput(e.target.value)}
                placeholder="50"
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-bold tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Motif / Raison</span>
              <input
                type="text"
                required
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder="Geste SAV, compensation retard, bonus..."
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedAcc(null)}
                className="px-4 py-2 border border-[#D6CEC2] rounded-xl text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Appliquer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
