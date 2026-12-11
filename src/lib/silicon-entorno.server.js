export function esRamaConDatosDePrueba(request, version = import.meta.env?.VITE_BASE44_FUNCTIONS_VERSION) {
  if (request.headers.get('x-data-env') !== 'dev') return false;
  const host = new URL(request.url).hostname;
  const app = request.headers.get('base44-app-id');
  if (app === 'fixture-sdd-local') return host === '127.0.0.1';
  if (app !== '6b15f1edda67264c4d534193') return false;
  // Base44 may forward SSR through an internal hostname. The build version is platform configuration.
  return /^branch:[a-f0-9]{24}$/.test(version || '')
    || /^preview(?:-sandbox)?--6b15f1edda67264c4d534193--b-[a-f0-9]+\.base44\.app$/.test(host);
}

export const titularMemoriaAura = (userId, request) => esRamaConDatosDePrueba(request) ? 'dev:' + userId : userId;
