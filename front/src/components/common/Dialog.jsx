import { useEffect, useId, useRef } from 'react';

export default function Dialog({ title, children, onClose, wide = false, busy = false }) {
  const ref = useRef(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  const busyRef = useRef(busy);
  closeRef.current = onClose;
  busyRef.current = busy;
  useEffect(() => {
    const previous = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    const handleKey = e => {
    if (e.key === 'Escape' && !busyRef.current) { e.preventDefault(); e.stopPropagation(); closeRef.current(); }
    if (e.key !== 'Tab') return;
    const elements = [...ref.current.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex="0"]')].filter(el => el.getClientRects().length);
    const first = elements[0], last = elements.at(-1);
    if (!first) { e.preventDefault(); return; }
    const outside = !ref.current.contains(document.activeElement);
    if (e.shiftKey && (outside || document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (outside || document.activeElement === last || document.activeElement === ref.current)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', handleKey, true);
    return () => { document.removeEventListener('keydown', handleKey, true); document.body.style.overflow = previousOverflow; previous?.focus(); };
  }, []);
  return <div className="flow-dialog-overlay" onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
    <section ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className={`flow-dialog ${wide ? 'flow-dialog-wide' : ''}`}>
      <header className="flow-dialog-header"><h2 id={titleId}>{title}</h2><button type="button" className="btn btn-outlined btn-small" disabled={busy} onClick={onClose} aria-label="Close dialog">Close</button></header>
      {children}
    </section>
  </div>;
}
