// Integrare cu un serviciu extern de email (în proiect folosim un simulator local).
// Contract: POST {EMAIL_SERVICE_URL}/send  body: { to, subject, text }  ->  200 { id }
// Dacă serviciul nu răspunde în 2 secunde sau dă eroare, înscrierea NU se strică:
// doar scriem în consolă că notificarea nu a plecat.
export async function sendEmail(to, subject, text) {
  const url = process.env.EMAIL_SERVICE_URL;
  if (!url) return false; // serviciul nu e configurat (ex. în teste)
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
