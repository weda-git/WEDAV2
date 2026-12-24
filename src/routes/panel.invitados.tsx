import { memo, useCallback, useRef, useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { CheckCircle2, Clock, Download, LayoutGrid, Pencil, Plus, Search, Trash2, Upload, UtensilsCrossed, Users, XCircle } from 'lucide-react';
import { GroupsView } from '@/components/panel/groups-view';
import { Field, OperationNotice, useToast } from '@/components/panel/ui';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { menus } from '@/lib/demo-wedding';
import { downloadXlsx, parseCsv, readXlsx } from '@/lib/weda/xlsx';
import { exportRows, parseGuestRows, templateRows, type ImportResult } from '@/lib/weda/guests-io';
import { addGuest, addGuests, guestName, guestStats, menuName, norm, removeGuest, STATUS_LABEL, updateGuest, validateGuest } from '@/lib/weda/logic';
import { operates, publishes } from '@/lib/weda/plans';
import { useRemote } from '@/lib/weda/remote';
import { update, useAppState } from '@/lib/weda/store';
import type { Group, Guest, GuestStatus } from '@/lib/weda/types';
import '@/panel-cajas.css';

/* Sin Celebración publicada y vigente la sección se ve pero no se opera (BR-62): estas filas muestran cómo se ve la lista con datos. */

export const Route = createFileRoute('/panel/invitados')({
  validateSearch: (s: Record<string, unknown>): { vista?: 'mesas' } => (s['vista'] === 'mesas' ? { vista: 'mesas' } : {}),
  component: GuestsModule,
});

/* Formulario de una persona: sirve para agregarla a mano y para editarla. El grupo es opcional. */
export function GuestForm({ initial, groups, submitLabel, onSubmit, onCancel, onDelete }: { initial?: Guest | undefined; groups: Group[]; submitLabel: string; onSubmit: (v: { first: string; last: string; status: GuestStatus; menu: string; groupId: string | null }) => void; onCancel: () => void; onDelete?: () => void }) {
  const [first, setFirst] = useState(initial?.first ?? '');
  const [last, setLast] = useState(initial?.last ?? '');
  const [status, setStatus] = useState<GuestStatus>(initial?.status ?? 'pending');
  const [menu, setMenu] = useState(initial?.menu ?? '');
  const [groupId, setGroupId] = useState(initial?.groupId ?? '');
  const [errors, setErrors] = useState<ReturnType<typeof validateGuest>>({});
  // Un solo envío por formulario: un doble toque en «Agregar» agregaba dos veces al mismo invitado (auditoría 2026-12-18, F-05).
  // Es una referencia y no un estado para que el segundo toque, que llega antes de volver a dibujar, ya la vea.
  const sent = useRef(false);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sent.current) return;
    const found = validateGuest({ first, last });
    setErrors(found);
    if (Object.keys(found).length) return;
    sent.current = true;
    onSubmit({ first: first.trim(), last: last.trim(), status, menu: status === 'confirmed' ? menu : '', groupId: groupId || null });
  };
  return (
    <form onSubmit={submit} noValidate className="pn-form">
      <div className="pn-two">
        <Field label="Nombre" error={errors.first}>{a => <input id={a.id} type="text" autoComplete="off" value={first} onChange={e => { setFirst(e.target.value); setErrors(x => ({ ...x, first: undefined })); }} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}</Field>
        <Field label="Apellido" error={errors.last}>{a => <input id={a.id} type="text" autoComplete="off" value={last} onChange={e => { setLast(e.target.value); setErrors(x => ({ ...x, last: undefined })); }} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}</Field>
      </div>
      <Field label="Asistencia">
        {a => <select id={a.id} value={status} onChange={e => setStatus(e.target.value as GuestStatus)} aria-describedby={a.describedBy}>{(Object.keys(STATUS_LABEL) as GuestStatus[]).map(k => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}</select>}
      </Field>
      {status === 'confirmed' && (
        <Field label="Restricción alimentaria" optional>
          {a => <select id={a.id} value={menu} onChange={e => setMenu(e.target.value)}><option value="">Sin dato</option>{menus.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select>}
        </Field>
      )}
      <Field label="Grupo o mesa" optional>
        {a => <select id={a.id} value={groupId} onChange={e => setGroupId(e.target.value)}><option value="">Sin grupo</option>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select>}
      </Field>
      <div className="pn-actions is-end">
        {onDelete && <button type="button" className="pn-link is-danger" onClick={onDelete}><Trash2 size={15} aria-hidden="true" />Eliminar invitado</button>}
        <button type="button" className="pn-btn is-ghost" onClick={onCancel}>Cancelar</button>
        <button type="submit" className="pn-btn">{submitLabel}</button>
      </div>
    </form>
  );
}

const PAGE = 40;

const hasRestr = (g: Guest) => g.menu !== '' && g.menu !== 'sin-restricciones';

/* Fila de la lista de invitados. Es memo (auditoría 2026-12-04): con 40 filas por tanda, abrir «Agregar invitado» o escribir en la búsqueda
   redibujaba todas; ahora solo se dibujan las que cambian. Recibe el nombre del grupo ya resuelto y callbacks estables. */
const GuestRow = memo(function GuestRow({ g, group, onEdit, onRemove }: { g: Guest; group: string; onEdit: (g: Guest) => void; onRemove: (g: Guest) => void }) {
  return (
    <li className="gl-row">
      <button type="button" className="gl-main" onClick={() => onEdit(g)} aria-label={`Editar a ${guestName(g)}`}>
        <span className="pn-avatar" aria-hidden="true">{(g.first.trim()[0] ?? '?').toUpperCase()}</span>
        <span className="gl-body gl-body-row">
          <span className="gl-name">{guestName(g)}</span>
          <span className="gl-top">
            <span className="gl-tags">
              <span className={`pn-gchip is-${g.status}`}>{g.status === 'confirmed' ? <CheckCircle2 size={14} aria-hidden="true" /> : g.status === 'declined' ? <XCircle size={14} aria-hidden="true" /> : <Clock size={14} aria-hidden="true" />}{STATUS_LABEL[g.status]}</span>
              {group && <span className="gl-tag">{group}</span>}
              {hasRestr(g) && <span className="gl-tag is-restr"><UtensilsCrossed size={13} aria-hidden="true" />{menuName(g.menu)}</span>}
            </span>
          </span>
        </span>
      </button>
      <span className="gl-row-actions">
        <button type="button" className="pn-icon" onClick={() => onEdit(g)} aria-label={`Editar los datos de ${guestName(g)}`}><Pencil size={17} aria-hidden="true" /></button>
        <button type="button" className="pn-icon" onClick={() => onRemove(g)} aria-label={`Eliminar a ${guestName(g)}`}><Trash2 size={17} aria-hidden="true" /></button>
      </span>
    </li>
  );
});

function GuestsModule() {
  const s = useAppState();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [fStatus, setFStatus] = useState<GuestStatus | 'all'>('all');
  const [fRestr, setFRestr] = useState('all');
  const [fGroup, setFGroup] = useState('all');
  const [fOrigin, setFOrigin] = useState<'all' | 'rsvp' | 'manual'>('all');
  // Con 100–200 invitados la lista no se dibuja entera: se muestran de a PAGE y «Mostrar más» suma otra tanda.
  // Al cambiar la búsqueda o un filtro vuelve a la primera tanda (sin efecto: la firma de los filtros decide).
  const filterSig = [q, fStatus, fRestr, fGroup, fOrigin].join('|');
  const [page, setPage] = useState({ sig: filterSig, n: PAGE });
  const limit = page.sig === filterSig ? page.n : PAGE;
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Guest | null>(null);
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState<{ name: string; result: ImportResult } | null>(null);
  const [importError, setImportError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const access = useRemote().access;
  // Ver es libre; operar (agregar, importar, editar, borrar, armar mesas) solo con Celebración publicada y vigente. El servidor también lo exige.
  const canGuests = operates(access, 'guests'), canGroups = operates(access, 'groups');
  const vista = Route.useSearch().vista === 'mesas' ? 'mesas' : 'lista';
  const st = guestStats(s);
  const groupName = (id: string | null) => s.groups.find(g => g.id === id)?.name ?? '';
  // Eliminar no pide confirmación: se puede deshacer desde el aviso (también se vuelve a su grupo).
  const removeNow = (g: Guest) => {
    const before = s.guests;
    update(x => removeGuest(x, g.id));
    toast(`Eliminaste a ${guestName(g)}.`, 'ok', { label: 'Deshacer', onClick: () => update(x => ({ ...x, guests: before })) });
  };
  // Referencia estable para las filas (GuestRow es memo): abrir un diálogo o tipear en la búsqueda no vuelve a dibujar las filas que no cambiaron.
  const removeRef = useRef(removeNow);
  removeRef.current = removeNow;
  const onRemove = useCallback((g: Guest) => removeRef.current(g), []);
  const closeImport = () => { setImporting(false); setImported(null); setImportError(''); };
  const pickFile = async (f: File | undefined) => {
    if (!f) return;
    setImportError(''); setImported(null);
    try {
      const rows = /\.csv$/i.test(f.name) ? parseCsv(await f.text()) : await readXlsx(await f.arrayBuffer());
      setImported({ name: f.name, result: parseGuestRows(rows, s.guests) });
    } catch (e) { setImportError(e instanceof Error ? e.message : 'No pudimos leer el archivo.'); }
    finally { if (fileRef.current) fileRef.current.value = ''; }
  };
  const doImport = () => {
    if (!imported?.result.ok.length) return;
    const list = imported.result.ok;
    const before = s.guests;
    update(x => addGuests(x, list));
    toast(`Importaste ${list.length} ${list.length === 1 ? 'invitado' : 'invitados'}.`, 'ok', { label: 'Deshacer', onClick: () => update(x => ({ ...x, guests: before })) });
    closeImport();
  };
  const matches = (g: Guest) => (fStatus === 'all' || g.status === fStatus)
    && (fRestr === 'all' || (fRestr === 'any' ? hasRestr(g) : fRestr === 'none' ? !hasRestr(g) : g.menu === fRestr))
    && (fGroup === 'all' || (fGroup === 'none' ? !g.groupId : fGroup === 'any' ? !!g.groupId && s.groups.some(x => x.id === g.groupId) : g.groupId === fGroup))
    && (fOrigin === 'all' || g.source === fOrigin);
  const filtering = fStatus !== 'all' || fRestr !== 'all' || fGroup !== 'all' || fOrigin !== 'all';
  const clearFilters = () => { setQ(''); setFStatus('all'); setFRestr('all'); setFGroup('all'); setFOrigin('all'); };
  const shown = s.guests.filter(g => matches(g) && (!q.trim() || norm(guestName(g)).includes(norm(q))));
  const withRestr = s.guests.filter(hasRestr).length;
  const seatedN = s.guests.filter(g => g.groupId && s.groups.some(x => x.id === g.groupId)).length;

  return (
    <div className="pn-page gi-page pn-cajas">
      <header className="pn-page-head is-compact">
        <div>
          <h1>Invitados</h1>
        </div>
        {(st.total > 0 || !canGuests) && (
          <div className="pn-head-actions gl-actions">
            {st.total > 0 && <button type="button" className="pn-btn is-ghost" onClick={() => downloadXlsx(exportRows(s), 'invitados-weda.xlsx')}><Download size={16} aria-hidden="true" /><span className="gl-btn-txt">Exportar</span></button>}
            <button type="button" className="pn-btn is-ghost gl-imp" disabled={!canGuests} aria-describedby={canGuests ? undefined : 'gl-op'} onClick={() => setImporting(true)}><Upload size={16} aria-hidden="true" /><span className="gl-btn-txt">Importar</span></button>
            <button type="button" className="pn-btn gl-add" disabled={!canGuests} aria-describedby={canGuests ? undefined : 'gl-op'} onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" /><span className="gl-btn-txt">Agregar<span className="gl-btn-long"> invitado</span></span></button>
          </div>
        )}
      </header>

      {!(vista === 'mesas' ? canGroups : canGuests) && <OperationNotice id="gl-op" op={vista === 'mesas' ? 'groups' : 'guests'} />}

      <div className="pn-tabs gl-tabs" role="group" aria-label="Qué querés ver">
        <button type="button" className={vista === 'lista' ? 'on' : ''} aria-pressed={vista === 'lista'} onClick={() => void navigate({ to: '/panel/invitados', search: {}, replace: true })}><Users size={18} aria-hidden="true" />Lista de invitados <span className="pn-count">{st.total}</span></button>
        <button type="button" className={vista === 'mesas' ? 'on' : ''} aria-pressed={vista === 'mesas'} onClick={() => void navigate({ to: '/panel/invitados', search: { vista: 'mesas' }, replace: true })}><LayoutGrid size={18} aria-hidden="true" />Mesas y grupos{st.withoutGroup > 0 && s.groups.length > 0 && <span className="pn-count" title="Personas sin lugar">{st.withoutGroup}</span>}</button>
      </div>

      {vista === 'mesas' ? (canGroups ? <GroupsView /> : <fieldset className="pn-readonly" disabled aria-describedby="gl-op"><legend className="pn-sr">Mesas y grupos, solo lectura</legend><GroupsView /></fieldset>) : null}
      {vista === 'mesas' ? null : (
        <>
      {/* Los totales aparecen cuando hay invitados (refinamiento 2026-11-27: en cero solo hacían ruido). */}
      {/* Números que filtran al tocarlos (docs/auditoria-ux-mobile-2026-12-01.md §5). */}
      {/* Cuatro contadores que filtran al tocarlos (pedido de la dueña, 2026-12-04): invitados, confirmados, con restricciones y en una mesa. */}
      {st.total > 0 && <div className="gl-nums" role="group" aria-label="Filtrar invitados">
        {([
          ['all', 'Invitados', st.total, !filtering, () => { setFStatus('all'); setFRestr('all'); setFGroup('all'); setFOrigin('all'); }],
          ['confirmed', 'Confirmados', st.confirmed, fStatus === 'confirmed' && fRestr === 'all' && fGroup === 'all', () => { setFStatus('confirmed'); setFRestr('all'); setFGroup('all'); setFOrigin('all'); }],
          ['restr', 'Con restricciones', withRestr, fRestr === 'any' && fStatus === 'all' && fGroup === 'all', () => { setFStatus('all'); setFRestr('any'); setFGroup('all'); setFOrigin('all'); }],
          ['seated', 'En una mesa', seatedN, fGroup === 'any' && fStatus === 'all' && fRestr === 'all', () => { setFStatus('all'); setFRestr('all'); setFGroup('any'); setFOrigin('all'); }],
        ] as const).map(([k, l, n, on, pick]) => (
          <button key={k} type="button" className={`gl-num is-${k}${on ? ' on' : ''}`} aria-pressed={on} onClick={pick}><strong>{n}</strong><span>{l}</span></button>
        ))}
      </div>}

      {st.total === 0 ? (
        <div className="pn-empty is-centered">
          <span className="pn-empty-ico" aria-hidden="true"><Users size={22} strokeWidth={1.6} /></span>
          <h2>Todavía no hay invitados</h2>
          <p>Sumalos de a uno o importá tu planilla.</p>
          <div className="pn-actions is-center">
            <button type="button" className="pn-btn" disabled={!canGuests} onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Agregar invitado</button>
            <button type="button" className="pn-btn is-ghost" disabled={!canGuests} onClick={() => setImporting(true)}><Upload size={15} aria-hidden="true" />Importar desde Excel</button>
          </div>
        </div>
      ) : (
        <>
          <div className="gl-tools">
            <div className="gl-search">
              <label className="pn-sr" htmlFor="g-q">Buscar un invitado</label>
              <Search size={18} className="gl-search-ico" aria-hidden="true" />
              <input id="g-q" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar por nombre o grupo" autoComplete="off" />
            </div>
            <div className="gl-filters" role="group" aria-label="Filtrar invitados">
              <label className="gl-filter"><span>Respuesta</span>
                <select value={fStatus} onChange={e => setFStatus(e.target.value as GuestStatus | 'all')}>
                  <option value="all">Todas ({st.total})</option>
                  <option value="confirmed">Confirmados ({st.confirmed})</option>
                  <option value="pending">Sin responder ({st.pending})</option>
                  <option value="declined">No asisten ({st.declined})</option>
                </select>
              </label>
              <label className="gl-filter"><span>Restricción</span>
                <select value={fRestr} onChange={e => setFRestr(e.target.value)}>
                  <option value="all">Todas</option>
                  <option value="any">Con alguna restricción ({withRestr})</option>
                  <option value="none">Sin restricción</option>
                  {menus.filter(m => m.id !== 'sin-restricciones').map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </label>
              {s.groups.length > 0 && (
                <label className="gl-filter"><span>Grupo o mesa</span>
                  <select value={fGroup} onChange={e => setFGroup(e.target.value)}>
                    <option value="all">Todos</option>
                    <option value="any">En una mesa ({seatedN})</option>
                    <option value="none">Sin grupo ({st.withoutGroup})</option>
                    {s.groups.map(gr => <option key={gr.id} value={gr.id}>{gr.name}</option>)}
                  </select>
                </label>
              )}
              <label className="gl-filter"><span>Origen</span>
                <select value={fOrigin} onChange={e => setFOrigin(e.target.value as 'all' | 'rsvp' | 'manual')}>
                  <option value="all">Todos</option>
                  <option value="rsvp">Respondió en el sitio ({st.fromSite})</option>
                  <option value="manual">Cargado por ustedes ({st.total - st.fromSite})</option>
                </select>
              </label>
              {filtering && <button type="button" className="pn-link gl-clear" onClick={clearFilters}>Limpiar filtros</button>}
            </div>
          </div>

          {shown.length === 0 ? <p className="pn-note">No hay invitados con ese filtro. <button type="button" className="pn-link" onClick={clearFilters}>Limpiar filtros</button></p> : (
            <fieldset className="pn-readonly" disabled={!canGuests} aria-describedby={canGuests ? undefined : 'gl-op'}>
            <legend className="pn-sr">Lista de invitados{canGuests ? '' : ', solo lectura'}</legend>
            <ul className="gl-list" aria-label="Lista de invitados">
              {shown.slice(0, limit).map(g => <GuestRow key={g.id} g={g} group={groupName(g.groupId)} onEdit={setEditing} onRemove={onRemove} />)}
            </ul>
            </fieldset>
          )}
          {shown.length > limit && (
            <div className="gl-more">
              <button type="button" className="pn-btn is-ghost" onClick={() => setPage({ sig: filterSig, n: limit + PAGE })}>Mostrar {Math.min(PAGE, shown.length - limit)} más</button>
            </div>
          )}
          <p className="pn-status-line" role="status" aria-live="polite">{shown.length > limit ? `Viendo ${limit} de ${shown.length}` : `${shown.length} de ${st.total} ${st.total === 1 ? 'invitado' : 'invitados'}`}</p>
        </>
      )}

        </>
      )}

      <Dialog open={importing} onOpenChange={o => { if (!o) closeImport(); }}>
        <DialogContent className="pn-dialog">
          <DialogTitle>Importar invitados desde Excel</DialogTitle>
          <DialogDescription>Usá una planilla con estas columnas, en la primera hoja: Nombre, Apellido, Asistencia (Confirmado, No asiste o Pendiente) y Restricción alimentaria (opcional).</DialogDescription>
          <div className="pn-form">
            <button type="button" className="pn-link" onClick={() => downloadXlsx(templateRows(), 'modelo-invitados-weda.xlsx')}><Download size={14} aria-hidden="true" /> Descargar el modelo para completar</button>
            <input ref={fileRef} className="pn-sr" type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" aria-label="Elegir la planilla" onChange={e => void pickFile(e.target.files?.[0])} />
            <button type="button" className="pn-btn is-ghost" onClick={() => fileRef.current?.click()}><Upload size={15} aria-hidden="true" />{imported ? 'Elegir otra planilla' : 'Elegir la planilla (.xlsx o .csv)'}</button>
            {importError && <p className="pn-error" role="alert">{importError}</p>}
            {imported && (
              <div className="pn-import-result" role="status">
                {imported.result.missingColumns.length > 0
                  ? <p className="pn-error">A la planilla le faltan las columnas: {imported.result.missingColumns.join(' y ')}. Descargá el modelo para ver el formato.</p>
                  : (
                    <>
                      <p><strong>{imported.result.ok.length}</strong> {imported.result.ok.length === 1 ? 'invitado listo' : 'invitados listos'} para importar. Revisalos antes de confirmar: no se cambia nada hasta que toques «Importar».</p>
                      {imported.result.ok.length > 0 && (
                        <table className="pn-table is-compact">
                          <caption className="pn-sr">Vista previa de lo que se va a importar</caption>
                          <thead><tr><th scope="col">Nombre</th><th scope="col">Asistencia</th></tr></thead>
                          <tbody>{imported.result.ok.slice(0, 6).map((g, i) => <tr key={`${g.first}-${g.last}-${i}`}><th scope="row">{guestName(g)}</th><td>{STATUS_LABEL[g.status]}</td></tr>)}</tbody>
                        </table>
                      )}
                      {imported.result.ok.length > 6 && <p className="pn-muted">…y {imported.result.ok.length - 6} más.</p>}
                      {imported.result.duplicates > 0 && <p className="pn-muted">{imported.result.duplicates} {imported.result.duplicates === 1 ? 'fila repetida o que ya estaba' : 'filas repetidas o que ya estaban'} en tu lista; no se tocan ni se pisan: {imported.result.duplicateNames.slice(0, 4).join(', ')}{imported.result.duplicateNames.length > 4 ? '…' : ''}.</p>}
                      {imported.result.problems.length > 0 && (
                        <>
                          <p className="pn-muted">{imported.result.problems.length} {imported.result.problems.length === 1 ? 'fila no se puede importar' : 'filas no se pueden importar'}:</p>
                          <ul>{imported.result.problems.slice(0, 5).map(p => <li key={p.row}>Fila {p.row}: {p.reason}</li>)}{imported.result.problems.length > 5 && <li>…y {imported.result.problems.length - 5} más.</li>}</ul>
                        </>
                      )}
                    </>
                  )}
              </div>
            )}
            <div className="pn-actions is-end">
              <button type="button" className="pn-btn is-ghost" onClick={closeImport}>Cancelar</button>
              <button type="button" className="pn-btn" disabled={!imported?.result.ok.length} onClick={doImport}>{imported?.result.ok.length ? `Importar ${imported.result.ok.length}` : 'Importar'}</button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="pn-dialog is-sheet">
          <DialogTitle>Agregar invitado</DialogTitle>
          <DialogDescription className="pn-sr">Nombre, apellido y asistencia.</DialogDescription>
          <GuestForm groups={s.groups} submitLabel="Agregar" onCancel={() => setAdding(false)} onSubmit={v => { update(x => addGuest(x, v)); setAdding(false); toast(`Agregaste a ${v.first} ${v.last}.`); }} />
        </DialogContent>
      </Dialog>

      {editing && (
        <Dialog open onOpenChange={o => { if (!o) setEditing(null); }}>
          <DialogContent className="pn-dialog is-sheet">
            <DialogTitle>Editar invitado</DialogTitle>
            <DialogDescription>{guestName(editing)}</DialogDescription>
            <GuestForm initial={editing} groups={s.groups} submitLabel="Guardar" onCancel={() => setEditing(null)} onDelete={() => { const g = editing; setEditing(null); removeNow(g); }} onSubmit={v => { update(x => updateGuest(x, editing.id, v)); setEditing(null); toast('Cambios guardados.'); }} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
