import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { Banknote, Check, ChevronRight, Wallet, Eye, Gift as GiftIcon, ImagePlus, Landmark, LayoutGrid, Pencil, Plus, Search, Sparkles, X } from 'lucide-react';
import { Field, OperationNotice, useToast } from '@/components/panel/ui';
import { PayoutForm } from '@/components/panel/payout-form';
import { centerChild, useScrollFade } from '@/components/panel/scroll-row';
import { setAportesCount } from '@/lib/weda/aportes-count';
import { asGiftTab, GIFT_TABS, type GiftTab } from '@/lib/weda/gift-tabs';
import { ContributionsBoard } from '@/components/panel/contributions-board';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { catalog, categories, setGifts, SETS, type GiftSet } from '@/lib/weda/catalog';
import type { Gift } from '@/lib/demo-wedding';
import { arsFrom, CURRENCY_IN, CURRENCY_LABEL, CURRENCY_SYMBOL, currencyChosen, formatMoney, LIST_MODE_LABEL, listMode, priceIn, shownCurrencies, usdFrom, type Currency, type ListMode } from '@/lib/weda/money';
import { readImage } from '@/lib/weda/images';
import {
  addCatalogGift, addCustomGift, addSet, setListMode, contributionsFromServer, contributionsFromState, countsAsGift, hasCatalogGift, moveGiftTo, parseAmount, removeGift, removeSetGifts, updateGift, type Contribution,
  cleanCbu, MIN_AMOUNT, validateAlias, validateCbu, validateFreeAmount, validateGift,
} from '@/lib/weda/logic';
import { operates } from '@/lib/weda/plans';
import { openPreview } from '@/lib/weda/preview-event';
import { update, useAppState } from '@/lib/weda/store';
import { hasPayout } from '@/lib/weda/publish';
import { api, useRemote } from '@/lib/weda/remote';
import type { Category } from '@/lib/demo-wedding';
import type { ListGift, PayoutAccount } from '@/lib/weda/types';
import '@/gift-card.css';
import '@/panel-regalos.css';

export const Route = createFileRoute('/panel/regalos')({
  validateSearch: (q: Record<string, unknown>): { tab?: GiftTab } => { const t = asGiftTab(q['tab']); return t && t !== 'lista' ? { tab: t } : {}; },
  component: GiftsModule,
});

type Tab = GiftTab;
/* Cuatro secciones (referencia de la dueña, 2026-11-29): Mi lista · Catálogo · Aportes · Moneda y cobro. Viven en la dirección (?tab=…),
   así el menú lateral y la miga de pan llevan a cada una. */
const TABS = GIFT_TABS;

/* Formulario de un regalo (para crear uno propio y para editar cualquiera de la lista): foto, monto, nombre y categoría.
   Los regalos del catálogo (con `catalogId`) mantienen su foto y su monto (pedido de la dueña, 2026-11-23): para otra foto u otro monto, se crea uno propio.
   GIFT-10 v2 (D5): el monto se pide en la moneda de la lista; con «Las dos», al escribir uno se completa el otro a $ 1.500 por dólar,
   redondeado (D6), hasta que la pareja escriba el otro a mano. Con una sola moneda, el de la otra se sugiere al guardar. */
