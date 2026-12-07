export const ESTADOS = [['bloqueado', 'Bloqueado'], ['pendiente', 'Pendiente'], ['en_diseno', 'En diseño'], ['en_desarrollo', 'En desarrollo'], ['en_revision', 'En revisión'], ['verificado', 'Verificado']];
export const ESTADO_KEYS = ESTADOS.map(([key]) => key);
export const ESTADO_LABEL = Object.fromEntries(ESTADOS);
// LED colour (background) plus glow (currentColor) for each status.
export const ESTADO_DOT = {
  bloqueado: 'bg-destructive text-destructive',
  pendiente: 'bg-muted-foreground text-muted-foreground',
  en_diseno: 'bg-lilac text-lilac',
  en_desarrollo: 'bg-chart-4 text-chart-4',
  en_revision: 'bg-amber text-amber',
  verificado: 'bg-mint text-mint',
};
export const ESTADO_BAR = { bloqueado: 'bg-destructive', pendiente: 'bg-muted-foreground', en_diseno: 'bg-lilac', en_desarrollo: 'bg-chart-4', en_revision: 'bg-amber', verificado: 'bg-mint' };