import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { fetchAllPages } from '@/utils/pagination';
import { mensajeDeError } from '@/api/client';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as sellersApi from '@/api/sellers';
import * as validationsApi from '@/api/validations';
import UiIcon from '@/components/shared/UiIcon';
import FounderSellerName from '@/components/shared/FounderSellerName';
import { showToast } from '@/components/layout/Toast';
import { STATUS_LABELS } from '@/utils/constants';
import { SellerStatus, type SellerResponse } from '@/types/seller';
import { ValidationStatus, type ValidationResponse } from '@/types/validation';
import { buildDocumentDownloadName, downloadDocument, previewDocument, resolveDocumentUrl } from '@/utils/documentUrls';
import CapturerValidationTab from './CapturerValidationTab';
import ServiceValidationTab from './ServiceValidationTab';
import AutomotoraValidationTab from './AutomotoraValidationTab';
import PatenteValidationTab from './PatenteValidationTab';
import SocialLinksReview, { type StoreSocialLinks } from './SocialLinksReview';
import VerificacionAltaSii from './VerificacionAltaSii';
import { useIsMobile } from '@/hooks/useIsMobile';
import { DetailHost, FilterSheet, FilterTrigger } from '@/components/mobile';
import { countActiveFilters } from '@/utils/filters';
import { CabezaVista, FichaDecision, Antiguedad } from '@/components/vista';


type RequiredDocumentStatus = ValidationStatus | 'POR_CORREGIR';

type RequiredDocumentDefinition = {
  key: string;
  label: string;
  aliases: string[];
  icon: string;
  tone: 'blue' | 'amber' | 'violet';
};

type RequiredDocumentState = RequiredDocumentDefinition & {
  document?: ValidationResponse;
  status: RequiredDocumentStatus;
};

type ValidationRequestGroup = {
  sellerId: number;
  sellerName: string;
  sellerFounder: boolean;
  owner: string;
  documents: ValidationResponse[];
  requiredDocuments: RequiredDocumentState[];
  status: RequiredDocumentStatus;
  uploadedAt: string;
  socialLinks: StoreSocialLinks;
  vendeUsados: boolean | null;
};

const REQUIRED_DOCUMENTS: RequiredDocumentDefinition[] = [
  {
    key: 'certificado-inicio',
    label: 'Certificado de inicio de actividades',
    aliases: ['certificado de inicio de actividades', 'certificado inicio de actividades', 'inicio de actividades', 'Inicio de Actividades (SII)'],
    icon: 'fileCheck',
    tone: 'blue',
  },
  {
    key: 'patente-comercial',
    label: 'Patente comercial actualizada',
    aliases: ['patente comercial', 'patente comercial actualizada', 'patente comercial vigente', 'Patente Municipal', 'patente municipal'],
    icon: 'clipboard',
    tone: 'violet',
  },
  {
    key: 'factura-boleta',
    label: 'Factura de venta o boleta electrónica',
    aliases: ['factura de venta', 'boleta electronica', 'boleta electrónica', 'factura venta', 'boleta de venta', 'Boleta/Factura Ejemplo', 'boleta/factura'],
    icon: 'receipt',
    tone: 'amber',
  },
  {
    // Res. SII 168 de 2025: la plataforma lo exige al contratar. Nombre del backend:
    // ValidacionBackofficeService.CERTIFICADO_CUMPLIMIENTO.
    key: 'certificado-cumplimiento',
    label: 'Certificado de cumplimiento tributario (SII)',
    aliases: ['Certificado de Cumplimiento Tributario (SII)', 'certificado de cumplimiento tributario', 'certificado de cumplimiento'],
    icon: 'shieldCheck',
    tone: 'violet',
  },
  {
    key: 'declaracion-representante',
    label: 'Declaración de representante legal',
    aliases: ['declaracion de representante legal', 'declaracion representante legal', 'declaracion representante', 'representative document', 'Cédula Identidad Representante', 'cedula identidad representante', 'cedula representante'],
    icon: 'users',
    tone: 'blue',
  },
];

/** El certificado de cumplimiento se muestra aparte de la grilla, junto a su verificacion. */
const CLAVE_CERTIFICADO = 'certificado-cumplimiento';

const RESULTADO_SII_TEXTO: Record<string, string> = {
  CUMPLE: 'cumple',
  NO_CUMPLE: 'no cumple (puede vender)',
  SIN_INICIO_ACTIVIDADES: 'sin inicio de actividades',
  TERMINO_GIRO: 'término de giro',
  SUBSISTENCIA: 'Registro de Subsistencia',
};

const STATUS_OPTIONS = [
  { value: 'ACTIVOS', label: 'Pendiente y Por corregir' },
  { value: 'Todos', label: 'Todos' },
  { value: ValidationStatus.PENDIENTE, label: 'Pendiente' },
  { value: 'POR_CORREGIR', label: 'Por corregir' },
  { value: ValidationStatus.RECHAZADA, label: 'Rechazado' },
] as const;

function getStatusLabel(status: string): string {
  if (status === 'POR_CORREGIR') return 'POR CORREGUIR';
  if (status === ValidationStatus.RECHAZADA) return 'RECHAZADO';
  if (status === ValidationStatus.PENDIENTE) return 'PENDIENTE';
  return STATUS_LABELS[status as ValidationStatus] ?? status;
}

