import atacama from '@/components/silicon/art/orbital-atacama-820.jpg?no-inline';
import atacamaWide from '@/components/silicon/art/orbital-atacama-1600.jpg?no-inline';
import Artwork from '@/components/silicon/Artwork';
import Waveform from '@/components/silicon/Waveform';
import LiveWaveform from '@/components/silicon/player/LiveWaveform';
import { useAudio } from '@/lib/audio-engine';

// The record spins and the wave reads the real signal only while audio is effectively playing.
export default function VinylScene({ large = false }) {
  const { status, analyser } = useAudio();
  const playing = status === 'playing';
  return <div className={`sb-vinyl-scene ${large ? 'sb-radio-hero' : ''}`} aria-hidden="true">
    {large
      ? <img className="sb-vinyl-bg" src={atacama} srcSet={`${atacama} 820w, ${atacamaWide} 1600w`}
        sizes="(max-width: 760px) 100vw, (max-width: 950px) 62vw, 54vw"
        width="1600" height="800" alt="" fetchPriority="high" decoding="async" draggable={false} />
      : <Artwork kind="orbital" className="sb-vinyl-bg" />}
    {large && (playing && analyser() ? <LiveWaveform className="sb-sky-wave is-live" /> : <Waveform className="sb-sky-wave is-idle" />)}
    <div className={`sb-record ${playing ? 'is-spinning' : ''}`}><div className="sb-record-label"><span>SILICONBAILE</span><small>ORIGINALS</small></div></div>
    <div className="sb-orbit-line" />
  </div>;
}