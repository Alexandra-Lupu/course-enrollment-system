import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, formatDate, STATUS_TEXT } from '../api.js';

export default function CourseDetailsPage() {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      setCourse(await api(`/courses/${id}`));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [id]);

  async function enroll() {
    setMessage('');
    try {
      const e = await api(`/courses/${id}/enroll`, { method: 'POST' });
      setMessage(STATUS_TEXT[e.status]);
      load();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function cancel() {
    if (!confirm('Sigur anulezi înscrierea?')) return;
    setMessage('');
    try {
      await api(`/enrollments/${course.myEnrollment.id}/cancel`, { method: 'POST' });
      setMessage('Înscriere anulată');
      load();
    } catch (err) {
      setMessage(err.message);
    }
  }

  if (loading) return <section><p>Se încarcă...</p></section>;
  if (error) return <section><p className="error">{error}</p><Link to="/courses">‹ Înapoi la cursuri</Link></section>;

  const now = new Date();
  const open = now >= new Date(course.enrollStart) && now <= new Date(course.enrollEnd);
  const full = course.enrolledCount >= course.capacity;
  const mine = course.myEnrollment;

  return (
    <section>
      <Link to="/courses">‹ Înapoi la cursuri</Link>
      <div className="card">
        <h1>{course.title}</h1>
        <dl className="details">
          <dt>Profesor</dt>
          <dd>{course.teacher}</dd>
          <dt>Descriere</dt>
          <dd>{course.description || '-'}</dd>
          <dt>Locuri</dt>
          <dd>{course.enrolledCount} / {course.capacity} ocupate, {course.waitlisted} în așteptare</dd>
          <dt>Perioada de înscriere</dt>
          <dd>{formatDate(course.enrollStart)} - {formatDate(course.enrollEnd)} {open ? '(deschisă)' : '(închisă)'}</dd>
          <dt>Starea mea</dt>
          <dd>
            {mine ? (
              <>
                <span className={`badge ${mine.status}`}>{STATUS_TEXT[mine.status]}</span>
                {mine.status === 'WAITLISTED' && <span className="muted"> Poziția {mine.waitlistPosition}</span>}
              </>
            ) : 'Nu ești înscris'}
          </dd>
        </dl>

        {message && <p className="info">{message}</p>}

        {mine ? (
          <button onClick={cancel} disabled={!open}>Anulează înscrierea</button>
        ) : (
          <button onClick={enroll} disabled={!open}>
            {!open ? 'Înscrieri închise' : full ? 'Intră pe lista de așteptare' : 'Înscrie-te'}
          </button>
        )}
      </div>
    </section>
  );
}
