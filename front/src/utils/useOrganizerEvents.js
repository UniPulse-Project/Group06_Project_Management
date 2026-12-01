import { useCallback, useEffect, useRef, useState } from 'react';
import { eventsAPI } from '../services/api';

export default function useOrganizerEvents() {
  const [events, updateEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const revision = useRef(0);
  const setEvents = useCallback(value => { revision.current++; updateEvents(value); }, []);
  useEffect(() => {
    let cancelled = false, pending = false;
    const load = async () => {
      if (pending) return;
      pending = true;
      const startedAtRevision = revision.current;
      try {
        const response = await eventsAPI.getMy();
        if (!cancelled && revision.current === startedAtRevision) {
          updateEvents(response.data || []); setError('');
        }
      } catch {
        if (!cancelled) setError('Could not refresh events. Showing the last available data; retrying shortly.');
      } finally { pending = false; if (!cancelled) setLoading(false); }
    };
    load(); const timer = setInterval(load, 10000);
    return () => { cancelled = true; clearInterval(timer); };
  }, []);
  return { events, setEvents, loading, error };
}
