"""Ronda 2 · análisis. Lee los lotes de ronda-2/resultados y escribe ronda-2/resultados/analisis2.json.
Uso: python3 auditoria-extrema/ronda-2/motor/analizar2.py
Tasas sobre recorridos válidos (sin errores del motor ni bloqueos de infraestructura), igual que la primera ronda.
Los recorridos reclasificados (campo «original») ya vienen con resultado error_motor y una nota."""
import json, statistics, collections, os, math

HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, '..', 'resultados')
LOTES = {'A': 'A-publicar', 'B': 'B-tactil', 'C1': 'C-formularios', 'C2': 'C-ingreso', 'D1': 'D-confianza', 'D2': 'D-postpago'}


def leer(lote):
    f = os.path.join(RES, lote, 'runs.jsonl')
    return [json.loads(l) for l in open(f)] if os.path.exists(f) else []


def pct(a, b):
    return round(100 * a / b, 1) if b else None


def q(xs, p):
    xs = sorted(xs)
    if not xs:
        return None
    k = (len(xs) - 1) * p
    f, c = math.floor(k), math.ceil(k)
    return round(xs[f] + (xs[c] - xs[f]) * (k - f), 1)


def stats(xs):
    xs = [x for x in xs if x is not None]
    if not xs:
        return None
    return {'n': len(xs), 'media': round(statistics.mean(xs), 1), 'mediana': q(xs, .5), 'p75': q(xs, .75), 'p90': q(xs, .9),
            'de': round(statistics.pstdev(xs), 1), 'min': min(xs), 'max': max(xs)}


def resumen(runs):
    c = collections.Counter(r['resultado'] for r in runs)
    val = [r for r in runs if r['resultado'] in ('exito', 'abandono', 'fracaso')]
    n = len(val)
    fr = collections.Counter(f['tipo'] for r in val for f in r.get('fricciones', []))
    frr = collections.Counter(t for r in val for t in {f['tipo'] for f in r.get('fricciones', [])})
    porVp = collections.defaultdict(list)
    for r in val:
        porVp[str(r['perfil']['dispositivo'])].append(r)
    return {
        'ejecutados': len(runs), 'validos': n, 'exito': c['exito'], 'abandono': c['abandono'], 'fracaso': c['fracaso'],
        'errorMotor': c['error_motor'], 'bloqueadoInfra': c['bloqueado_infra'],
        'tasaExito': pct(c['exito'], n), 'tasaAbandono': pct(c['abandono'], n), 'tasaFracaso': pct(c['fracaso'], n),
        'tecnicoS': stats([r['tecnicoMs'] / 1000 for r in val if r.get('tecnicoMs')]),
        'conductualS': stats([r.get('conductualS') for r in val]),
        'fricciones': [{'tipo': k, 'registros': v, 'recorridos': frr[k]} for k, v in fr.most_common(15)],
        'motivos': collections.Counter(f"{r['resultado']}:{r.get('motivo')}" for r in runs if r['resultado'] != 'exito').most_common(15),
        'porViewport': {k: {'n': len(v), 'exito': sum(r['resultado'] == 'exito' for r in v), 'tasaExito': pct(sum(r['resultado'] == 'exito' for r in v), len(v)),
                            'conductualMediana': q([r['conductualS'] for r in v if r.get('conductualS') is not None], .5)} for k, v in sorted(porVp.items())},
    }


HITOS_A = ['landing', 'registro_abierto', 'cuenta_creada', 'onb_nombres', 'onb_fecha', 'panel', 'planes_vistos', 'plan_elegido', 'checkout', 'pago_ok', 'publicado']


def embudo(runs):
    val = [r for r in runs if r['resultado'] in ('exito', 'abandono', 'fracaso')]
    out, prev = [], None
    for h in HITOS_A:
        n = sum(1 for r in val if (r.get('hitos') or {}).get(h))
        out.append({'hito': h, 'llegan': n, 'pctDelTotal': pct(n, len(val)), 'pctDelAnterior': pct(n, prev) if prev is not None else None})
        prev = n
    return out


