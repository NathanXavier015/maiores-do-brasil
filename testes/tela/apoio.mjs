// Apoio às verificações de tela: servidor estático local, Playwright (já instalado no ambiente) e páginas com coleta de erros.
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));

async function carregarPlaywright() {
  try {
    return await import('playwright');
  } catch {
    try {
      return createRequire(import.meta.url)('playwright');
    } catch {
      const caminho = execFileSync('node', ['-e', "console.log(require.resolve('playwright'))"], { cwd: '/tmp' }).toString().trim();
      return createRequire(caminho)(caminho);
    }
  }
}

async function esperarServidor(url) {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(url);
      if (r.status < 500) return;
    } catch { /* ainda subindo */ }
    await new Promise((ok) => setTimeout(ok, 100));
  }
  throw new Error('servidor não subiu');
}

// `opcoes` vai para o contexto do navegador (ex.: { reducedMotion: 'reduce' }).
export async function abrir(browser, viewport, opcoes = {}) {
  const contexto = await browser.newContext({ viewport, deviceScaleFactor: 1, ...opcoes });
  const page = await contexto.newPage();
  const erros = [];
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  page.on('pageerror', (e) => erros.push(String(e)));
  return { contexto, page, erros };
}

export const linhas = (page) => page.locator('#ranking tbody tr.row');

// Sobe o servidor na porta dada, roda cada verificação com o navegador e sai com 0 (OK) ou 1 (FALHOU).
export async function rodar(nome, porta, verificacoes) {
  const url = `http://localhost:${porta}/index.html`;
  const servidor = spawn('python3', ['-m', 'http.server', String(porta)], { cwd: RAIZ, stdio: 'ignore' });
  let codigo = 0;
  let browser;
  try {
    await esperarServidor(url);
    const { chromium } = await carregarPlaywright();
    browser = await chromium.launch();
    for (const verificar of verificacoes) await verificar(browser, url);
    console.log(`${nome}: OK`);
  } catch (e) {
    console.error(`${nome}: FALHOU\n`, e);
    codigo = 1;
  } finally {
    await browser?.close();
    servidor.kill();
  }
  process.exit(codigo);
}
