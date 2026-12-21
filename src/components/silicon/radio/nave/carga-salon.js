// Solo un montaje puede controlar el lienzo. Un módulo tardío no debe
// desplazar a quien ya eligió seguir por el mapa o salir del salón.
export function cargarEscena({ canvas, cargar, motor, opciones, estado, plazo = 12000 }) {
  let vigente = true;
  let perdido = false;
  const espera = setTimeout(() => fallar('demora'), plazo);
  function fallar(motivo) {
    if (!vigente) return;
    vigente = false;
    clearTimeout(espera);
    estado(motivo);
  }
  function perder(evento) {
    if (!vigente) return;
    evento.preventDefault();
    perdido = true;
    motor.current?.frenar();
    estado('interrumpido');
  }
  function restaurar() {
    if (!vigente || !perdido || !motor.current) return;
    perdido = false;
    estado('3d');
    motor.current.invalidar();
  }
  cargar().then(({ montarSalon }) => {
    if (!vigente) return;
    clearTimeout(espera);
    motor.current = montarSalon(canvas, opciones, perder);
    // Three.js ya registró su propia restauración del contexto.
    canvas.addEventListener('webglcontextrestored', restaurar);
    if (!perdido) estado('3d');
  }).catch(() => fallar('fallo'));
  return () => {
    vigente = false;
    clearTimeout(espera);
    canvas.removeEventListener('webglcontextrestored', restaurar);
    motor.current?.eliminar();
    motor.current = null;
  };
}
