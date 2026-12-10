const porPagina = 12;
const normalizar = texto => String(texto ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
const campos = ['pais', 'sector', 'etapa'];
const orden = new Intl.Collator('es', { sensitivity: 'base' });

export function vistaDirectorio(fichas, filtros = {}) {
  const opciones = Object.fromEntries(campos.map(campo => [
    campo, [...new Set(fichas.map(f => f[campo]).filter(Boolean))].sort(orden.compare),
  ]));
  const interes = normalizar(filtros.interes);
  const consulta = normalizar(filtros.q);
  const resultados = fichas.filter(f => campos.every(c => !filtros[c] || f[c] === filtros[c])
    && normalizar(f.busca).includes(interes)
    && normalizar([f.nombre, f.actividad, f.pais, f.sector, f.busca].join(' ')).includes(consulta));
  const paginas = Math.max(1, Math.ceil(resultados.length / porPagina));
  const pagina = Math.max(1, Math.min(paginas, Number(filtros.pagina) || 1));
  return { opciones, total: resultados.length, paginas, pagina, items: resultados.slice((pagina - 1) * porPagina, pagina * porPagina) };
}
