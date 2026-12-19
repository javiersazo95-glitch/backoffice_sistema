import { Fragment } from 'react';
import { type SellerResponse, type SellerCancellationRate } from '@/types/seller';
import type { ImpactMediation } from '@/types/cases';
import Badge from '@/components/shared/Badge';
import UiIcon from '@/components/shared/UiIcon';
import FounderSellerName from '@/components/shared/FounderSellerName';
import SellerExpandedRow from './SellerExpandedRow';
import CancellationRateCell from './CancellationRateCell';
import { getSellerOperationalStatus, getSellerPlanBadge, getSellerStatusLabel, getSellerStatusTone } from './status';
import { formatDate } from '@/utils/formatters';
import { resolveProfileImageUrl } from '@/api/client';
import type { ResumenTiendaAcceso } from '@/api/accesoAsistido';
import { iconoDeAcceso } from './accesoAsistidoIcono';

interface SellerTableProps {
  sellers: SellerResponse[];
  onViewSeller?: (seller: SellerResponse) => void;
  onViewDocs?: (id: number) => void;
  onReviewMediation?: (mediationId: number) => void;
  onOpenMediation?: (id: number) => void;
  onOpenReports?: (id: number) => void;
  onShowBlockHistory?: (id: number) => void;
  expandedId?: number | null;
  onToggleExpand?: (id: number) => void;
  mediations?: Record<number, ImpactMediation[]>;
  blockedMediations?: Record<number, ImpactMediation[]>;
  selectedSellerId?: number | null;
  /** Cancelaciones por tienda, indexadas por `proveedorId` (= `seller.id`). */
  cancellationRates?: Record<number, SellerCancellationRate>;
  /** Acceso asistido: solicitud viva por tienda (indexada por `proveedorId`) y la acción que abre su ventana. */
  accesosAsistidos?: Record<number, ResumenTiendaAcceso>;
  onOpenAccesoAsistido?: (seller: SellerResponse) => void;
}

function getLogoClass(index: number): string {
  const classes = ['logo-blue', 'logo-dark', 'logo-black', 'logo-red', 'logo-bright-blue', 'logo-navy', 'logo-royal', 'logo-yellow'];
  return classes[index % classes.length] ?? '';
}

