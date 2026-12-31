import React from 'react';
import {
  X,
  MapPin,
  User,
  Store,
  Clock,
  ExternalLink,
  ArrowRight,
  Compass,
  Home,
  Route,
  Navigation,
  ShieldCheck,
} from 'lucide-react';
import type { ValbrumeBuilding, ValbrumeZone } from '../../types/valbrumeMap';
import {
  formatValbrumeResidentNumber,
  isSafeImageUrl,
  isSafeLinkUrl,
} from '../../utils/valbrumeMapGeometry';
import { navigateToPath } from '../../utils/appRouter';
import { CandyCaneRibbonTrim } from '../common/ChristmasThemeDecor';

export interface ValbrumePlaceDrawerProps {
  building?: ValbrumeBuilding | null;
  zone?: ValbrumeZone | null;
  isMyHome?: boolean;
  myHomeAddress?: string;
  adminAssignSlot?: React.ReactNode;
  onSetAsRouteOrigin?: () => void;
  onSetAsRouteDestination?: () => void;
  onClose: () => void;
  onNavigateInternal?: (path: string) => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  landmark: 'Lieu public',
  commerce: 'Commerce du village',
  habitation: 'Habitation',
  reserved: 'Bâtiment du village',
  public_facility: 'Équipement communal',
  square: 'Place publique',
  park: 'Parc municipal',
  garden: 'Jardin',
  forest: 'Espace forestier',
  courtyard: 'Cour intérieure',
};

