import React from 'react';
import { ArrowRight, Mail } from 'lucide-react';
import { navigateToPath } from '../../utils/appRouter';
import { useSiteTheme } from '../../utils/siteTheme';
import { CandyCaneRibbonTrim, HollySprigCorner } from './ChristmasThemeDecor';

export interface MailClubPromoCardProps {
  context: 'games' | 'postoffice';
  isSubscriber?: boolean;
  onOpenMailClub?: () => void;
  className?: string;
}

const COPY_BY_CONTEXT = {
  games: {
    kicker: 'Club Sticky · Le Mail Club',
    title: 'Débloque tous les jeux avec mes courriers',
    subscriberTitle: 'Ton espace Mail Club',
    body: 'Chaque mois, je t’envoie une enveloppe illustrée dans ta boîte aux lettres : lettre cozy, stickers, activités papier et codes exclusifs pour jouer à toutes mes créations et aventures du Salon des Jeux.',
    subscriberBody:
      'Retrouve les deux formules du mois, les éditions à l’unité et mes prochaines surprises envoyées chaque mois dans ta boîte aux lettres.',
  },
  postoffice: {
    kicker: 'Club Sticky · Le Mail Club',
    title: 'Découvre mes courriers du mois',
    subscriberTitle: 'Ton espace Mail Club',
    body: 'Chaque mois, je t’envoie une lettre illustrée ou une enquête dans ta boîte aux lettres avec des stickers, des indices et les codes qui ouvrent les coffres et plis secrets du Bureau de Poste.',
    subscriberBody:
      'Retrouve les deux formules du mois, les éditions à l’unité et mes prochains courriers reliés au Bureau de Poste.',
  },
} as const;

export const MailClubPromoCard: React.FC<MailClubPromoCardProps> = ({
  context,
  isSubscriber = false,
  onOpenMailClub,
  className = '',
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const copy = COPY_BY_CONTEXT[context];

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (onOpenMailClub) {
      onOpenMailClub();
    } else {
      navigateToPath('/mailclub');
    }
  };

  return (
    <section
      aria-label="Découvrir le Mail Club Sticky"
      className={`relative rounded-2xl overflow-hidden shadow-sm ${
        isNoel
          ? 'border-2 border-[#C99A3B]/55 bg-gradient-to-br from-[#FFFDF9] via-[#FDF7EC] to-[#FAF0E4]'
          : siteTheme === 'hiver'
            ? 'border border-[#BFD6E8] bg-gradient-to-br from-[#F6FBFE] via-white to-[#ECF4FA]'
            : 'border border-[#D4E0DC] bg-white/95'
      } ${className}`}
    >
      <CandyCaneRibbonTrim className="h-1.5" />
      <HollySprigCorner className="top-2.5 right-2.5 opacity-85" />

      <div className="px-5 py-5 sm:px-7 sm:py-6 pr-12 sm:pr-14 flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-6">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${
              isNoel
                ? 'bg-[#21463A] text-[#F3D27A] border border-[#C99A3B]/50'
                : 'bg-[#FDF4F5] text-[#B82E3D] border border-[#E7C0C5]'
            }`}
          >
            <Mail className="w-5 h-5" aria-hidden="true" />
          </div>

          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#B82E3D]">
              {copy.kicker}
            </p>
            <h2
              className="text-lg sm:text-xl font-extrabold text-[#1D3B31] leading-snug"
              style={{ fontFamily: "'Fraunces', Georgia, serif" }}
            >
              {isSubscriber ? copy.subscriberTitle : copy.title}
            </h2>
            <p className="text-xs sm:text-[13.5px] text-[#554E47] leading-relaxed">
              {isSubscriber ? copy.subscriberBody : copy.body}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-center">
          <a
            href="/mailclub"
            onClick={handleClick}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] border border-[#C99A3B]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#21463A] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors whitespace-nowrap shrink-0"
          >
            <span>
              {isSubscriber ? 'Accéder au Mail Club' : 'Découvrir le Mail Club & s’abonner'}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0 text-[#F3D27A]" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
};
