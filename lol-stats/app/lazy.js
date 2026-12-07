'use client';
import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react';

// Carga un trozo de código (otro archivo) solo cuando hace falta.
//   const Hours = part(() => import('./more'), 'Hours');
export const part = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));

// Si el archivo no se puede descargar (sin conexión, o la web se actualizó con la pestaña abierta) no se cae toda la página.
const CHUNK_ERR = /ChunkLoadError|Loading chunk|Loading CSS chunk|dynamically imported module|Importing a module script failed/i;
if (typeof window !== 'undefined') setTimeout(() => { try { sessionStorage.removeItem('kbt-reload'); } catch {} }, 20000);
class Boundary extends Component {
  state = { err: false, msg: '' };
  static getDerivedStateFromError(e) { return { err: true, msg: String(e?.message || e || '').slice(0, 200) }; }
  componentDidCatch(error) {
    console.error('KBT: no se pudo cargar una sección', error);
    // Web actualizada con la pestaña abierta (o caché antigua): se recarga sola una vez para coger la versión nueva
    if (CHUNK_ERR.test(`${error?.name} ${error?.message}`)) {
      try { if (!sessionStorage.getItem('kbt-reload')) { sessionStorage.setItem('kbt-reload', '1'); location.reload(); } } catch {}
    }
  }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="wrap">
        <div className="empty2" role="alert">
          <i aria-hidden="true" />
          <b>No se pudo cargar esta sección</b>
          <p>Puede que la web se haya actualizado o que no haya conexión.</p>
          {this.state.msg && <p className="dim" style={{ fontSize: '.72rem', wordBreak: 'break-word' }}>Detalle: {this.state.msg}</p>}
          <button type="button" className="mini" onClick={() => location.reload()}>Recargar la página</button>
        </div>
      </div>
    );
  }
}

// Descarga el contenido en cuanto se monta (con hueco reservado mientras llega y protección si falla)
export function Lazy({ h = 240, children }) {
  return <Boundary><Suspense fallback={h ? <div className="defer" style={{ minHeight: h }} role="status" aria-label="Cargando" /> : null}>{children}</Suspense></Boundary>;
}

// Solo monta (y descarga) su contenido cuando está cerca de la pantalla. Mientras tanto reserva el hueco para que la página no salte.
export function Defer({ h = 240, margin = 900, children }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (on) return undefined;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setOn(true); return undefined; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setOn(true); io.disconnect(); } }, { rootMargin: `${margin}px 0px` });
    io.observe(el);
    return () => io.disconnect();
  }, [on, margin]);
  const hole = <div className="defer" style={{ minHeight: h }} aria-hidden="true" />;
  if (!on) return <div ref={ref}>{hole}</div>;
  return <Lazy h={h}>{children}</Lazy>;
}
