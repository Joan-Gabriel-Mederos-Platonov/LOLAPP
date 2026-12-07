'use client';

// Estado vacío: un mensaje claro de qué falta y cuándo aparecerá. Sin emojis (el rombo se dibuja con CSS).
export function Empty({ title, hint, wrap = true, children }) {
  const box = (
    <div className="empty2" role="status">
      <i aria-hidden="true" />
      <b>{title}</b>
      {hint && <p>{hint}</p>}
      {children}
    </div>
  );
  return wrap ? <div className="wrap">{box}</div> : box;
}
