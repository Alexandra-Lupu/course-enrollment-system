// trimite email prin serviciul extern (simulator local)
// la eroare sau timeout doar scriem in consola
export async function sendEmail(to, subject, text) {
  const url = process.env.EMAIL_SERVICE_URL;
  if (!url) return false;
  try {
    const res = await fetch(`${url}/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, subject, text }),
      signal: AbortSignal.timeout(Number(process.env.EMAIL_TIMEOUT_MS || 2000))
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return true;
  } catch (err) {
    console.warn('[email] notificarea nu a fost trimisă:', err.message);
    return false;
  }
}
