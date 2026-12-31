import React, { useEffect, useMemo, useState } from 'react';
import { Home, Lock, Search, UserCheck, UserMinus, Check, Sparkles } from 'lucide-react';
import type { ShopSubscription } from '../../types';
import {
  formatValbrumeResidentNumber,
  isValbrumeHabitationUsed,
} from '../../utils/valbrumeMapGeometry';
import type { ValbrumeBuilding } from '../../types/valbrumeMap';

export interface ValbrumeHabitationAssignCardProps {
  building: ValbrumeBuilding;
  suggestedAddress: string;
  assignedSubscriber: ShopSubscription | null;
  unassignedSubscribers: ShopSubscription[];
  onAssign: (subscription: ShopSubscription, address: string) => Promise<void> | void;
  onUpdateAddress: (subscription: ShopSubscription, address: string) => Promise<void> | void;
  onUnassign: (subscription: ShopSubscription) => Promise<void> | void;
  onToggleOccupied?: (occupied: boolean) => Promise<void> | void;
  onUpdateResidentNumber?: (residentNumber: number | undefined) => Promise<void> | void;
}

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  active: { label: 'Actif', cls: 'bg-[#E1F3EB] text-[#1E5643] border-[#B4DBC8]' },
  paused: { label: 'En pause', cls: 'bg-[#FEF3C7] text-[#92400E] border-[#F6D68B]' },
  past_due: { label: 'À régulariser', cls: 'bg-[#FEE2E2] text-[#991B1B] border-[#F5B4B4]' },
  cancelled: { label: 'Terminé', cls: 'bg-stone-100 text-[#5C534A] border-stone-200' },
};