function normalizeDocumentType(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesDocumentType(documentType: string, aliases: string[]): boolean {
  const normalizedDocumentType = normalizeDocumentType(documentType);
  return aliases.some((alias) => {
    const normalizedAlias = normalizeDocumentType(alias);
    return (
      normalizedDocumentType === normalizedAlias
      || normalizedDocumentType.includes(normalizedAlias)
      || normalizedAlias.includes(normalizedDocumentType)
    );
  });
}

function buildRequiredDocumentStates(documents: ValidationResponse[]): RequiredDocumentState[] {
  const usedDocumentIds = new Set<number>();

  return REQUIRED_DOCUMENTS.map((definition) => {
    const document = documents.find((candidate) => {
      if (usedDocumentIds.has(candidate.id)) return false;
      return matchesDocumentType(candidate.documentType, definition.aliases);
    });

    if (document) {
      usedDocumentIds.add(document.id);
      return {
        ...definition,
        document,
        status: getDocumentOperationalStatus(document),
      };
    }

    return {
      ...definition,
      status: ValidationStatus.PENDIENTE,
    };
  });
}

function getRequiredDocumentsStatus(documents: RequiredDocumentState[]): ValidationStatus | 'POR_CORREGIR' {
  if (documents.some((document) => document.status === ValidationStatus.RECHAZADA)) {
    return ValidationStatus.RECHAZADA;
  }

  if (documents.some((document) => document.status === 'POR_CORREGIR')) {
    return 'POR_CORREGIR';
  }

  if (documents.some((document) => document.status === ValidationStatus.PENDIENTE)) {
    return ValidationStatus.PENDIENTE;
  }

  return ValidationStatus.APROBADA;
}

function getDocumentOperationalStatus(doc: ValidationResponse): ValidationStatus | 'POR_CORREGIR' {
  return doc.status;
}

function buildValidationGroups(validations: ValidationResponse[]): ValidationRequestGroup[] {
  const groups = new Map<number, ValidationResponse[]>();

  validations.forEach((validation) => {
    const current = groups.get(validation.sellerId) ?? [];
    current.push(validation);
    groups.set(validation.sellerId, current);
  });

  return Array.from(groups.entries())
    .map(([sellerId, documents]) => {
      const sortedDocuments = [...documents].sort((a, b) => {
        return new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime();
      });
      const firstDocument = sortedDocuments[0];
      const requiredDocuments = buildRequiredDocumentStates(sortedDocuments);

      return {
        sellerId,
        sellerName: firstDocument?.sellerName ?? 'Vendedor sin nombre',
        sellerFounder: Boolean(firstDocument?.sellerFounder),
        owner: firstDocument?.owner ?? 'Sin responsable',
        documents: sortedDocuments,
        requiredDocuments,
        status: getRequiredDocumentsStatus(requiredDocuments),
        uploadedAt: firstDocument?.uploadedAt ?? '',
        // Son de la tienda, no del documento: todas las filas traen las mismas.
        socialLinks: {
          instagramUrl: firstDocument?.instagramUrl ?? null,
          facebookUrl: firstDocument?.facebookUrl ?? null,
          tiktokUrl: firstDocument?.tiktokUrl ?? null,
        },
        vendeUsados: firstDocument?.vendeUsados ?? null,
      };
    })
    .sort((a, b) => new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime());
}

function getCompletedCount(documents: RequiredDocumentState[]): number {
  return documents.filter((document) => Boolean(document.document)).length;
}

function getSellerMeta(seller?: SellerResponse) {
  return {
    rut: seller?.rut ?? 'No informado',
    city: seller?.city ?? 'No informado',
    address: seller?.address ?? 'No informado',
    businessLine: seller?.documentsSummary ?? 'No informado',
    email: seller?.email ?? 'No informado',
    phone: seller?.phone ?? 'No informado',
  };
}

interface ObservationHistoryItem {
  id: string;
  type: 'rechazo' | 'correccion_solicitada' | 'apelacion_vendedor' | 'correccion_vendedor' | 'nota_general';
  tagLabel: string;
  timestamp: string;
  message: string;
  attachments?: string[];
}

function parseObservationHistory(notes: string | undefined): ObservationHistoryItem[] {
  if (!notes || !notes.trim()) return [];

  const lines = notes.split('\n').map((l) => l.trim()).filter(Boolean);
  const items: ObservationHistoryItem[] = [];

  const tagRegex = /^\[([^\]-]+)(?:\s*-\s*([^\]]+))?\](?:\s*\((?:Adjuntos|Documentos):\s*(.+?)\))?:\s*(.*)$/;
  const oldTagRegex = /^\[([^\]]+)\]:\s*(.*)$/;

  lines.forEach((line, index) => {
    const match = line.match(tagRegex);
    if (match) {
      const tag = match[1]?.trim() || '';
      const time = match[2]?.trim() || '';
      const adjuntosRaw = match[3]?.trim() || '';
      const msg = match[4]?.trim() || '';

      const attachments = adjuntosRaw
        ? adjuntosRaw.split(',').map((s) => s.trim()).filter(Boolean)
        : undefined;

      let type: ObservationHistoryItem['type'] = 'nota_general';
      let tagLabel = tag;

      const cleanTag = tag.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (cleanTag.includes('rechazo')) {
        type = 'rechazo';
        tagLabel = 'Rechazo';
      } else if (cleanTag.includes('solicitada') || cleanTag.includes('solicitar')) {
        type = 'correccion_solicitada';
        tagLabel = 'Corrección Solicitada';
      } else if (cleanTag.includes('apelacion')) {
        type = 'apelacion_vendedor';
        tagLabel = 'Apelación de Vendedor';
      } else if (cleanTag.includes('correccion') || cleanTag.includes('vendedor')) {
        type = 'correccion_vendedor';
        tagLabel = 'Corrección de Vendedor';
      }

      items.push({
        id: `obs-${index}-${tag}-${time}`,
        type,
        tagLabel,
        timestamp: time || 'Histórico',
        message: msg,
        attachments,
      });
    } else {
      const oldMatch = line.match(oldTagRegex);
      if (oldMatch) {
        const tag = oldMatch[1]?.trim() || '';
        const msg = oldMatch[2]?.trim() || '';
        let type: ObservationHistoryItem['type'] = 'nota_general';
        let tagLabel = tag;
        const cleanTag = tag.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (cleanTag.includes('apelacion')) {
          type = 'apelacion_vendedor';
          tagLabel = 'Apelación de Vendedor';
        } else if (cleanTag.includes('correccion')) {
          type = 'correccion_vendedor';
          tagLabel = 'Corrección de Vendedor';
        }

        items.push({
          id: `obs-${index}-old`,
          type,
          tagLabel,
          timestamp: 'Histórico',
          message: msg,
        });
      } else {
        items.push({
          id: `obs-${index}-raw`,
          type: 'nota_general',
          tagLabel: 'Nota',
          timestamp: 'Histórico',
          message: line,
        });
      }
    }
  });

  return items;
}

