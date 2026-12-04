// Aportes recibidos (2026-11-29, referencia de la dueña): cuatro totales arriba, filtros, una línea por aporte y el detalle al tocarla.
// Pocas acciones y sin estados de revisión: ver el comprobante (en un visor, sin salir del panel), agradecer, marcar como agradecido
// y eliminar (con doble confirmación) un aporte falso o duplicado. Eliminar usa el rechazo del servidor: deja de sumar y no se muestra.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, Receipt, Search, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useToast } from './ui';
import { api } from '@/lib/weda/remote';
import { countsAsGift, type Contribution } from '@/lib/weda/logic';
import { formatMoney, type Currency } from '@/lib/weda/money';
import { defaultThanks, fillThanks, formatPhone, waLink } from '@/lib/weda/phone';

const fmtDate = (t: number) => { const d = new Date(t); return `${d.getUTCDate()} ${d.toLocaleDateString('es-AR', { month: 'short', timeZone: 'UTC' }).replace('.', '')} ${d.getUTCFullYear()}`; };
const fmtDateLong = (t: number) => new Date(t).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function WhatsAppIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.6-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.5-.3Z" />
    </svg>
  );
}

type Props = {
  list: Contribution[];
  shown: Currency[];
  coupleNames: string;
  thanked: (r: Contribution) => boolean;
  setThanked: (r: Contribution, on: boolean) => void;
  markThanked: (r: Contribution) => void;
  remind: (r: Contribution) => void;
  setStatus: (id: string, status: Contribution['status']) => void;
  /** Mensaje de WhatsApp que eligió la pareja (vacío = el de Weda) y cómo guardarlo. */
  thanksText?: string | undefined;
  onSaveThanks: (text: string) => void;
  /** Sin aportes todavía: el aviso que va dentro de la tabla (los totales, los filtros y las columnas se ven igual). */
  empty?: React.ReactNode;
};

