import { resolveAppRoute } from './appRouter';

export function extractMailClubRoute(): boolean {
  if (typeof window === 'undefined') return false;
  return resolveAppRoute().subApp === 'mailclub';
}
