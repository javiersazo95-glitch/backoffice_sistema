import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as sellersApi from '@/api/sellers';
import { fetchAllPages } from '@/utils/pagination';
import type {
  SellerFilterRequest,
  SuspendSellerRequest,
} from '@/types/seller';

export function useSellers(filter?: SellerFilterRequest) {
  return useQuery({
    queryKey: ['sellers', filter],
    queryFn: () => sellersApi.getSellers(filter),
  });
}

/** Padron completo de tiendas, recorriendo todas las paginas del backend. */
export function useAllSellers() {
  return useQuery({
    queryKey: ['sellers', 'all'],
    queryFn: () => fetchAllPages((page, size) => sellersApi.getSellers({ page, size })),
  });
}

/** Los ids de las tiendas cuyo plan está en ese estado; la lista los cruza con el padrón ya cargado. */
export function useSellerIdsPorPlan(plan: string | null) {
  return useQuery({
    queryKey: ['sellers', 'por-plan', plan],
    queryFn: async () => {
      const { content } = await fetchAllPages((page, size) => sellersApi.getSellers({ plan: plan!, page, size }));
      return new Set(content.map((seller) => seller.id));
    },
    enabled: plan !== null,
  });
}

export function useSeller(id: number) {
  return useQuery({
    queryKey: ['seller', id],
    queryFn: () => sellersApi.getSellerById(id),
    enabled: !!id,
  });
}

export function useSuspendSeller() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: SuspendSellerRequest }) =>
      sellersApi.suspendSeller(id, data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['sellers'] });
      // La suspension crea un caso en "Cuentas bloqueadas" y cierra las mediaciones de sus pedidos cancelados.
      queryClient.invalidateQueries({ queryKey: ['mediations'] });
      queryClient.invalidateQueries({ queryKey: ['seller', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['audits'] });
      queryClient.invalidateQueries({ queryKey: ['seller-block-history', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
  });
}

export function useSellerTickets(id: number) {
  return useQuery({
    queryKey: ['seller-tickets', id],
    queryFn: () => sellersApi.getSellerTickets(id),
    enabled: !!id,
  });
}

export function useSellerDocuments(id: number) {
  return useQuery({
    queryKey: ['seller-documents', id],
    queryFn: () => sellersApi.getSellerDocuments(id),
    enabled: !!id,
  });
}

export function useSellerRetiros(id: number) {
  return useQuery({
    queryKey: ['seller-retiros', id],
    queryFn: () => sellersApi.getSellerRetiros(id),
    enabled: !!id,
  });
}
