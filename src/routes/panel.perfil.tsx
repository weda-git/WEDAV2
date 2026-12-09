import { useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { LogOut } from 'lucide-react';
import { CoupleForm } from '@/components/panel/couple-form';
import { PasswordForm } from '@/components/panel/password-form';
import { SessionsRow } from '@/components/panel/sessions-row';
import { errorText, logout, requestRegret, useRemote, type Regret } from '@/lib/weda/remote';
import { formatPrice } from '@/lib/weda/plans';

export const Route = createFileRoute('/panel/perfil')({ component: Profile });

/* Perfil: (1) los datos del casamiento (nombres, fecha, lugar y foto), que se guardan en la cuenta y se ven en la página,
   la lista de regalos y la vista previa; (2) la cuenta: correo, cambiar la clave (con la clave actual; el servidor cierra las demás
   sesiones) y cerrar sesión. Sin cuenta solo se invita a crearla. */
function Profile() {
  const remote = useRemote();
  const navigate = useNavigate();
  const [pass, setPass] = useState<'closed' | 'open' | 'done'>('closed');

  return (
    <div className="pn-page pf">
      <header className="pn-page-head is-compact">
        <div>
          <h1>Perfil</h1>
        </div>
      </header>

      <section className="pf-card" aria-labelledby="pf-wed">
        <div className="pf-head">
          <h2 id="pf-wed">Datos del casamiento</h2>
        </div>
        <CoupleForm />
      </section>

      {remote.payments?.regret && <RegretCard regret={remote.payments.regret} />}

      <section className="pf-card" aria-labelledby="pf-acc">
        <div className="pf-head">
          <h2 id="pf-acc">Tu cuenta</h2>
        </div>
        {/* Sin cuenta no hay correo ni clave que cambiar: antes se mostraba una clave «••••••••» y un «Cambiar» que siempre fallaba (auditoría 2026-10-28). */}
        {remote.user ? (
          <>
            <dl className="pf-rows">
              <div className="pf-row">
                <dt>Correo electrónico</dt>
                <dd>{remote.user.email}</dd>
              </div>
              <div className="pf-row">
                <dt>Clave</dt>
                <dd aria-label="Oculta">••••••••</dd>
                {pass !== 'open' && <button type="button" className="pn-btn is-ghost is-small" onClick={() => setPass('open')}>Cambiar</button>}
              </div>
              {/* Cambiar la clave cierra las demás sesiones: se vuelve a consultar el número. */}
              <SessionsRow key={pass === 'done' ? 'after-pass' : 'start'} />
            </dl>
            {pass === 'open' && <PasswordForm onDone={() => setPass('done')} onCancel={() => setPass('closed')} />}
            {pass === 'done' && <p className="pn-note" role="status">Listo: cambiaste tu clave. Cerramos las sesiones abiertas en otros dispositivos; en este seguís adentro.</p>}
            <p className="pn-hint pf-links"><Link to="/clave" className="pn-link">Olvidé mi clave</Link><a className="pn-link" href="mailto:hola@weda.app">Cambiar el correo</a></p>
          </>
        ) : (
          <p className="pn-note">Todavía no tenés una cuenta. Creá una para guardar tu casamiento en Weda, abrirlo desde cualquier dispositivo y publicarlo.</p>
        )}
        <div className="pf-out">
          <button type="button" className="pn-btn is-ghost" onClick={() => { void (remote.user ? logout() : Promise.resolve()).then(() => navigate({ to: '/crear/cuenta', search: { modo: 'ingresar' } })); }}><LogOut size={16} aria-hidden="true" />{remote.user ? 'Cerrar sesión' : 'Ingresar con una cuenta'}</button>
        </div>
      </section>

    </div>
  );
}

/* Botón de arrepentimiento (DP-03, PAY-06): dentro de los 10 días corridos desde el pago, devolución total. Pide confirmación antes,
   porque baja la página. La devolución la hace Mercado Pago al mismo medio de pago. */
function RegretCard({ regret }: { regret: Regret }) {
  const [step, setStep] = useState<'idle' | 'confirm' | 'busy' | 'pending'>(regret.requested ? 'pending' : 'idle');
  const [error, setError] = useState<string | null>(null);
  const until = new Date(regret.until).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' });
  const go = () => {
    setStep('busy'); setError(null);
    void requestRegret().then(r => {
      if (!r.ok) { setError(errorText(r.code)); setStep('confirm'); return; }
      if (r.status === 'refunded') { window.location.reload(); return; }
      setStep('pending');
    });
  };
  return (
    <section className="pf-card" aria-labelledby="pf-regret">
      <div className="pf-head">
        <h2 id="pf-regret">Tu compra</h2>
      </div>
      {step === 'pending' ? (
        <p className="pn-note" role="status">Pediste la devolución de {formatPrice(regret.amount)}. Mercado Pago la está procesando; cuando se confirme, tu página se baja y te avisamos.</p>
      ) : (
        <>
          <p className="pn-hint">Tenés tiempo hasta el {until} para arrepentirte de la compra y recibir la devolución total de {formatPrice(regret.amount)}.</p>
          {step === 'idle' && <div className="pf-out"><button type="button" className="pn-btn is-ghost" onClick={() => setStep('confirm')}>Arrepentirme de la compra</button></div>}
          {(step === 'confirm' || step === 'busy') && (
            <div role="group" aria-label="Confirmar el arrepentimiento">
              <p className="pn-note">Si seguís, te devolvemos {formatPrice(regret.amount)} al mismo medio con el que pagaste, tu página deja de estar publicada y todo lo que armaste queda guardado.</p>
              {error && <p className="pn-note" role="alert">{error}</p>}
              <div className="pf-out">
                <button type="button" className="pn-btn" disabled={step === 'busy'} onClick={go}>{step === 'busy' ? 'Pidiendo la devolución…' : 'Sí, quiero la devolución'}</button>
                <button type="button" className="pn-btn is-ghost" disabled={step === 'busy'} onClick={() => { setStep('idle'); setError(null); }}>No, seguir con mi plan</button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
