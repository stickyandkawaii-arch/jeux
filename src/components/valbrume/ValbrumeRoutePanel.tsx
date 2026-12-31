import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Crosshair,
  FileDown,
  Footprints,
  Home,
  MapPin,
  MousePointerClick,
  Navigation,
  Printer,
  RotateCcw,
  Route,
  Ruler,
  Search,
  X,
} from 'lucide-react';
import type { ValbrumeMapData } from '../../types/valbrumeMap';
import {
  buildValbrumeAddressSuggestions,
  type ValbrumeAdminResidentRef,
  type ValbrumeRouteOption,
  type ValbrumeRouteResult,
} from '../../utils/valbrumeRouting';

export type ValbrumeRouteRole = 'origin' | 'destination';

const ADDRESS_SENTINEL = '__address__';

export interface ValbrumeRoutePanelProps {
  mapData: ValbrumeMapData;
  options: ValbrumeRouteOption[];
  originKey: string;
  destinationKey: string;
  route: ValbrumeRouteResult | null;
  myHomeBuildingId?: string | null;
  myHomeAddress?: string;
  includeAdminPrivateNames?: boolean;
  adminSubscribersByBuildingId?: Map<string, ValbrumeAdminResidentRef>;
  pickMode: ValbrumeRouteRole | null;
  onStartPickMode: (role: ValbrumeRouteRole) => void;
  onCancelPickMode: () => void;
  onChangeOrigin: (key: string) => void;
  onChangeDestination: (key: string) => void;
  onSelectCustomOption: (role: ValbrumeRouteRole, option: ValbrumeRouteOption) => void;
  onSwap: () => void;
  onClear: () => void;
  onFocusRoute: () => void;
  onPrintRoute?: () => void;
  onDownloadRoutePng?: () => void;
  isPrintingRoute?: boolean;
  isDownloadingRoutePng?: boolean;
  routeNotice?: { tone: 'success' | 'warning' | 'error'; message: string } | null;
  onDismissRouteNotice?: () => void;
  onClose: () => void;
}

const GROUP_LABELS: Record<ValbrumeRouteOption['group'], string> = {
  home: 'Mon adresse',
  address: 'Adresse choisie',
  public: 'Lieux publics',
  commerce: 'Commerces',
  square: 'Places publiques',
  other: 'Autre lieu sélectionné',
};

