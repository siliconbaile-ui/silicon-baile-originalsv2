import { Component, lazy, Suspense, useEffect, useState } from 'react';

function Espera({ error, nombre, reintentar, salida }) {
  const [demora, marcar] = useState(false);
  useEffect(() => {
    if (error) return;
    const reloj = setTimeout(() => marcar(true), 8000);
    return () => clearTimeout(reloj);
  }, [error]);
  return <div className="sb-fallo-nave">
    <p role={error ? 'alert' : 'status'}>{error ? 'No se pudo abrir ' + nombre + '.'
      : demora ? 'La carga está tardando más de lo habitual.' : 'Abriendo ' + nombre + '…'}</p>
    {(error || demora) && <button className="sb-btn" onClick={reintentar}>Reintentar</button>}
    {salida ? <button className="sb-btn" onClick={salida}>Volver al salón</button>
      : <a className="sb-btn" href="#radio">Volver a Orbital Radio</a>}
  </div>;
}

// React.lazy memoriza también los rechazos. El nuevo intento cambia solo esta etapa.
export default class EtapaNave extends Component {
  state = { error: false, Vista: lazy(this.props.cargar), intento: 0 };
  static getDerivedStateFromError() { return { error: true }; }
  reintentar = () => this.setState(({ intento }) => ({
    error: false, Vista: lazy(this.props.cargar), intento: intento + 1,
  }));
  render() {
    const { nombre = 'la nave', salida, parametros } = this.props;
    const { Vista, error, intento } = this.state;
    const aviso = <Espera error={error} nombre={nombre} reintentar={this.reintentar} salida={salida}/>;
    if (error) return aviso;
    return <Suspense key={intento} fallback={aviso}><Vista {...parametros}/></Suspense>;
  }
}
