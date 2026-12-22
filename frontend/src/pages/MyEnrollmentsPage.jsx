import { useEffect, useState } from 'react';
import { api, STATUS_TEXT } from '../api.js';

export default function MyEnrollmentsPage() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      setList(await api('/enrollments/me'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function cancel(id) {
    if (!confirm('Sigur anulezi înscrierea?')) return;
    try {
      await api(`/enrollments/${id}/cancel`, { method: 'POST' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <h1>Înscrierile mele</h1>
      {loading && <p>Se încarcă...</p>}
      {error && <p className="error">{error}</p>}
      {!loading && list.length === 0 && <p className="muted">Nu ai nicio înscriere.</p>}
      <table>
        <thead>
          <tr><th>Curs</th><th>Profesor</th><th>Stare</th><th></th></tr>
        </thead>
        <tbody>
          {list.map((e) => (
            <tr key={e.id} data-testid="enrollment">
              <td>{e.Course.title}</td>
              <td>{e.Course.teacher}</td>
              <td>
                <span className={`badge ${e.status}`}>{STATUS_TEXT[e.status]}</span>
                {e.status === 'WAITLISTED' && <span className="muted"> Poziția {e.waitlistPosition}</span>}
              </td>
              <td>{e.status !== 'CANCELLED' && <button onClick={() => cancel(e.id)}>Anulează</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
