import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { useAdminFinanzas } from './useAdminFinanzas';
import type { AdminFinanzas } from './useAdminFinanzas';

const FinanzasContext = createContext<AdminFinanzas | null>(null);

export function FinanzasProvider({ children }: { children: ReactNode }) {
  const valor = useAdminFinanzas();
  return <FinanzasContext.Provider value={valor}>{children}</FinanzasContext.Provider>;
}

/** El estado compartido de las vistas de Administración Contable. */
export function useFinanzas(): AdminFinanzas {
  const valor = useContext(FinanzasContext);
  if (!valor) throw new Error('useFinanzas debe usarse dentro de FinanzasProvider');
  return valor;
}
