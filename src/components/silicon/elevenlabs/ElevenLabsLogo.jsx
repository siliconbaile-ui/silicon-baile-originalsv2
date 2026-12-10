// Official ElevenLabs marks. The logotype in use is the ElevenLabs Grants lockup; the 11 symbol stays for plates.
import grantsLogo from '@/assets/marcas/elevenlabs-grants.png?no-inline';

export default function ElevenLabsLogo({ variant = 'wordmark', className = '' }) {
  if (variant === 'symbol') {
    return <svg viewBox="348 292 180 292" className={className} fill="currentColor" role="img" aria-label="ElevenLabs">
      <path d="M468 292H528V584H468V292Z" /><path d="M348 292H408V584H348V292Z" />
    </svg>;
  }
  return <span className={`sb-el-mark ${className}`}><img src={grantsLogo} alt="ElevenLabs Grants" /></span>;
}