export default function ValidationsPage() {
  const [activeTab, setActiveTab] = useState<'registros' | 'captadores' | 'servicios' | 'automotoras' | 'patentes'>('registros');
  const [selectedSellerId, setSelectedSellerId] = useState<number | null>(null);
  const isMobile = useIsMobile();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ACTIVOS');
  const [dateFilter, setDateFilter] = useState('');
  const [decisionNotes, setDecisionNotes] = useState('');
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);
  const [approvalFeedbackOpen, setApprovalFeedbackOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: validationsData, isLoading: isLoadingValidations, isError: isErrorValidations, error: errorValidations, refetch: refetchValidations } = useQuery({
    queryKey: ['validations-workspace'],
    queryFn: () => fetchAllPages((page, size) => validationsApi.getValidations(page, size)),
  });

  const { data: sellersData } = useQuery({
    queryKey: ['validation-sellers-lookup'],
    queryFn: () => fetchAllPages((page, size) => sellersApi.getSellers({ page, size })),
  });

  const validations = validationsData?.content ?? [];
  const sellers = sellersData?.content ?? [];

  const sellerById = useMemo(() => {
    return new Map(sellers.map((seller) => [seller.id, seller]));
  }, [sellers]);

  const groups = useMemo(() => buildValidationGroups(validations), [validations]);

  const filteredGroups = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return groups.filter((group) => {
      const seller = sellerById.get(group.sellerId);
      if (seller?.status === SellerStatus.APROBADO) {
        return false;
      }

      const matchesSearch = !normalizedSearch
        || group.sellerName.toLowerCase().includes(normalizedSearch)
        || group.owner.toLowerCase().includes(normalizedSearch)
        || (seller?.rut?.toLowerCase() ?? '').includes(normalizedSearch)
        || (seller?.city?.toLowerCase() ?? '').includes(normalizedSearch);

      let matchesStatus = false;
      if (statusFilter === 'ACTIVOS') {
        matchesStatus = group.status === ValidationStatus.PENDIENTE || group.status === 'POR_CORREGIR';
      } else if (statusFilter === 'Todos') {
        matchesStatus = true;
      } else if (statusFilter === 'POR_CORREGIR') {
        matchesStatus = group.status === 'POR_CORREGIR';
      } else {
        matchesStatus = group.status === statusFilter;
      }
      const matchesDate = !dateFilter || group.documents.some((document) => document.uploadedAt?.startsWith(dateFilter));

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [dateFilter, groups, searchTerm, sellerById, statusFilter]);

  const selectedGroup = useMemo(() => {
    if (!selectedSellerId || filteredGroups.length === 0) return undefined;
    return filteredGroups.find((group) => group.sellerId === selectedSellerId);
  }, [filteredGroups, selectedSellerId]);

  const selectedSeller = selectedGroup ? sellerById.get(selectedGroup.sellerId) : undefined;
  const sellerMeta = getSellerMeta(selectedSeller);
  const requiredDocuments = selectedGroup?.requiredDocuments ?? [];
  const pendingDocuments = requiredDocuments
    .filter((document) => document.document?.status === ValidationStatus.PENDIENTE)
    .map((document) => document.document as ValidationResponse);
  const hasMissingRequiredDocuments = requiredDocuments.some((document) => !document.document);
  const canResolveRequest = !hasMissingRequiredDocuments && pendingDocuments.length > 0;
  // Pendiente A: declaracion de IVA, certificado y verificacion del SII. El backend rechaza la
  // aprobacion sin ellos; aca se muestra antes, con la razon, en vez de un error al presionar.
  // Al registrar la verificacion del alta, se lleva la vista a la decision y se destaca "Aprobar".
  const decisionPanelRef = useRef<HTMLElement | null>(null);
  const [destacarAprobar, setDestacarAprobar] = useState(false);

  const taxStatusQuery = useQuery({
    queryKey: ['validation-tax-status', selectedGroup?.sellerId],
    queryFn: () => validationsApi.getSellerTaxStatus(Number(selectedGroup?.sellerId)),
    enabled: Boolean(selectedGroup?.sellerId),
  });
  const faltantesTributarios = taxStatusQuery.data?.exigido ? taxStatusQuery.data.faltantes : [];
  const canApproveRequest = canResolveRequest
    && !requiredDocuments.some((document) => document.document?.status === ValidationStatus.RECHAZADA)
    && faltantesTributarios.length === 0;

  const approveMutation = useMutation({
    mutationFn: (ids: number[]) => Promise.all(ids.map((id) => validationsApi.approveValidation(id))),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['validations-workspace'] });
      queryClient.invalidateQueries({ queryKey: ['validations'] });
      queryClient.invalidateQueries({ queryKey: ['validation-sellers-lookup'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-validations-preview'] });
      setSelectedSellerId(null);
      setApprovalFeedbackOpen(true);
    },
    onError: (error) => showToast(mensajeDeError(error, 'No se pudo aprobar la validación.')),
  });

  const correctMutation = useMutation({
    mutationFn: ({ ids, notes }: { ids: number[]; notes: string }) =>
      Promise.all(ids.map((id) => validationsApi.requestCorrection(id, notes))),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['validations-workspace'] });
      queryClient.invalidateQueries({ queryKey: ['validations'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-validations-preview'] });
      setDecisionNotes('');
      showToast('Corrección solicitada');
    },
    onError: (error) => showToast(mensajeDeError(error, 'No se pudo solicitar la corrección.')),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ ids, notes }: { ids: number[]; notes: string }) => {
      // El rechazo elimina la postulación completa: se envía una vez, con el id de la verificación.
      const validationId = ids[0];
      if (validationId === undefined) throw new Error('No hay una validación para rechazar.');
      return validationsApi.rejectValidation(validationId, notes);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['validations-workspace'] });
      queryClient.invalidateQueries({ queryKey: ['validations'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-validations-preview'] });
      setDecisionNotes('');
      setSelectedSellerId(null);
      showToast('Solicitud eliminada. El motivo fue enviado por correo al solicitante.');
    },
    onError: (error) => showToast(mensajeDeError(error, 'No se pudo rechazar la solicitud.')),
  });

  const mutationInProgress = approveMutation.isPending || correctMutation.isPending || rejectMutation.isPending;

  useEffect(() => {
    if (!approvalFeedbackOpen) return;
    const timeout = window.setTimeout(() => setApprovalFeedbackOpen(false), 2200);
    return () => window.clearTimeout(timeout);
  }, [approvalFeedbackOpen]);

  function clearFilters() {
    setSearchTerm('');
    setStatusFilter('ACTIVOS');
    setDateFilter('');
    setSelectedSellerId(null);
  }

  function selectGroup(sellerId: number) {
    setSelectedSellerId(sellerId);
    setDecisionNotes('');
  }

  function openDocument(document: ValidationResponse) {
    if (document.documentUrl) {
      void previewDocument(document.documentUrl);
    } else {
      showToast(`Documento "${document.documentType}" registrado en backend. No hay URL de archivo expuesta en esta API.`);
    }
  }

  /**
   * Ids de verificacion a enviar al backend. El `id` de cada documento es sintetico
   * (verificacion*10+sub) y antes se mandaba tal cual: con 11 o mas verificaciones, los ids
   * 11..16 de la tienda 1 caian sobre las verificaciones 11..16 de otras tiendas. Se usa
   * `verificationId` (uno por grupo, sin repetir) y, si un backend viejo no lo manda, el id.
   */
  const verificationIdsOf = (documents: ValidationResponse[]) =>
    Array.from(new Set(documents.map((document) => document.verificationId ?? document.id)));

  function approveSelectedRequest() {
    if (pendingDocuments.length === 0) return;
    approveMutation.mutate(verificationIdsOf(pendingDocuments));
  }

  function requestSelectedCorrection() {
    if (pendingDocuments.length === 0 || !decisionNotes.trim()) return;
    correctMutation.mutate({
      ids: verificationIdsOf(pendingDocuments),
      notes: decisionNotes.trim(),
    });
  }

  function rejectSelectedRequest() {
    if (pendingDocuments.length === 0) return;
    // A2 (8-oct): rechazar borra la postulacion y la cuenta, y no se puede deshacer. Antes bastaba
    // un clic.
    const tienda = selectedGroup?.sellerName ?? 'esta tienda';
    const confirmado = window.confirm(
      `¿Rechazar y eliminar la solicitud de ${tienda}?\n\n`
      + 'Se borra la postulación y la cuenta, y se le envía el motivo por correo. No se puede deshacer: '
      + 'para volver a vender tendrá que postular desde cero.\n\n'
      + 'Si algo se puede corregir, usa "Solicitar corrección".',
    );
    if (!confirmado) return;
    rejectMutation.mutate({
      ids: verificationIdsOf(pendingDocuments),
      notes: decisionNotes.trim(),
    });
  }

  // Tarjeta de un documento requerido: la grilla muestra los 4 de siempre y el certificado de
  // cumplimiento va aparte, en Situacion tributaria (SII), junto a su verificacion (9-oct).
  const renderRequiredDocument = (requiredDocument: RequiredDocumentState) => {
    const document = requiredDocument.document;
    return (
                          <div
                            className={`validation-document-row${document ? ' loaded' : ' missing'}`}
                            key={requiredDocument.key}
                          >
                            <div className={`validation-document-icon tone-${requiredDocument.tone}`}>
                              <UiIcon name={requiredDocument.icon} />
                            </div>

                            <div className="validation-document-card-body">
                              <div className="validation-document-card-head">
                                <div className="validation-document-copy">
                                  <strong>{requiredDocument.label}</strong>
                                  <span>
                                    {document
                                      ? `Cargado como: ${document.documentType}`
                                      : 'Aún no ha sido cargado por el vendedor'}
                                  </span>
                                </div>

                                <StatusPill status={requiredDocument.status} isLoaded={Boolean(document)} />
                              </div>

                              <div className="validation-document-card-footer">
                                {document ? (
                                  <div className="validation-history-doc-actions" style={{ gap: '6px' }}>
                                    <button
                                      type="button"
                                      onClick={() => openDocument(document)}
                                      title="Previsualizar"
                                      className="validation-doc-action-btn preview"
                                    >
                                      <UiIcon name="eye" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const url = resolveDocumentUrl(document.documentUrl);
                                        if (url) {
                                          void downloadDocument(
                                            url,
                                            buildDocumentDownloadName(document.documentType, url),
                                          );
                                        } else {
                                          showToast("No se pudo iniciar la descarga: URL no disponible.");
                                        }
                                      }}
                                      title="Descargar"
                                      className="validation-doc-action-btn download"
                                    >
                                      <UiIcon name="download" />
                                    </button>
                                  </div>
                                ) : (
                                  <span className="validation-document-placeholder">Pendiente de carga</span>
                                )}
                              </div>
                            </div>
                          </div>
    );
  };
  const documentosGrilla = requiredDocuments.filter((requiredDocument) => requiredDocument.key !== CLAVE_CERTIFICADO);
  const certificadoRequerido = requiredDocuments.find((requiredDocument) => requiredDocument.key === CLAVE_CERTIFICADO);

  return (
    <section className="validation-workspace">
      <CabezaVista
        vista="conf-validaciones"
        icono="fileCheck"
        titulo={{ registros: 'Validación de registros', captadores: 'Registros captadores', servicios: 'Servicios automotrices', automotoras: 'Automotoras', patentes: 'Patentes' }[activeTab]}
        bajada={{ registros: 'Revisa y valida solicitudes de registro de vendedores y documentación KYC.', captadores: 'Aprueba o rechaza las postulaciones de nuevos captadores.', servicios: 'Revisa la acreditación legal independiente de talleres y servicios automotrices.', automotoras: 'Acredita a las automotoras que publican sus vehículos en la Comunidad.', patentes: 'Revisa a quien dice ser dueño de un auto que ya está en el Garage de otra cuenta.' }[activeTab]}
      />

      {isErrorValidations && <QueryErrorNotice error={errorValidations} what="las validaciones" onRetry={refetchValidations} />}

      <div className="module-tabs">
        <button
          type="button"
          className={activeTab === 'registros' ? 'active' : ''}
          onClick={() => setActiveTab('registros')}
        >
          <UiIcon name="fileCheck" />
          Validación registros
        </button>
        <button type="button" className={activeTab === 'captadores' ? 'active' : ''} onClick={() => setActiveTab('captadores')}><UiIcon name="users" />Registros captadores</button>
        <button type="button" className={activeTab === 'servicios' ? 'active' : ''} onClick={() => setActiveTab('servicios')}><UiIcon name="tools" />Servicios automotrices</button>
        <button type="button" className={activeTab === 'automotoras' ? 'active' : ''} onClick={() => setActiveTab('automotoras')}><UiIcon name="building" />Automotoras</button>
        <button type="button" className={activeTab === 'patentes' ? 'active' : ''} onClick={() => setActiveTab('patentes')}><UiIcon name="shieldCheck" />Patentes</button>
      </div>

      {activeTab === 'captadores' ? <CapturerValidationTab /> : activeTab === 'servicios' ? <ServiceValidationTab /> : activeTab === 'automotoras' ? <AutomotoraValidationTab /> : activeTab === 'patentes' ? <PatenteValidationTab /> : (
        <>
          {isMobile ? (
            <>
              <div className="mb-filter-row">
                <input
                  type="search"
                  className="input"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Buscar tienda o responsable…"
                  aria-label="Buscar solicitudes"
                />
                <FilterTrigger count={countActiveFilters({ statusFilter, dateFilter }, { statusFilter: STATUS_OPTIONS[0]?.value })} onClick={() => setFiltersOpen(true)} />
              </div>
              <FilterSheet
                open={filtersOpen}
                onClose={() => setFiltersOpen(false)}
                title="Filtrar solicitudes"
                activeCount={countActiveFilters({ statusFilter, dateFilter }, { statusFilter: STATUS_OPTIONS[0]?.value })}
                onClear={clearFilters}
              >
                <label>
                  Estado
                  <select className="select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Fecha
                  <input className="input" type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} />
                </label>
              </FilterSheet>
            </>
          ) : (
          <div className="validation-filters">
            <label className="validation-search-field">
              <UiIcon name="search" />
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Buscar por tienda o responsable..."
              />
            </label>

            <label className="validation-filter-field">
              <span>Estado</span>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="validation-filter-field">
              <span>Fecha</span>
              <input type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} />
            </label>

            <button className="validation-clear-button" type="button" onClick={clearFilters}>
              <UiIcon name="filter" />
              Limpiar filtros
            </button>
          </div>
          )}

          <div className="validation-content-grid">
            <aside className="validation-request-list" aria-label="Solicitudes de validación">
              {isLoadingValidations && <div className="validation-empty-state">Cargando validaciones...</div>}

              {!isLoadingValidations && filteredGroups.length === 0 && (
                <div className="validation-empty-state">No hay solicitudes para los filtros seleccionados.</div>
              )}

              {filteredGroups.map((group) => {
                const seller = sellerById.get(group.sellerId);
                const completed = getCompletedCount(group.requiredDocuments);
                const isSelected = selectedGroup?.sellerId === group.sellerId;

                return (
                  <button
                    key={group.sellerId}
                    className={`validation-request-card ${isSelected ? 'active' : ''}`}
                    type="button"
                    onClick={() => selectGroup(group.sellerId)}
                  >
                    <span className="validation-request-title-row">
                      <strong><FounderSellerName name={group.sellerName} founder={group.sellerFounder} /></strong>
                      <StatusPill status={group.status} />
                    </span>
                    <span className="validation-request-meta">
                      <UiIcon name="target" />
                      {seller?.city ?? 'Ciudad no informada'}
                    </span>
                    <span className="validation-request-date">
                      <UiIcon name="calendar" />
                      {group.uploadedAt ? new Date(group.uploadedAt).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Sin fecha'}
                    </span>
                    {group.status === 'PENDIENTE' && <Antiguedad desde={group.uploadedAt} tipo="validacion" etiqueta="Espera desde" />}
                    <span className="validation-request-footer">
                      <span>
                        <UiIcon name="users" />
                        {group.owner}
                      </span>
                      <strong>{completed} / {REQUIRED_DOCUMENTS.length}</strong>
                    </span>
                  </button>
                );
              })}
            </aside>

            <DetailHost
              open={Boolean(selectedGroup)}
              onClose={() => setSelectedSellerId(null)}
              title={selectedGroup?.sellerName ?? 'Solicitud'}
              subtitle={selectedGroup ? getStatusLabel(selectedGroup.status) : undefined}
              id="mb-validation-detail"
            >
            <main className="validation-detail-stack">
              {!selectedGroup && !isLoadingValidations && (
                <div className="validation-empty-state large">Selecciona una solicitud para revisar sus documentos.</div>
              )}

              {selectedGroup && (
                <>
                  <FichaDecision sellerId={selectedGroup.sellerId} titulo="Para decidir: cómo le ha ido a esta tienda" />
                  <section className="validation-panel">
                    <PanelTitle icon="home" title="Datos de la tienda" />

                    <div className="validation-info-grid">
                      <div className="validation-info-box">
                        <InfoRow label="Nombre de la tienda" value={<FounderSellerName name={selectedGroup.sellerName} founder={selectedGroup.sellerFounder} />} />
                        <InfoRow label="Rut de la empresa" value={sellerMeta.rut} />
                        <InfoRow label="Ciudad" value={sellerMeta.city} />
                        <InfoRow label="Dirección" value={sellerMeta.address} />
                        <InfoRow label="Giro comercial" value={sellerMeta.businessLine} />
                        <InfoRow
                          label="Vende usados o reacondicionados"
                          value={selectedGroup.vendeUsados === null ? 'Sin dato' : selectedGroup.vendeUsados ? 'Sí' : 'No'}
                        />
                      </div>

                      <div className="validation-info-box">
                        <PanelTitle icon="users" title="Responsable de la solicitud" compact />
                        <InfoRow label="Nombre" value={selectedSeller?.owner ?? selectedGroup.owner} />
                        <InfoRow label="Cargo" value={selectedSeller?.cargo ?? 'No informado'} />
                        <InfoRow label="Correo electrónico" value={sellerMeta.email} />
                        <InfoRow label="Teléfono" value={sellerMeta.phone} />
                      </div>
                    </div>
                  </section>

                  <section className="validation-panel">
                    <PanelTitle icon="users" title="Redes sociales" />
                    <SocialLinksReview links={selectedGroup.socialLinks} />
                  </section>

                  <section className="validation-panel">
                    <PanelTitle icon="document" title="Documentos requeridos" />

                    <div className="validation-documents-summary">
                      <strong>{documentosGrilla.filter((requiredDocument) => requiredDocument.document).length} de {documentosGrilla.length} documentos cargados</strong>
                      <span>
                        {documentosGrilla.some((requiredDocument) => !requiredDocument.document)
                          ? `Faltan ${documentosGrilla.filter((requiredDocument) => !requiredDocument.document).length} por cargar.`
                          : 'Están todos. El certificado de cumplimiento se revisa en Situación tributaria (SII).'}
                      </span>
                    </div>

                    <div className="validation-documents-grid">
                      {documentosGrilla.map((requiredDocument) => renderRequiredDocument(requiredDocument))}
                    </div>
                  </section>

              <section className="validation-panel">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <PanelTitle icon="shieldCheck" title={`Situación tributaria (SII)${taxStatusQuery.data ? ` · ${taxStatusQuery.data.semestreActual}` : ''}`} />
                  {taxStatusQuery.data && (() => {
                    const estado = taxStatusQuery.data;
                    const resultado = estado.ultimaVerificacion?.resultado ?? '';
                    const verificacionOk = estado.ultimaVerificacion?.semestre === estado.semestreActual
                      && (resultado === 'CUMPLE' || resultado === 'NO_CUMPLE');
                    const chips = [
                      { ok: Boolean(estado.declaracionIvaAt), texto: 'Declaración IVA' },
                      { ok: estado.tieneCertificado, texto: 'Certificado' },
                      { ok: verificacionOk, texto: verificacionOk ? `Verificación: ${RESULTADO_SII_TEXTO[resultado] ?? resultado}` : 'Verificación: falta' },
                    ];
                    return (
                      <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {chips.map((chip) => (
                          <span key={chip.texto} className={`status-pill ${chip.ok ? 'tone-green' : 'tone-amber'}`}>{chip.texto}</span>
                        ))}
                      </div>
                    );
                  })()}
                </div>
                {taxStatusQuery.isError ? (
                  <QueryErrorNotice error={taxStatusQuery.error} what="la situación tributaria de la tienda" onRetry={() => taxStatusQuery.refetch()} />
                ) : !taxStatusQuery.data ? (
                  <p className="validation-decision-hint">Cargando…</p>
                ) : (
                  <div style={{ display: 'grid', gap: 12 }}>
                    {(() => {
                      const estado = taxStatusQuery.data;
                      const resultado = estado.ultimaVerificacion?.resultado ?? '';
                      const verificadaEsteSemestre = estado.ultimaVerificacion?.semestre === estado.semestreActual;
                      const verificacionOk = verificadaEsteSemestre && (resultado === 'CUMPLE' || resultado === 'NO_CUMPLE');
                      const avisos: string[] = [];
                      if (!estado.declaracionIvaAt) {
                        avisos.push('La tienda no ha declarado ser contribuyente de IVA (lo hace al enviar sus documentos): solicita una corrección.');
                      }
                      if (!estado.tieneCertificado) {
                        avisos.push('Falta el certificado de cumplimiento tributario: solicita una corrección.');
                      }
                      if (verificadaEsteSemestre && !verificacionOk) {
                        avisos.push(`La verificación del SII dio ${RESULTADO_SII_TEXTO[resultado] ?? resultado}: la tienda no se puede aprobar.`);
                      }
                      return (
                        <>
                          {avisos.map((aviso) => (
                            <p key={aviso} className="validation-decision-hint" style={{ margin: 0 }}>{aviso}</p>
                          ))}
                          {verificacionOk && estado.ultimaVerificacion && (
                            <p className="validation-decision-hint" style={{ margin: 0 }}>
                              Verificada con el certificado del {new Date(`${estado.ultimaVerificacion.verificadaEn}T12:00:00`).toLocaleDateString('es-CL')}:{' '}
                              {RESULTADO_SII_TEXTO[resultado] ?? resultado}.
                              {estado.declaracionIvaAt && ` Declaración de IVA del ${new Date(estado.declaracionIvaAt).toLocaleDateString('es-CL')}.`}
                            </p>
                          )}
                          {certificadoRequerido && (
                            <div className="validation-documents-grid validation-certificate-slot">
                              {renderRequiredDocument(certificadoRequerido)}
                            </div>
                          )}
                          {estado.tieneCertificado && !verificacionOk && selectedGroup && (
                            // Se registra aca mismo, donde se aprueba; registrar no aprueba la tienda.
                            <VerificacionAltaSii
                              sellerId={Number(selectedGroup.sellerId)}
                              rut={sellerMeta.rut}
                              semestreActual={estado.semestreActual}
                              onRegistered={(aprobable) => {
                                showToast(aprobable
                                  ? 'Verificación registrada. Ya puedes aprobar la tienda.'
                                  : 'Verificación registrada. Con este resultado la tienda no se puede aprobar.');
                                if (aprobable) {
                                  setDestacarAprobar(true);
                                  window.setTimeout(() => setDestacarAprobar(false), 6000);
                                  decisionPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                }
                              }}
                            />
                          )}
                        </>
                      );
                    })()}
                    {!taxStatusQuery.data.exigido && (
                      <p className="validation-decision-hint">La exigencia está desactivada en este ambiente: se puede aprobar igual.</p>
                    )}
                  </div>
                )}
              </section>

              <section className="validation-panel validation-history-panel">
                <div
                  className="validation-history-header-toggle"
                  onClick={() => setIsHistoryExpanded(!isHistoryExpanded)}
                >
                  <div className="validation-history-header-left">
                    <PanelTitle icon="audit" title="Historial de observaciones" />
                    {(() => {
                      const combinedNotes = selectedGroup.documents[0]?.notes || '';
                      const parsedHistory = parseObservationHistory(combinedNotes);
                      
                      if (parsedHistory.length === 0) {
                        return <span className="validation-history-origin-badge new">Primer Ingreso</span>;
                      }
                      
                      const newestItem = parsedHistory[parsedHistory.length - 1];
                      if (!newestItem) {
                        return <span className="validation-history-origin-badge new">Primer Ingreso</span>;
                      }
                      
                      if (newestItem.type === 'apelacion_vendedor') {
                        return <span className="validation-history-origin-badge appeal">Reingreso por Apelación</span>;
                      } else if (newestItem.type === 'correccion_vendedor') {
                        return <span className="validation-history-origin-badge correction">Reingreso por Corrección</span>;
                      } else if (newestItem.type === 'rechazo') {
                        return <span className="validation-history-origin-badge rejected-status">Rechazado</span>;
                      } else if (newestItem.type === 'correccion_solicitada') {
                        return <span className="validation-history-origin-badge correction-status">Por Corregir</span>;
                      } else {
                        return <span className="validation-history-origin-badge legacy">Con Historial</span>;
                      }
                    })()}
                  </div>
                  <button
                    type="button"
                    className={`validation-history-toggle-btn ${isHistoryExpanded ? 'expanded' : ''}`}
                    aria-label={isHistoryExpanded ? 'Colapsar historial' : 'Expandir historial'}
                  >
                    <UiIcon name="chevronDown" />
                  </button>
                </div>

                {isHistoryExpanded && (
                  <div className="validation-history-list">
                    {(() => {
                      const combinedNotes = selectedGroup.documents[0]?.notes || '';
                      const parsedHistory = parseObservationHistory(combinedNotes);

                      if (parsedHistory.length === 0) {
                        return (
                          <div className="validation-history-empty">
                            No hay observaciones registradas previamente para los documentos de esta tienda.
                          </div>
                        );
                      }

                      const reversedHistory = [...parsedHistory].reverse();

                      return reversedHistory.map((item) => {
                        let badgeVariant = 'approved';
                        if (item.type === 'rechazo') {
                          badgeVariant = 'rejected';
                        } else if (item.type === 'correccion_solicitada') {
                          badgeVariant = 'correction';
                        } else if (item.type === 'apelacion_vendedor') {
                          badgeVariant = 'appeal';
                        } else if (item.type === 'correccion_vendedor') {
                          badgeVariant = 'seller-correction';
                        } else {
                          badgeVariant = 'general';
                        }

                        return (
                          <div className={`validation-history-item state-${badgeVariant}`} key={item.id}>
                            <div className="validation-history-item-header">
                              <span className="validation-history-doc-type">
                                <UiIcon name={badgeVariant === 'appeal' ? 'message' : 'document'} />
                                {item.tagLabel}
                              </span>
                              <span className={`validation-history-badge ${badgeVariant}`}>
                                {item.tagLabel}
                              </span>
                            </div>
                            <p className="validation-history-note-text">
                              {item.message}
                            </p>
                            <div className="validation-history-meta">
                              <span>Fecha: {item.timestamp}</span>
                            </div>

                            {(() => {
                              const isLegacyCorrection = item.type === 'correccion_vendedor' && !item.attachments;
                              const hasExplicitAttachments = item.attachments && item.attachments.length > 0;
                              
                              if (!hasExplicitAttachments && !isLegacyCorrection) {
                                return null;
                              }

                              const filteredDocs = selectedGroup.documents.filter((doc) => {
                                if (isLegacyCorrection) return true;
                                return item.attachments?.some((attName) => {
                                  return doc.documentType.toLowerCase().trim() === attName.toLowerCase().trim();
                                });
                              });

                              if (filteredDocs.length === 0) return null;

                              return (
                                <div className="validation-history-documents">
                                  <span className="validation-history-docs-title">
                                    {isLegacyCorrection 
                                      ? "Documentos de la solicitud (Histórico):" 
                                      : "Documentos corregidos en este envío:"}
                                  </span>
                                  <div className="validation-history-docs-list">
                                    {filteredDocs.map((doc) => (
                                      <div key={doc.id} className="validation-history-doc-chip">
                                        <span className="validation-history-doc-name" title={doc.documentType}>
                                          {doc.documentType}
                                        </span>
                                        <div className="validation-history-doc-actions">
                                          {doc.documentUrl ? (
                                            <>
                                              <button
                                                type="button"
                                                onClick={() => void previewDocument(doc.documentUrl)}
                                                title="Previsualizar"
                                                className="validation-doc-action-btn preview"
                                              >
                                                <UiIcon name="eye" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => void downloadDocument(doc.documentUrl, buildDocumentDownloadName(doc.documentType, doc.documentUrl))}
                                                title="Descargar"
                                                className="validation-doc-action-btn download"
                                              >
                                                <UiIcon name="download" />
                                              </button>
                                            </>
                                          ) : (
                                            <span className="no-url">No disponible</span>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        );
                      });
                    })()}
                  </div>
                )}
              </section>

              <section className="validation-panel validation-decision-panel" ref={decisionPanelRef}>
                <div>
                  <PanelTitle icon="scale" title="Decisión" />
                  <label className="validation-notes-label" htmlFor="validation-decision-notes">
                    Motivo del rechazo o solicitud de corrección
                  </label>
                  <div className="validation-notes-box">
                    <textarea
                      id="validation-decision-notes"
                      maxLength={500}
                      value={decisionNotes}
                      onChange={(event) => setDecisionNotes(event.target.value)}
                      placeholder="Indica el motivo que recibirá el solicitante si rechazas la solicitud..."
                    />
                    <span>{decisionNotes.length} / 500</span>
                  </div>
                </div>

                <div className="validation-decision-actions">
                  <button
                    className="validation-action-button approve"
                    style={destacarAprobar ? { boxShadow: '0 0 0 3px #bbf7d0', borderColor: '#16a34a' } : undefined}
                    type="button"
                    disabled={!canApproveRequest || mutationInProgress}
                    onClick={approveSelectedRequest}
                  >
                    <UiIcon name="check" />
                    Aprobar solicitud
                  </button>
                  <button
                    className="validation-action-button correction"
                    type="button"
                    disabled={!canResolveRequest || !decisionNotes.trim() || mutationInProgress}
                    onClick={requestSelectedCorrection}
                  >
                    <UiIcon name="refresh" />
                    Solicitar corrección
                  </button>
                  <button
                    className="validation-action-button reject"
                    type="button"
                    disabled={!canResolveRequest || !decisionNotes.trim() || mutationInProgress}
                    onClick={rejectSelectedRequest}
                  >
                    <UiIcon name="close" />
                    Rechazar y eliminar
                  </button>
                </div>

                {hasMissingRequiredDocuments && (
                  <p className="validation-decision-hint">
                    Completa la carga de los {REQUIRED_DOCUMENTS.length} documentos de registro obligatorios para habilitar la decisión de la solicitud.
                  </p>
                )}
                {!hasMissingRequiredDocuments && faltantesTributarios.length > 0 && (
                  <p className="validation-decision-hint">
                    Para aprobar falta: {faltantesTributarios.join('; ')}. Si es la verificación, regístrala en Situación
                    tributaria (SII); si es un documento o la declaración, solicita una corrección.
                  </p>
                )}
              </section>
            </>
          )}
        </main>
        </DetailHost>
      </div>

      {approvalFeedbackOpen && (
        <div className="validation-approval-feedback-overlay" onClick={() => setApprovalFeedbackOpen(false)}>
          <div className="validation-approval-feedback-card">
            <span className="validation-approval-feedback-icon">
              <UiIcon name="check" />
            </span>
            <strong>Solicitud aprobada</strong>
            <p>La validación fue aceptada correctamente.</p>
          </div>
        </div>
      )}
        </>
      )}
    </section>
  );
}

function PanelTitle({ icon, title, compact = false }: { icon: string; title: string; compact?: boolean }) {
  return (
    <div className={`validation-panel-title ${compact ? 'compact' : ''}`}>
      <span>
        <UiIcon name={icon} />
      </span>
      <h2>{title}</h2>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="validation-info-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function StatusPill({ status, isLoaded = false }: { status: string; isLoaded?: boolean }) {
  const isPendingLoaded = status === ValidationStatus.PENDIENTE && isLoaded;
  const normalizedClass = isPendingLoaded ? 'cargado' : status.toLowerCase().replace('_', '-');
  const label = isPendingLoaded ? 'CARGADO' : getStatusLabel(status);
  return <span className={`validation-status-pill ${normalizedClass}`}>{label}</span>;
}
