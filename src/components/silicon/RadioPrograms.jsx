import Artwork from '@/components/silicon/Artwork';
import { schedule } from '@/lib/silicon-data';
import { useSilicon } from '@/lib/silicon-session';
export default function RadioPrograms() {
  const { open } = useSilicon();
  return <div className="sb-programs">{[1, 2].map((index, i) => {
    const [time, name, about] = schedule[index];
    return <button key={name} type="button" className={`sb-program ${i ? 'next' : ''}`} onClick={() => open({ title: name, description: about, items: [`Programación de ejemplo: ${time} a ${schedule[index + 1][0]} (America/Santiago).`, 'No se está emitiendo este programa.'] })}><Artwork kind={i ? 'latam' : 'agro'} /><span><small>{i ? 'A continuación · ejemplo' : 'Programa · ejemplo'}</small><strong>{name}</strong><span className="block text-[.84em]">{about}</span></span></button>;
  })}</div>;
}