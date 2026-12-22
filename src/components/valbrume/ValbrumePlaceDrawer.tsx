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
} from 'lucide-react';
import type { ValbrumeBuilding, ValbrumeZone } from '../../types/valbrumeMap';
import { isSafeImageUrl, isSafeLinkUrl } from '../../utils/valbrumeMapGeometry';
import { navigateToPath } from '../../utils/appRouter';

export interface ValbrumePlaceDrawerProps {
  building?: ValbrumeBuilding | null;
  zone?: ValbrumeZone | null;
  onClose: () => void;
  onNavigateInternal?: (path: string) => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  landmark: 'Bâtiment remarquable',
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
  onClose,
  onNavigateInternal,
}) => {
  if (!building && !zone) return null;

  const title = building ? building.name : zone?.name || '';
  const categoryKey = building ? building.category : zone?.kind || 'landmark';
  const categoryLabel = CATEGORY_LABELS[categoryKey] || 'Lieu de Valbrume';
  const details = building ? building.details : zone?.details;
  const mapNumber = building?.mapNumber;
  const address = details?.address?.trim() || '';
  const residentialAddresses =
    building?.residentialAddresses && building.residentialAddresses.length > 0
      ? building.residentialAddresses
      : [];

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
      className="bg-[#FAF6EC] border border-[#D4C5AA] rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[82vh] w-full animate-fade-in"
    >
      {/* Header Band */}
      <div className="px-5 pt-4 pb-3.5 border-b border-[#E3D7C1] bg-[#F4ECDC] flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#7A2334]">
            {mapNumber ? (
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#FFFDF8] border border-[#7A2334] text-[11px] font-extrabold text-[#7A2334]">
                {mapNumber}
              </span>
            ) : (
              <MapPin className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">{categoryLabel}</span>
          </div>
          <h2
            className="mt-1 text-xl sm:text-2xl font-extrabold text-[#2E2620] leading-tight"
            style={{ fontFamily: "'Fraunces', Georgia, serif" }}
          >
            {title}
          </h2>
          {address && (
            <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#665647]">
              <MapPin className="w-3.5 h-3.5 text-[#7A2334] shrink-0" />
              <span>{address}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-[#6A5C4D] hover:text-[#2E2620] hover:bg-[#E7DCC7] transition-colors cursor-pointer shrink-0"
          aria-label="Fermer la fiche"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="p-5 overflow-y-auto space-y-4 text-[#3B312A]">
        {safeIllustration && (
          <figure className="rounded-xl overflow-hidden border border-[#D9CCB4] bg-[#FFFDF8]">
            <img
              src={safeIllustration}
              alt={details?.illustrationCaption || title}
              className="w-full h-44 object-cover block"
            />
            {details?.illustrationCaption && (
              <figcaption className="px-3 py-1.5 text-[11px] text-[#766859] border-t border-[#EAE0CC]">
                {details.illustrationCaption}
              </figcaption>
            )}
          </figure>
        )}

        {details?.summary && (
          <p className="text-sm font-semibold text-[#4B3D32] leading-relaxed">
            {details.summary}
          </p>
        )}

        {details?.description && (
          <p className="text-[13.5px] text-[#5B4F44] leading-relaxed whitespace-pre-line">
            {details.description}
          </p>
        )}

        {residentialAddresses.length > 0 && (
          <div className="rounded-xl border border-[#DFD2BC] bg-[#FFFDF8] px-3.5 py-2.5 text-xs space-y-1">
            <div className="text-[10px] uppercase tracking-wider font-bold text-[#8A7B6A]">
              {residentialAddresses.length > 1 ? 'Adresses du bâtiment' : 'Adresse'}
            </div>
            <ul className="space-y-0.5 text-[#3B312A] font-medium">
              {residentialAddresses.map((addr, idx) => (
                <li key={`${addr}-${idx}`}>{addr}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Structured Info Cards (Business, Character, Hours) */}
        {(details?.businessName ||
          details?.businessType ||
          details?.characterName ||
          details?.openingHours ||
          details?.editionNote) && (
          <div className="rounded-xl border border-[#DFD2BC] bg-[#FFFDF8] divide-y divide-[#EFE6D4] text-xs">
            {(details.businessName || details.businessType) && (
              <div className="px-3.5 py-2.5 flex items-start gap-2.5">
                <Store className="w-4 h-4 text-[#7A2334] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#8A7B6A]">
                    Lieu / Commerce
                  </div>
                  <div className="font-semibold text-[#2E2620]">
                    {details.businessName || details.businessType}
                  </div>
                  {details.businessName && details.businessType && (
                    <div className="text-[#6F6153]">{details.businessType}</div>
                  )}
                </div>
              </div>
            )}

            {details.characterName && (
              <div className="px-3.5 py-2.5 flex items-start gap-2.5">
                <User className="w-4 h-4 text-[#7A2334] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#8A7B6A]">
                    Personnage associé
                  </div>
                  <div className="font-semibold text-[#2E2620]">{details.characterName}</div>
                  {details.characterRole && (
                    <div className="text-[#6F6153]">{details.characterRole}</div>
                  )}
                </div>
              </div>
            )}

            {details.openingHours && (
              <div className="px-3.5 py-2.5 flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#7A2334] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#8A7B6A]">
                    Vie du village
                  </div>
                  <div className="text-[#45392F]">{details.openingHours}</div>
                </div>
              </div>
            )}

            {details.editionNote && (
              <div className="px-3.5 py-2.5 flex items-start gap-2.5">
                <Compass className="w-4 h-4 text-[#7A2334] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#8A7B6A]">
                    Édition du Club Sticky
                  </div>
                  <div className="text-[#45392F]">{details.editionNote}</div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Associated Site Link */}
        {safeLink && (
          <a
            href={safeLink}
            onClick={handleLinkClick}
            target={isInternalLink ? undefined : '_blank'}
            rel={isInternalLink ? undefined : 'noopener noreferrer'}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#7A2334] hover:bg-[#611B29] text-[#FFFDF8] text-sm font-semibold transition-colors shadow-xs"
          >
            <span>{details?.linkLabel || 'Découvrir sur le site'}</span>
            {isInternalLink ? (
              <ArrowRight className="w-4 h-4" />
            ) : (
              <ExternalLink className="w-4 h-4" />
            )}
          </a>
        )}
      </div>
    </aside>
  );
};