export const ValbrumeRoutePanel: React.FC<ValbrumeRoutePanelProps> = ({
  mapData,
  options,
  originKey,
  destinationKey,
  route,
  myHomeBuildingId,
  myHomeAddress,
  includeAdminPrivateNames = false,
  adminSubscribersByBuildingId,
  pickMode,
  onStartPickMode,
  onCancelPickMode,
  onChangeOrigin,
  onChangeDestination,
  onSelectCustomOption,
  onSwap,
  onClear,
  onFocusRoute,
  onPrintRoute,
  onDownloadRoutePng,
  isPrintingRoute = false,
  isDownloadingRoutePng = false,
  routeNotice = null,
  onDismissRouteNotice,
  onClose,
}) => {
  const [addressMode, setAddressMode] = useState<Record<ValbrumeRouteRole, boolean>>({
    origin: false,
    destination: false,
  });
  const [addressQuery, setAddressQuery] = useState<Record<ValbrumeRouteRole, string>>({
    origin: '',
    destination: '',
  });
  const originInputRef = useRef<HTMLInputElement | null>(null);
  const destinationInputRef = useRef<HTMLInputElement | null>(null);

  // When a point is picked directly from the map, exit address editor mode for that role
  useEffect(() => {
    if (pickMode === 'origin') {
      setAddressMode((prev) => ({ ...prev, origin: true }));
    } else if (pickMode === 'destination') {
      setAddressMode((prev) => ({ ...prev, destination: true }));
    }
  }, [pickMode]);

  const prevOriginRef = useRef(originKey);
  const prevDestRef = useRef(destinationKey);
  useEffect(() => {
    if (originKey !== prevOriginRef.current) {
      prevOriginRef.current = originKey;
      if (originKey) {
        setAddressMode((prev) => ({ ...prev, origin: false }));
        setAddressQuery((prev) => ({ ...prev, origin: '' }));
      }
    }
  }, [originKey]);
  useEffect(() => {
    if (destinationKey !== prevDestRef.current) {
      prevDestRef.current = destinationKey;
      if (destinationKey) {
        setAddressMode((prev) => ({ ...prev, destination: false }));
        setAddressQuery((prev) => ({ ...prev, destination: '' }));
      }
    }
  }, [destinationKey]);

  const myHomeOption = useMemo(
    () => options.find((o) => o.group === 'home') || null,
    [options]
  );

  const grouped = useMemo(
    () =>
      (['home', 'address', 'public', 'commerce', 'square', 'other'] as const)
        .map((group) => ({
          group,
          label: GROUP_LABELS[group],
          items: options.filter((o) => o.group === group),
        }))
        .filter((g) => g.items.length > 0),
    [options]
  );

  const originSuggestions = useMemo(() => {
    if (!addressMode.origin) return [];
    return buildValbrumeAddressSuggestions(mapData, addressQuery.origin, {
      myHomeBuildingId,
      myHomeAddress,
      includeAdminPrivateNames,
      adminSubscribersByBuildingId,
      limit: 8,
    });
  }, [
    mapData,
    addressMode.origin,
    addressQuery.origin,
    myHomeBuildingId,
    myHomeAddress,
    includeAdminPrivateNames,
    adminSubscribersByBuildingId,
  ]);

  const destinationSuggestions = useMemo(() => {
    if (!addressMode.destination) return [];
    return buildValbrumeAddressSuggestions(mapData, addressQuery.destination, {
      myHomeBuildingId,
      myHomeAddress,
      includeAdminPrivateNames,
      adminSubscribersByBuildingId,
      limit: 8,
    });
  }, [
    mapData,
    addressMode.destination,
    addressQuery.destination,
    myHomeBuildingId,
    myHomeAddress,
    includeAdminPrivateNames,
    adminSubscribersByBuildingId,
  ]);

  const samePoint = Boolean(originKey && destinationKey && originKey === destinationKey);
  const missingPoint = !originKey || !destinationKey;

  const openAddressBox = (role: ValbrumeRouteRole) => {
    setAddressMode((prev) => ({ ...prev, [role]: true }));
    window.setTimeout(() => {
      const el = role === 'origin' ? originInputRef.current : destinationInputRef.current;
      el?.focus();
    }, 30);
  };

  const closeAddressBox = (role: ValbrumeRouteRole) => {
    setAddressMode((prev) => ({ ...prev, [role]: false }));
    setAddressQuery((prev) => ({ ...prev, [role]: '' }));
    if (pickMode === role) onCancelPickMode();
  };

  const handleSelectChange = (role: ValbrumeRouteRole, value: string) => {
    if (value === ADDRESS_SENTINEL) {
      openAddressBox(role);
      return;
    }
    setAddressMode((prev) => ({ ...prev, [role]: false }));
    setAddressQuery((prev) => ({ ...prev, [role]: '' }));
    if (pickMode === role) onCancelPickMode();
    if (role === 'origin') onChangeOrigin(value);
    else onChangeDestination(value);
  };

  const handlePickSuggestion = (role: ValbrumeRouteRole, opt: ValbrumeRouteOption) => {
    onSelectCustomOption(role, opt);
    setAddressMode((prev) => ({ ...prev, [role]: false }));
    setAddressQuery((prev) => ({ ...prev, [role]: '' }));
    if (pickMode === role) onCancelPickMode();
  };

  const renderEndpointField = (role: ValbrumeRouteRole) => {
    const isOrigin = role === 'origin';
    const currentKey = isOrigin ? originKey : destinationKey;
    const isAddressOpen = addressMode[role];
    const isPicking = pickMode === role;
    const query = addressQuery[role];
    const suggestions = isOrigin ? originSuggestions : destinationSuggestions;
    const selectedOpt = options.find((o) => o.key === currentKey);
    const isAddressSelected = selectedOpt?.group === 'address';
    const selectValue = isAddressOpen ? ADDRESS_SENTINEL : currentKey;
    const accentBg = isOrigin ? 'bg-[#21463A]' : 'bg-[#B82E3D]';
    const accentText = isOrigin ? 'text-[#21463A]' : 'text-[#B82E3D]';
    const accentRing = isOrigin
      ? 'focus:ring-[#21463A]/30 focus:border-[#21463A]'
      : 'focus:ring-[#B82E3D]/25 focus:border-[#B82E3D]';
    const accentBoxBorder = isOrigin ? 'border-[#21463A]/30' : 'border-[#B82E3D]/30';
    const accentSoftBg = isOrigin ? 'bg-[#EEF6F3]' : 'bg-[#FDF4F5]';
    const inputRef = isOrigin ? originInputRef : destinationInputRef;

    return (
      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <label
            htmlFor={`valbrume-route-${role}`}
            className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${accentText}`}
          >
            <span
              className={`inline-flex items-center justify-center w-4 h-4 rounded-full ${accentBg} text-white text-[9.5px] font-extrabold`}
            >
              {isOrigin ? 'A' : 'B'}
            </span>
            <span>{isOrigin ? 'Départ' : 'Arrivée'}</span>
          </label>
          {myHomeOption && (
            <button
              type="button"
              onClick={() => handleSelectChange(role, myHomeOption.key)}
              title={myHomeOption.label}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] font-bold border transition-colors cursor-pointer ${
                currentKey === myHomeOption.key
                  ? `${accentBg} text-white border-transparent`
                  : `bg-white ${accentText} border-[#D4E0DC] hover:bg-[#FAF6EE]`
              }`}
            >
              <Home className="w-3 h-3 shrink-0" />
              <span>Ma maison</span>
            </button>
          )}
        </div>

        <select
          id={`valbrume-route-${role}`}
          value={selectValue}
          onChange={(e) => handleSelectChange(role, e.target.value)}
          className={`w-full px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF9F6] text-xs font-semibold text-[#1D3B31] focus:outline-none focus:ring-2 ${accentRing} cursor-pointer`}
        >
          <option value="">
            {isOrigin ? 'Choisir un lieu de départ…' : 'Choisir une destination…'}
          </option>
          {myHomeOption && (
            <option value={myHomeOption.key}>{myHomeOption.label}</option>
          )}
          <option value={ADDRESS_SENTINEL}>Adresse (écrire ou cliquer sur le plan)…</option>
          {grouped
            .filter((g) => g.group !== 'home')
            .map((g) => (
              <optgroup key={g.group} label={g.label}>
                {g.items.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.mapNumber ? `${opt.mapNumber}. ` : ''}
                    {opt.label}
                  </option>
                ))}
              </optgroup>
            ))}
        </select>

        {!isAddressOpen && isAddressSelected && selectedOpt && (
          <div className="mt-1.5 flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-[#FAF6EE] border border-[#E5DDD0] text-[11px]">
            <span className="inline-flex items-center gap-1 text-[#5C534A] min-w-0 truncate">
              <MapPin className={`w-3 h-3 shrink-0 ${accentText}`} />
              <span className="truncate font-semibold text-[#1D3B31]">{selectedOpt.label}</span>
            </span>
            <button
              type="button"
              onClick={() => openAddressBox(role)}
              className={`shrink-0 font-bold ${accentText} hover:underline cursor-pointer`}
            >
              Modifier
            </button>
          </div>
        )}

        {isAddressOpen && (
          <div
            className={`mt-2 rounded-xl border ${accentBoxBorder} ${accentSoftBg} p-2.5 space-y-2`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[11px] font-bold ${accentText}`}>
                Choisir une adresse
              </span>
              <button
                type="button"
                onClick={() => closeAddressBox(role)}
                aria-label="Fermer la saisie d’adresse"
                className="p-0.5 rounded text-[#6B6259] hover:text-[#1D3B31] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Option 1: Write address */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6B6259] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setAddressQuery((prev) => ({ ...prev, [role]: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && suggestions.length > 0) {
                    e.preventDefault();
                    handlePickSuggestion(role, suggestions[0]);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    closeAddressBox(role);
                  }
                }}
                placeholder={
                  includeAdminPrivateNames
                    ? 'Adresse ou nom d’abonné(e) (ex : Léana Delcoure)…'
                    : 'Écrire l’adresse (ex : 3, rue des mimosas)…'
                }
                className={`w-full pl-8 pr-7 py-2 rounded-lg border border-[#D4E0DC] bg-white text-xs text-[#1E1B18] placeholder:text-[#7D746A] focus:outline-none focus:ring-2 ${accentRing}`}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setAddressQuery((prev) => ({ ...prev, [role]: '' }))}
                  aria-label="Effacer la saisie"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6B6259] hover:text-[#1D3B31] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Live suggestions */}
            {query.trim().length > 0 && (
              <div className="bg-white border border-[#D4E0DC] rounded-lg overflow-hidden max-h-44 overflow-y-auto divide-y divide-[#EFEAE1]">
                {suggestions.length === 0 ? (
                  <p className="px-2.5 py-2 text-[11px] text-[#6B6259]">
                    Aucune adresse trouvée pour « {query} ». Vérifie le numéro ou clique directement sur le plan.
                  </p>
                ) : (
                  suggestions.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handlePickSuggestion(role, opt)}
                      className="w-full px-2.5 py-2 text-left hover:bg-[#FAF6EE] flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <MapPin className={`w-3.5 h-3.5 shrink-0 ${accentText}`} />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[#1D3B31] truncate">
                          {opt.mapNumber ? `${opt.mapNumber}. ` : ''}
                          {opt.label}
                        </div>
                        {opt.sublabel && (
                          <div className="text-[10.5px] text-[#6B6259] truncate">
                            {opt.sublabel}
                          </div>
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}

            {/* Divider */}
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-[#7A7065]">
              <span className="h-px flex-1 bg-[#D8D0C3]" />
              <span>ou</span>
              <span className="h-px flex-1 bg-[#D8D0C3]" />
            </div>

            {/* Option 2: Click directly on the map */}
            <button
              type="button"
              onClick={() => (isPicking ? onCancelPickMode() : onStartPickMode(role))}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                isPicking
                  ? `${accentBg} text-white border-transparent shadow-xs`
                  : 'bg-white hover:bg-[#FAF6EE] text-[#1D3B31] border-[#C99A3B]/60'
              }`}
            >
              <MousePointerClick className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isPicking
                  ? 'Clique sur le plan… (Annuler)'
                  : 'Cliquer directement sur le plan'}
              </span>
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className="bg-white border border-[#C99A3B]/45 rounded-2xl shadow-lg overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-4 py-3.5 bg-[#FAF6EE] border-b border-[#E5DDD0] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#21463A] text-white flex items-center justify-center shrink-0">
            <Route className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-editorial text-base font-bold text-[#1D3B31] leading-tight truncate">
              Itinéraire à pied
            </h2>
            <p className="text-[11px] text-[#5C534A] truncate">
              Trajet piéton sur les rues de Valbrume
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setAddressMode({ origin: false, destination: false });
            setAddressQuery({ origin: '', destination: '' });
            onClose();
          }}
          title="Fermer et annuler l’itinéraire"
          aria-label="Fermer et annuler l’itinéraire"
          className="p-1.5 rounded-lg text-[#5C534A] hover:text-[#B82E3D] hover:bg-[#FDF4F5] transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Origin / Destination Pickers */}
      <div className="p-4 space-y-3 border-b border-[#EFEAE1]">
        <div className="space-y-2.5">
          {renderEndpointField('origin')}
          {renderEndpointField('destination')}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSwap}
            disabled={!originKey && !destinationKey}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] disabled:opacity-45 text-xs font-semibold text-[#21463A] transition-colors cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>Inverser</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAddressMode({ origin: false, destination: false });
              setAddressQuery({ origin: '', destination: '' });
              onClear();
            }}
            disabled={!originKey && !destinationKey && !addressMode.origin && !addressMode.destination && !pickMode}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E7C0C5] bg-[#FDF4F5] hover:bg-[#FCE8EB] disabled:opacity-45 disabled:bg-white disabled:border-[#E5DDD0] disabled:text-[#5C534A] text-xs font-bold text-[#8E1F2C] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Annuler</span>
          </button>
        </div>
      </div>

      {/* Route Result / Empty States */}
      <div className="p-4 space-y-3 overflow-y-auto max-h-[55vh]">
        {missingPoint ? (
          <div className="rounded-xl border border-dashed border-[#D4C5AA] bg-[#FAF6EE]/70 p-3.5 text-xs text-[#5C534A] leading-relaxed">
            Choisis un lieu de départ et une destination ci-dessus, ou sélectionne{' '}
            <strong>Adresse</strong> pour écrire une adresse ou cliquer directement sur une maison ou une rue du plan.
          </div>
        ) : samePoint ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-[#7C4D12]">
            Le départ et l’arrivée sont identiques. Choisis deux lieux différents pour afficher le trajet.
          </div>
        ) : !route ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-[#991B1B]">
            Impossible de relier ces deux points par les rues actuelles du plan.
          </div>
        ) : (
          <>
            {/* Summary KPIs */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[#C5DDD4] bg-[#EEF6F3] px-3 py-2.5">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#21463A]">
                  <Footprints className="w-3.5 h-3.5" />
                  <span>Durée estimée</span>
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-[#1D3B31] tabular-nums">
                  ~{route.walkingMinutes} min
                </div>
              </div>
              <div className="rounded-xl border border-[#E5DDD0] bg-[#FAF6EE] px-3 py-2.5">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#8C641D]">
                  <Ruler className="w-3.5 h-3.5" />
                  <span>Distance</span>
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-[#1D3B31] tabular-nums">
                  {route.distanceMeters >= 1000
                    ? `${(route.distanceMeters / 1000).toFixed(2).replace('.', ',')} km`
                    : `${route.distanceMeters} m`}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onFocusRoute}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Centrer sur le trajet</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddressMode({ origin: false, destination: false });
                    setAddressQuery({ origin: '', destination: '' });
                    onClear();
                  }}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-[#E7C0C5] bg-[#FDF4F5] hover:bg-[#FCE8EB] text-[#8E1F2C] text-xs font-bold transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Annuler</span>
                </button>
              </div>
              {(onPrintRoute || onDownloadRoutePng) && (
                <div className="flex items-center gap-2">
                  {onPrintRoute && (
                    <button
                      type="button"
                      onClick={onPrintRoute}
                      disabled={isPrintingRoute}
                      title="Imprimer la fiche itinéraire au format A5 paysage (kit de bienvenue)"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#C99A3B]/75 bg-[#FFFDF7] hover:bg-[#FFF6DE] disabled:opacity-60 text-[#7A5208] text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-[#8C641D] shrink-0" />
                      <span>
                        {isPrintingRoute ? 'Impression…' : 'Imprimer A5'}
                      </span>
                    </button>
                  )}
                  {onDownloadRoutePng && (
                    <button
                      type="button"
                      onClick={onDownloadRoutePng}
                      disabled={isDownloadingRoutePng}
                      title="Télécharger la fiche itinéraire A5 paysage en PNG haute qualité (300 DPI)"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#21463A]/35 bg-[#EEF6F3] hover:bg-[#DFEDE8] disabled:opacity-60 text-[#1D3B31] text-xs font-bold transition-colors cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5 text-[#21463A] shrink-0" />
                      <span>
                        {isDownloadingRoutePng ? 'Création PNG…' : 'PNG A5'}
                      </span>
                    </button>
                  )}
                </div>
              )}
              {routeNotice && (
                <div
                  className={`flex items-start justify-between gap-2 px-2.5 py-2 rounded-lg border text-[11px] leading-snug ${
                    routeNotice.tone === 'error'
                      ? 'bg-rose-50 border-rose-200 text-rose-900'
                      : routeNotice.tone === 'warning'
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : 'bg-[#EEF6F3] border-[#C5DDD4] text-[#1D3B31]'
                  }`}
                >
                  <span>{routeNotice.message}</span>
                  {onDismissRouteNotice && (
                    <button
                      type="button"
                      onClick={onDismissRouteNotice}
                      aria-label="Fermer le message"
                      className="p-0.5 rounded hover:bg-black/5 shrink-0 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Step-by-step streets */}
            <div className="space-y-2 pt-1">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#5C534A]">
                Étapes du parcours
              </p>
              <ol className="space-y-1.5">
                <li className="flex items-center gap-2.5 text-xs">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#21463A] text-white text-[10px] font-extrabold shrink-0">
                    A
                  </span>
                  <span className="font-semibold text-[#1D3B31] truncate">
                    {route.origin.label}
                  </span>
                </li>

                {route.steps.map((step, idx) => (
                  <li
                    key={`${step.streetName}-${idx}`}
                    className="flex items-center justify-between gap-2 pl-2 pr-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#EFEAE1] text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Navigation className="w-3 h-3 text-[#21463A] shrink-0 rotate-45" />
                      <span className="text-[#37322D] font-medium truncate">
                        {step.isConnector ? 'Passage piéton' : step.streetName}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-[#6B6259] tabular-nums whitespace-nowrap shrink-0">
                      {step.distanceMeters} m
                    </span>
                  </li>
                ))}

                <li className="flex items-center gap-2.5 text-xs">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#B82E3D] text-white text-[10px] font-extrabold shrink-0">
                    B
                  </span>
                  <span className="font-semibold text-[#1D3B31] truncate">
                    {route.destination.label}
                  </span>
                </li>
              </ol>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
