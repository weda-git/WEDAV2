// Cuántos aportes recibidos hay (los que suman), para mostrarlo en el menú lateral sin volver a pedirlos al servidor.
// Lo actualiza «Lista de regalos» cuando trae los aportes; mientras tanto es null y el menú no muestra el número.
import { useSyncExternalStore } from 'react';

let count: number | null = null;
const listeners = new Set<() => void>();

export function setAportesCount(n: number | null) {
  if (n === count) return;
  count = n;
  for (const l of listeners) l();
}

export function useAportesCount(): number | null {
  return useSyncExternalStore(
    l => { listeners.add(l); return () => listeners.delete(l); },
    () => count,
    () => null,
  );
}