export const ValbrumePlaceDrawer: React.FC<ValbrumePlaceDrawerProps> = ({
  building,
  zone,
  isMyHome = false,
  myHomeAddress,
  adminAssignSlot,
  onSetAsRouteOrigin,
  onSetAsRouteDestination,
  onClose,
  onNavigateInternal,
}) => {
  if (!building && !zone) return null;

  const isHabitation = building?.category === 'habitation';
  const isPublicHabitationView = Boolean(isHabitation && !isMyHome && !adminAssignSlot);
  const details = building ? building.details : zone?.details;
  const mapNumber = building?.mapNumber;
  const residentialAddresses =
    building?.residentialAddresses && building.residentialAddresses.length > 0
      ? building.residentialAddresses
      : [];
  const address =
    (isMyHome && myHomeAddress?.trim()) ||
    details?.address?.trim() ||
    residentialAddresses[0] ||
    '';
  const residentNumberLabel = formatValbrumeResidentNumber(building?.residentNumber);
  const isAnonymousOccupiedHab = Boolean(
    isPublicHabitationView && (building?.isOccupied || Boolean(residentNumberLabel))
  );
  const safeHabTitle =
    building &&
    (/^habitation\b/i.test((building.name || '').trim()) ||
      /^maison\s*[—–-]\s*\d/i.test((building.name || '').trim()))
      ? building.name
      : address
        ? `Maison — ${address}`
        : 'Habitation';
  const title = isMyHome
    ? 'Ma maison'
    : isPublicHabitationView
      ? safeHabTitle
      : building
        ? building.name
        : zone?.name || '';
  const categoryKey = building ? building.category : zone?.kind || 'landmark';
  const categoryLabel = isMyHome
    ? 'Mon adresse à Valbrume'
    : isAnonymousOccupiedHab
      ? 'Habitation occupée'
      : CATEGORY_LABELS[categoryKey] || 'Lieu de Valbrume';

  const safeIllustration = isSafeImageUrl(details?.illustrationUrl) ? details?.illustrationUrl : '';
  const safeLink = isSafeLinkUrl(details?.linkUrl) ? details?.linkUrl : '';
  const isInternalLink = Boolean(safeLink && safeLink.startsWith('/'));

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!safeLink) return;
    if (isInternalLink) {
      e.preventDefault();
      if (onNavigateInternal) {
        onNavigateInternal(safeLink);
      } else {
        navigateToPath(safeLink);
      }
    }
  };

  return (
    <aside
      aria-label={`Fiche descriptive : ${title}`}
      className="bg-white border border-[#C99A3B]/50 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[82vh] w-full animate-fade-in"
    >
      <CandyCaneRibbonTrim className="h-1.5" />

      {/* Header Band */}
      <div className="px-5 pt-4 pb-3.5 border-b border-[#E5DDD0] bg-[#FAF6EE] flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#B82E3D]">
            {mapNumber ? (
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#21463A] text-[11px] font-extrabold text-[#F3D27A]">
                {mapNumber}
              </span>
            ) : (
              <MapPin className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">{categoryLabel}</span>
          </div>
          <h2
            className="mt-1 text-xl sm:text-2xl font-extrabold text-[#1D3B31] leading-tight"
            style={{ fontFamily: "'Fraunces', Georgia, serif" }}
          >
            {title}
          </h2>
          {address && (
            <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C534A]">
              <MapPin className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
              <span>{address}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-[#5C534A] hover:text-[#1D3B31] hover:bg-[#EEF6F3] transition-colors cursor-pointer shrink-0"
          aria-label="Fermer la fiche"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="p-5 overflow-y-auto space-y-4 text-[#3A3530]">
        {safeIllustration && (
          <figure className="rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#FAF6EE]">
            <img
              src={safeIllustration}
              alt={details?.illustrationCaption || title}
              className="w-full h-44 object-cover block"
            />
            {details?.illustrationCaption && (
              <figcaption className="px-3 py-1.5 text-[11px] text-[#6B6259] border-t border-[#E5DDD0]">
                {details.illustrationCaption}
              </figcaption>
            )}
          </figure>
        )}

        {details?.summary && (
          <p className="text-sm font-semibold text-[#1D3B31] leading-relaxed">
            {details.summary}
          </p>
        )}

        {details?.description && (
          <p className="text-[13.5px] text-[#554E47] leading-relaxed whitespace-pre-line">
            {details.description}
          </p>
        )}

        {isMyHome && (
          <div className="rounded-xl border-2 border-[#C99A3B]/60 bg-gradient-to-br from-[#FDF6F6] to-[#FDF8EE] px-3.5 py-3 text-xs space-y-1 shadow-2xs">
            <div className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-extrabold text-[#B82E3D]">
              <Home className="w-3.5 h-3.5 text-[#B82E3D]" />
              <span>Mon adresse à Valbrume</span>
            </div>
            <p className="font-editorial text-sm font-bold text-[#1D3B31]">
              {myHomeAddress || residentialAddresses[0] || address || title}
            </p>
            {residentNumberLabel && (
              <p className="text-[11px] font-bold text-[#21463A]">
                Ton numéro de résident(e) anonyme : {residentNumberLabel}
              </p>
            )}
            <p className="text-[11px] text-[#5C534A] leading-snug">
              Bienvenue chez toi à Valbrume ! Ton nom reste confidentiel : les autres abonnés voient
              uniquement que cette maison est occupée par un(e) abonné(e) résident(e)
              {residentNumberLabel ? ` (${residentNumberLabel})` : ''}.
            </p>
          </div>
        )}

        {isAnonymousOccupiedHab && (
          <div className="rounded-xl border border-[#C6DAD2] bg-[#F4F9F6] px-3.5 py-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-extrabold text-[#1E5643]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#2E7D5B] shrink-0" />
                <span>Habitation occupée</span>
              </div>
              {residentNumberLabel && (
                <span className="px-2 py-0.5 rounded-md bg-white border border-[#C6DAD2] text-[10.5px] font-extrabold text-[#1D3B31] tabular-nums">
                  {residentNumberLabel}
                </span>
              )}
            </div>
            <p className="font-semibold text-[#1D3B31]">
              Abonné(e) résident(e){residentNumberLabel ? ` ${residentNumberLabel}` : ''}
            </p>
            <p className="text-[11px] text-[#4C6458] leading-snug">
              Cette maison est occupée par un(e) abonné(e) du Mail Club. Par respect de la
              confidentialité, son nom n’est pas affiché.
            </p>
          </div>
        )}

        {adminAssignSlot}

        {residentialAddresses.length > 0 && (
          <div className="rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/60 px-3.5 py-2.5 text-xs space-y-1">
            <div className="text-[10px] uppercase tracking-wider font-bold text-[#21463A]">
              {residentialAddresses.length > 1 ? 'Adresses du bâtiment' : 'Adresse'}
            </div>
            <ul className="space-y-0.5 text-[#1E1B18] font-medium">
              {residentialAddresses.map((addr, idx) => (
                <li key={`${addr}-${idx}`}>{addr}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Structured Info Cards (Business, Character, Hours) */}
        {(() => {
          const canShowCharacter = Boolean(
            details?.characterName && (building?.category !== 'habitation' || adminAssignSlot)
          );
          if (
            !(
              details?.businessName ||
              details?.businessType ||
              canShowCharacter ||
              details?.openingHours ||
              details?.editionNote
            )
          ) {
            return null;
          }
          return (
          <div className="rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/60 divide-y divide-[#E5DDD0] text-xs">
            {(details.businessName || details.businessType) && (
              <div className="px-3.5 py-2.5 flex items-start gap-2.5">
                <Store className="w-4 h-4 text-[#21463A] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#8C641D]">
                    Lieu / Commerce
                  </div>
                  <div className="font-semibold text-[#1D3B31]">
                    {details.businessName || details.businessType}
                  </div>
                  {details.businessName && details.businessType && (
                    <div className="text-[#5C534A]">{details.businessType}</div>
                  )}
                </div>
              </div>
            )}

            {canShowCharacter && details?.characterName && (
              <div className="px-3.5 py-2.5 flex items-start gap-2.5">
                <User className="w-4 h-4 text-[#21463A] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#8C641D]">
                    {isHabitation ? 'Résident(e) (visible admin uniquement)' : 'Personnage associé'}
                  </div>
                  <div className="font-semibold text-[#1D3B31]">{details.characterName}</div>
                  {details.characterRole && (
                    <div className="text-[#5C534A]">{details.characterRole}</div>
                  )}
                </div>
              </div>
            )}

            {details.openingHours && (
              <div className="px-3.5 py-2.5 flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#21463A] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#8C641D]">
                    Vie du village
                  </div>
                  <div className="text-[#453E38]">{details.openingHours}</div>
                </div>
              </div>
            )}

            {details.editionNote && (
              <div className="px-3.5 py-2.5 flex items-start gap-2.5">
                <Compass className="w-4 h-4 text-[#21463A] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#8C641D]">
                    Édition du Club Sticky
                  </div>
                  <div className="text-[#453E38]">{details.editionNote}</div>
                </div>
              </div>
            )}
          </div>
          );
        })()}

        {/* Associated Site Link */}
        {safeLink && (
          <a
            href={safeLink}
            onClick={handleLinkClick}
            target={isInternalLink ? undefined : '_blank'}
            rel={isInternalLink ? undefined : 'noopener noreferrer'}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] border border-[#C99A3B]/50 text-white text-sm font-semibold transition-colors shadow-xs"
          >
            <span>{details?.linkLabel || 'Découvrir sur le site'}</span>
            {isInternalLink ? (
              <ArrowRight className="w-4 h-4" />
            ) : (
              <ExternalLink className="w-4 h-4" />
            )}
          </a>
        )}

        {/* Quick Walking Route Actions */}
        {(onSetAsRouteOrigin || onSetAsRouteDestination) && (
          <div className="pt-1 flex items-center gap-2">
            {onSetAsRouteOrigin && (
              <button
                type="button"
                onClick={onSetAsRouteOrigin}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#C5DDD4] bg-[#EEF6F3] hover:bg-[#DDEEE7] text-xs font-bold text-[#21463A] transition-colors cursor-pointer"
              >
                <Route className="w-3.5 h-3.5" />
                <span>Partir d’ici</span>
              </button>
            )}
            {onSetAsRouteDestination && (
              <button
                type="button"
                onClick={onSetAsRouteDestination}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#EBC7CC] bg-[#FDF2F4] hover:bg-[#FAE4E8] text-xs font-bold text-[#B82E3D] transition-colors cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Aller ici</span>
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
