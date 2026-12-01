import { useNavigate } from 'react-router-dom';
import UiIcon from '@/components/shared/UiIcon';

/**
 * «Volver» de una ficha abierta como página: regresa a lo anterior; si es una pestaña nueva, la
 * cierra y queda a la vista el listado desde el que se abrió; y si nada de eso aplica, va al listado.
 */
export default function BotonVolver({ listado }: { listado: string }) {
  const navigate = useNavigate();

  const volver = () => {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    if (window.opener) window.close();
    if (!window.closed) navigate(listado);
  };

  return (
    <button type="button" className="secondary-button boton-volver" onClick={volver}>
      <UiIcon name="arrowRight" /> Volver
    </button>
  );
}
