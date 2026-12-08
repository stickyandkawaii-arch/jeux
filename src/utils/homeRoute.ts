export function extractHomeRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = (window.location.hash || '').replace(/^#\/?/, '').toLowerCase().trim();
  const search = window.location.search || '';
  const pathname = (window.location.pathname || '').replace(/^\/+|\/+$/g, '').toLowerCase().trim();

  const cleanHash = hash.split('?')[0].split('&')[0];
  if (
    cleanHash === 'accueil' ||
    cleanHash === 'home' ||
    cleanHash === 'boutique-accueil' ||
    cleanHash.startsWith('accueil/') ||
    cleanHash.startsWith('home/') ||
    pathname === 'accueil' ||
    pathname === 'home' ||
    pathname === 'boutique-accueil'
  ) {
    return true;
  }

  if (search) {
    const s = new URLSearchParams(search);
    if (s.has('accueil') || s.has('home')) {
      return true;
    }
  }
  return false;
}
