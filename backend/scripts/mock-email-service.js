// simulator pentru serviciul de email (port 4001)
// POST /send { to, subject, text } -> { id }
// MOCK_FAIL_RATE si MOCK_DELAY_MS simuleaza erori si raspunsuri lente
import express from 'express';

const app = express();
app.use(express.json());
const sent = [];

app.post('/send', async (req, res) => {
  const { to, subject, text } = req.body || {};
  if (!to || !subject || !text) return res.status(400).json({ error: 'to, subject și text sunt obligatorii' });
  const delay = Number(process.env.MOCK_DELAY_MS || 0);
  if (delay) await new Promise((r) => setTimeout(r, delay));
  if (Math.random() < Number(process.env.MOCK_FAIL_RATE || 0)) return res.status(500).json({ error: 'eroare simulată' });
  sent.push({ id: sent.length + 1, to, subject, text, at: new Date() });
  console.log(`[email trimis] către ${to}: ${subject}`);
  res.json({ id: sent.length });
});

app.get('/sent', (req, res) => res.json(sent));

app.listen(4001, () => console.log('Simulator email pornit pe http://localhost:4001'));
