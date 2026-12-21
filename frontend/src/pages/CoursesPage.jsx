import { useEffect, useState } from 'react';
import { api, formatDate, STATUS_TEXT } from '../api.js';

// Lista de cursuri pentru student: căutare, ordonare, filtrare, paginare și înscriere
export default function CoursesPage() {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('title');
  const [order, setOrder] = useState('asc');
  const [available, setAvailable] = useState(false);
  const [page, setPage] = useState(1);

  const [data, setData] = useState({ items: [], total: 0, limit: 10 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ search, sort, order, page, limit: 10, available });
      setData(await api(`/courses?${params}`));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // reîncărcăm lista când se schimbă ordonarea, filtrul sau pagina
  useEffect(() => { load(); }, [sort, order, available, page]);

  function onSearch(e) {
    e.preventDefault();
    if (page === 1) load(); else setPage(1);
  }

  async function enroll(course) {
    setMessage('');
    try {
      const enrollment = await api(`/courses/${course.id}/enroll`, { method: 'POST' });
      setMessage(`${course.title}: ${STATUS_TEXT[enrollment.status]}`);
      load();
    } catch (err) {
      setMessage(`${course.title}: ${err.message}`);
    }
  }

  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  const now = new Date();

  return (
    <section>
      <h1>Cursuri opționale</h1>

      <form className="filters" onSubmit={onSearch}>
        <input placeholder="Caută după titlu sau profesor" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button>Caută</button>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="title">Titlu</option>
          <option value="teacher">Profesor</option>
          <option value="capacity">Capacitate</option>
          <option value="enrollEnd">Termen înscriere</option>
        </select>
        <select value={order} onChange={(e) => setOrder(e.target.value)}>
          <option value="asc">Crescător</option>
          <option value="desc">Descrescător</option>
        </select>
        <label className="inline">
          <input type="checkbox" checked={available} onChange={(e) => { setAvailable(e.target.checked); setPage(1); }} />
          Doar cu locuri libere
        </label>
      </form>

      {message && <p className="info">{message}</p>}
      {error && <p className="error">{error} <button onClick={load}>Reîncearcă</button></p>}
      {loading && <p>Se încarcă...</p>}

      {!loading && !error && (
        <>
          <p className="muted">{data.total} cursuri găsite</p>
          <div className="grid">
            {data.items.map((c) => {
              const open = now >= new Date(c.enrollStart) && now <= new Date(c.enrollEnd);
              const full = c.enrolledCount >= c.capacity;
              return (
                <article className="card" key={c.id} data-testid="course">
                  <h3>{c.title}</h3>
                  <p className="muted">{c.teacher}</p>
                  <p>Locuri: {c.enrolledCount} / {c.capacity}</p>
                  <p className="muted">Înscrieri: {formatDate(c.enrollStart)} - {formatDate(c.enrollEnd)}</p>
                  <button disabled={!open} onClick={() => enroll(c)}>
                    {!open ? 'Înscrieri închise' : full ? 'Intră pe lista de așteptare' : 'Înscrie-te'}
                  </button>
                </article>
              );
            })}
          </div>
          <div className="pager">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)}>‹ Înapoi</button>
            <span>Pagina {page} din {pages}</span>
            <button disabled={page >= pages} onClick={() => setPage(page + 1)}>Înainte ›</button>
          </div>
        </>
      )}
    </section>
  );
}
