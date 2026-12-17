import { ThemeProvider, useTheme } from 'next-themes';
import { Sun, Moon } from 'lucide-react';

const storageKey = 'sb-astra-theme';
/** @type {['class', 'data-theme']} */
const attributes = ['class', 'data-theme'];

// El documento SSR fija la paleta antes de cargar CSS, incluso en un marco sin almacenamiento.
export const themeInit = `(function () {
  var root = document.documentElement, theme;
  try { theme = localStorage.getItem('${storageKey}'); } catch (e) {}
  if (theme !== 'dark' && theme !== 'light') {
    theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  root.dataset.theme = theme;
  root.classList.add(theme);
})();`;

/** @param {{children: import('react').ReactNode}} props */
export function AstraTheme({ children }) {
  return <ThemeProvider storageKey={storageKey} attribute={attributes}
    defaultTheme="system" enableSystem disableTransitionOnChange>
    {children}
  </ThemeProvider>;
}

export function ThemeToggle() {
  const { setTheme } = useTheme();
  // El mismo HTML en el servidor y al hidratar. CSS muestra solo la acción disponible.
  return <button type="button" className="sb-theme-toggle"
    onClick={() => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark')}>
    <span className="sb-to-light"><Sun size={16} strokeWidth={1.5} aria-hidden="true" /><span className="sr-only">Cambiar a modo claro</span></span>
    <span className="sb-to-dark"><Moon size={16} strokeWidth={1.5} aria-hidden="true" /><span className="sr-only">Cambiar a modo oscuro</span></span>
  </button>;
}
