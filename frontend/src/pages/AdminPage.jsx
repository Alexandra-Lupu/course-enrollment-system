import { useEffect, useState } from 'react';
import { api, STATUS_TEXT } from '../api.js';

const emptyCourse = { title: '', teacher: '', description: '', capacity: 20, enrollStart: '', enrollEnd: '' };

// Pagina administratorului: raport cursuri, adăugare curs, modificare capacitate/perioadă, lista înscrișilor
export default function AdminPage() {
  const [report, setReport] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(emptyCourse);
  const [editId, setEditId] = useState(null); // dacă e setat, formularul modifică acel curs
  const [selected, setSelected] = useState(null); // cursul pentru care vedem înscrierile
  const [enrollments, setEnrollments] = useState([]);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setReport(await api('/admin/reports'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function save(e) {
    e.preventDefault();
    setError('');
    try {
      const body = { ...form, capacity: Number(form.capacity) };
      if (editId) await api(`/admin/courses/${editId}`, { method: 'PUT', body });
      else await api('/admin/courses', { method: 'POST', body });
      setForm(emptyCourse);
      setEditId(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function startEdit(id) {
    const c = await api(`/courses/${id}`);
    setEditId(id);
    setForm({
      title: c.title, teacher: c.teacher, description: c.description, capacity: c.capacity,
      enrollStart: c.enrollStart.slice(0, 10), enrollEnd: c.enrollEnd.slice(0, 10)
    });
  }

  async function showEnrollments(course) {
    setSelected(course);
    setEnrollments(await api(`/admin/courses/${course.id}/enrollments`));
  }

  // descarcă raportul CSV (cu tokenul de login, de aceea nu e un simplu link)
  async function downloadCsv() {
    try {
      const res = await fetch('/api/admin/reports.csv', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      if (!res.ok) throw new Error('Raportul nu a putut fi descărcat');
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = 'raport-ocupare.csv';
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  async function cancel(id) {
    await api(`/enrollments/${id}/cancel`, { method: 'POST' });
    showEnrollments(selected);
    load();
  }

  return (
    <section>
      <h1>Administrare cursuri</h1>
      {error && <p className="error">{error}</p>}

      <form className="card course-form" onSubmit={save}>
        <h2>{editId ? 'Modifică cursul' : 'Curs nou'}</h2>
        <label>Titlu<input name="title" value={form.title} onChange={change} required /></label>
        <label>Profesor<input name="teacher" value={form.teacher} onChange={change} required /></label>
        <label>Descriere<input name="description" value={form.description} onChange={change} /></label>
        <label>Capacitate<input name="capacity" type="number" min="1" value={form.capacity} onChange={change} required /></label>
        <label>Început înscrieri<input name="enrollStart" type="date" value={form.enrollStart} onChange={change} required /></label>
        <label>Sfârșit înscrieri<input name="enrollEnd" type="date" value={form.enrollEnd} onChange={change} required /></label>
        <div>
          <button>{editId ? 'Salvează' : 'Adaugă'}</button>
          {editId && <button type="button" className="link" onClick={() => { setEditId(null); setForm(emptyCourse); }}>Renunță</button>}
        </div>
      </form>

      <div className="report-header">
        <h2>Raport de ocupare</h2>
        <button onClick={downloadCsv}>Descarcă CSV</button>
      </div>
      {loading && <p>Se încarcă...</p>}
      <table>
        <thead>
          <tr><th>Curs</th><th>Capacitate</th><th>Înscriși</th><th>În așteptare</th><th>Ocupare</th><th></th></tr>
        </thead>
        <tbody>
          {report.map((r) => (
            <tr key={r.id}>
              <td>{r.title}</td><td>{r.capacity}</td><td>{r.active}</td><td>{r.waitlisted}</td><td>{r.occupancy}%</td>
              <td className="actions">
                <button onClick={() => startEdit(r.id)}>Modifică</button>
                <button onClick={() => showEnrollments(r)}>Înscrieri</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {selected && (
        <div className="card">
          <h2>Înscrieri la {selected.title}</h2>
          {enrollments.length === 0 && <p className="muted">Nicio înscriere.</p>}
          <table>
            <tbody>
              {enrollments.map((e) => (
                <tr key={e.id}>
                  <td>{e.student.name}</td><td>{e.student.email}</td>
                  <td><span className={`badge ${e.status}`}>{STATUS_TEXT[e.status]}</span></td>
                  <td>{e.status !== 'CANCELLED' && <button onClick={() => cancel(e.id)}>Anulează</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
