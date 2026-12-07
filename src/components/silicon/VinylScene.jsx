import Artwork from '@/components/silicon/Artwork';
import Waveform from '@/components/silicon/Waveform';
export default function VinylScene({ large = false }) {
  return <div className={`sb-vinyl-scene ${large ? 'sb-radio-hero' : ''}`} aria-hidden="true">
    <Artwork kind="orbital" className="sb-vinyl-bg" />
    {large && <Waveform className="sb-sky-wave" />}
    <div className="sb-record"><div className="sb-record-label"><span>SILICONBAILE</span><small>ORIGINALS</small></div></div>
    <div className="sb-orbit-line" />
  </div>;
}