import UiIcon from '@/components/shared/UiIcon';

/** Paginador compacto de las tablas dentro de una ficha; `page` parte en 0. */
export default function ProfilePagination({ page, totalPages, onPageChange }: { page: number; totalPages: number; onPageChange: (page: number) => void }) {
  if (totalPages <= 1) return null;

  return (
    <div className="pagination compact-pagination seller-profile-pagination">
      <div className="page-buttons">
        <button className="page-button page-prev" type="button" onClick={() => onPageChange(page - 1)} disabled={page === 0} aria-label="Página anterior"><UiIcon name="arrowRight" /></button>
        {Array.from({ length: totalPages }, (_, index) => index).map((item) => (
          <button key={item} className={`page-button ${item === page ? 'active' : ''}`} type="button" onClick={() => onPageChange(item)}>{item + 1}</button>
        ))}
        <button className="page-button" type="button" onClick={() => onPageChange(page + 1)} disabled={page === totalPages - 1} aria-label="Página siguiente"><UiIcon name="arrowRight" /></button>
      </div>
    </div>
  );
}
