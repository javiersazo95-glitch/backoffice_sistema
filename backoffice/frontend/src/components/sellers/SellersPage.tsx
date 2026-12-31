import { useEffect, useMemo, useState } from 'react';
import { fetchAllPages } from '@/utils/pagination';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import * as sellersApi from '@/api/sellers';
import * as mediationsApi from '@/api/mediations';
import * as reportsApi from '@/api/reports';
import UiIcon from '@/components/shared/UiIcon';
import PageHeader from '@/components/shared/PageHeader';
import Notice from '@/components/shared/Notice';
import RegisteredSellersLegend from '@/components/shared/RegisteredSellersLegend';
import SellerMetricGrid from './SellerMetricGrid';
import SellerFilterBar from './SellerFilterBar';
import SellerTable from './SellerTable';
import { SellerCardList } from './SellerTable.mobile';
import Pagination from '@/components/shared/Pagination';
import { useIsMobile } from '@/hooks/useIsMobile';
import ReportsPanel from './ReportsPanel';
import ImpactMediationsPanel from './ImpactMediationsPanel';
import ResolvedCasesPanel from './ResolvedCasesPanel';
import { useAllSellers, useSeller, useSellerIdsPorPlan, useSellerDocuments, useSuspendSeller } from '@/hooks/useSellers';
import { PAGE_SIZES } from '@/utils/constants';
import { TODOS_LOS_PLANES, pasaFiltroPlan } from '@/utils/etiquetaPlan';
import { SellerStatus, type NivelSuspension, type SellerResponse, type SellerFilterRequest, type SellerDetailResponse, type SellerDocumentResponse } from '@/types/seller';
import type { RiskCase, ImpactMediation, ResolvedCase } from '@/types/cases';
import { MediationStatus, type MediationResponse, type ResolvedCaseResponse } from '@/types/mediation';
import AreaHomeShortcut from '@/components/shared/AreaHomeShortcut';
import SellerDocumentsModal from './SellerDocumentsModal';
import SellerProfileModal, { SellerBlockHistoryModal, SellerReportsModal } from './SellerProfileModal';
import { abrirFichaTienda } from '@/utils/fichas';
import BotonVolver from '@/components/shared/BotonVolver';
import SuspendSellerModal from './SuspendSellerModal';
import AccesoAsistidoModal from './AccesoAsistidoModal';
import { useResumenAccesos } from '@/hooks/useAccesoAsistido';
import { useFlag } from '@/hooks/useRemoteConfig';
import SellerActiveMediationsModal from './SellerActiveMediationsModal';
import { showToast } from '@/components/layout/Toast';

const safeText = (value: unknown, fallback = '') => {
  return typeof value === 'string' && value.trim() ? value : fallback;
};

const getBuyerFromMediation = (med: MediationResponse) => {
  const title = safeText(med.title);
  const buyer = title.replace('Comprador vs ', '').trim();
  return buyer || 'Comprador';
};

