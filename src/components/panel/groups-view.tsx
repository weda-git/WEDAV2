import { useState } from 'react';
import { ChevronRight, Pencil, Plus, Trash2, X } from 'lucide-react';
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

type Editing = { group: Group | null };

/* Mesas y grupos: totales, una tarjeta por mesa (ocupación, invitados y selector para sentar) y, aparte, quién todavía no tiene lugar.
   Los lugares y la descripción son opcionales: sin lugares la tarjeta cuenta personas y no muestra barra. */
export function GroupsView() {
  const s = useAppState();
  const toast = useToast();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState('');
  const [errors, setErrors] = useState<{ name?: string | undefined; capacity?: string | undefined }>({});
  const [removing, setRemoving] = useState<Group | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = s.groups.find(g => g.id === openId) ?? null;

  const st = guestStats(s);
  const unassigned = s.guests.filter(g => !g.groupId && g.status !== 'declined');
  const seated = s.guests.filter(g => g.groupId && s.groups.some(x => x.id === g.groupId));
  const totalCapacity = s.groups.reduce((n, g) => n + (g.capacity ?? 0), 0);
  const seatedInSized = s.groups.filter(g => g.capacity).reduce((n, g) => n + s.guests.filter(x => x.groupId === g.id).length, 0);
  const move = (id: string, groupId: string | null) => update(x => assignGuest(x, id, groupId));

  const openNew = () => { setEditing({ group: null }); setName(nextGroupName(s.groups)); setCapacity(''); setErrors({}); };
  const openEdit = (g: Group) => { setEditing({ group: g }); setName(g.name); setCapacity(g.capacity ? String(g.capacity) : ''); setErrors({}); };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const label = name.trim();
    const found = { name: validateGroupName(label, s.groups, editing.group?.id), capacity: validateCapacity(capacity) };
    if (found.name || found.capacity) { setErrors(found); return; }
    const extras = { capacity: capacity.trim() ? Number(capacity) : undefined };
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

      {/* Todas las mesas del mismo tamaño: nombre, ocupación y barra. Al tocar una se abre con su lista, para sentar, sacar o editar
          (pedido de la dueña, 2026-12-04: con listas largas, las tarjetas que crecían quedaban desparejas). */}
      {s.groups.length > 0 && (
        <ul className="mg-grid is-uniform" aria-label="Mesas y grupos">
          {s.groups.map(g => {
            const n = s.guests.filter(x => x.groupId === g.id).length;
            const full = !!g.capacity && n >= g.capacity;
            const pct = g.capacity ? Math.min(100, Math.round((n / g.capacity) * 100)) : 0;
            return (
              <li key={g.id}>
                <button type="button" className="mg-tile" onClick={() => setOpenId(g.id)} aria-label={`Abrir ${g.name}: ${g.capacity ? `${n} de ${g.capacity} lugares` : `${n} ${n === 1 ? 'persona' : 'personas'}`}`}>
                  <span className="mg-tile-top"><strong>{g.name}</strong><ChevronRight size={16} aria-hidden="true" /></span>
                  <span className="mg-tile-n"><b>{n}</b>{g.capacity ? ` / ${g.capacity}` : ''}<small>{g.capacity ? 'lugares ocupados' : n === 1 ? 'persona' : 'personas'}</small></span>
                  <span className="mg-bar" aria-hidden="true"><i className={full ? 'is-full' : ''} style={{ width: `${g.capacity ? pct : 0}%` }} /></span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* La mesa abierta: quiénes están, sentar a alguien más, editarla o eliminarla. */}
      <Dialog open={!!open} onOpenChange={o => { if (!o) setOpenId(null); }}>
        <DialogContent className="pn-dialog mg-open">
          {open && (() => {
            const g = open;
            const members = s.guests.filter(x => x.groupId === g.id);
            const full = !!g.capacity && members.length >= g.capacity;
            return (
              <>
                <div className="mg-open-head">
                  <div>
                    <DialogTitle>{g.name}</DialogTitle>
                    <DialogDescription>{g.capacity ? `${members.length} de ${g.capacity} lugares` : `${members.length} ${members.length === 1 ? 'persona' : 'personas'}`}</DialogDescription>
                  </div>
                  <div className="pn-gactions">
                    <button type="button" className="pn-icon" aria-label={`Editar ${g.name}`} onClick={() => openEdit(g)}><Pencil size={16} aria-hidden="true" /></button>
                    <button type="button" className="pn-icon" aria-label={`Eliminar ${g.name}`} onClick={() => setRemoving(g)}><Trash2 size={16} aria-hidden="true" /></button>
                  </div>
                </div>
                <label className="pn-sr" htmlFor={`seat-${g.id}`}>Sentar un invitado en {g.name}</label>
                <select id={`seat-${g.id}`} className="mg-seat" value="" disabled={full || unassigned.length === 0} onChange={e => { if (e.target.value) move(e.target.value, g.id); }}>
                  <option value="">{full ? 'Mesa completa' : unassigned.length === 0 ? 'No quedan invitados sin mesa' : '+ Sentar un invitado…'}</option>
                  {unassigned.map(u => <option key={u.id} value={u.id}>{guestName(u)}</option>)}
                </select>
                {members.length === 0
                  ? <p className="pn-muted mg-open-empty">Todavía no hay nadie en esta mesa.</p>
                  : (
                    <ul className="mg-members">
                      {members.map(m => (
                        <li key={m.id}>
                          <span className={`pn-dot is-${m.status}`} aria-hidden="true" />
                          <span className="mg-mname">{guestName(m)}<small>{STATUS_LABEL[m.status]}</small></span>
                          <button type="button" className="pn-icon" aria-label={`Sacar a ${guestName(m)} de ${g.name}`} onClick={() => move(m.id, null)}><X size={15} aria-hidden="true" /></button>
                        </li>
                      ))}
                    </ul>
                  )}
                <div className="pn-actions is-end"><button type="button" className="pn-btn is-ghost" onClick={() => setOpenId(null)}>Listo</button></div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {s.guests.length > 0 && s.groups.length > 0 && unassigned.length > 0 && (
        <section className="pn-group is-loose" aria-labelledby="grp-none">
          <header><div><h2 id="grp-none">Sin mesa asignada</h2><p className="pn-muted">{unassigned.length} {unassigned.length === 1 ? 'persona' : 'personas'}{st.declined ? ` · ${st.declined} que no asisten no necesitan lugar` : ''}</p></div></header>
          <ul className="pn-members mg-loose" tabIndex={0} aria-label="Personas sin mesa">{unassigned.map(m => <Loose key={m.id} guest={m} groups={s.groups} onMove={id => move(m.id, id)} />)}</ul>
        </section>
      )}

      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null); }}>
        <DialogContent className="pn-dialog is-small">
          <DialogTitle>{editing?.group ? 'Editar mesa' : 'Crear mesa'}</DialogTitle>
          <DialogDescription>{editing?.group ? 'Las personas sentadas se mantienen.' : 'Poné el nombre que quieras. Los lugares son opcionales.'}</DialogDescription>
          <form onSubmit={save} noValidate className="pn-form">
            <Field label="Nombre" error={errors.name}>{a => <input id={a.id} type="text" value={name} onChange={e => { setName(e.target.value); setErrors(x => ({ ...x, name: undefined })); }} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}</Field>
            <Field label="Lugares" optional error={errors.capacity}>{a => <input id={a.id} type="text" inputMode="numeric" value={capacity} placeholder="Ej.: 10" onChange={e => { setCapacity(e.target.value); setErrors(x => ({ ...x, capacity: undefined })); }} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}</Field>
            <div className="pn-actions is-end"><button type="button" className="pn-btn is-ghost" onClick={() => setEditing(null)}>Cancelar</button><button type="submit" className="pn-btn">{editing?.group ? 'Guardar' : 'Crear'}</button></div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={!!removing} title="¿Eliminar esta mesa?" text={removing ? `Se elimina «${removing.name}». Las personas sentadas no se borran: quedan sin mesa.` : ''} confirmLabel="Sí, eliminar" onCancel={() => setRemoving(null)}
        onConfirm={() => { if (removing) { update(x => removeGroup(x, removing.id)); setOpenId(null); toast(`Eliminaste «${removing.name}».`); } setRemoving(null); }} />
    </div>
  );
}