def analizarA(runs):
    val = [r for r in runs if r['resultado'] in ('exito', 'abandono', 'fracaso')]
    re = collections.Counter()
    for r in val:
        for x in (r.get('datos') or {}).get('reaperturas', []):
            re[(x['motivo'], x['encontro'])] += 1
    porNav = collections.defaultdict(list)
    for r in val:
        porNav[(r.get('datos') or {}).get('nav', '?')].append(r)
    # Dónde se cortan los que eligieron plan y no llegaron al checkout
    corte = collections.Counter()
    for r in val:
        h = r.get('hitos') or {}
        if h.get('plan_elegido') and not h.get('checkout'):
            pasos = r.get('pasos') or []
            ult = pasos[-1]['paso'] if pasos else '?'
            corte[f"{r['resultado']}:{r.get('motivo')}:{ult}"] += 1
    dudas = collections.Counter()
    for r in val:
        h = r.get('hitos') or {}
        if r['resultado'] == 'abandono':
            dudas[(r.get('detalle') or '')[:70]] += 1
    pend = collections.Counter((r.get('datos') or {}).get('pendientesIniciales') for r in val if (r.get('hitos') or {}).get('plan_elegido'))
    planes = collections.Counter((r.get('datos') or {}).get('plan') for r in val if (r.get('datos') or {}).get('plan'))
    reint = collections.Counter((r.get('datos') or {}).get('reintentoEncontro') for r in val if (r.get('datos') or {}).get('reintentoEncontro'))
    return {
        'embudo': embudo(runs),
        'reaperturas': [{'motivo': k[0], 'encontro': k[1], 'veces': v} for k, v in sorted(re.items())],
        'repiteEleccion': {'registros': sum(1 for r in val for f in r.get('fricciones', []) if f['tipo'] == 'repite_eleccion'),
                           'recorridos': sum(1 for r in val if any(f['tipo'] == 'repite_eleccion' for f in r.get('fricciones', [])))},
        'planIncorrecto': sum(1 for r in val for f in r.get('fricciones', []) if f['tipo'] == 'plan_incorrecto'),
        'porNavegacion': {k: {'n': len(v), 'exito': sum(r['resultado'] == 'exito' for r in v), 'abandono': sum(r['resultado'] == 'abandono' for r in v),
                              'fracaso': sum(r['resultado'] == 'fracaso' for r in v), 'checkout': sum(bool((r.get('hitos') or {}).get('checkout')) for r in v),
                              'conductualMediana': q([r['conductualS'] for r in v], .5), 'tecnicoMedianaS': q([r['tecnicoMs'] / 1000 for r in v], .5)} for k, v in sorted(porNav.items())},
        'cambioDePlan': [{'lista': (r.get('datos') or {}).get('listaTrasPlanes'), 'muestra': (r.get('datos') or {}).get('cambioA')} for r in val if (r.get('datos') or {}).get('nav') == 'volver_planes'],
        'corteEntrePlanYCheckout': corte.most_common(),
        'motivosDeAbandono': dudas.most_common(10),
        'pendientesIniciales': sorted(pend.items(), key=lambda x: (x[0] is None, x[0] or 0)),
        'planes': planes,
        'reintentoDePago': reint,
        'decisionConductual': stats([(r.get('datos') or {}).get('decisionConductual') for r in val]),
        'cargaConductual': stats([(r.get('datos') or {}).get('cargaConductual') for r in val if (r.get('hitos') or {}).get('checkout')]),
        'checkoutTecnicoS': stats([(r.get('datos') or {}).get('tCheckout', 0) / 1000 for r in val if (r.get('datos') or {}).get('tCheckout')]),
        'procesoTecnicoS': stats([(r.get('datos') or {}).get('tProceso', 0) / 1000 for r in val if (r.get('datos') or {}).get('tProceso')]),
        'textoBorrado': {'recorridos': sum(1 for r in val if any(f['tipo'] == 'texto_borrado' for f in r.get('fricciones', []))),
                         'porRed': collections.Counter(r['perfil']['red'] for r in val if any(f['tipo'] == 'texto_borrado' for f in r.get('fricciones', []))),
                         'nPorRed': collections.Counter(r['perfil']['red'] for r in val)},
    }