function normalizeDocumentKey(documentType: string) {
  return documentType
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getDocumentUrl(document: SellerDocumentResponse & Record<string, unknown>) {
  return [
    document.documentUrl,
    document.fileUrl,
    document.url,
    document.r2Url,
    document.r2ObjectUrl,
    document.storageUrl,
    document.publicUrl,
    document.downloadUrl,
    typeof document.file === 'object' && document.file ? (document.file as Record<string, unknown>).url : undefined,
    typeof document.r2 === 'object' && document.r2 ? (document.r2 as Record<string, unknown>).url : undefined,
    typeof document.storage === 'object' && document.storage ? (document.storage as Record<string, unknown>).url : undefined,
  ].find((value): value is string => typeof value === 'string' && value.trim().length > 0);
}

function normalizeSellerDocument(document: SellerDocumentResponse, sellerId: number) {
  const documentRecord = document as SellerDocumentResponse & Record<string, unknown>;
  return {
    ...document,
    sellerId: document.sellerId || sellerId,
    documentUrl: getDocumentUrl(documentRecord),
  };
}

function getEmbeddedSellerDocuments(seller?: SellerDetailResponse | null): SellerDocumentResponse[] {
  if (!seller) return [];

  const sellerRecord = seller as SellerDetailResponse & Record<string, unknown>;
  const candidates = [
    sellerRecord.adhesionContractUrl,
    sellerRecord.adhesionContractDocumentUrl,
    sellerRecord.contractUrl,
    sellerRecord.contractDocumentUrl,
    sellerRecord.contratoAdhesionUrl,
    sellerRecord.contratoAdhesionDocumentUrl,
  ];
  const contractUrl = candidates.find((value): value is string => typeof value === 'string' && value.trim().length > 0) ?? findAdhesionContractUrl(sellerRecord);

  if (!contractUrl) return [];

  return [{
    id: -seller.id,
    sellerId: seller.id,
    documentType: 'Contrato de adhesión',
    documentUrl: contractUrl,
    uploadedAt: seller.lastActivityAt,
    dueAt: '',
    status: seller.status === SellerStatus.RECHAZADO ? 'RECHAZADA' as SellerDocumentResponse['status'] : 'APROBADA' as SellerDocumentResponse['status'],
    owner: seller.owner || seller.storeName,
    notes: 'Contrato de adhesión almacenado en Cloudflare R2.',
  }];
}

function looksLikeUrl(value: string) {
  return /^https?:\/\//i.test(value) || value.startsWith('/');
}

function mentionsAdhesionContract(value: string) {
  const normalized = normalizeDocumentKey(value);
  return (
    normalized.includes('contrato adhesion')
    || normalized.includes('contrato de adhesion')
    || normalized.includes('adhesion contract')
    || normalized.includes('contract adhesion')
    || normalized.includes('contratoadhesion')
  );
}

function findAdhesionContractUrl(source: unknown, path: string[] = [], depth = 0): string | undefined {
  if (!source || depth > 6) return undefined;

  if (typeof source === 'string') {
    const context = path.join(' ');
    if (looksLikeUrl(source) && (mentionsAdhesionContract(context) || mentionsAdhesionContract(source))) {
      return source;
    }
    return undefined;
  }

  if (Array.isArray(source)) {
    for (const item of source) {
      const found = findAdhesionContractUrl(item, path, depth + 1);
      if (found) return found;
    }
    return undefined;
  }

  if (typeof source !== 'object') return undefined;

  const record = source as Record<string, unknown>;
  const valuesContext = [
    record.documentType,
    record.type,
    record.name,
    record.fileName,
    record.title,
    record.key,
  ].filter((value): value is string => typeof value === 'string').join(' ');

  if (mentionsAdhesionContract(valuesContext)) {
    const url = getDocumentUrl(record as SellerDocumentResponse & Record<string, unknown>);
    if (url) return url;
  }

  for (const [key, value] of Object.entries(record)) {
    const found = findAdhesionContractUrl(value, [...path, key, valuesContext], depth + 1);
    if (found) return found;
  }

  return undefined;
}

function mergeDocumentLists(sellerId: number, ...documentLists: Array<SellerDocumentResponse[] | undefined>) {
  const merged = new Map<string, SellerDocumentResponse>();

  documentLists.flatMap((list) => list ?? []).forEach((document) => {
    const normalizedDocument = normalizeSellerDocument(document, sellerId);
    const key = normalizeDocumentKey(normalizedDocument.documentType);
    const current = merged.get(key);
    if (!current || (!current.documentUrl && normalizedDocument.documentUrl)) {
      merged.set(key, normalizedDocument);
    }
  });

  return Array.from(merged.values());
}

function isSellerVisibleInList(seller: SellerResponse) {
  // La lista de vendedores solo debe mostrar cuentas activas/aprobadas.
  // Si existen mediaciones o casos esperando al vendedor, el vendedor igualmente debe estar APROBADO.
  return seller.status === SellerStatus.APROBADO;
}

export default function SellersPage({ tiendaId }: { tiendaId?: number } = {}) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<SellerFilterRequest>({ page: 0, size: PAGE_SIZES.SELLERS, search: '', status: undefined, startDate: '', endDate: '' });
  const [searchInput, setSearchInput] = useState('');
  const isMobile = useIsMobile();
  const [statusDisplay, setStatusDisplay] = useState('Todos');
  const [planDisplay, setPlanDisplay] = useState<string>(TODOS_LOS_PLANES);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedSellerId, setSelectedSellerId] = useState<number | null>(tiendaId ?? null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [infoSeller, setInfoSeller] = useState<SellerResponse | null>(null);
  const [sellerInfoOpen, setSellerInfoOpen] = useState(Boolean(tiendaId));
  const [sellerMediationsOpen, setSellerMediationsOpen] = useState(false);
  const [sellerBlockHistoryOpen, setSellerBlockHistoryOpen] = useState(false);
  const [sellerReportsOpen, setSellerReportsOpen] = useState(false);

  const applyFilter = (updates: Partial<SellerFilterRequest>) => {
    setFilter((f) => ({ ...f, ...updates, page: 0 }));
  };

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    applyFilter({ search: value || undefined });
  };

  const handleStatusChange = (value: string) => {
    setStatusDisplay(value);
    applyFilter({ status: value === 'Todos' ? undefined : value });
  };

  const handlePlanChange = (value: string) => {
    setPlanDisplay(value);
    applyFilter({ plan: value === TODOS_LOS_PLANES ? undefined : value });
  };

  const handleStartDateChange = (value: string) => {
    setStartDate(value);
    applyFilter({ startDate: value || undefined });
  };

  const handleEndDateChange = (value: string) => {
    setEndDate(value);
    applyFilter({ endDate: value || undefined });
  };

  // Todas las tiendas: la lista filtra y pagina en memoria, asi que necesita el padron completo.
  const { data, isLoading, isError, error, refetch } = useAllSellers();
  const allSellersData = data;
  // «Con plan» sale de la etiqueta de cada tienda; el resto lo decide el servidor.
  const planEnServidor = filter.plan && filter.plan !== 'CON_PLAN' ? filter.plan : null;
  const porPlan = useSellerIdsPorPlan(planEnServidor);
  const { data: sellerDocs } = useSellerDocuments(selectedSellerId ?? 0);
  const { data: sellerDetail, isError: isDetailError, error: detailError, refetch: refetchDetail } = useSeller(selectedSellerId ?? 0);
  const suspendMutation = useSuspendSeller();

  const { data: activeMediationsData } = useQuery({
    queryKey: ['mediations', 'active-all'],
    queryFn: () => fetchAllPages((page, size) => mediationsApi.getMediations({ activeOnly: true, blocked: false, page, size })),
  });

  const { data: resolvedCasesData } = useQuery({
    queryKey: ['resolved-cases-content'],
    queryFn: async () => {
      const result = await mediationsApi.getMediations({ status: MediationStatus.RESUELTA });
      return result.content as any as ResolvedCaseResponse[];
    },
  });

  const { data: reportsData } = useQuery({
    queryKey: ['reports', 'seller-received'],
    queryFn: () => fetchAllPages((page, size) => reportsApi.getReports({ page, size })),
  });

  /**
   * Cuanto cancela cada tienda. Es una lista corta -- una fila por tienda CON ventas en la
   * ventana -- y se cruza con el listado por `proveedorId`, que es el mismo `seller.id` que
   * devuelve `/sellers`.
   */
  const { data: cancellationRatesData } = useQuery({
    queryKey: ['sellers', 'cancellation-rates'],
    queryFn: () => sellersApi.getSellerCancellationRates(),
  });

  const cancellationRates = useMemo(
    () => Object.fromEntries((cancellationRatesData ?? []).map((fila) => [fila.proveedorId, fila])),
    [cancellationRatesData],
  );

  const allSellers = allSellersData?.content ?? [];
  const listedSellers = data?.content ?? [];
  const activeMediationsSource = activeMediationsData?.content ?? [];
  const receivedSellerReports = (reportsData?.content ?? []).filter((report) => report.reportadoType === 'VENDEDOR');
  const prioritizedActiveMediations = useMemo(() => {
    // Una sola mediacion activa por pedido: si hay varias, gana la de actualizacion mas reciente.
    const byOrder = new Map<string, MediationResponse>();

    activeMediationsSource
      .filter((mediation) => mediation.status === MediationStatus.EN_MEDIACION)
      .forEach((mediation) => {
        const key = safeText(mediation.orderId, String(mediation.id));
        const current = byOrder.get(key);
        const currentUpdatedAt = current ? new Date(current.updatedAt).getTime() || 0 : -1;
        const nextUpdatedAt = new Date(mediation.updatedAt).getTime() || 0;

        if (!current || nextUpdatedAt >= currentUpdatedAt) {
          byOrder.set(key, mediation);
        }
      });

    return Array.from(byOrder.values());
  }, [activeMediationsSource]);

  const findSellerById = (id: number) => {
    return (
      allSellers.find((seller) => seller.id === id)
      ?? listedSellers.find((seller) => seller.id === id)
      ?? null
    );
  };

  const risks: RiskCase[] = prioritizedActiveMediations
    .filter((med: MediationResponse) => med.status === MediationStatus.EN_MEDIACION)
    .map((med: MediationResponse) => {
      const sellerObj = findSellerById(med.sellerId);
      const rawOwner = safeText(med.owner, 'Sin responsable');
      let resolvedOwner = rawOwner;
      if (rawOwner === 'Sistema' || rawOwner === 'Sin responsable' || !rawOwner) {
        const potentialOwner = sellerObj?.owner || sellerObj?.storeName || 'eladmin';
        resolvedOwner = potentialOwner.toLowerCase() === 'eladmin' ? 'eladmin' : potentialOwner;
      }
      
      const rawStage = safeText(med.stage, 'Sin etapa informada');
      const resolvedStage = (rawStage === 'Sin etapa informada' || !rawStage) ? 'En preparación' : rawStage;

      return {
        id: String(med.id),
        sellerId: med.sellerId,
        seller: safeText(med.sellerName, 'Vendedor'),
        status: 'En mediación',
        reason: safeText(med.reason, 'En mediación'),
        orderId: safeText(med.orderId, 'Sin pedido'),
        updated: safeText(med.createdAt, 'Sin fecha informada'),
        stage: resolvedStage,
        owner: resolvedOwner,
        purchase: safeText(med.reason, 'Sin compra asociada'),
        buyer: med.buyer || getBuyerFromMediation(med),
      };
    });

  const impactMediations: ImpactMediation[] = prioritizedActiveMediations
    .filter((m: MediationResponse) => m.status === MediationStatus.EN_MEDIACION)
    .map((med: MediationResponse) => {
      const sellerObj = findSellerById(med.sellerId);
      const rawOwner = safeText(med.owner, 'Sin responsable');
      let resolvedOwner = rawOwner;
      if (rawOwner === 'Sistema' || rawOwner === 'Sin responsable' || !rawOwner) {
        const potentialOwner = sellerObj?.owner || sellerObj?.storeName || 'eladmin';
        resolvedOwner = potentialOwner.toLowerCase() === 'eladmin' ? 'eladmin' : potentialOwner;
      }
      
      const rawStage = safeText(med.stage, 'Sin etapa informada');
      const resolvedStage = (rawStage === 'Sin etapa informada' || !rawStage) ? 'En preparación' : rawStage;

      return {
        id: String(med.id),
        sellerId: med.sellerId,
        seller: safeText(med.sellerName, 'Vendedor'),
        status: 'En mediación' as ImpactMediation['status'],
        reason: safeText(med.reason, 'Mediación en curso'),
        escalationReason: safeText(med.escalationReason),
        orderId: safeText(med.orderId, 'Sin pedido'),
        amount: String(med.amount),
        updated: safeText(med.createdAt, 'Sin fecha informada'),
        owner: resolvedOwner,
        stage: resolvedStage,
        nextAction: safeText(med.nextAction),
        accountBlocked: med.accountBlocked,
        purchase: safeText(med.reason, 'Sin compra asociada'),
        buyer: med.buyer || 'Comprador',
      };
    });

  const resolvedCases: ResolvedCase[] = (Array.isArray(resolvedCasesData) ? resolvedCasesData : []).map((item: any) => ({
    id: String(item.id),
    sellerId: item.sellerId,
    seller: safeText(item.sellerName, 'Vendedor'),
    caseId: safeText(item.externalId, String(item.id)),
    kind: safeText(item.caseKind, 'Caso resuelto'),
    reason: safeText(item.reason, 'Caso resuelto'),
    orderId: safeText(item.orderId, 'Sin pedido'),
    resolvedDate: safeText(item.createdAt, 'Sin fecha informada'),
    resolvedBy: safeText(item.resolvedBy, 'Sin responsable'),
    resolutionReason: safeText(item.resolutionReason, 'Sin motivo registrado'),
    documentName: safeText(item.documentName),
    sourceStatus: safeText(item.sourceStatus),
  }));

  const risksBySeller = risks.reduce((acc, risk) => {
    if (!acc[risk.sellerId]) {
      acc[risk.sellerId] = [];
    }
    acc[risk.sellerId]!.push(risk);
    return acc;
  }, {} as Record<number, RiskCase[]>);

  const mediationsBySeller = impactMediations.filter((med) => !med.accountBlocked).reduce((acc, med) => {
    if (!acc[med.sellerId]) {
      acc[med.sellerId] = [];
    }
    acc[med.sellerId]!.push(med);
    return acc;
  }, {} as Record<number, ImpactMediation[]>);

  const blockedMediationsBySeller = impactMediations.filter((med) => med.accountBlocked).reduce((acc, med) => {
    if (!acc[med.sellerId]) {
      acc[med.sellerId] = [];
    }
    acc[med.sellerId]!.push(med);
    return acc;
  }, {} as Record<number, ImpactMediation[]>);

  const rescueSellerIds = useMemo(() => {
    const baseIds = new Set(allSellers.map((seller) => seller.id));
    const ids = new Set<number>();

    [...Object.keys(mediationsBySeller).map(Number), ...Object.keys(risksBySeller).map(Number)].forEach((sellerId) => {
      if (!baseIds.has(sellerId)) {
        ids.add(sellerId);
      }
    });

    return Array.from(ids);
  }, [allSellers, mediationsBySeller, risksBySeller]);

  const rescuedSellerQueries = useQueries({
    queries: rescueSellerIds.map((sellerId) => ({
      queryKey: ['seller-rescued', sellerId],
      queryFn: () => sellersApi.getSellerById(sellerId),
      enabled: sellerId > 0,
    })),
  });

  const rescuedSellers = rescuedSellerQueries
    .map((query) => query.data)
    .filter(Boolean)
    .map((seller) => seller as SellerResponse);

  const sellerPool = useMemo(() => {
    const merged = new Map<number, SellerResponse>();
    [...listedSellers, ...rescuedSellers].forEach((seller) => {
      merged.set(seller.id, seller);
    });
    return Array.from(merged.values());
  }, [listedSellers, rescuedSellers]);

  const activeMediationsCount = impactMediations.length;

  const visibleSellers = useMemo(() => {
    let sellers = sellerPool.filter((seller) => isSellerVisibleInList(seller));

    // Mediation-status filter
    if (filter.status === 'En mediación') {
      sellers = sellers.filter((s) => !!mediationsBySeller[s.id]?.length || !!risksBySeller[s.id]?.length);
    }

    if (planEnServidor) sellers = sellers.filter((s) => porPlan.data?.has(s.id));
    else if (filter.plan) sellers = sellers.filter((s) => pasaFiltroPlan(s.plan, 'CON_PLAN'));

    // Search filter
    const q = (filter.search ?? '').trim().toLowerCase();
    if (q) {
      sellers = sellers.filter((s) =>
        (s.storeName ?? '').toLowerCase().includes(q) ||
        (s.rut ?? '').toLowerCase().includes(q) ||
        (s.city ?? '').toLowerCase().includes(q) ||
        (s.owner ?? '').toLowerCase().includes(q)
      );
    }

    // Date range filter (compare against lastActivityAt)
    if (filter.startDate) {
      const from = new Date(filter.startDate).getTime();
      sellers = sellers.filter((s) => {
        const date = new Date(s.lastActivityAt ?? '').getTime();
        return !isNaN(date) && date >= from;
      });
    }
    if (filter.endDate) {
      // include the full end day
      const to = new Date(filter.endDate).getTime() + 86_400_000;
      sellers = sellers.filter((s) => {
        const date = new Date(s.lastActivityAt ?? '').getTime();
        return !isNaN(date) && date <= to;
      });
    }

    return sellers;
  }, [sellerPool, filter, risksBySeller, mediationsBySeller, planEnServidor, porPlan.data]);

  const currentPage = filter.page ?? 0;
  const pageSize = filter.size ?? PAGE_SIZES.SELLERS;
  const totalElements = visibleSellers.length;
  const totalPages = Math.ceil(totalElements / pageSize);
  const pagedSellers = visibleSellers.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  const sellerMetricCounts = {
    active: allSellers.filter((seller) => seller.status === SellerStatus.APROBADO).length,
    activeMediations: activeMediationsCount,
    receivedReports: allSellers
      .filter((seller) => seller.status === SellerStatus.APROBADO)
      .reduce((total, seller) => total + seller.pendingReceipts, 0),
    highCancellation: (cancellationRatesData ?? []).filter((fila) => fila.superaUmbral).length,
  };

  const sellerDetailView = useMemo<SellerDetailResponse | null>(() => {
    if (!sellerDetail) return null;

    return sellerDetail;
  }, [sellerDetail]);
  const sellerDocumentList = useMemo(() => {
    return mergeDocumentLists(selectedSellerId ?? 0, sellerDocs, sellerDetail?.documents, getEmbeddedSellerDocuments(sellerDetail));
  }, [selectedSellerId, sellerDetail, sellerDocs]);

  const handleSellerSelect = (id: number) => {
    const seller = findSellerById(id);
    setSelectedSellerId(id);
    setInfoSeller(seller ?? null);
    setDocModalOpen(true);
  };

  const handleToggleExpand = (id: number) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const handleViewDocs = (id: number) => {
    const seller = findSellerById(id);
    setSelectedSellerId(id);
    setInfoSeller(seller);
    setDocModalOpen(true);
  };

  const handleOpenSellerInfo = (seller: SellerResponse) => {
    abrirFichaTienda(seller.id);
  };

  const handleOpenSellerDocuments = (sellerId: number) => {
    setSelectedSellerId(sellerId);
    setSellerMediationsOpen(false);
    setDocModalOpen(true);
  };

  const handleOpenSellerMediations = (sellerId: number) => {
    setSelectedSellerId(sellerId);
    setDocModalOpen(false);
    setSellerMediationsOpen(true);
  };

  const handleCloseSellerDocuments = () => {
    setDocModalOpen(false);
    if (!sellerInfoOpen) {
      setSelectedSellerId(null);
      setInfoSeller(null);
    }
  };

  const handleCloseSellerMediations = () => {
    setSellerMediationsOpen(false);
    if (!sellerInfoOpen) {
      setSelectedSellerId(null);
      setInfoSeller(null);
    }
  };

  const handleOpenSellerReports = (sellerId: number) => {
    const seller = findSellerById(sellerId);
    setSelectedSellerId(sellerId);
    setInfoSeller(seller ?? null);
    setSellerReportsOpen(true);
  };

  const handleCloseSellerReports = () => {
    setSellerReportsOpen(false);
    if (!sellerInfoOpen) {
      setSelectedSellerId(null);
      setInfoSeller(null);
    }
  };

  const handleShowBlockHistory = (sellerId: number) => {
    const seller = findSellerById(sellerId);
    setSelectedSellerId(sellerId);
    setInfoSeller(seller ?? null);
    setSellerInfoOpen(false);
    setDocModalOpen(false);
    setSellerMediationsOpen(false);
    setSellerBlockHistoryOpen(true);
  };

  const handleCloseBlockHistory = () => {
    setSellerBlockHistoryOpen(false);
    setSelectedSellerId(null);
    setInfoSeller(null);
  };

  // H62: el motivo lo escribe el operador en el dialogo (antes iba fijo "Bloqueado desde perfil").
  const [suspendTargetId, setSuspendTargetId] = useState<number | null>(null);
  // Acceso asistido: soporte carga repuestos por el vendedor, con su permiso. El icono cambia según la solicitud viva.
  // Sale a produccion con el flag `global.acceso-asistido` del mantenedor (sin bootstrap: apagado).
  const accesoAsistidoHabilitado = useFlag('global.acceso-asistido', false);
  const { porTienda: accesosAsistidos } = useResumenAccesos(accesoAsistidoHabilitado);
  const [accesoAsistidoTargetId, setAccesoAsistidoTargetId] = useState<number | null>(null);

  const handleBlockAccount = (id: number) => {
    setSuspendTargetId(id);
  };

  const handleConfirmSuspend = (reason: string, nivel: NivelSuspension, duracion?: string, evidencia?: string) => {
    if (suspendTargetId == null) return;
    suspendMutation.mutate(
      { id: suspendTargetId, data: { reason, nivel, duracion, evidencia } },
      {
        onSuccess: () => {
          showToast('Tienda suspendida');
          setSuspendTargetId(null);
          // En su pestaña la ficha sigue a la vista con el estado nuevo.
          setSellerInfoOpen(Boolean(tiendaId));
          setSellerBlockHistoryOpen(false);
        },
        onError: (error: any) => {
          showToast(error?.response?.data?.message || 'No se pudo suspender la tienda');
        },
      }
    );
  };

  const { data: sellerBlockHistory = [], isLoading: isBlockHistoryLoading } = useQuery({
    queryKey: ['seller-block-history', selectedSellerId],
    queryFn: () => sellersApi.getSellerBlockHistory(selectedSellerId!),
    enabled: sellerBlockHistoryOpen && !!selectedSellerId,
  });

  const { data: sellerReports = [], isLoading: isSellerReportsLoading } = useQuery({
    queryKey: ['seller-reports', selectedSellerId],
    queryFn: () => sellersApi.getSellerReports(selectedSellerId!),
    enabled: sellerReportsOpen && !!selectedSellerId,
  });

  const handleReviewMediation = (mediationId: number) => {
    navigate(`/confianza/mediations/${mediationId}`);
  };

  useEffect(() => {
    if (tiendaId && sellerDetail?.storeName) document.title = `${sellerDetail.storeName} · RepuesTop`;
  }, [tiendaId, sellerDetail?.storeName]);

  return (
    <>
      {tiendaId ? (
        <>
          {/* Con la ficha cargada, «Volver» va dentro de ella; mientras tanto, aquí. */}
          {sellerDetail ? null : <BotonVolver listado="/confianza/sellers" />}
          {isDetailError ? <QueryErrorNotice error={detailError} what="la tienda" onRetry={refetchDetail} />
            : !sellerDetail ? <p className="row-sub">Cargando la tienda…</p> : null}
        </>
      ) : (
      <>
      <PageHeader
        title="Gestión de vendedores"
        description="Control operativo de vendedores visibles, mediaciones asociadas y casos bloqueados."
        actions={<AreaHomeShortcut />}
      />
      {isError && <QueryErrorNotice error={error} what="las tiendas" onRetry={refetch} />}
      {porPlan.isError && <QueryErrorNotice error={porPlan.error} what="las tiendas de ese plan" onRetry={porPlan.refetch} />}

      <SellerMetricGrid
        activeSellers={sellerMetricCounts.active}
        activeMediations={sellerMetricCounts.activeMediations}
        receivedReports={sellerMetricCounts.receivedReports}
        highCancellation={sellerMetricCounts.highCancellation}
      />

      <Notice>
        Los casos abiertos no cambian la visibilidad del vendedor. Esta vista muestra solo vendedores activos y sus mediaciones o casos en disputa asociados.
      </Notice>

      <RegisteredSellersLegend />

      <section className="seller-layout">
        <article className="panel">
          <div className="panel-header">
            <h2>Listado de vendedores</h2>
          </div>

          <SellerFilterBar
            search={searchInput}
            startDate={startDate}
            endDate={endDate}
            status={statusDisplay}
            plan={planDisplay}
            onSearchChange={handleSearchChange}
            onStartDateChange={handleStartDateChange}
            onEndDateChange={handleEndDateChange}
            onStatusChange={handleStatusChange}
            onPlanChange={handlePlanChange}
          />

          {isLoading || porPlan.isLoading ? (
            <div className="panel-body">Cargando vendedores...</div>
          ) : (
            <>
              {isMobile ? (
                <SellerCardList
                  sellers={pagedSellers}
                  onViewSeller={handleOpenSellerInfo}
                  onViewDocs={handleViewDocs}
                  expandedId={expandedId}
                  onToggleExpand={handleToggleExpand}
                  mediations={mediationsBySeller}
                  blockedMediations={blockedMediationsBySeller}
                  cancellationRates={cancellationRates}
                  onReviewMediation={handleReviewMediation}
                  onOpenMediation={handleOpenSellerMediations}
                  onOpenReports={handleOpenSellerReports}
                  onShowBlockHistory={handleShowBlockHistory}
                  selectedSellerId={selectedSellerId}
                  accesosAsistidos={accesosAsistidos}
                  onOpenAccesoAsistido={accesoAsistidoHabilitado ? (s) => setAccesoAsistidoTargetId(s.id) : undefined}
                />
              ) : (
              <SellerTable
                sellers={pagedSellers}
                onViewSeller={handleOpenSellerInfo}
                onViewDocs={handleViewDocs}
                expandedId={expandedId}
                onToggleExpand={handleToggleExpand}
                mediations={mediationsBySeller}
                blockedMediations={blockedMediationsBySeller}
                cancellationRates={cancellationRates}
                onReviewMediation={handleReviewMediation}
                onOpenMediation={handleOpenSellerMediations}
                onOpenReports={handleOpenSellerReports}
                onShowBlockHistory={handleShowBlockHistory}
                selectedSellerId={selectedSellerId}
                accesosAsistidos={accesosAsistidos}
                onOpenAccesoAsistido={accesoAsistidoHabilitado ? (s) => setAccesoAsistidoTargetId(s.id) : undefined}
              />
              )}

              {totalPages > 0 && isMobile && (
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalItems={totalElements}
                  pageSize={pageSize}
                  onPageChange={(page) => setFilter((f) => ({ ...f, page }))}
                />
              )}

              {totalPages > 0 && !isMobile && (
                <div className="pagination">
                  <span>Mostrando {currentPage * pageSize + 1} a {Math.min((currentPage + 1) * pageSize, totalElements)} de {totalElements} vendedores</span>
                  <div className="page-buttons">
                    <button
                      className="page-button page-prev"
                      type="button"
                      onClick={() => setFilter((f) => ({ ...f, page: (f.page ?? 0) - 1 }))}
                      disabled={currentPage === 0}
                      aria-label="Pagina anterior"
                    >
                      <UiIcon name="arrowRight" />
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i).map((page) => (
                      <button
                        key={page}
                        className={`page-button ${page === currentPage ? 'active' : ''}`}
                        type="button"
                        onClick={() => setFilter((f) => ({ ...f, page }))}
                      >
                        {page + 1}
                      </button>
                    ))}
                    <button
                      className="page-button"
                      type="button"
                      onClick={() => setFilter((f) => ({ ...f, page: (f.page ?? 0) + 1 }))}
                      disabled={currentPage === totalPages - 1}
                      aria-label="Pagina siguiente"
                    >
                      <UiIcon name="arrowRight" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </article>

        <div className="bottom-grid">
          <ReportsPanel reports={receivedSellerReports} />
          <ImpactMediationsPanel
            mediations={impactMediations}
            onOpenSeller={handleSellerSelect}
            onOpenCase={(caseId) => handleReviewMediation(Number(caseId))}
          />
          <ResolvedCasesPanel
            cases={resolvedCases}
            onOpenSeller={handleSellerSelect}
          />
        </div>
      </section>

      </>
      )}

      <SellerProfileModal
        comoPagina={Boolean(tiendaId)}
        isOpen={sellerInfoOpen}
        onClose={() => {
          setSellerInfoOpen(false);
          setSelectedSellerId(null);
          setInfoSeller(null);
        }}
        seller={sellerDetailView || null}
        onOpenDocuments={handleOpenSellerDocuments}
        onOpenMediation={handleOpenSellerMediations}
        onSuspend={handleBlockAccount}
      />

      <SellerDocumentsModal
        isOpen={docModalOpen}
        onClose={handleCloseSellerDocuments}
        seller={sellerDetailView || infoSeller}
        documents={sellerDocumentList}
      />

      <SellerActiveMediationsModal
        isOpen={sellerMediationsOpen}
        onClose={handleCloseSellerMediations}
        seller={sellerDetailView || null}
      />

      <SellerReportsModal
        isOpen={sellerReportsOpen}
        onClose={handleCloseSellerReports}
        seller={sellerDetailView || null}
        reports={sellerReports}
        isLoading={isSellerReportsLoading}
      />

      <SellerBlockHistoryModal
        isOpen={sellerBlockHistoryOpen}
        onClose={handleCloseBlockHistory}
        seller={sellerDetailView || null}
        blockHistory={sellerBlockHistory}
        isLoading={isBlockHistoryLoading}
        onSuspend={handleBlockAccount}
      />

      <AccesoAsistidoModal
        isOpen={accesoAsistidoTargetId != null}
        proveedorId={accesoAsistidoTargetId}
        storeName={accesoAsistidoTargetId != null ? findSellerById(accesoAsistidoTargetId)?.storeName ?? null : null}
        onClose={() => setAccesoAsistidoTargetId(null)}
      />
      <SuspendSellerModal
        isOpen={suspendTargetId != null}
        storeName={suspendTargetId != null ? findSellerById(suspendTargetId)?.storeName ?? sellerDetailView?.storeName : null}
        isSubmitting={suspendMutation.isPending}
        onClose={() => setSuspendTargetId(null)}
        onConfirm={handleConfirmSuspend}
      />
    </>
  );
}
