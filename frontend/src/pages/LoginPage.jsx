import { useState } from 'react';
import { api } from '../api.js';

// Pagina de login / creare cont de student
export default function LoginPage({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api(isRegister ? '/auth/register' : '/auth/login', { method: 'POST', body: form });
      onLogin(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="center">
      <form className="card login" onSubmit={submit}>
        <h1>{isRegister ? 'Cont nou de student' : 'Autentificare'}</h1>
        {isRegister && (
          <label>Nume<input name="name" value={form.name} onChange={change} required /></label>
        )}
        <label>Email<input name="email" type="email" value={form.email} onChange={change} required /></label>
        <label>Parolă<input name="password" type="password" value={form.password} onChange={change} required /></label>
        {error && <p className="error">{error}</p>}
        <button disabled={loading}>{loading ? 'Se încarcă...' : isRegister ? 'Creează cont' : 'Intră în cont'}</button>
        <button type="button" className="link" onClick={() => setIsRegister(!isRegister)}>
          {isRegister ? 'Am deja cont' : 'Nu am cont - creează unul'}
        </button>
      </form>
    </div>
  );
}
