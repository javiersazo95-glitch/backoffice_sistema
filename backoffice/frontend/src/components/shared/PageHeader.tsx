import { useLocation } from 'react-router-dom';
import { CabezaVista } from '@/components/vista';

interface PageHeaderProps {
  title: string;
  description: string;
  actions?: React.ReactNode;
  /** Clave en utils/guiasBackoffice.ts; si falta se deduce de la ruta. */
  vista?: string;
}

const POR_RUTA: Array<[string, string, string]> = [
  ['/confianza/mediations', 'conf-mediaciones', 'scale'],
  ['/confianza/validations', 'conf-validaciones', 'fileCheck'],
  ['/confianza/sellers', 'conf-vendedores', 'store'],
  ['/confianza/seguimiento', 'conf-seguimiento', 'clock'],
  ['/confianza/captadores', 'conf-captadores', 'users'],
  ['/confianza/fichas', 'conf-fichas', 'clipboard'],
  ['/confianza/feedback', 'conf-feedback', 'message'],
];

/** Encabezado de página: delega en el marco común (título, ayuda «¿Qué es esto?» y acciones). */
export default function PageHeader({ title, description, actions, vista }: PageHeaderProps) {
  const { pathname } = useLocation();
  const hit = POR_RUTA.find(([ruta]) => pathname.startsWith(ruta));
  return <CabezaVista vista={vista ?? hit?.[1] ?? ''} titulo={title} bajada={description} icono={hit?.[2] ?? 'dashboard'} accion={actions} />;
}
