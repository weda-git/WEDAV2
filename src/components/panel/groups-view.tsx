import { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { ConfirmDialog, Field, useToast } from '@/components/panel/ui';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { addGroup, assignGuest, guestName, guestStats, nextGroupName, removeGroup, STATUS_LABEL, updateGroup, validateCapacity, validateGroupName } from '@/lib/weda/logic';
import { update, useAppState } from '@/lib/weda/store';
import type { Group, Guest } from '@/lib/weda/types';

/* Una persona sin mesa, con un selector simple para asignarla. Sirve igual en el celular y en la compu. */
function Loose({ guest, groups, onMove }: { guest: Guest; groups: Group[]; onMove: (groupId: string | null) => void }) {
  return (
    <li className="pn-member">
      <div className="pn-gmeta">
        <strong>{guestName(guest)}</strong>
        <span><span className={`pn-dot is-${guest.status}`} aria-hidden="true" />{STATUS_LABEL[guest.status]}</span>
      </div>
      <label className="pn-sr" htmlFor={`mv-${guest.id}`}>Asignar a {guestName(guest)}</label>
      <select id={`mv-${guest.id}`} className="pn-select" value="" onChange={e => onMove(e.target.value || null)}>
        <option value="">Asignar a…</option>
        {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
      </select>
    </li>
  );
}

/* Iniciales para el círculo de cada persona: primera letra de las dos primeras palabras. */
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase() || '·';

/* Hasta cuántos asientos vacíos se dibujan; el resto se resume en una línea para que una mesa de 200 no ocupe la pantalla. */
const MAX_EMPTY = 12;

type CardProps = { group: Group; members: Guest[]; free: Guest[]; onEdit: () => void; onRemove: () => void; onMove: (guestId: string, groupId: string | null) => void };

/* La tarjeta de una mesa: encabezado con nombre, descripción y acciones; ocupación; asientos ocupados y libres.
   El primer asiento libre es el que sienta a alguien (un selector con quienes todavía no tienen mesa). */
function TableCard({ group: g, members, free, onEdit, onRemove, onMove }: CardProps) {
  const cap = g.capacity ?? 0;
  const left = cap ? Math.max(0, cap - members.length) : 0;
  const full = !!cap && left === 0;
  const shown = Math.min(left, MAX_EMPTY);
  const status = cap
    ? (full ? `Completa · ${members.length} de ${cap}` : `${left} de ${cap} ${cap === 1 ? 'asiento libre' : 'asientos libres'}`)
    : `${members.length} ${members.length === 1 ? 'persona' : 'personas'}`;
  const picker = (n: number | null) => (
    <li className="mt-seat is-empty is-pick">
      <span className="mt-num" aria-hidden="true">{n ?? <Plus size={13} />}</span>
      <span className="mt-pick-label">{free.length ? 'Sentar a alguien' : 'No quedan invitados sin mesa'}</span>
      <label className="pn-sr" htmlFor={`seat-${g.id}`}>Sentar a alguien en {g.name}</label>
      <select id={`seat-${g.id}`} value="" disabled={!free.length} onChange={e => { if (e.target.value) onMove(e.target.value, g.id); }}>
        <option value="">Sentar a alguien…</option>
        {free.map(u => <option key={u.id} value={u.id}>{guestName(u)}</option>)}
      </select>
    </li>
  );
  return (
    <article className="mt-card" aria-labelledby={`mt-${g.id}`}>
      <header className="mt-head">
        <div className="mt-title">
          <h3 id={`mt-${g.id}`}>{g.name}</h3>
          {g.note && <p>{g.note}</p>}
        </div>
        <div className="mt-actions">
          <button type="button" className="pn-icon" aria-label={`Editar ${g.name}`} onClick={onEdit}><Pencil size={16} aria-hidden="true" /></button>
          <button type="button" className="pn-icon is-danger" aria-label={`Eliminar ${g.name}`} onClick={onRemove}><Trash2 size={16} aria-hidden="true" /></button>
        </div>
      </header>
      <p className={`mt-status${full ? ' is-full' : ''}`}>{status}</p>
      <ol className="mt-seats">
        {members.map((m, i) => (
          <li key={m.id} className="mt-seat">
            <span className="mt-num" aria-hidden="true">{i + 1}</span>
            <span className="mt-avatar" aria-hidden="true">{initials(guestName(m))}</span>
            <span className="mt-name">{guestName(m)}</span>
            <button type="button" className="mt-out" aria-label={`Sacar a ${guestName(m)} de ${g.name}`} onClick={() => onMove(m.id, null)}><X size={14} aria-hidden="true" /></button>
          </li>
        ))}
        {cap ? (
          <>
            {shown > 0 && picker(members.length + 1)}
            {Array.from({ length: Math.max(0, shown - 1) }, (_, i) => (
              <li key={`e${i}`} className="mt-seat is-empty" aria-hidden="true"><span className="mt-num">{members.length + i + 2}</span></li>
            ))}
            {left > shown && <li className="mt-more">y {left - shown} asientos libres más</li>}
          </>
        ) : picker(null)}
      </ol>
    </article>
  );
}

type Editing = { group: Group | null };

/* Mesas y grupos: totales, una tarjeta por mesa (ocupación, invitados y selector para sentar) y, aparte, quién todavía no tiene lugar.
   Los lugares y la descripción son opcionales: sin lugares la tarjeta cuenta personas y no muestra barra. */
export function GroupsView() {
  const s = useAppState();
  const toast = useToast();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ name?: string | undefined; capacity?: string | undefined }>({});
  const [removing, setRemoving] = useState<Group | null>(null);

  const st = guestStats(s);
  const unassigned = s.guests.filter(g => !g.groupId && g.status !== 'declined');
  const seated = s.guests.filter(g => g.groupId && s.groups.some(x => x.id === g.groupId));
  const totalCapacity = s.groups.reduce((n, g) => n + (g.capacity ?? 0), 0);
  const seatedInSized = s.groups.filter(g => g.capacity).reduce((n, g) => n + s.guests.filter(x => x.groupId === g.id).length, 0);
  const move = (id: string, groupId: string | null) => update(x => assignGuest(x, id, groupId));

  const openNew = () => { setEditing({ group: null }); setName(nextGroupName(s.groups)); setCapacity(''); setNote(''); setErrors({}); };
  const openEdit = (g: Group) => { setEditing({ group: g }); setName(g.name); setCapacity(g.capacity ? String(g.capacity) : ''); setNote(g.note ?? ''); setErrors({}); };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const label = name.trim();
    const found = { name: validateGroupName(label, s.groups, editing.group?.id), capacity: validateCapacity(capacity) };
    if (found.name || found.capacity) { setErrors(found); return; }
    const extras = { capacity: capacity.trim() ? Number(capacity) : undefined, note };
    if (editing.group) { const id = editing.group.id; update(x => updateGroup(x, id, label, extras)); toast('Cambios guardados.'); }
    else { update(x => addGroup(x, label, extras)); toast(`Creaste «${label}».`); }
    setEditing(null);
  };

  return (
    <div className="pn-groups-view mg">
      <div className="mg-head">
        <p className="pn-muted">{s.groups.length} {s.groups.length === 1 ? 'mesa' : 'mesas'}{s.guests.length ? ` · ${unassigned.length} sin lugar` : ''}</p>
        <button type="button" className="pn-btn is-small" onClick={openNew}><Plus size={16} aria-hidden="true" />Crear mesa</button>
      </div>

      {/* Totales como los contadores de Invitados: bloquecitos simples, centrados (pedido de la dueña, 2026-12-04). */}
      {s.guests.length > 0 && (
        <ul className="gl-nums mg-nums" aria-label="Resumen de mesas">
          <li className="gl-num"><strong>{s.groups.length}</strong><span>{s.groups.length === 1 ? 'Mesa' : 'Mesas'}</span></li>
          <li className="gl-num"><strong>{totalCapacity}</strong><span>Lugares</span></li>
          <li className="gl-num"><strong>{seated.length}</strong><span>Sentados</span></li>
          <li className="gl-num"><strong>{unassigned.length}</strong><span>Sin mesa</span></li>
        </ul>
      )}

      {/* Una tarjeta por mesa con sus asientos numerados, como una planilla: nombre, descripción, cuántos lugares quedan,
          quién está sentado y los asientos libres para sumar gente (pedido de la dueña, 2026-12-05, con referencia). */}
      {s.groups.length > 0 && (
        <ul className="mt-grid" aria-label="Mesas">
          {s.groups.map(g => (
            <li key={g.id}><TableCard group={g} members={s.guests.filter(x => x.groupId === g.id)} free={unassigned}
              onEdit={() => openEdit(g)} onRemove={() => setRemoving(g)} onMove={move} /></li>
          ))}
        </ul>
      )}

      {s.guests.length > 0 && s.groups.length > 0 && unassigned.length > 0 && (
        <section className="pn-group is-loose" aria-labelledby="grp-none">
          <header><div><h2 id="grp-none">Sin mesa asignada</h2><p className="pn-muted">{unassigned.length} {unassigned.length === 1 ? 'persona' : 'personas'}{st.declined ? ` · ${st.declined} que no asisten no necesitan lugar` : ''}</p></div></header>
          <ul className="pn-members mg-loose" tabIndex={0} aria-label="Personas sin mesa">{unassigned.map(m => <Loose key={m.id} guest={m} groups={s.groups} onMove={id => move(m.id, id)} />)}</ul>
        </section>
      )}

      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null); }}>
        <DialogContent className="pn-dialog is-small">
          <DialogTitle>{editing?.group ? 'Editar mesa' : 'Crear mesa'}</DialogTitle>
          <DialogDescription>{editing?.group ? 'Las personas sentadas se mantienen.' : 'Poné el nombre que quieras. La descripción y los lugares son opcionales.'}</DialogDescription>
          <form onSubmit={save} noValidate className="pn-form">
            <Field label="Nombre" error={errors.name}>{a => <input id={a.id} type="text" value={name} onChange={e => { setName(e.target.value); setErrors(x => ({ ...x, name: undefined })); }} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}</Field>
            <Field label="Descripción" optional>{a => <input id={a.id} type="text" value={note} maxLength={60} placeholder="Ej.: Familia de la novia" onChange={e => setNote(e.target.value)} aria-describedby={a.describedBy} />}</Field>
            <Field label="Lugares" optional error={errors.capacity}>{a => <input id={a.id} type="text" inputMode="numeric" value={capacity} placeholder="Ej.: 10" onChange={e => { setCapacity(e.target.value); setErrors(x => ({ ...x, capacity: undefined })); }} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}</Field>
            <div className="pn-actions is-end"><button type="button" className="pn-btn is-ghost" onClick={() => setEditing(null)}>Cancelar</button><button type="submit" className="pn-btn">{editing?.group ? 'Guardar' : 'Crear'}</button></div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={!!removing} title="¿Eliminar esta mesa?" text={removing ? `Se elimina «${removing.name}». Las personas sentadas no se borran: quedan sin mesa.` : ''} confirmLabel="Sí, eliminar" onCancel={() => setRemoving(null)}
        onConfirm={() => { if (removing) { update(x => removeGroup(x, removing.id)); toast(`Eliminaste «${removing.name}».`); } setRemoving(null); }} />
    </div>
  );
}
