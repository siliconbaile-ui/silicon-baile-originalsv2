// Official ElevenLabs marks. The logotype in use is the ElevenLabs Grants lockup; the 11 symbol stays for plates.
const GRANTS = 'https://base44.app/api/apps/6b15f1edda67264c4d534193/files/mp/public/6b15f1edda67264c4d534193/59c012e720d48d144f6e5a973a9da633_elevenlabs-grants.jpeg';

export default function ElevenLabsLogo({ variant = 'wordmark', className = '' }) {
  if (variant === 'symbol') {
    return <svg viewBox="348 292 180 292" className={className} fill="currentColor" role="img" aria-label="ElevenLabs">
      <path d="M468 292H528V584H468V292Z" /><path d="M348 292H408V584H348V292Z" />
    </svg>;
  }
  return <span className={`sb-el-mark ${className}`}><img src={GRANTS} alt="ElevenLabs Grants" /></span>;
}