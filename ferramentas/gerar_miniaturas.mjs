// Gera as versões leves (WebP) dos escudos e logos de competição mostrados pequenos na página:
//   img/escudos/p/*.webp (128 px de largura; escudos até 40 px na tela, nítidos até 3×) e
//   img/competicoes/p/*.webp (64 px de altura; logos mostrados a 18 px de altura).
// Os originais continuam em img/escudos e img/competicoes: as imagens de compartilhar (canvas) e os escudos grandes usam eles.
// Só os escudos em PNG e os SVG com mais de 40 KB (hoje nenhum) ganham versão leve: os outros SVG já chegam
// comprimidos (gzip do GitHub Pages) com poucos KB.
// A lista fica em js/escudos.js (ESCUDOS_LEVES e LOGOS_LEVES).
// Uso: node ferramentas/gerar_miniaturas.mjs  (precisa do Playwright, como os testes de tela)
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join, extname, basename } from 'node:path';

const RAIZ = fileURLToPath(new URL('../', import.meta.url));

async function carregarPlaywright() {
  try { return await import('playwright'); } catch { /* segue */ }
  const caminho = execFileSync('node', ['-e', "console.log(require.resolve('playwright'))"], { cwd: '/tmp' }).toString().trim();
  return createRequire(caminho)(caminho);
}

const tipo = (f) => (extname(f) === '.svg' ? 'image/svg+xml' : 'image/png');
const dataUrl = (caminho) => `data:${tipo(caminho)};base64,${readFileSync(caminho).toString('base64')}`;

const trabalhos = [];
for (const f of readdirSync(join(RAIZ, 'img/escudos'))) {
  const c = join(RAIZ, 'img/escudos', f);
  const grande = extname(f) === '.svg' && statSync(c).size > 40 * 1024;
  if (statSync(c).isFile() && (extname(f) === '.png' || grande)) trabalhos.push({ origem: c, destino: join(RAIZ, 'img/escudos/p', `${basename(f, extname(f))}.webp`), largura: 128 });
}
for (const f of readdirSync(join(RAIZ, 'img/competicoes'))) {
  const c = join(RAIZ, 'img/competicoes', f);
  if (statSync(c).isFile()) trabalhos.push({ origem: c, destino: join(RAIZ, 'img/competicoes/p', `${basename(f, extname(f))}.webp`), altura: 64 });
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
for (const t of trabalhos) {
  const b64 = await page.evaluate(async ({ src, largura, altura }) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const w0 = img.naturalWidth || 300;
    const h0 = img.naturalHeight || 300;
    const w = largura ?? Math.round((w0 * altura) / h0);
    const h = altura ?? Math.round((h0 * largura) / w0);
    // Reduz em passos de no máximo metade (fica mais nítido que um salto só).
    let fonte = img; let fw = w0; let fh = h0;
    if (src.startsWith('data:image/svg')) { fw = w; fh = h; }
    while (fw / 2 > w) {
      const c = document.createElement('canvas'); c.width = Math.round(fw / 2); c.height = Math.round(fh / 2);
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(fonte, 0, 0, c.width, c.height);
      fonte = c; fw = c.width; fh = c.height;
    }
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(fonte, 0, 0, w, h);
    return c.toDataURL('image/webp', 0.9).split(',')[1];
  }, { src: dataUrl(t.origem), largura: t.largura, altura: t.altura });
  const buf = Buffer.from(b64, 'base64');
  writeFileSync(t.destino, buf);
  console.log(`${t.destino.slice(RAIZ.length)}: ${statSync(t.origem).size} → ${buf.length} bytes`);
}
await browser.close();
