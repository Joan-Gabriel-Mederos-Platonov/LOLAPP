'use client';
import { useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),video[controls],[tabindex]:not([tabindex="-1"])';

// Ventanas emergentes accesibles: al abrir, el foco entra; Tab no se sale de la ventana; al cerrar, el foco vuelve a donde estaba.
// (Escape lo gestiona cada ventana por su cuenta.) Se pone el ref que devuelve en el contenedor de la ventana.
export function useDialog() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const prev = document.activeElement;
    const items = () => [...root.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
    (items()[0] || root).focus?.({ preventScroll: true });
    const onKey = (e) => {
      if (e.key !== 'Tab') return;
      const els = items();
      if (!els.length) { e.preventDefault(); return; }
      const first = els[0], last = els[els.length - 1], cur = document.activeElement, inside = root.contains(cur);
      if (e.shiftKey && (cur === first || !inside)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (cur === last || !inside)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); try { prev?.focus?.({ preventScroll: true }); } catch {} };
  }, []);
  return ref;
}

// Pestañas con teclado: flechas, Inicio y Fin (patrón WAI-ARIA). Devuelve las props para cada pestaña.
export function tabKeys(keys, cur, set, idPrefix) {
  const onKeyDown = (e) => {
    const i = keys.indexOf(cur);
    let n = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % keys.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + keys.length) % keys.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = keys.length - 1;
    if (n < 0) return;
    e.preventDefault();
    set(keys[n]);
    document.getElementById(`${idPrefix}-${keys[n]}`)?.focus();
  };
  return (k) => ({ id: `${idPrefix}-${k}`, role: 'tab', 'aria-selected': cur === k, 'aria-controls': `${idPrefix}-panel`, tabIndex: cur === k ? 0 : -1, onKeyDown, onClick: () => set(k) });
}