export const ValbrumeHabitationAssignCard: React.FC<ValbrumeHabitationAssignCardProps> = ({
  building,
  suggestedAddress,
  assignedSubscriber,
  unassignedSubscribers,
  onAssign,
  onUpdateAddress,
  onUnassign,
  onToggleOccupied,
  onUpdateResidentNumber,
}) => {
  const [addressInput, setAddressInput] = useState(
    assignedSubscriber?.valbrumeAddress || suggestedAddress || ''
  );
  const [residentNumberInput, setResidentNumberInput] = useState(
    typeof building.residentNumber === 'number' && building.residentNumber >= 1
      ? String(building.residentNumber)
      : ''
  );
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showLinkPickerForResident, setShowLinkPickerForResident] = useState(false);

  const residentName = (building.details?.characterName || '').trim();
  const residentNumberLabel = formatValbrumeResidentNumber(building.residentNumber);
  const isOccupiedByMap = !assignedSubscriber && isValbrumeHabitationUsed(building);
  const isOccupiedByResident = !assignedSubscriber && Boolean(residentName);
  const hasEditorialContent = Boolean(
    building.details?.summary?.trim() ||
      building.details?.description?.trim() ||
      building.isClickable
  );
  const isOccupiedManually =
    !assignedSubscriber && !residentName && Boolean(building.isOccupied);
  const isOccupiedOnlyManually = isOccupiedManually && !hasEditorialContent;
  const isOccupied = Boolean(assignedSubscriber) || isOccupiedByMap;
  const statusLabel = assignedSubscriber ? 'Attribuée' : isOccupied ? 'Occupée' : 'Maison vide';

  useEffect(() => {
    setAddressInput(assignedSubscriber?.valbrumeAddress || suggestedAddress || '');
    setResidentNumberInput(
      typeof building.residentNumber === 'number' && building.residentNumber >= 1
        ? String(building.residentNumber)
        : ''
    );
    setErrorMsg(null);
    setSearch('');
    setShowLinkPickerForResident(false);
  }, [
    building.id,
    building.residentNumber,
    assignedSubscriber?.id,
    assignedSubscriber?.valbrumeAddress,
    suggestedAddress,
  ]);

  const filteredSubscribers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...unassignedSubscribers].sort((a, b) => {
      const rank = (s: ShopSubscription) =>
        s.status === 'active' ? 0 : s.status === 'paused' ? 1 : s.status === 'past_due' ? 2 : 3;
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      return (a.customer?.fullName || a.customerEmail || '').localeCompare(
        b.customer?.fullName || b.customerEmail || '',
        'fr'
      );
    });
    if (!q) return sorted;
    return sorted.filter((sub) => {
      const hay = [
        sub.customer?.fullName,
        sub.customerEmail,
        sub.formulaName,
        sub.subscriptionNumber,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [unassignedSubscribers, search]);

  const handleAssignClick = async (sub: ShopSubscription) => {
    const cleanAddr = addressInput.trim();
    if (!cleanAddr) {
      setErrorMsg('Indique une adresse fictive à Valbrume avant d’attribuer cette maison.');
      return;
    }
    setErrorMsg(null);
    setBusyId(sub.id);
    try {
      await onAssign(sub, cleanAddr);
    } catch (err: any) {
      setErrorMsg(err?.message || "Impossible d’attribuer cette maison.");
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateAddressClick = async () => {
    if (!assignedSubscriber) return;
    const cleanAddr = addressInput.trim();
    if (!cleanAddr) {
      setErrorMsg('L’adresse fictive ne peut pas être vide.');
      return;
    }
    setErrorMsg(null);
    setBusyId('update-addr');
    try {
      await onUpdateAddress(assignedSubscriber, cleanAddr);
    } catch (err: any) {
      setErrorMsg(err?.message || "Impossible de mettre à jour l’adresse.");
    } finally {
      setBusyId(null);
    }
  };

  const handleUnassignClick = async () => {
    if (!assignedSubscriber) return;
    setErrorMsg(null);
    setBusyId('unassign');
    try {
      await onUnassign(assignedSubscriber);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de libérer cette maison.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleOccupiedClick = async (occupied: boolean) => {
    if (!onToggleOccupied) return;
    setErrorMsg(null);
    setBusyId('toggle-occupied');
    try {
      await onToggleOccupied(occupied);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de mettre à jour le statut de cette maison.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveResidentNumber = async () => {
    if (!onUpdateResidentNumber) return;
    const raw = residentNumberInput.trim();
    if (!raw) {
      setErrorMsg(null);
      setBusyId('resident-number');
      try {
        await onUpdateResidentNumber(undefined);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Impossible de mettre à jour le numéro.');
      } finally {
        setBusyId(null);
      }
      return;
    }
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 99999) {
      setErrorMsg('Saisis un numéro entier positif (entre 1 et 99 999).');
      return;
    }
    setErrorMsg(null);
    setBusyId('resident-number');
    try {
      await onUpdateResidentNumber(parsed);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de mettre à jour le numéro.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="rounded-xl border border-[#C6DAD2] bg-[#F4F9F6] p-3.5 space-y-3 text-xs">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[10px] text-[#1E5643]">
            <Home className="w-3.5 h-3.5 text-[#2E7D5B]" />
            <span>Gestion Mail Club (admin)</span>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
              isOccupied
                ? 'bg-[#2E7D5B] text-white border-[#174B35]'
                : 'bg-[#FDF6EB] text-[#7C4D12] border-[#E7C897]'
            }`}
          >
            {statusLabel}
          </span>
        </div>
        <p className="inline-flex items-start gap-1 text-[10px] font-medium text-[#4C6458] leading-snug">
          <Lock className="w-2.5 h-2.5 text-[#2E7D5B] shrink-0 mt-0.5" />
          <span>
            {isOccupied
              ? `Nom privé. Public : « Abonné(e) résident(e)${residentNumberLabel ? ` ${residentNumberLabel}` : ''} » uniquement.`
              : 'Visible uniquement par toi (le nom d’un abonné n’est jamais affiché publiquement).'}
          </span>
        </p>
      </div>

      {isOccupied && onUpdateResidentNumber && (
        <div className="rounded-lg bg-white/90 border border-[#D4E6DC] px-2.5 py-2 space-y-1">
          <label className="block text-[10.5px] font-semibold text-[#1D3B31]">
            Numéro de résident(e) anonyme
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={1}
              max={99999}
              step={1}
              value={residentNumberInput}
              onChange={(e) => {
                setResidentNumberInput(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Auto (ex : 12)"
              className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-[#C6DAD2] bg-white text-xs text-[#1E1B18] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2E7D5B]/30"
            />
            <button
              type="button"
              disabled={busyId !== null}
              onClick={handleSaveResidentNumber}
              className="px-2.5 py-1 rounded-lg bg-[#21463A] hover:bg-[#18352C] disabled:opacity-60 text-white text-[10.5px] font-bold shrink-0 cursor-pointer"
            >
              {busyId === 'resident-number' ? '…' : 'OK'}
            </button>
          </div>
          {residentNumberLabel && (
            <p className="text-[10px] text-[#4C6458]">
              Affiché aux autres abonnés : <strong>Abonné(e) résident(e) {residentNumberLabel}</strong>
            </p>
          )}
        </div>
      )}

      {residentName && (
        <p className="font-semibold text-[#1E5643]">Foyer privé · {residentName}</p>
      )}

      {/* Fictional Address Editor (hidden on occupied house unless linking a subscriber) */}
      {(!isOccupiedByMap || showLinkPickerForResident) && (
        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[#1D3B31]">
            Adresse fictive à Valbrume
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={addressInput}
              onChange={(e) => {
                setAddressInput(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              maxLength={180}
              placeholder="Ex : 12, rue des Tilleuls"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#C6DAD2] bg-white text-xs text-[#1E1B18] focus:outline-none focus:ring-2 focus:ring-[#2E7D5B]/30"
            />
            {suggestedAddress && addressInput.trim() !== suggestedAddress.trim() && (
              <button
                type="button"
                onClick={() => setAddressInput(suggestedAddress)}
                title={`Suggérer : ${suggestedAddress}`}
                className="p-1.5 rounded-lg border border-[#C6DAD2] bg-white hover:bg-[#E1F3EB] text-[#1E5643] cursor-pointer shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="text-[11px] font-semibold text-[#991B1B] bg-[#FEE2E2] border border-[#F5B4B4] rounded-lg px-2.5 py-1.5">
          {errorMsg}
        </p>
      )}

      {assignedSubscriber ? (
        <div className="space-y-2.5 pt-1 border-t border-[#D4E6DC]">
          <div className="rounded-lg bg-white border border-[#D4E6DC] p-2.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-bold text-[#1D3B31] truncate">
                <UserCheck className="w-3.5 h-3.5 text-[#2E7D5B] shrink-0" />
                <span className="truncate">
                  {assignedSubscriber.customer?.fullName || assignedSubscriber.customerEmail}
                </span>
              </div>
              <span
                className={`px-1.5 py-0.5 rounded-md border text-[9px] font-bold shrink-0 ${
                  (STATUS_LABEL[assignedSubscriber.status] || STATUS_LABEL.active).cls
                }`}
              >
                {(STATUS_LABEL[assignedSubscriber.status] || STATUS_LABEL.active).label}
              </span>
            </div>
            <p className="text-[11px] text-[#5C534A] truncate">
              {assignedSubscriber.customerEmail}
            </p>
            <p className="text-[10.5px] text-[#6B6259] truncate">
              {assignedSubscriber.formulaName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyId !== null}
              onClick={handleUpdateAddressClick}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2E7D5B] hover:bg-[#236347] disabled:opacity-60 text-white text-[11px] font-bold cursor-pointer transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{busyId === 'update-addr' ? 'Enregistrement…' : 'Enregistrer l’adresse'}</span>
            </button>
            <button
              type="button"
              disabled={busyId !== null}
              onClick={handleUnassignClick}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#FEE2E2] disabled:opacity-60 border border-[#E5B8B8] text-[#991B1B] text-[11px] font-bold cursor-pointer transition-colors"
            >
              <UserMinus className="w-3.5 h-3.5" />
              <span>{busyId === 'unassign' ? '…' : 'Libérer'}</span>
            </button>
          </div>
        </div>
      ) : isOccupiedByMap && !showLinkPickerForResident ? (
        <div className="space-y-2.5 pt-1 border-t border-[#D4E6DC]">
          <div className="rounded-lg bg-white border border-[#D4E6DC] p-2.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-bold text-[#1D3B31] truncate">
                <UserCheck className="w-3.5 h-3.5 text-[#2E7D5B] shrink-0" />
                <span className="truncate">
                  {isOccupiedByResident ? residentName : 'Habitation occupée'}
                </span>
              </div>
              <span className="px-1.5 py-0.5 rounded-md border text-[9px] font-bold shrink-0 bg-[#E1F3EB] text-[#1E5643] border-[#B4DBC8]">
                Occupée
              </span>
            </div>
            <p className="text-[10.5px] text-[#5C534A] leading-snug">
              {isOccupiedByResident
                ? 'Maison déjà occupée sur le plan (aucun abonnement Mail Club lié).'
                : isOccupiedManually
                ? 'Marquée comme occupée sans nom affiché (aucun abonnement Mail Club lié).'
                : 'Maison déjà renseignée sur le plan (aucun abonnement Mail Club lié).'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isOccupiedOnlyManually && onToggleOccupied && (
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => handleToggleOccupiedClick(false)}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#FEF3C7] disabled:opacity-60 border border-[#E7C897] text-[#7C4D12] text-[11px] font-bold cursor-pointer transition-colors"
              >
                <span>{busyId === 'toggle-occupied' ? '…' : 'Marquer comme libre'}</span>
              </button>
            )}
            {unassignedSubscribers.length > 0 && (
              <button
                type="button"
                onClick={() => setShowLinkPickerForResident(true)}
                className="flex-1 px-3 py-1.5 rounded-lg bg-white hover:bg-[#E1F3EB] border border-[#C6DAD2] text-[#1E5643] text-[11px] font-bold cursor-pointer transition-colors"
              >
                Lier un abonné ({unassignedSubscribers.length})
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2 pt-1 border-t border-[#D4E6DC]">
          {!isOccupiedByMap && onToggleOccupied && (
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => handleToggleOccupiedClick(true)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#2E7D5B] hover:bg-[#236347] disabled:opacity-60 text-white text-[11px] font-bold cursor-pointer transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {busyId === 'toggle-occupied'
                  ? 'Enregistrement…'
                  : 'Marquer comme occupée (sans nom)'}
              </span>
            </button>
          )}
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#1D3B31]">
            <span>Abonnés sans maison ({unassignedSubscribers.length})</span>
            {isOccupiedByMap && (
              <button
                type="button"
                onClick={() => setShowLinkPickerForResident(false)}
                className="text-[10px] font-semibold text-[#5C534A] hover:text-[#1D3B31] underline cursor-pointer"
              >
                Fermer
              </button>
            )}
          </div>

          {unassignedSubscribers.length > 0 ? (
            <>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#6D5F50] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher un abonné…"
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-[#C6DAD2] bg-white text-[11px] focus:outline-none focus:ring-2 focus:ring-[#2E7D5B]/30"
                />
              </div>

              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
                {filteredSubscribers.length === 0 ? (
                  <p className="text-[11px] text-[#6B6259] text-center py-2">
                    Aucun abonné ne correspond à « {search} ».
                  </p>
                ) : (
                  filteredSubscribers.map((sub) => {
                    const st = STATUS_LABEL[sub.status] || STATUS_LABEL.active;
                    return (
                      <div
                        key={sub.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-[#DCE8E1] hover:border-[#2E7D5B]/50 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[#1D3B31] truncate">
                              {sub.customer?.fullName || sub.customerEmail}
                            </span>
                            <span className={`px-1.5 py-0.2 rounded border text-[9px] font-bold shrink-0 ${st.cls}`}>
                              {st.label}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-[#5C534A] truncate">
                            {sub.customerEmail}
                          </p>
                          <p className="text-[10px] text-[#7D746A] truncate">
                            {sub.formulaName}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => handleAssignClick(sub)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#2E7D5B] hover:bg-[#236347] disabled:opacity-60 text-white text-[10.5px] font-bold shrink-0 cursor-pointer transition-colors"
                        >
                          {busyId === sub.id ? '…' : 'Attribuer'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <p className="text-[11px] text-[#4C6458] bg-white/80 border border-[#DCE8E1] rounded-lg px-2.5 py-2 leading-snug">
              Tous tes abonnés Mail Club ont déjà une maison attribuée à Valbrume !
            </p>
          )}
        </div>
      )}
    </div>
  );
};
