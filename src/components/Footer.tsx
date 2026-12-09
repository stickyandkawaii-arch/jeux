import React from 'react';

interface FooterProps {
  onAdminClick?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onAdminClick }) => {
  const links = [
    { label: 'Me contacter', href: 'https://stickyandkawaii.eu/contact' },
    { label: 'Conditions', href: 'https://stickyandkawaii.eu/page/conditions-generales' },
    { label: 'Politique de confidentialité', href: 'https://stickyandkawaii.eu/page/politique-en-matiere-de-protection-de-la-vie-privee' },
    { label: 'Politique de cookies', href: 'https://stickyandkawaii.eu/politique-cookies' },
    { label: "S'inscrire à la newsletter", href: 'https://stickyandkawaii.eu/page/sinscrire-a-la-newsletter' },
  ];

  return (
    <footer className="w-full bg-[#EFE8F6] text-[#2D2538] border-t border-[#E2D6EE] py-8 px-4 sm:px-8 mt-auto select-none">
      <div className="max-w-6xl mx-auto flex flex-col items-center justify-center gap-5">
        
        {/* HORIZONTAL LINKS AS IN SCREENSHOT */}
        <nav className="flex items-center justify-center flex-wrap gap-x-8 sm:gap-x-12 gap-y-3 text-sm text-center">
          <a
            href="#contact"
            onClick={(e) => {
              e.preventDefault();
              if ((window as any).__onOpenContact) {
                (window as any).__onOpenContact();
              } else {
                window.location.hash = '#contact';
              }
            }}
            className="text-[#2D2538] hover:text-[#5B2E91] hover:underline transition-colors leading-snug font-normal cursor-pointer"
          >
            Me contacter
          </a>
          {links.slice(1).map((link) => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#2D2538] hover:text-[#5B2E91] hover:underline transition-colors leading-snug font-normal"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* COPYRIGHT & DISCREET ADMIN / COOKIE PREFERENCES ACCESS */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2 text-xs text-stone-500 font-medium">
          <span>© Sticky and kawaii 2026</span>
          <span className="hidden sm:inline text-stone-400">•</span>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined' && (window as any).__onOpenCookiePreferences) {
                (window as any).__onOpenCookiePreferences();
              }
            }}
            className="text-[11px] text-stone-500 hover:text-purple-700 hover:underline cursor-pointer"
          >
            Préférences cookies
          </button>
          {onAdminClick && (
            <>
              <span className="hidden sm:inline text-stone-400">•</span>
              <button
                onClick={onAdminClick}
                className="text-[11px] text-stone-500 hover:text-purple-700 hover:underline cursor-pointer"
              >
                Accès Studio Admin
              </button>
            </>
          )}
        </div>

      </div>
    </footer>
  );
};
