// Legge le pagine di Trading Economics elencate in pagine.txt e salva consensus.json
const fs = require('fs');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const pulisci = s => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
function estrai(h) {
  const righe = [];
  const i = h.indexOf('id="calendar"');
  if (i >= 0) {
    const seg = h.substring(i, i + 15000).split('</table>')[0];
    for (const row of (seg.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) || [])) {
      const c = (row.match(/<td[^>]*>[\s\S]*?<\/td>/g) || []).map(pulisci);
      if (c.length >= 7 && /^\d{4}-\d{2}-\d{2}$/.test(c[0])) righe.push(c.slice(0, 7));
    }
  }
  const m = h.match(/<meta[^>]*name="description"[^>]*content="([^"]*)"/i) || h.match(/id="metaDesc"[^>]*content="([^"]*)"/i);
  return { letta: righe.length > 0, righe, testo: m ? pulisci(m[1]).split(/(?<=\.)\s/)[0] : '' };
}
const attesa = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const pagine = fs.readFileSync('pagine.txt', 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
  const out = { aggiornato: new Date().toISOString(), pagine: {} };
  let ok = 0;
  for (const p of pagine) {
    let r = { letta: false, righe: [], testo: '', errore: null };
    for (let t = 0; t < 2; t++) {
      try {
        const res = await fetch('https://tradingeconomics.com/' + p, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' }, signal: AbortSignal.timeout(20000) });
        if (res.status !== 200) { r.errore = 'HTTP ' + res.status; } else { r = { ...estrai(await res.text()), errore: null }; }
      } catch (e) { r.errore = e.message; }
      if (!r.errore) break;
      await attesa(3000);
    }
    if (r.letta) ok++;
    out.pagine[p] = r;
    console.log(p + ' -> ' + (r.letta ? r.righe.length + ' righe' : 'NON letta ' + (r.errore || '')));
    await attesa(1500);
  }
  out.lette = ok; out.totale = pagine.length;
  fs.writeFileSync('consensus.json', JSON.stringify(out));
  console.log('Lette ' + ok + ' pagine su ' + pagine.length);
  if (ok === 0) process.exit(1);
})();
