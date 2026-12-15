import React from 'react';
import { getParisDateParts } from '../../utils/seasonalNotices';

function getDynamicGazetteBannerText(): string {
  const { year, month } = getParisDateParts();
  const monthIndex = month - 1;
  const monthPrefixes = [
    'de Janvier',
    'de Février',
    'de Mars',
    "d'Avril",
    'de Mai',
    'de Juin',
    'de Juillet',
    "d'Août",
    'de Septembre',
    "d'Octobre",
    'de Novembre',
    'de Décembre',
  ];
  const nextMonthIndex = (monthIndex + 1) % 12;
  const monthNum = String(month).padStart(2, '0');
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const lastDayStr = String(lastDay).padStart(2, '0');
  return `Abonne-toi pour la gazette ${monthPrefixes[nextMonthIndex]} jusqu'au ${lastDayStr}-${monthNum}`;
}

export const TopBanner: React.FC = () => {
  return (
    <aside
      id="announcement-banner"
      className="bg-[#F7ECE3] text-[#4A3B32] border-b border-[#ebdcd3] px-4 py-2 text-xs sm:text-sm font-normal tracking-normal text-center relative z-40 font-sans"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-center">
        <a
          href="https://www.patreon.com/cw/Stickyandkawaii62"
          target="_parent"
          className="hover:underline transition-colors block text-center"
        >
          {getDynamicGazetteBannerText()}
        </a>
      </div>
    </aside>
  );
};
