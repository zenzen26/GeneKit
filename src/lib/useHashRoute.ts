import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

const getRoute = () => window.location.hash.slice(1) || '/';

export function useHashRoute(): string[] {
  return useSyncExternalStore(subscribe, getRoute).split('/').filter(Boolean);
}
