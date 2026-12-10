const ESPERA = 8000;

const estacionDe = (json, url) => {
  if (!Array.isArray(json)) return json;
  const codigo = new URL(url).pathname.split('/').filter(Boolean).pop();
  return json.find(s => s.station?.shortcode === codigo) ?? json[0];
};

// Reads the public status endpoint: AzuraCast /api/nowplaying[/station] or Icecast /status-json.xsl.
async function leerEstado(proveedor, url) {
  const res = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(ESPERA) });
  if (!res.ok) throw new Error(`respondió ${res.status}`);
  const json = await res.json();
  if (proveedor === 'azuracast') {
    const s = estacionDe(json, url);
    const song = s?.now_playing?.song;
    return { online: Boolean(s?.is_online), oyentes: s?.listeners?.current ?? null, ahora: song ? [song.artist, song.title].filter(Boolean).join(' — ') : '', stream: s?.station?.listen_url || '' };
  }
  const fuentes = [json?.icestats?.source ?? []].flat();
  return { online: fuentes.length > 0, oyentes: fuentes[0]?.listeners ?? null, ahora: fuentes[0]?.title || '', stream: fuentes[0]?.listenurl || '' };
}

// Opens the mount, checks it delivers audio with CORS, then closes it without consuming the stream.
async function probarMontaje(url) {
  const res = await fetch(url, { headers: { 'Icy-MetaData': '0' }, signal: AbortSignal.timeout(ESPERA) });
  const tipo = res.headers.get('content-type') || '';
  const cors = Boolean(res.headers.get('access-control-allow-origin'));
  await res.body?.cancel();
  return { ok: res.ok && /audio|ogg|mpeg|aac/.test(tipo), tipo, cors };
}

// Checks the signal and stores the result. Scheduled runs (soloCambios) log only when the state changes.
export async function verificarYRegistrar(e, { actor, momento, soloCambios = false }) {
  const [senal] = await e.SenalRadio.list('-updated_date', 1);
  if (!senal || (!senal.url_stream && !senal.url_estado)) return null;
  const r = await comprobarSenal(senal);
  await e.SenalRadio.update(senal.id, { estado: r.estado, ultima_verificacion: momento, detalle_verificacion: r.detalle_verificacion, oyentes: r.oyentes ?? undefined, cors_ok: r.cors_ok, ahora_suena: r.ahora_suena, url_stream: r.url_stream });
  const cambio = senal.estado !== r.estado;
  if (!soloCambios || cambio) await e.EventoEstacion.create({
    tipo: 'verificacion', titulo: r.estado === 'verificada' ? 'Montaje de audio accesible' : 'El montaje no pasó la comprobación de acceso', detalle: r.detalle_verificacion,
    severidad: r.estado === 'verificada' ? 'info' : 'aviso', estado: 'registrada', momento, actor,
  });
  if (soloCambios && cambio && senal.publica && r.estado === 'sin_respuesta') await e.EventoEstacion.create({
    tipo: 'contingencia', titulo: 'Señal pública sin respuesta', detalle: `La vigilancia automática detectó la caída. ${r.detalle_verificacion}`, severidad: 'critica', estado: 'abierta', momento, actor,
  });
  return { estado: r.estado, detalle: r.detalle_verificacion, cambio };
}

export async function comprobarSenal(senal) {
  const notas = [];
  let estado = { online: false, oyentes: null, ahora: '', stream: '' };
  if (senal.url_estado) {
    try { estado = await leerEstado(senal.proveedor, senal.url_estado); notas.push(estado.online ? 'La API de estado informa la estación en línea.' : 'La API de estado informa la estación fuera de línea.'); }
    catch (err) { notas.push(`API de estado: ${err.name === 'TimeoutError' ? 'sin respuesta en 8 s' : err.message}.`); }
  }
  const stream = senal.url_stream || (estado.stream.startsWith('https://') ? estado.stream : '');
  let montaje = { ok: false, tipo: '', cors: false };
  if (stream) {
    try {
      montaje = await probarMontaje(stream);
      notas.push(montaje.ok ? `El montaje responde con tipo ${montaje.tipo}. Falta comprobar decodificación y avance.` : `El montaje no entregó audio (${montaje.tipo || 'sin tipo'}).`);
      if (montaje.ok && !montaje.cors) notas.push('Falta la cabecera CORS: el navegador no puede reproducir ni analizar la señal con seguridad.');
    } catch (err) { notas.push(`Montaje: ${err.name === 'TimeoutError' ? 'sin respuesta en 8 s' : err.message}.`); }
  } else notas.push('No hay una URL https de escucha.');
  const verificada = montaje.ok && montaje.cors && (!senal.url_estado || estado.online);
  return { estado: verificada ? 'verificada' : 'sin_respuesta', detalle_verificacion: notas.join(' '), oyentes: estado.oyentes, cors_ok: montaje.cors, ahora_suena: estado.ahora, url_stream: stream };
}