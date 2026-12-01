import { useEffect, useRef, useState } from 'react';
import { registrationsAPI, assetUrl } from '../../services/api';
import Dialog from './Dialog';

export default function AttendanceModal({ event, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [sharing, setSharing] = useState(null);
  const [confirmEmail, setConfirmEmail] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const alive = useRef(true);
  const inFlight = useRef(false);
  const profileRequest = useRef(0);
  useEffect(() => {
    alive.current = true;
    let cancelled = false, pending = false;
    const refresh = async () => {
      if (pending) return;
      pending = true;
      try {
        const response = await registrationsAPI.getByEvent(event.id);
        if (!cancelled) { setData(response.data); setError(''); }
      } catch (err) { if (!cancelled) setError(err.response?.data?.message || 'Could not load attendance. Retrying shortly.'); }
      finally { pending = false; }
    };
    refresh(); const timer = setInterval(refresh, 10000);
    return () => { cancelled = true; alive.current = false; clearInterval(timer); };
  }, [event.id]);
  const openProfile = async userId => {
    const request = ++profileRequest.current;
    setProfileLoading(true); setProfile(null); setMessage('');
    try {
      const res = await registrationsAPI.getAttendeeProfile(event.id, userId);
      if (alive.current && request === profileRequest.current) setProfile(res.data);
    } catch (err) { if (alive.current) setMessage(err.response?.data?.message || 'Could not open profile.'); }
    finally { if (alive.current && request === profileRequest.current) setProfileLoading(false); }
  };
  const showCode = async () => {
    setMessage('');
    try { const res = await registrationsAPI.getCheckinCode(event.id); if (alive.current) setSharing(res.data); }
    catch (err) { if (alive.current) setMessage(err.response?.data?.message || 'Could not load code.'); }
  };
  const sendCode = async () => {
    if (inFlight.current) return;
    inFlight.current = true; setSending(true);
    try {
      const res = await registrationsAPI.emailCheckinCode(event.id);
      if (alive.current) setMessage(`Email accepted for delivery: ${res.data.sent}. Failed: ${res.data.failed}.`);
    } catch (err) { if (alive.current) setMessage(err.response?.data?.message || 'Email request did not finish. Check delivery before retrying.'); }
    finally { inFlight.current = false; if (alive.current) { setSending(false); setConfirmEmail(false); } }
  };
  const rows = (data?.attendees || []).filter(row => (filter === 'All' || row.status === filter) && `${row.fullName || ''} ${row.username || ''}`.toLowerCase().includes(query.toLowerCase()));
  return <Dialog title={`Attendance · ${event.title}`} onClose={onClose} wide busy={sending}>
    <p className="flow-muted">Updates every 10 seconds. Missing means check-in has closed without attendance.</p>
    {error && <p role="alert" className="flow-error">{error}</p>}
    {!data && !error && <p role="status">Loading attendance…</p>}
    {data && <>
      <div className="attendance-summary">{[['Total registered', data.summary.total], ['Attended', data.summary.attended], ['Missing', data.summary.missing], ['Pending check-in', data.summary.registered]].map(([label, count]) => <div key={label}><strong>{count}</strong><span>{label}</span></div>)}</div>
      <div className="attendance-toolbar"><label>Search attendees<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Name or username" /></label><label>Status<select aria-label="Status" value={filter} onChange={e => setFilter(e.target.value)}>{['All', 'Attended', 'Missing', 'Registered'].map(status => <option key={status} value={status}>{status === 'Registered' ? 'Pending check-in' : status}</option>)}</select></label></div>
      <div className="attendance-table-wrap"><table className="attendance-table"><thead><tr><th>Attendee</th><th>Status</th><th>Check-in time</th></tr></thead><tbody>
        {rows.map(row => <tr key={row.userId}><td><button className="attendee-link" onClick={() => openProfile(row.userId)}>{row.avatar ? <img src={assetUrl(row.avatar)} alt="" /> : <span className="attendee-avatar">{(row.fullName || row.username || '?')[0]}</span>}<span><strong>{row.fullName || row.username}</strong><small>@{row.username} · Level {row.level}</small></span></button></td><td><span className={`badge ${row.status === 'Attended' ? 'badge-green' : 'badge-yellow'}`}>{row.status === 'Registered' ? 'Pending check-in' : row.status}</span></td><td>{row.attended_at ? new Date(row.attended_at).toLocaleString() : '—'}</td></tr>)}
        {!rows.length && <tr><td colSpan={3}>No attendees match this search.</td></tr>}
      </tbody></table></div>
    </>}
    {profileLoading && <p role="status">Loading profile…</p>}
    {profile && <section className="attendee-profile" aria-label="Attendee profile"><button className="btn btn-outlined btn-small" onClick={() => setProfile(null)}>Close profile</button><h3>{profile.fullName}</h3><p>@{profile.username} · Level {profile.level} · {profile.xp} XP</p>{profile.avatar && <img src={assetUrl(profile.avatar)} alt="" width="72" />}<p>{profile.bio || 'No bio yet.'}</p></section>}
    {event.status === 'approved' && <section className="checkin-sharing"><h3>Share six-digit check-in code</h3><button className="btn btn-outlined" onClick={showCode}>Display code / email options</button>{sharing && <>
      <div className="checkin-code" aria-label={`Check-in code ${sharing.code}`}>{sharing.code}</div>
      <p>Opens {new Date(sharing.opensAt).toLocaleString()} · Closes {new Date(sharing.closesAt).toLocaleString()}</p>
      <p className="flow-muted">Students sign in and open Check in. Emailing allows remote check-in during this window.</p>
      {!confirmEmail ? <button className="btn btn-primary" disabled={!sharing.recipientCount} onClick={() => setConfirmEmail(true)}>Email registered students ({sharing.recipientCount})</button> : <div className="email-confirm"><p>Send the code and check-in instructions to registered students who have not checked in?</p><button className="btn btn-outlined" disabled={sending} onClick={() => setConfirmEmail(false)}>Cancel</button> <button className="btn btn-primary" disabled={sending} onClick={sendCode}>{sending ? 'Sending…' : 'Confirm send'}</button></div>}
    </>}</section>}
    {message && <p role="status">{message}</p>}
  </Dialog>;
}
