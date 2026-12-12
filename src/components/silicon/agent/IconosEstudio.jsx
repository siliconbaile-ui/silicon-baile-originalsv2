// Trazados de Podcast Factory y Agent Connect del kit de marca v4 de SiliconBaile Originals.
function Icono({ children }) {
  return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none"
    stroke="#E8A87C" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
}

export function IconoPodcast() {
  return <Icono>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" />
  </Icono>;
}

export function IconoAgentConnect() {
  return <Icono>
    <circle cx="12" cy="12" r="3" />
    <circle cx="5" cy="6" r="2" /><circle cx="19" cy="6" r="2" />
    <circle cx="5" cy="18" r="2" /><circle cx="19" cy="18" r="2" />
    <path d="M6.7 7.3l3 2.7m7.6-2.7-3 2.7M6.7 16.7l3-2.7m7.6 2.7-3-2.7" />
  </Icono>;
}
