import Dialog from './Dialog';
export default function ConfirmModal({ open, title, message, confirmLabel = "Delete", cancelLabel = "Cancel", onConfirm, onCancel, danger = true, busy = false }) {
  if (!open) return null;
  return <Dialog title={title} onClose={onCancel} busy={busy}>
    <p className="modal-message">{message}</p>
    <div className="modal-actions">
      <button className="btn btn-outlined" onClick={onCancel} disabled={busy}>{cancelLabel}</button>
      <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>{busy ? 'Please wait?' : confirmLabel}</button>
    </div>
  </Dialog>;
}
