import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listVideosPrivados, verVideoPrivado } from '@/lib/musica.functions';
import { useAudio } from '@/lib/audio-engine';

export default function VideosPrivados() {
  const { pausar } = useAudio();
  const lista = useQuery({ queryKey: ['videos-privados-alfi'], queryFn: () => listVideosPrivados(), retry: false });
  const [video, setVideo] = useState(null);
  const [error, setError] = useState('');
  const abrir = async item => {
    try { setError(''); const { url } = await verVideoPrivado({ data: { id: item.id } }); setVideo({ ...item, url }); }
    catch { setError('No se pudo abrir el original. Intenta de nuevo.'); }
  };
  if (!lista.data?.length) return null;
  return <section className="sb-ctl-editor p-4 grid gap-3" aria-label="Vídeos privados de Alfi">
    <h2 className="sb-ctl-label">Vídeos originales · revisión privada</h2>
    <p className="sb-note">No están publicados ni forman parte de la mezcla de audio.</p>
    <div className="grid max-h-72 gap-2 overflow-auto">
      {lista.data.map(item => <button className="sb-btn text-left" key={item.id} onClick={() => abrir(item)}>{item.titulo}</button>)}
    </div>
    {error && <p role="alert">{error}</p>}
    {video && <div className="grid gap-2"><h3>{video.titulo}</h3><video key={video.id} src={video.url} controls playsInline preload="metadata" onPlay={pausar} className="w-full max-h-96 rounded-lg" /><button className="sb-btn" onClick={() => setVideo(null)}>Cerrar vídeo</button></div>}
  </section>;
}

