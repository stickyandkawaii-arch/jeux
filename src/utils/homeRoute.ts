import { resolveAppRoute } from './appRouter';

export function extractHomeRoute(): boolean {
  if (typeof window === 'undefined') return false;
  return resolveAppRoute().subApp === 'home';
}
