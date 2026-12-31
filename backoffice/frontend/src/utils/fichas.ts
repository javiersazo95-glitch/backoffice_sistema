/**
 * Las fichas (tienda, taller, automotora y comprador) se abren en otra pestaña del navegador. Sin `noopener` a
 * propósito: son rutas propias y así la pestaña nueva hereda la sesión cuando no se marcó
 * «Mantener sesión». Si el navegador bloquea la pestaña, se abre en la misma.
 */
function abrirEnPestana(ruta: string) {
  const destino = `${import.meta.env.BASE_URL}${ruta}`;
  if (!window.open(destino, '_blank')) window.location.assign(destino);
}

export function abrirFichaTienda(id: number) {
  abrirEnPestana(`confianza/ficha-tienda/${id}`);
}

export function abrirFichaTaller(id: number, pestana?: string) {
  abrirEnPestana(`confianza/ficha-taller/${id}${pestana ? `?pestana=${encodeURIComponent(pestana)}` : ''}`);
}

export function abrirFichaAutomotora(id: number, pestana?: string) {
  abrirEnPestana(`confianza/ficha-automotora/${id}${pestana ? `?pestana=${encodeURIComponent(pestana)}` : ''}`);
}

export function abrirFichaComprador(id: number, pestana?: string) {
  abrirEnPestana(`confianza/ficha-comprador/${id}${pestana ? `?pestana=${encodeURIComponent(pestana)}` : ''}`);
}
