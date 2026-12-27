// Verificação sem capturas: abre o app (ficha e modo mestre, tema claro e escuro), passa por todas as abas,
// junta erros do console e gera uma assinatura dos estilos calculados de cada aba.
// Uso: python3 -m http.server 8000 & node ferramentas/verificar.js /tmp/antes.json
// Para a tela de computador: node ferramentas/verificar.js /tmp/pc.json 1440
// Compare dois resultados com diff: assinaturas iguais = aparência igual.
const { chromium } = require('playwright');
const out = process.argv[2];
const largura = Number(process.argv[3]) || 390; // 1440: tela de computador
(async () => {
  const b = await chromium.launch();
  const res = { erros: [], vistas: {} };
  for (const modo of ['ficha', 'mestre']) {
   for (const tema of ['escuro', 'claro']) {
    const ctx = await b.newContext({ viewport: { width: largura, height: largura < 1024 ? 844 : 900 }, reducedMotion: 'reduce', colorScheme: tema === 'claro' ? 'light' : 'dark', serviceWorkers: 'block' });
    const p = await ctx.newPage();
    p.on('pageerror', e => res.erros.push(`${modo}: ${e.message}`));
    p.on('console', m => { if (m.type() === 'error') res.erros.push(`${modo}: ${m.text()}`); });
    await p.addInitScript(() => localStorage.setItem('ficha-dnd:tour', '1')); // sem a janela de boas-vindas
    if (modo === 'mestre') await p.addInitScript(() => {
      if (sessionStorage.getItem('ok')) return; sessionStorage.setItem('ok', '1');
      localStorage.setItem('ficha-dnd:c:t1', JSON.stringify({ id: 't1', nome: 'Teste' }));
      localStorage.setItem('ficha-dnd:campanhas', JSON.stringify(['t1']));
      localStorage.setItem('ficha-dnd:campanha', 't1');
      localStorage.setItem('ficha-dnd:modo', 'mestre');
    });
    await p.goto('http://localhost:8000/');
    await p.waitForTimeout(800);
    const sig = () => p.evaluate(() => {
      const props = ['display','position','color','background-color','font-size','font-family','font-weight','margin-top','margin-left','padding-top','padding-left','border-top-width','border-top-color','border-radius','width','height','gap','opacity','box-shadow','text-align','line-height','grid-template-columns','flex-direction','visibility','z-index','transform','background-image'];
      let s = '', n = 0;
      for (const el of document.querySelectorAll('body *')) { const c = getComputedStyle(el); s += props.map(k => c.getPropertyValue(k)).join('|') + '\n'; n++; }
      let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
      return n + ':' + h;
    });
    const nAbas = await p.locator('nav.abas .aba:visible').count();
    for (let i = 0; i < nAbas; i++) {
      const bt = p.locator('nav.abas .aba:visible').nth(i);
      await bt.click(); await p.waitForTimeout(400);
      const nome = (await bt.innerText()).trim();
      const subs = p.locator('.sub-abas-fixas [role=tab]');
      const ns = await subs.count();
      if (!ns) res.vistas[`${modo}/${tema}/${nome}`] = await sig();
      for (let j = 0; j < ns; j++) {
        await subs.nth(j).click(); await p.waitForTimeout(400);
        res.vistas[`${modo}/${tema}/${nome}/${(await subs.nth(j).innerText()).trim()}`] = await sig();
      }
    }
    await ctx.close();
   }
  }
  await b.close();
  require('fs').writeFileSync(out, JSON.stringify(res, null, 1));
  console.log('vistas', Object.keys(res.vistas).length, 'erros', res.erros.length);
})();
