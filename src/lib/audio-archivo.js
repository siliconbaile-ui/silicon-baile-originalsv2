const TIPOS = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', webm: 'audio/webm' };

export const mimeDe = file => file.type || TIPOS[file.name.split('.').pop()?.toLowerCase()] || '';

// Fingerprint of the exact bytes delivered, computed before upload: proves the original was not regenerated.
export async function huellaSha256(file) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

export function medirDuracion(file) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file);
    const audio = document.createElement('audio');
    const fin = valor => { URL.revokeObjectURL(url); resolve(valor); };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => fin(Number.isFinite(audio.duration) ? Math.round(audio.duration * 10) / 10 : null);
    audio.onerror = () => fin(null);
    audio.src = url;
  });
}