def analizarB(runs):
    val = [r for r in runs if r['resultado'] in ('exito', 'abandono', 'fracaso')]
    inv = collections.defaultdict(lambda: {'veces': 0, 'w': [], 'h': [], 'riesgo': collections.Counter(), 'pisa': collections.Counter(), 'captura': None, 'gap': []})
    tot = collections.Counter()
    for r in val:
        for i in (r.get('datos') or {}).get('inventario', []):
            tot[(i['pantalla'], i['ancho'])] += 1
            for c in i['chicos']:
                k = (i['pantalla'], i['ancho'], c['nombre'], c['cls'])
                e = inv[k]; e['veces'] += 1; e['w'].append(c['w']); e['h'].append(c['h']); e['riesgo'][c['riesgo']] += 1
                if c.get('pisa'): e['pisa'][c['pisa']] += 1
                if c.get('gap') is not None: e['gap'].append(c['gap'])
                if c.get('captura') and not e['captura']: e['captura'] = f"{r['id']}|{c['captura']}"
    filas = []
    for (pant, ancho, nombre, cls), e in inv.items():
        filas.append({'pantalla': pant, 'ancho': ancho, 'control': nombre, 'clase': cls, 'apariciones': e['veces'], 'visitasPantalla': tot[(pant, ancho)],
                      'w': q(e['w'], .5), 'h': q(e['h'], .5), 'separacionMin': min(e['gap']) if e['gap'] else None,
                      'conVecino': e['riesgo']['chico_con_vecino'], 'vecino': e['pisa'].most_common(1)[0][0] if e['pisa'] else None, 'captura': e['captura']})
    filas.sort(key=lambda f: (-f['conVecino'], f['pantalla'], str(f['ancho'])))
    toq = collections.defaultdict(lambda: {'n': 0, 'acierta': 0, 'vacio': 0, 'otro': 0, 'w': [], 'h': [], 'cae': collections.Counter(), 'unaMano': 0, 'fallaUnaMano': 0})
    for r in val:
        um = (r.get('datos') or {}).get('unaMano')
        for t in (r.get('datos') or {}).get('toques', []):
            k = (t['etiqueta'] or '(sin texto)', t['ancho'])
            e = toq[k]; e['n'] += 1; e['w'].append(t['w']); e['h'].append(t['h'])
            if um: e['unaMano'] += 1
            if t['acierta']: e['acierta'] += 1
            elif t['vacio']: e['vacio'] += 1
            else: e['otro'] += 1; e['cae'][t['cae']] += 1
            if um and not t['acierta']: e['fallaUnaMano'] += 1
    tq = [{'control': k[0], 'ancho': k[1], 'toques': e['n'], 'w': q(e['w'], .5), 'h': q(e['h'], .5), 'aciertos': e['acierta'], 'enElVacio': e['vacio'], 'enOtroControl': e['otro'],
           'tasaFallo': pct(e['vacio'] + e['otro'], e['n']), 'caeEn': e['cae'].most_common(2), 'toquesUnaMano': e['unaMano'], 'fallosUnaMano': e['fallaUnaMano']} for k, e in toq.items()]
    tq.sort(key=lambda x: (-(x['tasaFallo'] or 0), x['control']))
    return {'inventario': filas, 'toques': tq}


def analizarC(runs1, runs2):
    val = [r for r in runs1 if r['resultado'] in ('exito', 'abandono', 'fracaso')]
    porCaso = collections.defaultdict(list)
    for r in val:
        porCaso[(r.get('datos') or {}).get('caso')].append(r)
    out = {}
    for caso, rs in porCaso.items():
        obs = collections.defaultdict(list)
        for r in rs:
            for o in (r.get('datos') or {}).get('obs', []):
                obs[o['k']].append(o)
        res = {}
        for k, os_ in obs.items():
            d = {'n': len(os_)}
            for campo in ['paso', 'avanzo', 'conservaCorreo', 'conservaClave', 'conservaNombres', 'conservaFecha', 'nombres', 'fecha', 'sigueAbierto']:
                vals = [o.get(campo) for o in os_ if campo in o]
                if vals: d[campo] = f"{sum(1 for v in vals if v)}/{len(vals)}"
            msgs = collections.Counter(' / '.join((o.get('msg') or {}).get('alerts', [])) or '(sin mensaje)' for o in os_ if 'msg' in o and o.get('msg') is not None)
            if msgs: d['mensajes'] = msgs.most_common(3)
            inval = collections.Counter(','.join((o.get('msg') or {}).get('invalid', [])) or '(ninguno)' for o in os_ if o.get('msg'))
            if inval: d['camposMarcados'] = inval.most_common(3)
            rutas = collections.Counter(o.get('ruta') or o.get('aterriza') for o in os_ if o.get('ruta') or o.get('aterriza'))
            if rutas: d['rutas'] = rutas.most_common(3)
            capt = [o.get('captura') for o in os_ if o.get('captura')]
            if capt: d['captura'] = capt[0]
            res[k] = d
        out[caso] = {'recorridos': len(rs), 'exito': sum(r['resultado'] == 'exito' for r in rs), 'observaciones': res,
                     'textoBorrado': sum(1 for r in rs if any(f['tipo'] == 'texto_borrado' for f in r.get('fricciones', [])))}
    val2 = [r for r in runs2 if r['resultado'] in ('exito', 'abandono', 'fracaso')]
    ing = collections.defaultdict(list)
    for r in val2:
        for o in (r.get('datos') or {}).get('obs', []):
            ing[o['k']].append(o)
    ingreso = {}
    for k, os_ in ing.items():
        d = {'n': len(os_)}
        for campo in ['vio', 'ok', 'conservaCorreo', 'conservaClave']:
            vals = [o.get(campo) for o in os_ if campo in o]
            if vals: d[campo] = f"{sum(1 for v in vals if v)}/{len(vals)}"
        ms = [o['ms'] / 1000 for o in os_ if o.get('ms')]
        if ms: d['segundosHastaElAviso'] = stats(ms)
        msgs = collections.Counter(' / '.join((o.get('msg') or {}).get('alerts', [])) or '(sin mensaje)' for o in os_ if o.get('msg'))
        if msgs: d['mensajes'] = msgs.most_common(3)
        ingreso[k] = d
    return {'registroYDatos': out, 'ingreso': ingreso}


