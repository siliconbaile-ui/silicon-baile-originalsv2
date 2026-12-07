export const ESTADOS = [['bloqueado', 'Bloqueado'], ['pendiente', 'Pendiente'], ['en_diseno', 'En diseño'], ['en_desarrollo', 'En desarrollo'], ['en_revision', 'En revisión'], ['verificado', 'Verificado']];
export const ESTADO_KEYS = ESTADOS.map(([key]) => key);
export const ESTADO_LABEL = Object.fromEntries(ESTADOS);
export const ESTADO_TONE = {
  bloqueado: 'border-destructive/70 text-destructive bg-destructive/10',
  pendiente: 'border-border text-muted-foreground bg-muted/40',
  en_diseno: 'border-lilac/60 text-lilac bg-lilac/10',
  en_desarrollo: 'border-lilac/60 text-lilac bg-lilac/10',
  en_revision: 'border-amber/60 text-amber bg-amber/10',
  verificado: 'border-mint/60 text-mint bg-mint/10',
};