type GiftValues = { name: string; amount: number; amountUsd: number; category: Category; image: string | undefined };
function GiftForm({ initial, submitLabel, onSubmit, onCancel, mode = 'ARS' }: { initial?: ListGift | undefined; submitLabel: string; onSubmit: (v: GiftValues) => void; onCancel?: (() => void) | undefined; mode?: ListMode }) {
  const shown = shownCurrencies(mode);
  const [name, setName] = useState(initial?.name ?? '');
  const [money, setMoney] = useState<Record<Currency, string>>({ ARS: initial ? String(initial.amount) : '', USD: initial ? String(priceIn(initial, 'USD')) : '' });
  // Qué monto escribió primero la pareja (el otro se completa solo); «manual» cuando escribió los dos.
  const [lead, setLead] = useState<Currency | 'manual' | null>(null);
  const [category, setCategory] = useState<Category>(initial?.category ?? 'Proyectos futuros');
  const [image, setImage] = useState<string | undefined>(initial?.image);
  const [errors, setErrors] = useState<{ name?: string | undefined; ARS?: string | undefined; USD?: string | undefined }>({});
  const [imgError, setImgError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const preset = !!initial?.catalogId;
  const type = (c: Currency, v: string) => {
    setErrors(x => ({ ...x, [c]: undefined }));
    const other: Currency = c === 'ARS' ? 'USD' : 'ARS';
    const auto = mode === 'both' && (lead === null || lead === c);
    if (mode === 'both') setLead(auto ? c : 'manual');
    const n = parseAmount(v);
    setMoney(m => ({ ...m, [c]: v, ...(auto ? { [other]: v.trim() && !Number.isNaN(n) && n > 0 ? String(c === 'ARS' ? usdFrom(n) : arsFrom(n)) : '' } : {}) }));
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    for (const c of shown) {
      const r = validateGift({ name, amount: money[c], text: '' }, c);
      if (r.name) found.name = r.name;
      if (r.amount) found[c] = r.amount;
    }
    setErrors(found);
    if (Object.keys(found).length) return;
    const ars = parseAmount(money.ARS), usd = parseAmount(money.USD);
    const amount = mode === 'USD' ? (initial && usd === priceIn(initial, 'USD') ? initial.amount : arsFrom(usd)) : ars;
    const amountUsd = mode === 'ARS' ? (initial && ars === initial.amount ? priceIn(initial, 'USD') : usdFrom(ars)) : usd;
    onSubmit({ name: name.trim(), amount, amountUsd, category, image });
  };
  const pick = async (f: File | undefined) => {
    if (!f) return;
    setImgError('');
    try { setImage((await readImage(f, 900)).src); }
    catch (e) { setImgError(e instanceof Error ? e.message : 'No pudimos cargar la foto.'); }
    finally { if (fileRef.current) fileRef.current.value = ''; }
  };
  return (
    <form onSubmit={submit} noValidate className="pn-form">
      {preset ? (
        <div className="pn-ownphoto is-preset">
          <span className="pn-ownphoto-btn" aria-hidden="true">{image ? <img src={image} alt="" /> : <GiftIcon size={28} strokeWidth={1.3} />}</span>
          <p className="pn-hint">Es un regalo del catálogo: la foto y el monto no se cambian. Si querés otros, creá un regalo propio.</p>
        </div>
      ) : (
      <div className="pn-ownphoto">
        <input ref={fileRef} className="pn-sr" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Elegir una imagen del regalo" onChange={e => void pick(e.target.files?.[0])} />
        <button type="button" className="pn-ownphoto-btn" onClick={() => fileRef.current?.click()} aria-label={image ? 'Cambiar la imagen' : 'Subir una imagen'}>
          {image ? <img src={image} alt="" /> : <span><ImagePlus size={28} strokeWidth={1.3} aria-hidden="true" />Subir una imagen<small>Opcional</small></span>}
        </button>
        {image && <button type="button" className="pn-link is-muted" onClick={() => setImage(undefined)}>Quitar la imagen</button>}
        {imgError && <p className="pn-error" role="alert">{imgError}</p>}
      </div>
      )}
      <div className={shown.length > 1 ? 'cur-amounts' : undefined}>
        {shown.map(c => (
          <Field key={c} label={`Monto ${CURRENCY_IN[c]}`} error={errors[c]}>
            {a => (
              <div className="cur-input">
                <span className="cur-input-sym" aria-hidden="true">{CURRENCY_SYMBOL[c]}</span>
                <input id={a.id} type="text" inputMode="numeric" value={money[c]} readOnly={preset} aria-readonly={preset || undefined} placeholder={c === 'USD' ? '120' : '180000'} onChange={e => type(c, e.target.value)} aria-invalid={a.invalid} aria-describedby={a.describedBy} />
              </div>
            )}
          </Field>
        ))}
      </div>
      <Field label="Nombre del regalo" error={errors.name}>{a => <input id={a.id} type="text" value={name} placeholder="Auriculares para nuestros viajes" onChange={e => { setName(e.target.value); setErrors(x => ({ ...x, name: undefined })); }} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}</Field>
      <Field label="Categoría" optional>{a => <select id={a.id} value={category} onChange={e => setCategory(e.target.value as Category)}>{categories.map(c => <option key={c} value={c}>{c}</option>)}</select>}</Field>
      <div className="pn-actions is-end">
        {onCancel && <button type="button" className="pn-btn is-ghost" onClick={onCancel}>Cancelar</button>}
        <button type="submit" className="pn-btn">{submitLabel}</button>
      </div>
    </form>
  );
}

/** Los círculos de moneda (referencia de la dueña: «AR$» y «US$»). */
function Coins({ mode, small }: { mode: ListMode; small?: boolean }) {
  return <span className={`cur-coins${small ? ' is-small' : ''}${mode === 'both' ? ' is-both' : ''}`} aria-hidden="true">{shownCurrencies(mode).map(c => <span key={c} className={`cur-coin is-${c.toLowerCase()}`}>{CURRENCY_SYMBOL[c]}</span>)}</span>;
}

const CURRENCY_OPTIONS: { id: ListMode; title: string; text: string }[] = [
  { id: 'ARS', title: 'Pesos', text: 'Precios y cuenta en pesos.' },
  { id: 'USD', title: 'Dólares', text: 'Precios y cuenta en dólares.' },
  { id: 'both', title: 'Las dos', text: 'Cada invitado elige la suya.' },
];
/** Elegir la moneda (GIFT-10 v2, D1 y D2): al agregar el primer regalo y desde «Cambiar». Cambiar no borra montos: cada regalo tiene los dos. */
function CurrencyDialog({ mode, first, onPick, onClose }: { mode: ListMode; first: boolean; onPick: (m: ListMode) => void; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="pn-dialog cur-dialog">
        <DialogTitle>{first ? '¿En qué moneda armás tu lista?' : 'Moneda de tu lista'}</DialogTitle>
        <DialogDescription>{first ? 'Así ven los precios tus invitados. Lo podés cambiar cuando quieras.' : 'Cada regalo tiene precio en pesos y en dólares: cambiar no borra nada.'}</DialogDescription>
        <div className="cur-options" role="radiogroup" aria-label="Moneda de tu lista">
          {CURRENCY_OPTIONS.map(o => {
            const on = !first && mode === o.id;
            return (
              <button key={o.id} type="button" role="radio" aria-checked={on} className={`cur-option${on ? ' is-on' : ''}`} onClick={() => onPick(o.id)}>
                <Coins mode={o.id} />
                <span className="cur-option-copy"><strong>{o.title}</strong><small>{o.text}</small></span>
                {on && <Check size={18} strokeWidth={2.2} className="cur-option-check" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        {!first && <p className="cur-current">Moneda actual: <strong>{LIST_MODE_LABEL[mode]}</strong></p>}
      </DialogContent>
    </Dialog>
  );
}
/** La moneda elegida, a la vista en «Mi lista» y en el catálogo («ARS · USD  Cambiar»). Cambiar lleva a «Moneda y cobro». */
function CurrencyPill({ mode, onOpen }: { mode: ListMode; onOpen: () => void }) {
  return (
    <button type="button" className="ml-cur" onClick={onOpen} aria-label={`Moneda de tu lista: ${LIST_MODE_LABEL[mode]}. Cambiar`}>
      <span className="ml-mono">{shownCurrencies(mode).join(' · ')}</span><span className="ml-cur-change">Cambiar</span>
    </button>
  );
}

/* Foto de cada set (de las imágenes que ya usa el catálogo). */
const SET_COVER: Record<string, string> = {
  'luna-de-miel': '/lm-santorini.webp', hogar: '/lista-de-regalos-lampara.jpg', experiencias: '/lm-globo.webp?v=2',
  casamiento: '/regalo-casamiento-anillos.svg', proyectos: '/regalo-casa.jpg', 'primer-hogar': '/lista-de-regalos-olla.jpg', escapada: '/regalo-cena-mar.webp', 'gift-cards': '/gift-card-pack.svg',
};

/* Regalo individual del catálogo en una fila compacta (docs/auditoria-ux-mobile-2026-12-01.md §5): miniatura, nombre, precio y una acción. */
function CatalogRow({ gift, inList, onAdd, onRemove, mode }: { gift: Gift; inList: boolean; onAdd: () => void; onRemove: () => void; mode: ListMode }) {
  return (
    <li className={`cr-row${inList ? ' is-in' : ''}`}>
      <span className="cr-thumb">{gift.image ? <img src={gift.image} alt="" loading="lazy" style={gift.pos ? { objectPosition: gift.pos } : undefined} /> : <GiftIcon size={20} aria-hidden="true" />}</span>
      <span className="cr-text"><strong>{gift.name}</strong><small>{shownCurrencies(mode).map(c => formatMoney(priceIn(gift, c), c)).join(' · ')}</small></span>
      {inList
        ? <button type="button" className="cr-btn is-in" onClick={onRemove} aria-label={`Quitar ${gift.name} de tu lista`}><Check size={16} aria-hidden="true" />En tu lista</button>
        : <button type="button" className="cr-btn" onClick={onAdd} aria-label={`Agregar ${gift.name} a tu lista`}><Plus size={16} aria-hidden="true" />Agregar</button>}
    </li>
  );
}

/** Cara de la tarjeta «Aporte libre» (tipo gift card): el invitado elige cuánto regalar. */
function FreeFace() {
  return (
    <span className="gc-free-face">
      <Banknote size={34} strokeWidth={1.4} aria-hidden="true" />
      <strong>El monto que quieran</strong>
    </span>
  );
}
const freePrice = (min: number | null) => (min ? <>Desde {formatMoney(min)}</> : <>Monto libre</>);

/** Desde cuántos regalos en la lista aparece el aviso del alias: antes es pronto (la pareja recién está eligiendo). */
const ALIAS_NUDGE_FROM = 3;
/** Banner del alias (2026-11-23): aparece cuando la lista ya tiene varios regalos y todavía no hay alias. Sin el alias los invitados no saben a dónde transferir. */
function AliasNudge({ onGo }: { onGo: () => void }) {
  return (
    <section className="rg-alias-banner" aria-labelledby="rg-alias-title">
      <span className="rg-alias-ico" aria-hidden="true"><Landmark size={22} strokeWidth={1.6} /></span>
      <div className="rg-alias-copy">
        <h2 id="rg-alias-title">Cargá tu cuenta</h2>
        <p>Para que tus invitados sepan a dónde transferir.</p>
      </div>
      <button type="button" className="pn-btn rg-alias-cta" onClick={onGo}><span className="rg-alias-cta-long">Cargar mi cuenta</span><span className="rg-alias-cta-short" aria-hidden="true">Cargar</span><ChevronRight size={16} aria-hidden="true" /></button>
    </section>
  );
}


/** Aportes recibidos: con cuenta, los del servidor (con correo y comprobante); sin cuenta, los registrados en este navegador. */
function useContributions(s: ReturnType<typeof useAppState>): { list: Contribution[]; loading: boolean; failed: boolean; setStatus: (id: string, status: Contribution['status']) => void } {
  const { user } = useRemote();
  const [server, setServer] = useState<Contribution[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!user) { setServer(null); return; }
    let alive = true;
    api<{ contributions: unknown }>('GET', '/api/contributions')
      .then(r => { if (alive) { setServer(contributionsFromServer(r.contributions)); setFailed(false); } })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [user]);
  // Después de confirmar, rechazar o volver a revisar: el servidor ya guardó el cambio; se refleja sin volver a pedir la lista.
  const setStatus = useCallback((id: string, status: Contribution['status']) => setServer(l => l && l.map(c => (c.id === id ? { ...c, status } : c))), []);
  if (user) return { list: server ?? [], loading: server === null && !failed, failed, setStatus };
  return { list: contributionsFromState(s), loading: false, failed: false, setStatus };
}

/* Transferencia bancaria: banco, CBU y alias. Cada dato se guarda solo apenas es válido; el error aparece al salir del campo. Los tres son opcionales (el alias alcanza para cobrar); si se cargan, los invitados los ven al transferir. */
function BankFields({ bank, cbu, alias, holder = '', currency = 'ARS' }: PayoutAccount & { currency?: Currency }) {
  const [b, setB] = useState(bank);
  const [h, setH] = useState(holder);
  const [c, setC] = useState(cbu);
  const [al, setAl] = useState(alias);
  const [touched, setTouched] = useState<{ cbu?: boolean; alias?: boolean }>({});
  const cbuErr = c.trim() === '' ? undefined : validateCbu(c);
  const aliasErr = al.trim() === '' ? undefined : validateAlias(al);
  // La cuenta en pesos vive en `gifts`; la de dólares, en `gifts.usd` (GIFT-10 v2, D4).
  const save = (patch: Partial<PayoutAccount>) => update(x => (currency === 'USD'
    ? { ...x, gifts: { ...x.gifts, usd: { alias: '', bank: '', cbu: '', ...x.gifts.usd, ...patch } } }
    : { ...x, gifts: { ...x.gifts, ...patch } }));
  return (
    <div className="pn-form">
      <Field label="Titular de la cuenta" optional>
        {a => <input id={a.id} type="text" value={h} placeholder="Nombre y apellido" autoComplete="off" maxLength={80} onChange={e => { setH(e.target.value); save({ holder: e.target.value.trim() }); }} />}
      </Field>
      <Field label="Banco" optional>
        {a => <input id={a.id} type="text" value={b} placeholder="Nombre del banco" autoComplete="off" onChange={e => { setB(e.target.value); save({ bank: e.target.value.trim() }); }} />}
      </Field>
      <Field label="CBU" optional error={touched.cbu ? cbuErr : undefined}>
        {a => <input id={a.id} type="text" inputMode="numeric" value={c} placeholder="22 números" autoComplete="off" onChange={e => { setC(e.target.value); if (e.target.value.trim() === '' || !validateCbu(e.target.value)) save({ cbu: cleanCbu(e.target.value) }); }} onBlur={() => setTouched(t => ({ ...t, cbu: true }))} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}
      </Field>
      <Field label="Alias" error={touched.alias ? aliasErr : undefined}>
        {a => <input id={a.id} type="text" value={al} placeholder="tomas.martina" autoComplete="off" onChange={e => { setAl(e.target.value); if (e.target.value.trim() === '' || !validateAlias(e.target.value)) save({ alias: e.target.value.trim() }); }} onBlur={() => setTouched(t => ({ ...t, alias: true }))} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}
      </Field>
    </div>
  );
}

/* Aporte libre (GIFT-09, D6). Desde el 2026-11-23 ya no se ofrece en el panel (lo reemplazan las gift cards del catálogo): si una pareja
   ya lo tenía activado, su tarjeta sigue en «Mis regalos» para poder editar el mínimo o quitarlo. El mínimo inválido no se guarda. */
const saveFree = (patch: Partial<{ enabled: boolean; min: number | null }>) => update(x => ({ ...x, gifts: { ...x.gifts, freeAmount: { ...x.gifts.freeAmount, ...patch } } }));
function FreeAmountDialog({ min, onClose }: { min: number | null; onClose: () => void }) {
  const [raw, setRaw] = useState(min ? String(min) : '');
  const err = raw.trim() === '' ? undefined : validateFreeAmount(raw, MIN_AMOUNT) ?? undefined;
  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="pn-dialog">
        <DialogTitle>Aporte libre</DialogTitle>
        <DialogDescription>Tus invitados eligen cuánto regalar. Te llega igual que un regalo, con su comprobante.</DialogDescription>
        <Field label="Monto mínimo" optional error={err} hint="Si lo dejás vacío, el mínimo es $ 1.000.">
          {a => <input id={a.id} type="text" inputMode="numeric" value={raw} placeholder="Por ejemplo, 20.000" autoComplete="off"
            onChange={e => { const v = e.target.value; setRaw(v); if (v.trim() === '') saveFree({ min: null }); else if (!validateFreeAmount(v, MIN_AMOUNT)) saveFree({ min: parseAmount(v) }); }}
            aria-invalid={a.invalid} aria-describedby={a.describedBy} />}
        </Field>
        <div className="pn-actions is-end"><button type="button" className="pn-btn" onClick={onClose}>Listo</button></div>
      </DialogContent>
    </Dialog>
  );
}

/* Ordenar las tarjetas arrastrándolas: con el mouse se agarran y se llevan; con el dedo, se mantienen apretadas un instante y se llevan (así el scroll de la página sigue andando).
   Tocar una tarjeta (sin arrastrar) abre su edición. Con el teclado: Alt + flechas mueven la tarjeta enfocada.
   Fluidez: la tarjeta que se lleva sigue al puntero por transform directo (sin pasar por el render), las demás se deslizan a su nuevo lugar (FLIP) y al soltar la tarjeta se asienta en su hueco.
   El lugar nuevo se decide con la grilla sin transformaciones (offsets), no con lo que se ve en pantalla, para que las animaciones no la confundan. */
const SETTLE_MS = 170;
function SortableGrid({ items, onMove, onOpen, renderCard, tail, listClass = 'rg-grid', itemClass = 'rg-card gc' }: { tail?: ReactNode; items: ListGift[]; onMove: (id: string, to: number) => void; onOpen: (g: ListGift) => void; renderCard: (g: ListGift, i: number) => React.ReactNode; listClass?: string; itemClass?: string }) {
  const listRef = useRef<HTMLUListElement>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [order, setOrder] = useState<string[] | null>(null);
  const justDragged = useRef(false);
  const raf = useRef(0);
  const before = useRef<Map<string, DOMRect>>(new Map());
  const st = useRef<{ id: string; pointerId: number; startX: number; startY: number; grabX: number; grabY: number; x: number; y: number; timer: number | null; active: boolean; touch: boolean; order: string[] } | null>(null);

  const shown = order ? order.map(id => items.find(g => g.id === id)).filter((g): g is ListGift => !!g) : items;
  const cardEl = useCallback((id: string) => listRef.current?.querySelector<HTMLElement>(`[data-id="${id}"]`) ?? null, []);

  // La tarjeta llevada queda exactamente donde está el puntero (menos el punto por el que se la agarró).
  const place = useCallback(() => {
    const cur = st.current, list = listRef.current; if (!cur?.active || !list) return;
    const li = cardEl(cur.id); if (!li) return;
    const box = list.getBoundingClientRect();
    li.style.transform = `translate(${cur.x - box.left - cur.grabX - li.offsetLeft}px, ${cur.y - box.top - cur.grabY - li.offsetTop}px) scale(1.03)`;
  }, [cardEl]);
  // Decide el lugar según la tarjeta (en la grilla, sin transformaciones) sobre la que está el puntero; una zona central evita que salte de ida y vuelta.
  const retarget = () => {
    const cur = st.current, list = listRef.current; if (!cur?.active || !list) return;
    const box = list.getBoundingClientRect(); const px = cur.x - box.left, py = cur.y - box.top;
    const cards = [...list.children] as HTMLElement[];
    const over = cards.find(c => {
      if (c.dataset['id'] === cur.id) return false;
      const mx = c.offsetWidth * 0.2, my = c.offsetHeight * 0.2;
      return px >= c.offsetLeft + mx && px <= c.offsetLeft + c.offsetWidth - mx && py >= c.offsetTop + my && py <= c.offsetTop + c.offsetHeight - my;
    });
    if (!over) return;
    const target = cur.order.indexOf(over.dataset['id'] ?? ''), from = cur.order.indexOf(cur.id);
    if (target < 0 || target === from) return;
    // Posiciones de antes (con lo que ya se ve): sirven para deslizar cada tarjeta desde donde estaba.
    before.current = new Map(cards.map(c => [c.dataset['id'] ?? '', c.getBoundingClientRect()]));
    const next = [...cur.order]; next.splice(from, 1); next.splice(target, 0, cur.id); cur.order = next; setOrder(next);
  };
  // Después de reordenar: las demás tarjetas se deslizan de su lugar anterior al nuevo, y la llevada se vuelve a pegar al puntero.
  useLayoutEffect(() => {
    const list = listRef.current; if (!list || !st.current?.active) return;
    for (const el of [...list.children] as HTMLElement[]) {
      const id = el.dataset['id'] ?? ''; if (id === st.current.id) continue;
      const old = before.current.get(id); if (!old) continue;
      const now = el.getBoundingClientRect(); const dx = old.left - now.left, dy = old.top - now.top;
      if (!dx && !dy) continue;
      el.style.transition = 'none'; el.style.transform = `translate(${dx}px, ${dy}px)`;
      el.getBoundingClientRect();
      el.style.transition = `transform ${SETTLE_MS + 30}ms cubic-bezier(.2, .8, .2, 1)`; el.style.transform = '';
    }
    before.current = new Map();
    place();
  }, [order, place]);

  const clearStyles = () => { for (const el of [...(listRef.current?.children ?? [])] as HTMLElement[]) { el.style.transform = ''; el.style.transition = ''; } };
  const loop = () => {
    const cur = st.current; if (!cur?.active) { raf.current = 0; return; }
    // Cerca del borde de la pantalla, la página acompaña (y la tarjeta sigue pegada al puntero).
    if (cur.y < 90) window.scrollBy(0, -12); else if (cur.y > window.innerHeight - 90) window.scrollBy(0, 12);
    place(); retarget();
    raf.current = window.requestAnimationFrame(loop);
  };

  const finish = (commit: boolean) => {
    const cur = st.current;
    if (cur?.timer) window.clearTimeout(cur.timer);
    window.cancelAnimationFrame(raf.current); raf.current = 0;
    if (!cur?.active) { st.current = null; return; }
    st.current = null;
    // El «click» que sigue al soltar no tiene que abrir la edición.
    justDragged.current = true; window.setTimeout(() => { justDragged.current = false; }, 0);
    if (commit) onMove(cur.id, cur.order.indexOf(cur.id));
    // La tarjeta se asienta en su hueco y recién después se suelta todo.
    const li = cardEl(cur.id);
    if (li) { li.style.transition = `transform ${SETTLE_MS}ms cubic-bezier(.2, .8, .2, 1)`; li.style.transform = 'translate(0, 0) scale(1)'; }
    window.setTimeout(() => { clearStyles(); setDragId(null); setOrder(null); }, SETTLE_MS + 10);
  };

  const begin = (id: string) => {
    const cur = st.current; if (!cur) return;
    cur.active = true; cur.order = items.map(g => g.id);
    setOrder(cur.order); setDragId(id);
    try { cardEl(id)?.setPointerCapture(cur.pointerId); } catch { /* sin captura */ }
    if (typeof navigator !== 'undefined' && cur.touch) navigator.vibrate?.(8);
    window.requestAnimationFrame(() => { place(); raf.current = window.requestAnimationFrame(loop); });
  };

  const onPointerDown = (e: React.PointerEvent<HTMLLIElement>, id: string) => {
    if (st.current) return;
    if ((e.target as HTMLElement).closest('.rg-actions')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect(); const touch = e.pointerType !== 'mouse';
    st.current = { id, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, grabX: e.clientX - r.left, grabY: e.clientY - r.top, x: e.clientX, y: e.clientY, timer: null, active: false, touch, order: items.map(g => g.id) };
    if (touch) st.current.timer = window.setTimeout(() => begin(id), 280);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLLIElement>) => {
    const cur = st.current; if (!cur || cur.pointerId !== e.pointerId) return;
    cur.x = e.clientX; cur.y = e.clientY;
    if (!cur.active) {
      const moved = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      // Con el dedo, moverse antes de tiempo es un scroll: se cancela el arrastre.
      if (cur.touch) { if (moved > 8 && cur.timer) { window.clearTimeout(cur.timer); st.current = null; } return; }
      if (moved > 5) begin(cur.id);
      return;
    }
    place(); retarget();
  };
  // Mientras se arrastra con el dedo no tiene que scrollear la página.
  useEffect(() => {
    const el = listRef.current; if (!el) return;
    const stop = (e: TouchEvent) => { if (st.current?.active) e.preventDefault(); };
    el.addEventListener('touchmove', stop, { passive: false });
    return () => { el.removeEventListener('touchmove', stop); window.cancelAnimationFrame(raf.current); };
  }, []);

  const keyMove = (e: React.KeyboardEvent<HTMLLIElement>, id: string) => {
    if (!e.altKey || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const i = items.findIndex(x => x.id === id);
    onMove(id, i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1));
    // Después de reordenar el foco sigue en la misma tarjeta.
    window.requestAnimationFrame(() => cardEl(id)?.focus());
  };

  return (
    <>
      <p id="pn-sort-help" className="pn-sr">Para cambiar el orden con el teclado, mantené Alt y usá las flechas.</p>
      <ul ref={listRef} className={`${listClass} rg-sortable${dragId ? ' is-dragging' : ''}`} aria-label="Regalos de tu lista (podés ordenarlos arrastrando)">
        {shown.map((g, i) => (
          <li key={g.id} data-id={g.id} className={`${itemClass}${dragId === g.id ? ' is-drag' : ''}`} tabIndex={0}
            aria-roledescription="elemento ordenable" aria-describedby="pn-sort-help"
            onPointerDown={e => onPointerDown(e, g.id)} onPointerMove={onPointerMove} onPointerUp={() => finish(true)} onPointerCancel={() => finish(false)}
            onContextMenu={e => { if (st.current?.touch) e.preventDefault(); }}
            onClick={e => { if (justDragged.current || (e.target as HTMLElement).closest('.rg-actions')) return; onOpen(g); }}
            onKeyDown={e => { keyMove(e, g.id); if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); onOpen(g); } }}>
            {renderCard(g, i)}
          </li>
        ))}
        {tail}
      </ul>
    </>
  );
}

/* Resumen de la selección: panel lateral en desktop y barra inferior en el celular. Siempre a mano mientras se explora el catálogo. */

const MC_OPTIONS: { id: ListMode; title: string }[] = [
  { id: 'ARS', title: 'Pesos' },
  { id: 'USD', title: 'Dólares' },
  { id: 'both', title: 'Ambas' },
];

/* Una cuenta (pesos o dólares) dentro de «Datos bancarios». Con cuenta en Weda se carga y se cambia con PayoutForm (las mismas reglas:
   la primera vez se revisa, después pide la clave y avisa por correo); sin cuenta, se guarda sola en este navegador. */
function AccountBlock({ currency, needed, onSaved }: { currency: Currency; needed: boolean; onSaved?: () => void }) {
  const s = useAppState();
  const remote = useRemote();
  const toast = useToast();
  const server = currency === 'USD' ? (remote.user ? remote.payoutUsd : null) : (remote.user ? remote.payout : null);
  const acc: PayoutAccount = currency === 'USD' ? (s.gifts.usd ?? { alias: '', bank: '', cbu: '' }) : s.gifts;
  const ok = !!(server ? server.alias : acc.alias).trim();
  const pending = currency === 'ARS' && server && remote.pendingPayout;
  // Guardada, se muestran los datos y «Editar» (2026-12-01): el formulario abierto parecía pedir cargarla de nuevo.
  const [editing, setEditing] = useState(false);
  const data = server ?? acc;
  const showSummary = ok && !editing && !pending;
  return (
    <section className="mc-acc" data-currency={currency} aria-label={`Cuenta en ${CURRENCY_LABEL[currency].toLowerCase()}`}>
      <div className="mc-acc-head">
        <h3>{CURRENCY_LABEL[currency]} ({currency})</h3>
        <span className={`mc-chip${ok ? ' is-ok' : needed ? ' is-todo' : ''}`}>{ok ? 'Configurada' : needed ? 'Falta cargarla' : 'Opcional'}</span>
      </div>
      {pending && <p className="pn-note" role="status">Cargaste un alias antes de crear tu cuenta ({remote.pendingPayout?.alias || 'sin alias'}). Guardalo para que tus invitados lo vean.</p>}
      {showSummary ? (
        <div className="mc-sum">
          <dl>
            <div><dt>Alias</dt><dd className="is-mono">{data.alias}</dd></div>
            {data.holder?.trim() && <div><dt>Titular</dt><dd>{data.holder}</dd></div>}
            {data.bank.trim() && <div><dt>Banco</dt><dd>{data.bank}</dd></div>}
            {data.cbu.trim() && <div><dt>CBU / CVU</dt><dd className="is-mono">{data.cbu}</dd></div>}
          </dl>
          <button type="button" className="pn-btn is-ghost is-small mc-edit" onClick={() => setEditing(true)}><Pencil size={15} aria-hidden="true" />Editar</button>
        </div>
      ) : server
        ? <PayoutForm inline key={`${server.alias}|${server.bank}|${server.cbu}|${server.holder ?? ''}`} currency={currency} current={server} initial={currency === 'ARS' ? remote.pendingPayout : null} onCancel={() => setEditing(false)}
            onDone={() => { setEditing(false); toast('Guardamos tu cuenta.'); onSaved?.(); }} />
        : <BankFields key={currency} currency={currency} bank={acc.bank} cbu={acc.cbu} alias={acc.alias} holder={acc.holder ?? ''} />}
    </section>
  );
}

function GiftsModule() {
  const s = useAppState();
  const toast = useToast();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const tab: Tab = search.tab ?? 'lista';
  const setTab = (t: Tab) => { void navigate({ to: '/panel/regalos', search: (t === 'lista' ? {} : { tab: t }) as never, replace: true }); };
  const [q, setQ] = useState('');
  const tabsRef = useScrollFade<HTMLDivElement>();
  // Al cambiar de pestaña (o entrar directo a una), la activa se centra: con 5 pestañas en una pantalla angosta, las de los extremos quedan fuera de vista.
  useEffect(() => { centerChild(tabsRef.current, tabsRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')); }, [tab, tabsRef]);
  const [catView, setCatView] = useState<'packs' | 'singles'>('packs');
  const [cat, setCat] = useState<string>('Todas');
  const [packOpen, setPackOpen] = useState<GiftSet | null>(null);
  const [creating, setCreating] = useState(false);
  // Con cuenta, el destino de cobro solo cambia con la clave (PayoutForm); sin cuenta se carga en este navegador y se confirma al crearla.
  const remote = useRemote();
  const payout = remote.user ? remote.payout : null;
  const [editing, setEditing] = useState<ListGift | null>(null);
  const [freeOpen, setFreeOpen] = useState(false);
  const free = s.gifts.freeAmount;
  const mode = listMode(s.gifts);
  const shown = shownCurrencies(mode);
  // GIFT-10 v2 (D1): la moneda se elige al agregar el primer regalo; `then` es lo que se quería hacer (se hace apenas se elige).
  const [curAsk, setCurAsk] = useState<{ first: boolean; then?: (() => void) | undefined } | null>(null);
  const gate = (then: () => void) => { if (currencyChosen(s.gifts)) then(); else setCurAsk({ first: true, then }); };
  const pickMode = (m: ListMode) => {
    const ask = curAsk; setCurAsk(null);
    update(x => setListMode(x, m));
    if (ask?.then) ask.then(); else if (m !== mode) toast(`Tu lista ahora se muestra en ${LIST_MODE_LABEL[m].toLowerCase()}.`);
  };
  const toggleFree = (on: boolean) => { saveFree({ enabled: on }); toast(on ? 'Agregaste el aporte libre.' : 'Quitaste el aporte libre.', 'ok', { label: 'Deshacer', onClick: () => saveFree({ enabled: !on }) }); };
  // El botón de la barra superior (panel.tsx) pide abrir la vista previa de la lista.

  const contrib = useContributions(s);
  // Recordatorio por correo a quien regaló (con un enlace nuevo para adjuntarlo). El servidor permite uno por día por aporte.
  const remind = async (r: Contribution) => {
    try {
      const res = await api<{ status: string }>('POST', `/api/contributions/${encodeURIComponent(r.id)}/remind`);
      toast(res.status === 'sent' ? `Le pedimos el comprobante a ${r.giver}.` : res.status === 'skipped' ? 'El envío de correos todavía no está configurado: no se mandó.' : 'No pudimos enviar el correo. Probá de nuevo en un rato.', res.status === 'sent' ? 'ok' : 'error');
    } catch (e) {
      const code = e instanceof Error && 'code' in e ? String((e as { code: unknown }).code) : '';
      toast(code === 'reminder_too_soon' ? 'Ya se lo pediste hoy. Podés volver a pedirlo mañana.' : code === 'receipt_already_attached' ? 'Ya adjuntó el comprobante: actualizá la página.' : 'No pudimos enviar el correo. Probá de nuevo en un rato.', 'error');
    }
  };
  const items = s.gifts.items;
  const received = contrib.list;
  // GIFT-15 (D5): «Agradecido» se marca solo al tocar «Agradecer por WhatsApp», o a mano con la casilla (2026-11-29), y se puede destildar.
  // Se guarda en el servidor, para que se vea en cualquier dispositivo.
  const [thankedNow, setThankedNow] = useState<Map<string, boolean>>(() => new Map());
  const thanked = (r: Contribution) => thankedNow.get(r.id) ?? !!r.thankedAt;
  const setThanked = (r: Contribution, on: boolean) => {
    setThankedNow(x => new Map(x).set(r.id, on));
    if (remote.user) void api(on ? 'POST' : 'DELETE', `/api/contributions/${encodeURIComponent(r.id)}/thanked`).catch(() => {
      setThankedNow(x => new Map(x).set(r.id, !on));
      toast('No pudimos guardar el cambio. Probá de nuevo.', 'error');
    });
  };
  const markThanked = (r: Contribution) => { if (!thanked(r)) setThanked(r, true); };
  // Los rechazados se siguen viendo (se pueden volver a revisar) pero no suman.
  const counted = received.filter(countsAsGift);
  useEffect(() => { setAportesCount(contrib.loading ? null : counted.length); }, [contrib.loading, counted.length]);
  // Cuántos aportes recibió cada regalo (por nombre: así lo guarda cada aporte).
  const perGift = new Map<string, number>();
  for (const r of counted) for (const g of r.gifts) perGift.set(g.name, (perGift.get(g.name) ?? 0) + 1);
  const norm = (v: string) => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const filtered = q.trim() ? items.filter(g => norm(`${g.name} ${g.category}`).includes(norm(q.trim()))) : items;
  const accs: Currency[] = currencyChosen(s.gifts) ? shown : ['ARS'];
  // Lleva a la cuenta de esa moneda y deja el cursor en el alias (lo único obligatorio). Sin recuadros de color (2026-12-01).
  const goToAccount = (c: Currency) => {
    toast(`Cargá tu cuenta en ${CURRENCY_LABEL[c].toLowerCase()}.`);
    window.setTimeout(() => {
      const box = document.querySelector<HTMLElement>(`.mc-acc[data-currency="${c}"]`);
      if (!box) return;
      box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      (box.querySelector<HTMLInputElement>('input.is-mono') ?? box.querySelector<HTMLInputElement>('input'))?.focus({ preventScroll: true });
    }, 150);
  };
  // Al guardar una cuenta, si falta la otra moneda, sigue a esa.
  const afterSave = (c: Currency) => { const next = shownCurrencies(mode).find(x => x !== c && !hasAccount(x)); if (next) goToAccount(next); };
  const hasAccount = (c: Currency) => !!(c === 'USD' ? (remote.user ? remote.payoutUsd?.alias : s.gifts.usd?.alias) : (remote.user ? remote.payout?.alias : s.gifts.alias))?.trim();
  // Al elegir la moneda, si falta la cuenta de alguna, se va directo a cargarla (2026-12-01): es obligatoria para publicar y abajo no se veía.
  const chooseMode = (m: ListMode) => {
    const was = currencyChosen(s.gifts) ? mode : null;
    update(x => setListMode(x, m));
    const missing = shownCurrencies(m).find(c => !hasAccount(c));
    if (missing) goToAccount(missing);
    else if (was !== m) toast(`Tu lista ahora se muestra en ${LIST_MODE_LABEL[m].toLowerCase()}.`);
  };

  // Cada cambio guarda la lista anterior para poder deshacer desde el aviso.
  const withUndo = (message: string, change: () => void) => {
    const before = s.gifts.items;
    change();
    toast(message, 'ok', { label: 'Deshacer', onClick: () => update(x => ({ ...x, gifts: { ...x.gifts, items: before } })) });
  };
  const doAddSet = (set: GiftSet) => {
    const r = addSet(s, set);
    if (r.added === 0) { toast('Esos regalos ya estaban en tu lista.'); return; }
    const before = s.gifts.items;
    update(x => addSet(x, set).state);
    toast(`Agregaste ${r.added} ${r.added === 1 ? 'regalo' : 'regalos'}${r.skipped ? ` (${r.skipped} ya estaban)` : ''}.`, 'ok', { label: 'Deshacer', onClick: () => update(x => ({ ...x, gifts: { ...x.gifts, items: before } })) });
  };
  const rm = (g: ListGift) => withUndo(`Quitaste «${g.name}».`, () => update(x => removeGift(x, g.id)));
  const addOne = (id: string, from?: string) => { const r = addCatalogGift(s, id, from); if (r.added) { update(x => addCatalogGift(x, id, from).state); toast('Agregado a tu lista.'); } };
  const rmCatalog = (catalogId: string) => { const g = items.find(x => x.catalogId === catalogId); if (g) rm(g); };


  const alias = s.gifts.alias.trim();
  const paid = hasPayout(s);

  return (
    <div className="pn-page rg-cajas">
      <header className="rg-top">
        <h1 className="rg-title">Lista de regalos</h1>
      </header>

      <div className="pn-tabs rg-tabs pn-fade" role="tablist" aria-label="Lista de regalos" ref={tabsRef}>
        {TABS.map((t, i) => {
          const n = t.id === 'lista' ? items.length : t.id === 'aportes' ? counted.length : 0;
          return (
            <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-label={`${t.label}${n > 0 ? ` (${n})` : ''}${t.id === 'cobro' && !paid ? ' (pendiente)' : ''}`} aria-selected={tab === t.id} aria-controls="pn-tabpanel" tabIndex={tab === t.id ? 0 : -1} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}
              onKeyDown={e => { if (e.key === 'ArrowRight') { e.preventDefault(); setTab(TABS[(i + 1) % TABS.length]!.id); } if (e.key === 'ArrowLeft') { e.preventDefault(); setTab(TABS[(i + TABS.length - 1) % TABS.length]!.id); } }}>
              <span>{t.id === 'cobro' ? <><span className="rg-tab-long">{t.label}</span><span className="rg-tab-short" aria-hidden="true">Cobro</span></> : t.label}{n > 0 ? <span className="rg-tab-n"> ({n})</span> : null}</span>
              {t.id === 'cobro' && !paid && <><span className="pn-dot-todo" aria-hidden="true" /><span className="pn-sr">(pendiente)</span></>}
            </button>
          );
        })}
      </div>

      <div id="pn-tabpanel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="pn-tabpanel">
        {tab === 'lista' && (
          <>
          {items.length === 0 ? (
            <div className="pn-empty is-centered rg-empty-warm">
              <span className="rg-empty-art" aria-hidden="true"><GiftIcon size={44} strokeWidth={1.2} /></span>
              <h2>Todavía no hay regalos en tu lista</h2>
              <p>Elegí del catálogo o creá tus propios regalos.</p>
              <div className="pn-actions is-center"><button type="button" className="pn-btn" onClick={() => setTab('catalogo')}><LayoutGrid size={16} aria-hidden="true" />Explorar catálogo</button><button type="button" className="pn-btn is-ghost" onClick={() => gate(() => setCreating(true))}><Plus size={16} aria-hidden="true" />Crear regalo</button></div>
            </div>
          ) : (
            <>
              <div className="ml-tools">
                <label className="ml-search">
                  <Search size={17} aria-hidden="true" />
                  <span className="pn-sr">Buscar en mi lista</span>
                  <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar en mi lista" autoComplete="off" />
                </label>
                <div className="ml-tools-right">
                  <CurrencyPill mode={mode} onOpen={() => setTab('cobro')} />
                  <button type="button" className="pn-btn rg-create ml-create" onClick={() => gate(() => setCreating(true))}><Plus size={16} aria-hidden="true" /><span className="ml-create-txt">Crear regalo</span></button>
                  <button type="button" className="ml-ideas" onClick={() => setTab('catalogo')}><Sparkles size={16} aria-hidden="true" /><span className="ml-ideas-long">Ver por categorías e ideas</span><span className="ml-ideas-short">Ideas del catálogo</span></button>
                </div>
              </div>
              {items.length >= ALIAS_NUDGE_FROM && !paid && <AliasNudge onGo={() => setTab('cobro')} />}
              {filtered.length === 0 && <p className="ml-none">No hay regalos que coincidan con «{q.trim()}».</p>}
              <SortableGrid listClass="ml-grid" itemClass="ml-card" items={filtered}
                onMove={(id, to) => { const target = filtered[to]?.id; const full = target ? items.findIndex(g => g.id === target) : to; update(x => moveGiftTo(x, id, full)); }}
                onOpen={g => { if (!g.catalogId) setEditing(g); }} renderCard={g => {
                  const n = perGift.get(g.name) ?? 0;
                  return (
                    <>
                      <div className="ml-photo">
                        {g.image ? <img src={g.image} alt="" loading="lazy" draggable={false} style={g.pos ? { objectPosition: g.pos } : undefined} /> : <GiftIcon size={34} strokeWidth={1.3} aria-hidden="true" />}
                        <div className="rg-actions ml-btns">
                          {/* Solo los regalos propios se editan; los del catálogo se quitan nada más (pedido de la dueña, 2026-12-03). */}
                          {!g.catalogId && <button type="button" onClick={() => setEditing(g)} aria-label={`Editar ${g.name}`}><Pencil size={15} aria-hidden="true" /></button>}
                          <button type="button" onClick={() => rm(g)} aria-label={`Quitar ${g.name}`}><X size={15} aria-hidden="true" /></button>
                        </div>
                        <span className="ml-price">{shown.map((c, k) => <span key={c}>{k > 0 && <i aria-hidden="true"> · </i>}{formatMoney(priceIn(g, c), c)}</span>)}</span>
                      </div>
                      <div className="ml-body">
                        <h3 className="ml-name">{g.name}</h3>
                        <p className="ml-meta">{g.category}{n > 0 ? ` · ${n} ${n === 1 ? 'aporte' : 'aportes'}` : ''}</p>
                      </div>
                    </>
                  );
                }} tail={free.enabled && !q.trim() && (
                <li className="ml-card is-free" tabIndex={0} onClick={e => { if (!(e.target as HTMLElement).closest('.rg-actions')) setFreeOpen(true); }}
                  onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); setFreeOpen(true); } }}>
                  <div className="ml-photo">
                    <FreeFace />
                    <div className="rg-actions ml-btns">
                      <button type="button" onClick={() => setFreeOpen(true)} aria-label="Editar el aporte libre"><Pencil size={15} aria-hidden="true" /></button>
                      <button type="button" onClick={() => toggleFree(false)} aria-label="Quitar el aporte libre"><X size={15} aria-hidden="true" /></button>
                    </div>
                    <span className="ml-price">{freePrice(free.min)}</span>
                  </div>
                  <div className="ml-body"><h3 className="ml-name">Aporte libre</h3><p className="ml-meta">El monto que quieran</p></div>
                </li>
              )} />
            </>
          )}
          </>
        )}

        {tab === 'catalogo' && (
          <div className="rg-catalog">
            {items.length > 0 && !paid && <AliasNudge onGo={() => setTab('cobro')} />}
            <div className="rg-section-head">
              <div><h2 className="pn-sr">Catálogo</h2></div>
              <div className="rg-head-actions">
              <div className="pn-switch is-small" role="group" aria-label="Qué querés ver">
                <button type="button" className={catView === 'packs' ? 'on' : ''} aria-pressed={catView === 'packs'} onClick={() => setCatView('packs')}>Packs armados ({SETS.length})</button>
                <button type="button" className={catView === 'singles' ? 'on' : ''} aria-pressed={catView === 'singles'} onClick={() => setCatView('singles')}>Regalos individuales</button>
              </div>
              <div className="rg-cat-right">
                <button type="button" className="pn-btn rg-create" onClick={() => gate(() => setCreating(true))}><Plus size={16} aria-hidden="true" />Crear regalo</button>
              </div>
              </div>
            </div>

            {catView === 'packs' ? (
              <ul className="rg-packs" aria-label="Packs de regalos">
                {SETS.map(set => {
                  const gs = setGifts(set);
                  const inList = gs.filter(g => hasCatalogGift(s, g.id)).length;
                  const all = inList === gs.length;
                  const cover = SET_COVER[set.id];
                  const toggle = () => (all ? withUndo(`Quitaste los regalos de «${set.name}».`, () => update(x => removeSetGifts(x, set.giftIds))) : gate(() => doAddSet(set)));
                  return (
                    <li key={set.id} className={`rg-pack ab-card is-clickable${all ? ' is-on' : ''}`} onClick={e => { if (!(e.target as HTMLElement).closest('button')) setPackOpen(set); }}>
                      {/* Tarjeta tipo Airbnb (2026-12-01): la foto manda; agregar sobre la foto; nombre y una línea debajo. */}
                      <div className="ab-photo" style={cover ? { backgroundImage: `url(${cover})` } : undefined}>
                        {all && <span className="ab-chip"><Check size={13} strokeWidth={2.5} aria-hidden="true" />En tu lista</span>}
                        <button type="button" className={`ab-add${all ? ' is-on' : ''}`} onClick={toggle} aria-label={all ? `Quitar el pack ${set.name}` : `Agregar el pack ${set.name}`}>{all ? <Check size={18} strokeWidth={2.4} aria-hidden="true" /> : <Plus size={18} strokeWidth={2.4} aria-hidden="true" />}</button>
                      </div>
                      <div className="ab-body">
                        <h3 className="ab-title">{set.name}</h3>
                        <p className="ab-text">{set.description}</p>
                        <button type="button" className="ab-more" onClick={() => setPackOpen(set)} aria-label={`Ver qué incluye el pack ${set.name}`}>Ver qué incluye<ChevronRight size={15} aria-hidden="true" /></button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="cr">
                <div className="cr-chips" role="group" aria-label="Categoría">
                  {(['Todas', ...categories] as const).map(c => <button key={c} type="button" aria-pressed={cat === c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>)}
                </div>
                <ul className="cr-list" aria-label="Regalos del catálogo">
                  {catalog.filter(g => cat === 'Todas' || g.category === cat).map(g => <CatalogRow key={g.id} gift={g} mode={mode} inList={hasCatalogGift(s, g.id)} onAdd={() => gate(() => addOne(g.id))} onRemove={() => rmCatalog(g.id)} />)}
                </ul>
              </div>
            )}
          </div>
        )}

        {tab === 'aportes' && (
          <>
            <div className="rg-section-head">
              <div><h2 className="pn-sr">Aportes recibidos</h2></div>
            </div>
            {contrib.failed && <p className="pn-banner" role="alert">No pudimos traer tus aportes. Revisá tu conexión y volvé a abrir esta pestaña.</p>}
            {contrib.loading ? <p className="pn-muted" role="status">Cargando tus aportes…</p> : received.length === 0 ? (
              <ContributionsBoard list={[]} shown={shown} coupleNames={`${s.couple.first} y ${s.couple.second}`} thanked={thanked} setThanked={setThanked} markThanked={markThanked} remind={r => void remind(r)} setStatus={contrib.setStatus}
                thanksText={s.gifts.thanksText} onSaveThanks={text => update(x => ({ ...x, gifts: { ...x.gifts, thanksText: text || undefined } }))}
                empty={<div className="pn-empty is-centered cb-empty"><span className="pn-empty-ico" aria-hidden="true"><GiftIcon size={22} strokeWidth={1.6} /></span><h2>Todavía no recibiste ningún regalo</h2><p>Cuando un invitado te regale algo, lo vas a ver acá con su importe y su mensaje.</p><div className="pn-actions is-center"><button type="button" className="pn-btn is-ghost" onClick={() => openPreview('gifts')}><Eye size={16} aria-hidden="true" />Ver la lista como invitado</button></div></div>} />
            ) : (
              <>
                {/* Ver es libre; confirmar, rechazar y pedir comprobante exigen el plan publicado y vigente (BR-62). El servidor también lo exige. */}
                {!operates(remote.access, 'contributions') && <OperationNotice id="rg-op" op="contributions" />}
                <fieldset className="pn-readonly" disabled={!operates(remote.access, 'contributions')} aria-describedby={operates(remote.access, 'contributions') ? undefined : 'rg-op'}>
                <legend className="pn-sr">Aportes recibidos</legend>
                <ContributionsBoard list={received} shown={shown} coupleNames={`${s.couple.first} y ${s.couple.second}`} thanked={thanked} setThanked={setThanked} markThanked={markThanked} remind={r => void remind(r)} setStatus={contrib.setStatus}
                  thanksText={s.gifts.thanksText} onSaveThanks={text => update(x => ({ ...x, gifts: { ...x.gifts, thanksText: text || undefined } }))} />
                </fieldset>
              </>
            )}
          </>
        )}

        {tab === 'cobro' && (
          <div className="mc">
            <section className="mc-card" aria-labelledby="mc-cur-t">
              <span className="mc-ico" aria-hidden="true"><Wallet size={22} strokeWidth={1.5} /></span>
              <p className="mc-kicker">Configuración de moneda</p>
              <h2 id="mc-cur-t" className="mc-title">¿En qué moneda querés recibir regalos?</h2>
              <div className="mc-options" role="radiogroup" aria-label="Moneda de tu lista">
                {MC_OPTIONS.map(o => {
                  const on = currencyChosen(s.gifts) && mode === o.id;
                  return (
                    <button key={o.id} type="button" role="radio" aria-checked={on} className={`mc-option${on ? ' is-on' : ''}`} onClick={() => chooseMode(o.id)}>
                      <span className="mc-option-copy"><strong>{o.title}</strong></span>
                      <span className="mc-radio" aria-hidden="true">{on && <Check size={13} strokeWidth={3} />}</span>
                    </button>
                  );
                })}
              </div>
            </section>
            <section className="mc-card mc-bank" aria-labelledby="mc-bank-t">
              <h2 id="mc-bank-t" className="mc-bank-title"><Landmark size={18} strokeWidth={1.6} aria-hidden="true" />Datos bancarios para transferencias</h2>
              {/* La moneda elegida a la izquierda decide qué cuentas se ven: pesos, dólares o las dos, una debajo de la otra. */}
              {accs.map(c => <AccountBlock key={c} currency={c} needed onSaved={() => afterSave(c)} />)}
            </section>
          </div>
        )}
      </div>

      {creating && (
        <Dialog open onOpenChange={o => { if (!o) setCreating(false); }}>
          <DialogContent className="pn-dialog">
            <DialogTitle>Crear un regalo propio</DialogTitle>
            <DialogDescription className="pn-sr">Foto, monto y nombre del regalo.</DialogDescription>
            <GiftForm mode={mode} submitLabel="Agregar a mi lista" onCancel={() => setCreating(false)} onSubmit={v => { update(x => addCustomGift(x, v)); setCreating(false); setTab('lista'); toast('Regalo agregado a tu lista.'); }} />
          </DialogContent>
        </Dialog>
      )}

      {editing && (
        <Dialog open onOpenChange={o => { if (!o) setEditing(null); }}>
          <DialogContent className="pn-dialog">
            <DialogTitle>Editar regalo</DialogTitle>
            <DialogDescription className="pn-sr">Foto, monto y nombre del regalo.</DialogDescription>
            <div className="pn-form">
              <GiftForm mode={mode} initial={editing} submitLabel="Guardar" onCancel={() => setEditing(null)} onSubmit={v => { update(x => updateGift(x, editing.id, { name: v.name, amount: v.amount, amountUsd: v.amountUsd, category: v.category, image: v.image })); setEditing(null); toast('Regalo actualizado.'); }} />
            </div>
          </DialogContent>
        </Dialog>
      )}

      {curAsk && <CurrencyDialog mode={mode} first={curAsk.first} onPick={pickMode} onClose={() => setCurAsk(null)} />}

      {freeOpen && <FreeAmountDialog min={free.min} onClose={() => setFreeOpen(false)} />}

      {packOpen && (() => {
        const set = packOpen;
        const gs = setGifts(set);
        const all = gs.every(g => hasCatalogGift(s, g.id));
        const toggle = () => { setPackOpen(null); if (all) withUndo(`Quitaste los regalos de «${set.name}».`, () => update(x => removeSetGifts(x, set.giftIds))); else gate(() => doAddSet(set)); };
        return (
          <Dialog open onOpenChange={o => { if (!o) setPackOpen(null); }}>
            <DialogContent className="pn-dialog is-pack">
              <DialogTitle>{set.name}</DialogTitle>
              <DialogDescription>{set.description}</DialogDescription>
              <p className="rg-label">{gs.length} regalos incluidos</p>
              <ul className="ab-minis" aria-label={`Regalos del pack ${set.name}`}>
                {gs.map(g => (
                  <li key={g.id} className="ab-mini">
                    <span className="ab-mini-photo">
                      {g.image ? <img src={g.image} alt="" loading="lazy" style={g.pos ? { objectPosition: g.pos } : undefined} /> : <GiftIcon size={24} strokeWidth={1.3} aria-hidden="true" />}
                      <span className="ab-price">{shownCurrencies(mode).map(c => <span key={c}>{formatMoney(priceIn(g, c), c)}</span>)}</span>
                    </span>
                    <span className="ab-mini-name">{g.name}</span>
                  </li>
                ))}
              </ul>
              <div className="pn-actions is-end">
                <button type="button" className="pn-btn is-ghost" onClick={() => setPackOpen(null)}>Cerrar</button>
                <button type="button" className={`pn-btn${all ? ' is-ghost' : ''}`} onClick={toggle}>{all ? 'Quitar pack' : <><Plus size={15} aria-hidden="true" />Agregar pack</>}</button>
              </div>
            </DialogContent>
          </Dialog>
        );
      })()}
    </div>
  );
}
