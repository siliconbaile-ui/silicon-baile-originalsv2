export const TITULO = 'Bitácora 01 · La Tierra por la ventana';
export const etapas = [
  { id: 'cabina', nombre: 'Cabina', entrada: 0, titulo: 'La Tierra por la ventana', pista: 'CAB-01 · Ambiente de cabina · 58 BPM',
    nota: 'Ficción sonora de B2Bytes. Lya y Alfi son los personajes digitales de esta travesía.', fuentes: [] },
  { id: 'luna', nombre: 'Luna', entrada: 2, titulo: 'Una Tierra que amanece', pista: 'LUN-01 · Vidrio y silencio',
    nota: 'Bill Anders fotografió la Tierra desde el Apolo 8 el 24 de diciembre de 1968.',
    fuentes: [{ titulo: 'NASA · Earthrise', url: 'https://science.nasa.gov/resource/apollo-8s-iconic-earthrise/' }] },
  { id: 'saturno', nombre: 'Saturno', entrada: 4, titulo: 'El sonido de Titán', pista: 'SAT-01 · Ambient dub · 72 BPM',
    nota: 'Cassini orbitó Saturno durante trece años. La ESA reconstruyó los sonidos del descenso a partir de muestras de Huygens.',
    fuentes: [{ titulo: 'NASA · Cassini', url: 'https://science.nasa.gov/mission/cassini/' },
      { titulo: 'ESA · Huygens', url: 'https://www.esa.int/Science_Exploration/Space_Science/Cassini-Huygens/Sounds_of_an_alien_world' }] },
  { id: 'voyager', nombre: 'Interestelar', entrada: 7, titulo: 'Un disco para el universo', pista: 'VOY-01 · Tres notas analógicas',
    nota: 'Cada Voyager lleva un disco con sonidos e imágenes de la Tierra. Voyager 1 entró en el espacio interestelar en 2012.',
    fuentes: [{ titulo: 'NASA · Voyager', url: 'https://science.nasa.gov/mission/voyager/mission-overview/' },
      { titulo: 'NASA · Disco de Oro', url: 'https://science.nasa.gov/mission/voyager/golden-record/' }] },
];

export const parlamentos = [
  { papel: 'Lya', pausa: 450, texto: "Hola, soy Lya, la agente de a bordo. Si recién entraste, ponte cómodo. Puedes escuchar, leer o abrir una conversación con nosotros. La nave sigue su curso." },
  { papel: 'Alfi', pausa: 1250, texto: "Y yo soy Alfi, tu DJ Astroturista. Esto es Silicon Baile Originals, desde B2Bytes. Hoy traigo tres naves y un disco que se fue de la Tierra. Partamos por la ventana izquierda." },
  { papel: 'Lya', pausa: 600, texto: "Nochebuena de 1968. El Apolo 8 orbita la Luna y William Anders alcanza a fotografiar la Tierra sobre el horizonte lunar. A esa imagen le decimos Earthrise." },
  { papel: 'Alfi', pausa: 1800, texto: "Desde acá, la Tierra cabe entera detrás de un dedo. Y abajo está todo: lo que nos urge, la mesa donde almorzamos, la gente con la que quedamos de hablar. Dejemos la vista un segundo." },
  { papel: 'Alfi', pausa: 420, texto: "Cambiamos de ventana. Esos anillos son Saturno. Cassini pasó trece años estudiando el planeta y sus lunas. Y llevaba una pasajera: Huygens." },
  { papel: 'Lya', pausa: 490, texto: "La sonda europea se separó y descendió a Titán. Durante la bajada, sus instrumentos registraron parte de lo que habría oído una persona en ese viaje." },
  { papel: 'Alfi', pausa: 1530, texto: "Nos faltan oídos para imaginar ese lugar. Qué buena idea llevar un micrófono." },
  { papel: 'Lya', pausa: 690, texto: "Las dos Voyager cargan un disco dorado. NASA reunió sonidos e imágenes de la Tierra como un mensaje para quien pudiera encontrarlas. Voyager 1 entró al espacio interestelar en 2012." },
  { papel: 'Alfi', pausa: 750, texto: "Un disco para alguien que tal vez ni siquiera use oídos. Si armaras el de hoy, ¿qué sonido llevarías? Yo guardaría ese rato en que baja la música y todavía se escucha a la gente conversando." },
  { papel: 'Lya', pausa: 930, texto: "Puedes preguntarnos por alguna nave o quedarte mirando. Vamos a seguir flotando un rato." },
  { papel: 'Alfi', pausa: 1150, texto: "Silicon Baile Originals. Bitácora uno: La Tierra por la ventana. Nos pillamos a bordo." },
];

export const etapaDe = turno => etapas.findLastIndex(e => e.entrada <= turno);
export const dos = numero => String(numero).padStart(2, '0');
export const guion = parlamentos.map(p => (p.papel === 'Lya' ? 'A: ' : 'B: ') + p.texto).join('\n');
export const fichaPiloto = { titulo: TITULO, guion, fuentes: etapas.flatMap(e => e.fuentes) };
export const MARCA_PILOTO = 'B2Bytes · Bitácora 01 · Solo borrador';
export const esPiloto = c => c?.objetivo === MARCA_PILOTO;

export function leerPosicion(valor) {
  const n = Number(valor);
  return Number.isInteger(n) && n >= 0 && n < parlamentos.length ? n : 0;
}

// Solo texto deliberadamente seleccionado del visitante. Las respuestas y el audio no forman parte del borrador.
export function agregarNota(actual, frase) {
  const texto = frase?.quien === 'tu' && !frase.archivos?.length && frase.texto?.trim();
  if (!texto || texto.length > 1200) throw new Error('Elige una intervención tuya de hasta 1.200 caracteres sin adjuntos.');
  const limpia = texto.replace(/\s+/gu, ' ');
  const lineas = actual.trim() ? actual.trim().split('\n') : [];
  if (lineas.includes(limpia)) return actual;
  const nota = [...lineas, limpia].join('\n');
  if (nota.length > 1200) throw new Error('Revisa las notas antes de agregar otra intervención. Máximo 1.200 caracteres.');
  return nota;
}
