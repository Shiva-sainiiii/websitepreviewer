import { isSafe } from '../lib/safe.js';

// batata hai ki site iframe mein khulne degi ya nahi
export default async function handler(req, res) {
  let url = String(req.query.url || '');
  try {
    for (let i = 0; i < 5; i++) {
      if (!(await isSafe(url))) return res.status(400).json({ error: 'Ye URL allowed nahi hai ya mila nahi.' });
      const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(8000) });
      r.body?.cancel();
      const next = r.headers.get('location');
      if (r.status >= 300 && r.status < 400 && next) { url = new URL(next, url).href; continue; }
      const csp = r.headers.get('content-security-policy') || '';
      const rule = csp.match(/frame-ancestors([^;,]*)/i);
      const blocked = rule
        ? !rule[1].trim().split(/\s+/).includes('*')
        : /deny|sameorigin/i.test(r.headers.get('x-frame-options') || '');
      return res.json({ url, embeddable: r.ok && !blocked });
    }
    res.json({ url, embeddable: false });
  } catch {
    res.json({ url, embeddable: false });
  }
}
