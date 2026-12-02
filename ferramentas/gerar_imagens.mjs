// Gera as imagens fixas do site a partir da identidade dele (verde, dourado, pódio, Barlow):
//   img/compartilhar-og.png (1200×630, prévia do link no WhatsApp e redes), img/icone-180.png (apple-touch-icon),
//   img/icone-192.png e img/icone-512.png (manifesto) e favicon.ico (16 e 32 px, na raiz).
// O favicon.svg (raiz) é a fonte do ícone. Sem escudos de clubes na imagem do link.
// Uso: node ferramentas/gerar_imagens.mjs  (precisa do Playwright, como os testes de tela, e de python3 com Pillow para o .ico)
import { readFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const arq = (p) => join(RAIZ, p);

async function carregarPlaywright() {
  try { return await import('playwright'); } catch { /* segue */ }
  const caminho = execFileSync('node', ['-e', "console.log(require.resolve('playwright'))"], { cwd: '/tmp' }).toString().trim();
  return createRequire(caminho)(caminho);
}

const fonte = (familia, peso, nome) => `@font-face { font-family: "${familia}"; font-weight: ${peso}; src: url(data:font/woff2;base64,${
  readFileSync(arq(`fontes/${nome}`)).toString('base64')}) format("woff2"); }`;
const FONTES = [
  fonte('Barlow Condensed', 700, 'barlow-condensed-latin-700-normal.woff2'),
  fonte('Barlow Condensed', 800, 'barlow-condensed-latin-800-normal.woff2'),
  fonte('Barlow', 500, 'barlow-latin-500-normal.woff2'),
  fonte('Barlow', 600, 'barlow-latin-600-normal.woff2'),
].join('\n');

const SVG_ICONE = readFileSync(arq('favicon.svg'), 'utf8');

// Imagem do link: título à esquerda, pódio à direita.
const OG = `<!doctype html><html><head><meta charset="utf-8"><style>${FONTES}
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; overflow: hidden; font-family: "Barlow", sans-serif; color: #F4F8F3;
  background: radial-gradient(120% 90% at 85% 0%, #0E7A46 0%, #0A6B3C 38%, #04351F 100%); position: relative; }
.grade { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px);
  background-size: 100% 42px; }
.txt { position: absolute; left: 72px; top: 64px; width: 640px; }
.kicker { font-family: "Barlow Condensed"; font-weight: 700; font-size: 28px; letter-spacing: .14em; text-transform: uppercase; color: #8FE8B2; }
h1 { font-family: "Barlow Condensed"; font-weight: 800; font-size: 132px; line-height: .88; text-transform: uppercase; margin-top: 14px; letter-spacing: -.01em; white-space: nowrap; }
h1 em { font-style: normal; color: #E9C254; display: block; }
p { font-size: 30px; line-height: 1.3; font-weight: 500; color: rgba(244,248,243,.86); margin-top: 26px; width: 560px; }
.url { position: absolute; left: 72px; bottom: 46px; font-family: "Barlow Condensed"; font-weight: 700; font-size: 26px; letter-spacing: .04em; color: rgba(244,248,243,.62); }
.podio { position: absolute; right: 64px; bottom: 0; display: flex; align-items: flex-end; gap: 14px; }
.deg { width: 128px; border-radius: 10px 10px 0 0; display: flex; justify-content: center; padding-top: 14px;
  font-family: "Barlow Condensed"; font-weight: 800; font-size: 92px; line-height: 1; color: #04351F; position: relative; }
.d1 { height: 330px; background: linear-gradient(#F1D27A, #E9C254 30%, #C9A23A); }
.d2 { height: 240px; background: linear-gradient(#E4ECEF, #CBD5DA 30%, #A9B6BC); }
.d3 { height: 180px; background: linear-gradient(#EBB48A, #DD9866 30%, #BE7A4A); }
.estrela { position: absolute; top: -96px; left: 50%; transform: translateX(-50%); width: 76px; height: 76px; }
</style></head><body><div class="grade"></div>
<div class="txt"><div class="kicker">Ranking histórico do futebol</div>
<h1>Os maiores <em>do Brasil</em></h1>
<p>Quem é o maior clube do país? Monte o ranking com a sua fórmula e compartilhe.</p></div>
<div class="url">nathanxavier015.github.io/maiores-do-brasil</div>
<div class="podio">
  <div class="deg d2">2</div>
  <div class="deg d1"><svg class="estrela" viewBox="0 0 24 24"><path d="M12 1.5l3.1 6.4 7 1-5.1 5 1.2 7L12 17.6 5.8 20.9l1.2-7-5.1-5 7-1z" fill="#E9C254"/></svg>1</div>
  <div class="deg d3">3</div>
</div></body></html>`;

// Ícone quadrado sem cantos arredondados (o iOS e o Android aplicam a própria máscara), com margem de segurança.
const icone = (tam) => `<!doctype html><html><head><style>* { margin: 0; } body { width: ${tam}px; height: ${tam}px; background: #0A6B3C; overflow: hidden; }
svg { display: block; width: ${tam}px; height: ${tam}px; transform: scale(.82); }</style></head><body>${
  SVG_ICONE.replace('rx="14"', 'rx="0"')}</body></html>`;
const favicon = (tam) => `<!doctype html><html><head><style>* { margin: 0; } body { width: ${tam}px; height: ${tam}px; background: transparent; }
svg { display: block; width: ${tam}px; height: ${tam}px; }</style></head><body>${SVG_ICONE}</body></html>`;

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
async function foto(html, largura, altura, destino, transparente = false) {
  const page = await browser.newPage({ viewport: { width: largura, height: altura }, deviceScaleFactor: 1 });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: destino, omitBackground: transparente });
  await page.close();
}
await foto(OG, 1200, 630, arq('img/compartilhar-og.png'));
for (const tam of [180, 192, 512]) await foto(icone(tam), tam, tam, arq(`img/icone-${tam}.png`));
const tmp = mkdtempSync(join(tmpdir(), 'favicon-'));
await foto(favicon(256), 256, 256, join(tmp, 'f256.png'), true);
await browser.close();
// A imagem do link fica leve (o WhatsApp prefere menos de 300 KB): paleta de 256 cores com pontilhado.
execFileSync('python3', ['-I', '-c',
  'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(sys.argv[1], optimize=True)',
  arq('img/compartilhar-og.png')]);
execFileSync('python3', ['-I', '-c',
  'import sys; from PIL import Image; Image.open(sys.argv[1]).save(sys.argv[2], sizes=[(16, 16), (32, 32)])',
  join(tmp, 'f256.png'), arq('favicon.ico')]);
console.log('imagens geradas');
