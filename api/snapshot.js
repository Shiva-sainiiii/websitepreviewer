import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import { isSafe } from '../lib/safe.js';

const views = {
  laptop: { width: 1366, height: 768 },
  mobile: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
};
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

export default async function handler(req, res) {
  const url = String(req.query.url || '');
  const view = views[req.query.view] || views.laptop;
  if (!(await isSafe(url))) return res.status(400).json({ error: 'Ye URL allowed nahi hai ya mila nahi.' });

  let browser;
  try {
    browser = await puppeteer.launch({
      args: chromium.args,
      executablePath: await chromium.executablePath(),
      headless: 'shell',
      defaultViewport: view
    });
    const page = await browser.newPage();
    const agent = view.isMobile ? UA : (await browser.userAgent()).replace('Headless', '');
    await page.setUserAgent(agent);
    await page.setRequestInterception(true);
    page.on('request', async r => {
      const ok = r.url().startsWith('data:') || r.url().startsWith('blob:') || await isSafe(r.url());
      (ok ? r.continue() : r.abort()).catch(() => {});
    });
    try {
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 25000 });
    } catch (e) {
      if (e.name !== 'TimeoutError') throw e; // slow site: jitna load hua utna le lo
    }
    await new Promise(r => setTimeout(r, 1000));
    const shot = await page.screenshot({ type: 'jpeg', quality: 85 });
    res.setHeader('Content-Type', 'image/jpeg');
    res.send(Buffer.from(shot));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Snapshot nahi ban paya. URL check karke dobara try karein.' });
  } finally {
    await browser?.close();
  }
}
