// Las cuatro secciones de «Lista de regalos». Viven en la dirección (?tab=…) para que el menú lateral y la miga de pan lleven a cada una.
export type GiftTab = 'lista' | 'catalogo' | 'aportes' | 'cobro';
export const GIFT_TABS: { id: GiftTab; label: string }[] = [
  { id: 'lista', label: 'Mi lista' },
  { id: 'catalogo', label: 'Catálogo' },
  { id: 'aportes', label: 'Aportes' },
  { id: 'cobro', label: 'Moneda y cobro' },
];
export const asGiftTab = (v: unknown): GiftTab | undefined => GIFT_TABS.find(t => t.id === v)?.id;