def analizarD(runs1, runs2):
    val = [r for r in runs1 if r['resultado'] in ('exito', 'abandono', 'fracaso')]
    temas = collections.defaultdict(lambda: {'n': 0, 'encontrado': 0, 'donde': collections.Counter(), 'seg': [], 'ejemplo': None})
    porLectura = collections.defaultdict(lambda: collections.Counter())
    for r in val:
        lec = r['perfil']['lectura']
        porLectura[lec]['n'] += 1
        for k, t in ((r.get('datos') or {}).get('temas') or {}).items():
            e = temas[k]; e['n'] += 1
            if t.get('donde'):
                e['encontrado'] += 1; e['donde'][t['donde'] if t['donde'] == 'landing' else t['donde']] += 1; e['seg'].append(t.get('segundos'))
                if not e['ejemplo']: e['ejemplo'] = t.get('texto')
                porLectura[lec][k] += 1
    # los que abandonaron antes de registrar temas cuentan como no encontrado
    nAb = sum(1 for r in val if not (r.get('datos') or {}).get('temas'))
    tm = {k: {'buscaron': e['n'] + nAb, 'encontraron': e['encontrado'], 'pct': pct(e['encontrado'], e['n'] + nAb), 'donde': e['donde'].most_common(), 'segundosMediana': q([s for s in e['seg'] if s is not None], .5), 'ejemplo': e['ejemplo']} for k, e in temas.items()}
    val2 = [r for r in runs2 if r['resultado'] in ('exito', 'abandono', 'fracaso')]
    pp = collections.Counter()
    for r in val2:
        tp = (r.get('datos') or {}).get('tuPublicacion') or {}
        for k in ['verSitio', 'copiar', 'compartirWhatsApp', 'explicaQueSigue']:
            if tp.get(k): pp[k] += 1
        ini = (r.get('datos') or {}).get('inicio') or {}
        for k, v in ini.items():
            if v: pp[f'inicio_{k}'] += 1
    return {'temas': tm, 'abandonaronLeyendoLaLanding': nAb, 'porLectura': {k: dict(v) for k, v in porLectura.items()},
            'postpago': {'n': len(val2), **pp}}


out = {'lotes': {}, 'resumen': {}}
runs = {k: leer(v) for k, v in LOTES.items()}
for k, v in LOTES.items():
    out['lotes'][k] = v
    if runs[k]:
        out['resumen'][k] = resumen(runs[k])
total = [r for rs in runs.values() for r in rs]
out['global'] = resumen(total)
if runs['A']: out['A'] = analizarA(runs['A'])
if runs['B']: out['B'] = analizarB(runs['B'])
if runs['C1'] or runs['C2']: out['C'] = analizarC(runs['C1'], runs['C2'])
if runs['D1'] or runs['D2']: out['D'] = analizarD(runs['D1'], runs['D2'])
out['semillas'] = {k: sorted({r['seed'] for r in rs})[:3] for k, rs in runs.items() if rs}
json.dump(out, open(os.path.join(RES, 'analisis2.json'), 'w'), ensure_ascii=False, indent=1, default=lambda o: dict(o) if isinstance(o, collections.Counter) else str(o))
print(json.dumps({k: {kk: v.get(kk) for kk in ['ejecutados', 'validos', 'exito', 'abandono', 'fracaso', 'errorMotor', 'tasaExito']} for k, v in out['resumen'].items()}, ensure_ascii=False))
