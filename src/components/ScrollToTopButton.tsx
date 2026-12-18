import React, { useState, useEffect } from 'react';
import { ArrowUp } from 'lucide-react';
import { useSiteTheme } from '../utils/siteTheme';

interface ScrollToTopButtonProps {
  className?: string;
}

export const ScrollToTopButton: React.FC<ScrollToTopButtonProps> = ({ className = '' }) => {
  const [isVisible, setIsVisible] = useState(false);
  const siteTheme = useSiteTheme();

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 200) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    // Run once on mount in case already scrolled
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  const themeClasses =
    siteTheme === 'hiver'
      ? 'bg-white/95 text-[#2B5B7A] hover:text-white hover:bg-[#2B5B7A] border-[#98CBE8]'
      : siteTheme === 'classique'
      ? 'bg-white/95 text-[#5D3B82] hover:text-white hover:bg-[#5D3B82] border-[#D8C5ED]'
      : 'bg-white/95 text-[#B82E3D] hover:text-white hover:bg-[#B82E3D] border-[#C99A3B]/70';

  return (
    <button
      onClick={scrollToTop}
      aria-label="Revenir en haut de la page"
      title="Revenir en haut de la page"
      className={`fixed right-4 sm:right-8 bottom-6 z-40 w-11 h-11 sm:w-12 sm:h-12 rounded-full backdrop-blur-md border shadow-md hover:shadow-xl flex items-center justify-center cursor-pointer transition-all duration-300 transform active:scale-90 ${themeClasses} ${className} ${
        isVisible
          ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
          : 'opacity-0 translate-y-4 scale-75 pointer-events-none'
      }`}
    >
      <ArrowUp className="w-5 h-5 stroke-[2.5]" />
    </button>
  );
};