export default function SellerTable({
  sellers,
  onViewSeller,
  onViewDocs,
  onReviewMediation,
  onOpenMediation,
  onOpenReports,
  accesosAsistidos,
  onOpenAccesoAsistido,
  onShowBlockHistory,
  expandedId,
  onToggleExpand,
  mediations,
  blockedMediations,
  selectedSellerId,
  cancellationRates,
}: SellerTableProps) {
  return (
    <>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tienda</th>
              <th>RUT</th>
              <th>Ciudad</th>
              <th>ESTADO DE CUENTA</th>
              <th>Reportes</th>
              <th>Fecha de ingreso</th>
              <th>Mediaciones</th>
              <th>Cancelaciones 90d</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {sellers.length ? (
              sellers.map((seller, index) => {
                const isExpanded = expandedId === seller.id;
                const isSelected = selectedSellerId === seller.id;
                const sellerMediations = mediations?.[seller.id] || [];
                const sellerBlockedMediations = blockedMediations?.[seller.id] || [];
                // Sin ventas en la ventana la tienda no viene en el resumen: es "sin datos", no un 0%.
                const cancellation = cancellationRates?.[seller.id];
                
                return (
                  <Fragment key={seller.id}>
                    <tr className={isExpanded || isSelected ? 'is-active' : ''} data-seller-row={seller.id}>
                      <td>
                        <span className="seller-cell">
                          <span className={`seller-logo ${getLogoClass(index)}`}>
                            {seller.userProfileUrl ? (
                              <img src={resolveProfileImageUrl(seller.userProfileUrl) ?? undefined} alt={seller.storeName} />
                            ) : (
                              seller.storeName.substring(0, 2).toUpperCase()
                            )}
                          </span>
                          <span className="bo-tienda-texto">
                          <strong><FounderSellerName name={seller.storeName} founder={seller.founder} /></strong>
                          <span className="bo-insignias">
                            {seller.pendingReceipts > 0 && <span className="status-pill tone-red" title="Ventas pagadas que aún no tienen su boleta o factura">{seller.pendingReceipts} {seller.pendingReceipts === 1 ? 'boleta sin emitir' : 'boletas sin emitir'}</span>}
                            {seller.openTickets > 0 && <span className="status-pill tone-amber" title="Tickets de soporte de esta tienda que siguen abiertos">{seller.openTickets} {seller.openTickets === 1 ? 'ticket abierto' : 'tickets abiertos'}</span>}
                            {cancellation?.superaUmbral && <span className="status-pill tone-red" title="Cancela más ventas de lo permitido">Cancela demasiado</span>}
                          </span>
                          </span>
                        </span>
                      </td>
                      <td>{seller.rut}</td>
                      <td>{seller.city}</td>
                      <td>
                        <Badge
                          text={getSellerStatusLabel(getSellerOperationalStatus(seller))}
                          variant={getSellerStatusTone(getSellerOperationalStatus(seller))}
                        />
                        {getSellerPlanBadge(seller) && (
                          <span className="row-sub"><Badge {...getSellerPlanBadge(seller)!} /></span>
                        )}
                      </td>
                      <td>{seller.pendingReceipts}</td>
                      <td>{seller.lastActivityAt ? formatDate(seller.lastActivityAt) : 'Sin fecha'}</td>
                      <td>{sellerMediations.length}</td>
                      <td>
                        <CancellationRateCell
                          sellerId={seller.id}
                          storeName={seller.storeName}
                          rate={cancellation}
                          onViewProfile={onViewSeller ? () => onViewSeller(seller) : undefined}
                        />
                      </td>
                      <td>
                        <div className="seller-actions" aria-label={`Acciones de ${seller.storeName}`}>
                          <button
                            className="row-action"
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onViewSeller?.(seller);
                            }}
                            aria-label="Ver perfil del vendedor"
                            title="Ver perfil del vendedor"
                          >
                            <UiIcon name="users" />
                          </button>
                          <button
                            className="row-action"
                            type="button"
                            onClick={() => onViewDocs?.(seller.id)}
                            aria-label="Ver documentacion"
                          >
                            <UiIcon name="document" />
                          </button>
                          {sellerMediations.length > 0 && (
                            <button
                              className="row-action mediation-state-violet"
                              type="button"
                              onClick={() => onOpenMediation?.(seller.id)}
                              aria-label="Ver mediación en curso"
                            >
                              <UiIcon name="scale" />
                            </button>
                          )}
                          {seller.pendingReceipts > 0 && (
                            <button
                              className="row-action account-lock-action"
                              type="button"
                              onClick={() => onOpenReports?.(seller.id)}
                              aria-label="Ver reportes del vendedor"
                              title="Ver reportes del vendedor"
                            >
                              <UiIcon name="flag" />
                            </button>
                          )}
                          {onOpenAccesoAsistido && (() => {
                            const icono = iconoDeAcceso(accesosAsistidos?.[seller.id]);
                            return (
                              <button
                                className={`row-action acceso-asistido-action acceso-${icono.clase}`}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenAccesoAsistido(seller);
                                }}
                                aria-label={icono.titulo}
                                title={icono.titulo}
                              >
                                <UiIcon name="headset" />
                                {icono.pulsa && <span className="acceso-asistido-punto" aria-hidden="true" />}
                                {icono.tiempo && <span className="acceso-asistido-tiempo">{icono.tiempo}</span>}
                              </button>
                            );
                          })()}
                          <button
                            className={`row-action expand-toggle ${isExpanded ? 'open' : ''}`}
                            type="button"
                            onClick={() => onToggleExpand?.(seller.id)}
                            aria-expanded={isExpanded}
                            aria-label={isExpanded ? 'Cerrar detalle' : 'Abrir detalle'}
                          >
                            <UiIcon name="chevronDown" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <SellerExpandedRow
                        seller={seller}
                        mediations={mediations?.[seller.id]}
                        blockedMediations={sellerBlockedMediations}
                        onViewDocs={onViewDocs}
                        onOpenMediation={onOpenMediation}
                        onReviewMediation={onReviewMediation}
                        onShowBlockHistory={onShowBlockHistory}
                      />
                    )}
                  </Fragment>
                );
              })
            ) : (
              <tr>
                <td colSpan={9}>
                  <span className="row-sub">No hay vendedores que coincidan con la busqueda.</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
