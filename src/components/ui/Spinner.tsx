export function Spinner({ size = 20, label }: { size?: number; label?: string }) {
  return (
    <span className="spinner" style={{ width: size, height: size }} role="status" aria-label={label ?? 'Cargando'} />
  );
}

export function PageLoader({ message = 'Cargando…' }: { message?: string }) {
  return (
    <div className="page-loader">
      <Spinner size={32} />
      <p>{message}</p>
    </div>
  );
}

/** Filas de esqueleto para tablas mientras cargan los datos. */
export function SkeletonRows({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r} className="skeleton-row">
          {Array.from({ length: cols }).map((__, c) => (
            <td key={c}>
              <span className="skeleton" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