export function ContributionsBoard({ list: all, shown, coupleNames, thanked, setThanked, markThanked, remind, setStatus, thanksText, onSaveThanks, empty }: Props) {
  const [tplOpen, setTplOpen] = useState(false);
  const [tpl, setTpl] = useState('');
  const toast = useToast();
  const [q, setQ] = useState('');
  const [thankF, setThankF] = useState<'all' | 'todo' | 'done'>('all');
  const [curF, setCurF] = useState<'all' | Currency>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [receiptOf, setReceiptOf] = useState<Contribution | null>(null);
  const [receiptFailed, setReceiptFailed] = useState(false);
  const [del, setDel] = useState<{ r: Contribution; step: 1 | 2 } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const list = useMemo(() => all.filter(countsAsGift), [all]);
  const total = (c: Currency) => list.filter(r => (r.currency ?? 'ARS') === c).reduce((n, r) => n + r.total, 0);
  const doneN = list.filter(thanked).length;
  const giftN = list.reduce((n, r) => n + r.gifts.length, 0);
  const curs: Currency[] = shown.length ? shown : ['ARS'];
  const showCurFilter = curs.length > 1 || list.some(r => (r.currency ?? 'ARS') !== curs[0]);

  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const rows = useMemo(() => list.filter(r => {
    if (curF !== 'all' && (r.currency ?? 'ARS') !== curF) return false;
    if (thankF === 'todo' && thanked(r)) return false;
    if (thankF === 'done' && !thanked(r)) return false;
    if (!q.trim()) return true;
    const hay = norm([r.giver, r.group, r.email, r.message, ...r.gifts.map(g => g.name)].filter(Boolean).join(' '));
    return hay.includes(norm(q.trim()));
  }), [list, curF, thankF, q, thanked]);
  const open = list.find(r => r.id === openId) ?? null;
  const [msgAllId, setMsgAllId] = useState<string | null>(null);
  const msgAll = !!open && msgAllId === open.id;
  const longMsg = (open?.message.length ?? 0) > 180;
  const wa = (r: Contribution) => (r.phone ? waLink(r.phone, fillThanks(thanksText, r.giver, r.gifts.map(g => g.name), coupleNames, r.group)) : null);
  const hasReceipt = (r: Contribution) => !!r.receipt && r.receipt !== 'missing';
  // Comprobantes en memoria (2026-12-02): se bajan antes de tocarlos (los primeros al entrar, el resto al pasar o al abrir el detalle),
  // así el visor los muestra al instante. El servidor no deja guardarlos en la caché del navegador (privados): quedan solo en esta pestaña.
  const [blobs, setBlobs] = useState<Record<string, string>>({});
  const asked = useRef(new Set<string>());
  const preload = useCallback((r: Contribution) => {
    const url = r.receipt; if (!url || url === 'missing' || asked.current.has(url)) return;
    asked.current.add(url);
    void fetch(url, { credentials: 'same-origin' }).then(res => (res.ok ? res.blob() : null)).then(b => { if (b && b.type.startsWith('image/')) setBlobs(x => ({ ...x, [url]: URL.createObjectURL(b) })); }).catch(() => undefined);
  }, []);
  useEffect(() => { list.slice(0, 8).forEach(preload); }, [list, preload]);
  useEffect(() => () => { Object.values(blobs).forEach(u => URL.revokeObjectURL(u)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [imgReady, setImgReady] = useState(false);
  const showReceipt = (r: Contribution) => { preload(r); setReceiptFailed(false); setImgReady(false); setReceiptOf(r); };
  const askDelete = (r: Contribution) => { setOpenId(null); setDel({ r, step: 1 }); };

  const remove = async () => {
    if (!del) return;
    setDeleting(true);
    try {
      await api('PATCH', `/api/contributions/${encodeURIComponent(del.r.id)}`, { status: 'rejected' });
      setStatus(del.r.id, 'rejected');
      toast(`Eliminaste el aporte de ${del.r.giver}.`, 'ok');
      setDel(null);
    } catch {
      toast('No pudimos eliminarlo. Probá de nuevo en un rato.', 'error');
    } finally { setDeleting(false); }
  };

  return (
    <div className="cb">
      {/* Resumen (docs/auditoria-ux-mobile-2026-12-01.md §5): lo recaudado grande, por moneda, y debajo los regalos y lo que falta agradecer. */}
      {/* Resumen (2026-12-02): un bloque por moneda que usa la lista y, con aportes, los regalos recibidos y los agradecidos. */}
      <ul className="cb-sum2" aria-label="Resumen de aportes recibidos">
        {curs.map(c => <li key={c}><span>Recaudado en {c === 'USD' ? 'dólares' : 'pesos'}</span><strong className="cb-mono">{formatMoney(total(c), c)}</strong></li>)}
        <li><span>Regalos recibidos</span><strong className="cb-mono">{giftN}</strong></li>
        <li><span>Agradecidos</span><strong className="cb-mono">{doneN}</strong></li>
      </ul>

      {/* Sin aportes (2026-12-04, pedido de la dueña): igual se ven los totales en cero, la búsqueda, los filtros y la tabla con sus
          columnas, y adentro de la tabla el aviso de que todavía no llegó ningún regalo. */}
      <div className="cb-tools">
        <label className="cb-search">
          <Search size={16} aria-hidden="true" />
          <span className="pn-sr">Buscar</span>
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar por invitado, regalo o mensaje" autoComplete="off" />
        </label>
        <div className="cb-tools-row">
          {showCurFilter && (
            <div className="cb-seg" role="group" aria-label="Moneda">
              {([['all', 'Todas'], ...curs.map(c => [c, c === 'USD' ? 'US$' : '$'] as const)] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={curF === v} className={curF === v ? 'on' : ''} onClick={() => setCurF(v as typeof curF)}>{l}</button>)}
            </div>
          )}
          <div className="cb-seg" role="group" aria-label="Agradecimiento">
            {([['all', 'Todos'], ['todo', 'Por agradecer'], ['done', 'Agradecidos']] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={thankF === v} className={thankF === v ? 'on' : ''} onClick={() => setThankF(v)}>{l}</button>)}
          </div>
          <button type="button" className="cb-tpl-btn" onClick={() => { setTpl(thanksText?.trim() ? thanksText : defaultThanks(coupleNames)); setTplOpen(true); }}><WhatsAppIcon size={16} /><span className="cb-tpl-long">Mensaje de WhatsApp</span><span className="cb-tpl-short" aria-hidden="true">Mensaje</span></button>
        </div>
      </div>

      <div className="cb-table" role="table" aria-label="Aportes recibidos">
        <div className="cb-head" role="row">
          <span role="columnheader">Invitado</span><span role="columnheader">Regalo y mensaje</span><span role="columnheader" className="is-num">Importe</span><span role="columnheader" className="is-act">Agradecimiento</span>
        </div>
        {rows.length === 0 && (list.length === 0 && empty
          ? <div className="cb-none is-empty" role="row"><div role="cell">{empty}</div></div>
          : <p className="cb-none" role="row"><span role="cell">{list.length ? 'No hay aportes con esos filtros.' : 'Todavía no recibiste ningún regalo.'}</span></p>)}
        {rows.map(r => {
          const link = wa(r);
          const done = thanked(r);
          return (
            <div key={r.id} role="row" className="cb-row" onPointerEnter={() => preload(r)} onClick={() => { preload(r); setOpenId(r.id); }}>
              <div role="cell" className="cb-who">
                <button type="button" className="cb-open" onClick={e => { e.stopPropagation(); setOpenId(r.id); }} aria-label={`Ver el detalle del aporte de ${r.giver}`}>
                  <strong>{r.giver}</strong>
                </button>
                {r.group && <small>De parte de {r.group}</small>}
              </div>
              <div role="cell" className="cb-gift">
                <span><strong>{r.gifts[0]?.name ?? 'Regalo'}{r.gifts.length > 1 ? ` y ${r.gifts.length - 1} más` : ''}</strong>{r.at ? <small> · {fmtDate(r.at)}</small> : null}</span>
                {r.message && <em>«{r.message}»</em>}
              </div>
              <div role="cell" className="cb-amount"><strong className="cb-mono">{formatMoney(r.total, r.currency ?? 'ARS')}</strong></div>
              <div role="cell" className="cb-acts" onClick={e => e.stopPropagation()}>
                {hasReceipt(r)
                  ? <button type="button" className="cb-pill" title="Ver comprobante" onPointerEnter={() => preload(r)} onFocus={() => preload(r)} onClick={() => showReceipt(r)}><Eye size={15} aria-hidden="true" /><span className="cb-pill-txt">Comprobante</span><span className="pn-sr"> de {r.giver}</span></button>
                  : <span className="cb-pill is-off" title="Todavía no adjuntó el comprobante"><Receipt size={15} aria-hidden="true" /><span className="cb-pill-txt">Sin comprobante</span></span>}
                {link
                  ? <a className={`cb-pill is-wa${done ? '' : ' is-strong'}`} title="Agradecer por WhatsApp" href={link} target="_blank" rel="noopener noreferrer" onClick={() => markThanked(r)}><WhatsAppIcon size={15} /><span className="cb-pill-txt">WhatsApp</span><span className="pn-sr"> a {r.giver} (se abre WhatsApp)</span></a>
                  : <span className="cb-pill is-off" title="No dejó WhatsApp"><WhatsAppIcon size={15} /><span className="cb-pill-txt">WhatsApp</span></span>}
                <button type="button" className={`cb-pill is-thanks${done ? ' is-on' : ''}`} aria-pressed={done} title={done ? 'Agradecido' : 'Marcar como agradecido'} onClick={() => setThanked(r, !done)}><Check size={15} strokeWidth={2.4} aria-hidden="true" /><span className="cb-pill-txt">{done ? 'Agradecido' : 'Pendiente'}</span><span className="pn-sr">: {r.giver}</span></button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Detalle: una sola tarjeta, sin cajas dentro de cajas. */}
      <Dialog open={!!open} onOpenChange={o => { if (!o) setOpenId(null); }}>
        {open && (
          <DialogContent className="pn-dialog cb-detail" onOpenAutoFocus={e => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}>
            <p className="cb-d-kicker">Detalle del aporte · Transferencia</p>
            <DialogTitle className="cb-d-name">{open.giver}</DialogTitle>
            <DialogDescription className="cb-d-contact">
              {[open.email, open.phone && formatPhone(open.phone)].filter(Boolean).join(' · ') || 'Sin datos de contacto'}
            </DialogDescription>
            {open.message && (
              <section className="cb-box">
                <p className="cb-box-kicker">Mensaje para ustedes</p>
                <blockquote className={`cb-d-msg${longMsg && !msgAll ? ' is-clamped' : ''}`}>«{open.message}»</blockquote>
                {longMsg && <button type="button" className="pn-link cb-link-btn cb-more" onClick={() => setMsgAllId(msgAll ? null : open.id)}>{msgAll ? 'Ver menos' : 'Ver mensaje completo'}</button>}
              </section>
            )}
            <section className="cb-box">
              <div className="cb-box-top">
                <span className="cb-box-title"><Receipt size={17} aria-hidden="true" />Comprobante de transferencia</span>
                {hasReceipt(open)
                  ? <button type="button" className="cb-receipt-btn" onClick={() => showReceipt(open)}><Eye size={15} aria-hidden="true" />Ver comprobante</button>
                  : open.receipt === 'missing'
                    ? <span className="cb-missing">Falta{open.email && <> · <button type="button" className="pn-link cb-link-btn" onClick={() => remind(open)}>Pedirlo</button></>}</span>
                    : null}
              </div>
              <dl className="cb-dl">
                {open.gifts.map((g, i) => <div key={i}><dt>{i === 0 ? (open.gifts.length > 1 ? 'Regalos elegidos' : 'Regalo elegido') : ''}</dt><dd>{g.name}{open.gifts.length > 1 && <span className="cb-mono"> · {formatMoney(g.amount, open.currency ?? 'ARS')}</span>}</dd></div>)}
                {open.group && <div><dt>De parte de</dt><dd>{open.group}</dd></div>}
                <div className="is-total"><dt>Importe</dt><dd className="cb-mono">{formatMoney(open.total, open.currency ?? 'ARS')} ({open.currency ?? 'ARS'})</dd></div>
                {open.at && <div><dt>Fecha</dt><dd>{fmtDateLong(open.at)}</dd></div>}
              </dl>
            </section>
            <div className="cb-d-foot">
              {wa(open) && <a className="pn-btn cb-wa-big" href={wa(open)!} target="_blank" rel="noopener noreferrer" onClick={() => markThanked(open)}><WhatsAppIcon />Agradecer por WhatsApp<span className="pn-sr"> (se abre WhatsApp)</span></a>}
              <label className={`cb-check is-wide${thanked(open) ? ' is-on' : ''}`}>
                <input type="checkbox" checked={thanked(open)} onChange={e => setThanked(open, e.target.checked)} />
                <Check size={15} strokeWidth={2.6} aria-hidden="true" /><span>Agradecido</span>
              </label>
              {open.status && <button type="button" className="cb-bin is-text" onClick={() => askDelete(open)}><Trash2 size={15} aria-hidden="true" />Eliminar</button>}
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Mensaje de WhatsApp: lo arma la pareja una vez y se usa en cada «WhatsApp». */}
      <Dialog open={tplOpen} onOpenChange={setTplOpen}>
        {tplOpen && (
          <DialogContent className="pn-dialog cb-tpl">
            <DialogTitle>Mensaje de WhatsApp</DialogTitle>
            {/* Sin aclaración a la vista (2026-12-04, pedido de la dueña): queda solo para lectores de pantalla. */}
            <DialogDescription className="pn-sr">El mensaje que se usa al agradecer cada aporte por WhatsApp.</DialogDescription>
            <textarea className="cb-tpl-text" value={tpl} onChange={e => setTpl(e.target.value.slice(0, 600))} rows={3} aria-label="Mensaje" />
            <div className="pn-actions is-end cb-tpl-acts">
              <button type="button" className="pn-btn" onClick={() => { onSaveThanks(tpl.trim() === defaultThanks(coupleNames) ? '' : tpl.trim()); setTplOpen(false); toast('Guardamos tu mensaje de WhatsApp.', 'ok'); }}>Guardar</button>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Comprobante en un visor: se cierra con la cruz y seguís en el panel. */}
      <Dialog open={!!receiptOf} onOpenChange={o => { if (!o) setReceiptOf(null); }}>
        {receiptOf && hasReceipt(receiptOf) && (
          <DialogContent className="pn-dialog cb-receipt">
            <DialogTitle>Comprobante</DialogTitle>
            <DialogDescription>{receiptOf.giver} · {formatMoney(receiptOf.total, receiptOf.currency ?? 'ARS')}</DialogDescription>
            {receiptFailed
              ? <p className="cb-receipt-pdf">Este comprobante es un PDF. <a className="pn-link" href={receiptOf.receipt!} target="_blank" rel="noopener noreferrer">Abrirlo<span className="pn-sr"> (se abre en una pestaña nueva)</span></a></p>
              : <div className={`cb-receipt-img${imgReady ? ' is-ready' : ''}`}>{!imgReady && <span className="cb-receipt-wait" aria-hidden="true" />}<img src={blobs[receiptOf.receipt!] ?? receiptOf.receipt!} alt={`Comprobante de ${receiptOf.giver}`} decoding="async" onLoad={() => setImgReady(true)} onError={() => setReceiptFailed(true)} /></div>}
          </DialogContent>
        )}
      </Dialog>

      {/* Eliminar: dos confirmaciones antes de sacarlo de la lista. */}
      <Dialog open={!!del} onOpenChange={o => { if (!o && !deleting) setDel(null); }}>
        {del && (
          <DialogContent className="pn-dialog cb-confirm">
            <span className="cb-confirm-ico" aria-hidden="true"><Trash2 size={20} /></span>
            <DialogTitle>{del.step === 1 ? '¿Eliminar este aporte?' : '¿Seguro que querés eliminarlo?'}</DialogTitle>
            <DialogDescription>
              {del.step === 1
                ? `El aporte de ${del.r.giver} por ${formatMoney(del.r.total, del.r.currency ?? 'ARS')}. Usalo si es un duplicado o algo que no corresponde.`
                : 'Deja de aparecer en tu lista y no suma en tus totales.'}
            </DialogDescription>
            <div className="cb-confirm-acts">
              <button type="button" className="pn-btn is-ghost" disabled={deleting} onClick={() => setDel(null)}>Cancelar</button>
              {del.step === 1
                ? <button type="button" className="pn-btn is-danger cb-danger" onClick={() => setDel({ ...del, step: 2 })}>Sí, eliminar</button>
                : <button type="button" className="pn-btn is-danger cb-danger" disabled={deleting} aria-busy={deleting} onClick={() => void remove()}>{deleting ? 'Eliminando…' : 'Eliminar aporte'}</button>}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
