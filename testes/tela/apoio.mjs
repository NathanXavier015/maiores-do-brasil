// Apoio às verificações de tela: servidor estático local, Playwright (já instalado no ambiente) e páginas com coleta de erros.
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
// As verificações usam a base congelada até 2025 (testes/fixtures/base-2025), não dados/: a cada temporada nova os
// dados mudam, e os números esperados aqui (totais, posições, anos) continuam valendo.
const BASE_DOS_TESTES = fileURLToPath(new URL('../fixtures/base-2025/', import.meta.url));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };

// Servidor estático da raiz do projeto, com /dados/ vindo da base dos testes.
function servir(porta) {
  const servidor = createServer(async (req, res) => {
    const caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const arquivo = caminho.startsWith('/dados/')
      ? join(BASE_DOS_TESTES, normalize(caminho.slice('/dados/'.length)))
      : join(RAIZ, normalize(caminho.endsWith('/') ? `${caminho}index.html` : caminho));
    try {
      const corpo = await readFile(arquivo);
      res.writeHead(200, { 'Content-Type': TIPOS[extname(arquivo)] ?? 'application/octet-stream' });
      res.end(corpo);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('não encontrado');
    }
  });
  servidor.listen(porta);
  return servidor;
}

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
  const servidor = servir(porta);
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
    servidor.close();
  }
  process.exit(codigo);
}
