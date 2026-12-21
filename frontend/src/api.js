// Toate cererile către server trec prin această funcție.
// Pune automat tokenul de login și transformă erorile serverului în mesaje simple.
export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // tokenul a expirat -> ieșim din cont
    if (res.status === 401 && token) {
      localStorage.clear();
      window.location.href = '/login';
    }
    throw new Error(data.error?.message || 'A apărut o eroare');
  }
  return data;
}

export const STATUS_TEXT = {
  ACTIVE: 'Înscris',
  WAITLISTED: 'Listă de așteptare',
  CANCELLED: 'Anulat'
};

export const formatDate = (d) => new Date(d).toLocaleDateString('ro-RO');
