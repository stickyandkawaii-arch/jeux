export function extractMailClubRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = (window.location.hash || '').replace(/^#\/?/, '').toLowerCase().trim();
  const search = window.location.search || '';
  const pathname = (window.location.pathname || '').replace(/^\/+|\/+$/g, '').toLowerCase().trim();

  const cleanHash = hash.split('?')[0].split('&')[0];
  if (
    cleanHash === 'mailclub' ||
    cleanHash === 'mail-club' ||
    cleanHash === 'presentation' ||
    cleanHash === 'presentation-formules' ||
    cleanHash === 'presentation-mailclub' ||
    cleanHash.startsWith('mailclub') ||
    cleanHash.startsWith('mail-club') ||
    pathname === 'mailclub' ||
    pathname === 'mail-club'
  ) {
    return true;
  }
  if (search.includes('mailclub') || search.includes('mail-club') || search.includes('presentation-mailclub')) {
    return true;
  }
  return false;
}
