export const startups = [
  { id: 'andes', name: 'AndesAI', country: 'Chile', sector: 'Inteligencia artificial', stage: 'Seed', short: 'IA aplicada a operación y servicio.', about: 'IA aplicada a operación y servicio en empresas de la región.', needs: ['Clientes', 'Alianzas', 'Inversión', 'Piloto'] },
  { id: 'bio', name: 'BioCircular', country: 'Colombia', sector: 'Cleantech', stage: 'Serie A', short: 'Soluciones circulares para la industria.', about: 'Soluciones circulares para recuperar materiales y reducir residuos en la industria.', needs: ['Alianzas', 'Clientes', 'Piloto'] },
  { id: 'latam', name: 'LatamPay', country: 'México', sector: 'Fintech', stage: 'Pre-Seed', short: 'Pagos y finanzas para pymes.', about: 'Herramientas de pagos y finanzas para pequeñas empresas de América Latina.', needs: ['Inversión', 'Piloto', 'Alianzas'] },
  { id: 'agro', name: 'AgroVista', country: 'Perú', sector: 'AgTech', stage: 'Seed', short: 'Datos y productividad para el agro.', about: 'Datos del campo para acompañar a productores y mejorar la productividad agrícola.', needs: ['Clientes', 'Piloto', 'Alianzas'] },
];
export const schedule = [
  ['00:00', 'Deep Space', 'Una selección nocturna de texturas orbitales.', 'deep'],
  ['06:00', 'Startup Morning', 'Noticias, radar y actualidad empresarial.', 'morning'],
  ['09:00', 'Founders On Air', 'Entrevistas y capítulos de startups.', 'founders'],
  ['12:00', 'Orbital Sessions', 'Música y conversaciones desde la cabina.', 'sessions'],
  ['15:00', 'Technology & Business', 'Tecnología y negocio en América Latina.', 'business'],
  ['18:00', 'The Club Live', 'Una mesa moderada con la comunidad.', 'club'],
  ['21:00', 'Astroturista Night', 'El cierre musical de DJ Astroturista.', 'night'],
];
export const tracks = [['Orbital Flow', '05:12'], ['Latam Púlsar', '04:48'], ['Deep Andes', '06:20']];
export const people = [
  { id: 'lya', name: 'Lya', role: 'Anfitriona y estrategia' },
  { id: 'alfi', name: 'Alfi', role: 'Negocio y tecnología' },
  { id: 'robot', name: 'Agente Invitado', role: 'AndesAI' },
];
export const conversation = [
  { id: 'm1', who: 'lya', author: 'Lya', role: 'Moderadora', time: '10:02', text: 'Bienvenidos a la mesa. Hoy conversaremos sobre cómo la IA está acelerando el crecimiento de startups en la región.' },
  { id: 'm2', who: 'alfi', author: 'Alfi', time: '10:04', text: 'Para partir, ¿qué oportunidades concretas ven en sus sectores durante los próximos 12 meses?' },
  { id: 'm3', who: 'robot', author: 'Agente Invitado', role: 'AndesAI', time: '10:06', text: 'En nuestro caso, vemos una demanda creciente por soluciones de IA aplicada a operación y servicio, especialmente en pymes.' },
];
export const sessions = [['Mesa de inversión en Latam', 'Martes', 'mesa moderada'], ['Agentes en la industria creativa', 'Jueves', 'capítulo']];
export const networkTabs = [['Directorio', '/'], ['Mis conexiones', '/mis-conexiones'], ['Solicitudes', '/solicitudes'], ['Mi Startup Passport', '/mi-startup-passport']];
export const passportTabs = [['Resumen', '/'], ['Capítulo', '/startup-connect/capitulo'], ['Agente', '/startup-connect/agente'], ['Conexiones', '/startup-connect/conexiones']];
export const roomTabs = [['Conversación', '/agent-connect'], ['Permisos', '/agent-connect/permisos'], ['Cola de invitados', '/agent-connect/cola'], ['Sesiones próximas', '/agent-connect/sesiones']];
export const headFor = (title) => () => ({ meta: [{ title: `${title} | SiliconBaile Originals` }, { name: 'description', content: 'Prototipo de SiliconBaile Originals. Radio, startups y comunidad con datos de ejemplo.' }] });
export function networkSearch(input) {
  const filtros = Object.fromEntries(['empresa', 'pais', 'sector', 'etapa', 'interes', 'q'].filter(key => typeof input[key] === 'string' && input[key].trim()).map(key => [key, input[key].slice(0, 100)]));
  if (/^[1-9]\d{0,2}$/.test(String(input.pagina))) filtros.pagina = Number(input.pagina);
  return filtros;
}
export const offline = { title: 'La estación está preparando su primera emisión', description: 'Orbital Radio emite en continuo desde la cabina en cuanto haya originales autorizados en el catálogo.', items: ['Sin originales autorizados en el catálogo todavía.', 'La señal externa para varios oyentes es opcional.'] };