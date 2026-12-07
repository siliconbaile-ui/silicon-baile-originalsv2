import { createContext, useContext, useEffect, useState } from 'react';

const Session = createContext(null);
const key = 'siliconbaile:prototipo-v4:sesion';
const initial = { saved: [], relations: {}, passport: null, drafts: {}, volume: 75, track: -1, repeat: false, hand: false, messages: [] };
export default function SiliconSession({ children }) {
  const [data, setData] = useState(initial);
  const [ready, setReady] = useState(false);
  const [modal, open] = useState(null);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(key);
      if (saved) setData({ ...initial, ...JSON.parse(saved) });
    } catch { /* The demo also works in memory when storage is unavailable. */ }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) { try { sessionStorage.setItem(key, JSON.stringify(data)); } catch { /* Remain local to this visit. */ } }
  }, [ready, data]);
  const update = (patch) => setData(old => ({ ...old, ...(typeof patch === 'function' ? patch(old) : patch) }));
  const close = () => open(null);
  const setRelation = (id, value) => update(old => ({ relations: { ...old.relations, [id]: value } }));
  return <Session.Provider value={{ data, ready, update, open, close, modal, setRelation }}>{children}</Session.Provider>;
}
export const useSilicon = () => useContext(Session);