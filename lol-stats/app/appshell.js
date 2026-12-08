'use client';
import { useEffect } from 'react';
import { useDialog } from './a11y';

/* Marco común de las «apps» de KBT: ventanas que se abren encima de la página con su mismo diseño.
   Se usa desde el menú «Más → Apps». Para añadir otra app: crear su archivo con un componente que use <AppWindow>
   y registrarlo en APPS (page.js). Cierra con la X, con Escape o pulsando fuera de la ventana. */
export function AppWindow({ title, subtitle, onClose, size = 'md', children }) {
  const ref = useDialog();
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden'; // la página de debajo no se mueve
    return () => { document.removeEventListener('keydown', k); document.documentElement.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="kvmodal app-overlay" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className={`app-win app-${size}`} ref={ref} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="kvclose" onClick={onClose} aria-label={`Cerrar ${title}`} />
        <header className="app-head">
          <span className="kicker">KBT</span>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </header>
        <div className="app-body">{children}</div>
      </div>
    </div>
  );
}
