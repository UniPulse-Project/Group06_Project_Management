import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { attendanceAPI } from '../../services/api';

export default function CodeCheckIn() {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const pending = useRef(false);
  const submit = async e => {
    e.preventDefault();
    if (pending.current || !/^\d{6}$/.test(code)) return;
    pending.current = true; setBusy(true); setError(''); setSuccess('');
    try {
      const res = await attendanceAPI.checkInByCode(code);
      setSuccess(res.message || 'Attendance recorded successfully.');
    } catch (err) { setError(err.response?.data?.message || 'Could not check in. Please try again.'); }
    finally { pending.current = false; setBusy(false); }
  };
  return <div className="page-container"><section className="code-checkin-page"><h1>Check in</h1><p>Enter the six-digit code displayed or emailed by your organizer. You must be registered and within the check-in window.</p><form onSubmit={submit}><label htmlFor="attendance-code">Six-digit event code</label><input id="attendance-code" className="code-input" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setSuccess(''); }} required /><button className="btn btn-primary" disabled={busy || code.length !== 6 || !!success}>{busy ? 'Checking in…' : 'Confirm check-in'}</button></form>{error && <p role="alert" className="flow-error">{error}</p>}{success && <p role="status">{success} <Link to="/history">View history</Link></p>}</section></div>;
}
