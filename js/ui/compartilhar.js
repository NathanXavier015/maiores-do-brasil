// Diálogo "Compartilhar": prévia da imagem (story ou post), compartilhar a imagem, baixar e copiar o link.
// A imagem é gerada ao abrir e ao trocar o formato; o clique só chama navigator.share (que exige o gesto do usuário).
import { gerarImagem } from '../imagem/cartao.js';

export const NOME_ARQUIVO = 'meu-ranking-maiores-do-brasil.png';
export const MSG_BAIXADA_E_COPIADO = 'Imagem baixada e link copiado. Agora é só anexar no WhatsApp ou nas redes.';
const MSG_BAIXADA_SEM_LINK = 'Imagem baixada. Não foi possível copiar o link sozinho: copie do campo abaixo.';
const MSG_BAIXADA = 'Imagem baixada.';
const MSG_GERANDO = 'Gerando imagem…';
const MSG_ERRO = 'Não foi possível gerar a imagem. Use "Copiar link".';
const TITULO = 'Os maiores do Brasil';
const FORMATOS = [['story', 'Story (1080×1920)'], ['post', 'Post (1080×1350)']];
const TELA_ESTREITA = '(max-width: 700px)';

export const mensagemDeCompartilhar = (link) => `Esse foi o meu ranking final e minhas configurações. Monte o seu: ${link}`;

const local = {
  dlg: null,
  formato: null, // escolhido pela pessoa nesta visita (ou o padrão da largura da tela)
  assinatura: '',
  geracao: 0, // muda junto com a assinatura: imagem de uma geração antiga não entra no cache
  dados: null, // retrato do estado tirado ao abrir o diálogo
  cache: new Map(), // formato -> Promise<{ canvas, blob, file } | null>
  prontas: new Map(), // formato -> { canvas, blob, file } já gerada
  ctx: null,
};

function montarDialogo() {
  const dlg = document.createElement('dialog');
  dlg.className = 'dlg';
  dlg.id = 'dlg-compartilhar';
  dlg.setAttribute('role', 'dialog');
  dlg.setAttribute('aria-modal', 'true');
  dlg.setAttribute('aria-labelledby', 'dlg-titulo');
  dlg.innerHTML = '<div class="dlg-topo"><h2 id="dlg-titulo">Compartilhar ranking</h2>'
    + '<button type="button" class="dlg-fechar" data-acao="fechar" aria-label="Fechar">×</button></div>'
    + '<div class="seg" role="group" aria-label="Formato da imagem">'
    + FORMATOS.map(([k, nome]) => `<button type="button" data-formato="${k}" aria-pressed="false">${nome}</button>`).join('')
    + '</div>'
    + '<div class="dlg-previa"><p class="dlg-gerando">Gerando imagem…</p></div>'
    + '<button type="button" class="btn primary dlg-principal" data-acao="compartilhar-imagem">Compartilhar imagem</button>'
    + '<div class="dlg-sec"><button type="button" class="btn" data-acao="baixar-imagem">Baixar imagem</button>'
    + '<button type="button" class="btn" data-acao="copiar-link">Copiar link</button></div>'
    + '<p class="dlg-status" role="status" aria-live="polite"></p>'
    + '<div class="fx-form dlg-link" hidden><label for="link-dialogo">Copie o link</label>'
    + '<input type="text" id="link-dialogo" readonly data-acao="link-dialogo"></div>';
  document.body.append(dlg);
  dlg.addEventListener('click', aoClicar);
  dlg.addEventListener('keydown', prenderFoco);
  dlg.addEventListener('close', aoFechar);
  return dlg;
}

const $ = (sel) => local.dlg.querySelector(sel);
const status = (texto) => { $('.dlg-status').textContent = texto; };

function focaveis() {
  return [...local.dlg.querySelectorAll('button, input, [tabindex]')]
    .filter((e) => !e.disabled && !e.closest('[hidden]') && e.tabIndex >= 0);
}

// Tab e Shift+Tab circulam dentro do diálogo.
function prenderFoco(e) {
  if (e.key !== 'Tab') return;
  const lista = focaveis();
  if (!lista.length) return;
  const primeiro = lista[0];
  const ultimo = lista[lista.length - 1];
  if (e.shiftKey && (document.activeElement === primeiro || !local.dlg.contains(document.activeElement))) {
    e.preventDefault();
    ultimo.focus();
  } else if (!e.shiftKey && (document.activeElement === ultimo || !local.dlg.contains(document.activeElement))) {
    e.preventDefault();
    primeiro.focus();
  }
}

// O foco volta para "Compartilhar", a não ser que já tenha ido para outro lugar (ex.: o campo do link no cabeçalho).
function aoFechar() {
  const a = document.activeElement;
  if (!a || a === document.body || local.dlg.contains(a)) document.querySelector('[data-acao="compartilhar"]')?.focus();
}

function fechar() {
  if (local.dlg?.open) local.dlg.close();
}

function marcarFormato() {
  for (const b of local.dlg.querySelectorAll('[data-formato]')) b.setAttribute('aria-pressed', String(b.dataset.formato === local.formato));
}

function habilitar(pronta) {
  $('[data-acao="compartilhar-imagem"]').disabled = !pronta;
  $('[data-acao="baixar-imagem"]').disabled = !pronta;
}

function gerar(formato) {
  if (!local.cache.has(formato)) {
    const geracao = local.geracao;
    const atual = () => geracao === local.geracao;
    const p = gerarImagem({ ...local.dados, formato }).then(({ canvas, blob }) => {
      if (!blob) return null;
      const r = { canvas, blob, file: new File([blob], NOME_ARQUIVO, { type: 'image/png' }), geracao };
      if (atual()) local.prontas.set(formato, r);
      return r;
    }).catch(() => null).then((r) => {
      // Falhou: sai do cache para a próxima abertura tentar de novo.
      if (!r && atual() && local.cache.get(formato) === p) local.cache.delete(formato);
      return r;
    });
    local.cache.set(formato, p);
  }
  return local.cache.get(formato);
}

// Mostra a prévia do formato atual assim que a imagem estiver pronta.
async function mostrarPrevia() {
  const formato = local.formato;
  const caixa = $('.dlg-previa');
  habilitar(local.prontas.has(formato));
  if (!local.prontas.has(formato)) caixa.innerHTML = `<p class="dlg-gerando">${MSG_GERANDO}</p>`;
  const geracao = local.geracao;
  const r = await gerar(formato);
  if (formato !== local.formato || geracao !== local.geracao || !local.dlg.open) return;
  if (!r) {
    caixa.innerHTML = `<p class="dlg-gerando">${MSG_ERRO}</p>`;
    return;
  }
  r.canvas.className = 'dlg-canvas';
  r.canvas.setAttribute('role', 'img');
  r.canvas.setAttribute('aria-label', `Prévia da imagem do ranking (${formato === 'story' ? 'story' : 'post'})`);
  caixa.replaceChildren(r.canvas);
  habilitar(true);
}

function baixar(blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = NOME_ARQUIVO;
  a.hidden = true;
  local.dlg.append(a); // dentro do diálogo: fora dele a página está inerte
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function mostrarLinkManual(link) {
  const caixa = $('.dlg-link');
  const campo = $('#link-dialogo');
  campo.value = link;
  caixa.hidden = false;
  campo.focus();
  campo.select();
}

// Sem compartilhamento de arquivos: baixa a imagem e copia o link (a cópia começa ainda dentro do clique).
function baixarECopiar(r, link) {
  baixar(r.blob);
  let copia;
  try { copia = navigator.clipboard.writeText(link); } catch { copia = Promise.reject(new Error('sem área de transferência')); }
  copia.then(() => status(MSG_BAIXADA_E_COPIADO), () => {
    status(MSG_BAIXADA_SEM_LINK);
    mostrarLinkManual(link);
  });
}

function podeCompartilhar(file) {
  try {
    return typeof navigator.canShare === 'function' && typeof navigator.share === 'function' && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

function compartilharImagem() {
  const r = local.prontas.get(local.formato);
  if (!r) return;
  const link = local.ctx.montarLink();
  if (!podeCompartilhar(r.file)) {
    baixarECopiar(r, link);
    return;
  }
  let envio;
  try {
    envio = navigator.share({ files: [r.file], title: TITULO, text: mensagemDeCompartilhar(link) });
  } catch (e) {
    envio = Promise.reject(e);
  }
  Promise.resolve(envio).then(() => status(''), (e) => {
    if (e?.name === 'AbortError') return; // a pessoa desistiu
    baixarECopiar(r, link);
  });
}

function aoClicar(e) {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.formato) {
    local.formato = b.dataset.formato;
    marcarFormato();
    status('');
    mostrarPrevia();
  } else if (b.dataset.acao === 'fechar') fechar();
  else if (b.dataset.acao === 'compartilhar-imagem') compartilharImagem();
  else if (b.dataset.acao === 'baixar-imagem') {
    const r = local.prontas.get(local.formato);
    if (r) { baixar(r.blob); status(MSG_BAIXADA); }
  } else if (b.dataset.acao === 'copiar-link') {
    // Fecha e segue o fluxo de sempre ("Link copiado" ou o campo do link no cabeçalho), ainda dentro do clique.
    fechar();
    local.ctx.copiarLink();
  }
}

// ctx: { obterDados() → { linhas, linhasPadrao, base, cfg, padrao, visao, nomeCfg, link } (uma vez por abertura), montarLink(), copiarLink() }
export function abrirCompartilhar(ctx) {
  local.dlg ??= montarDialogo();
  local.ctx = ctx;
  const d = ctx.obterDados();
  const assinatura = JSON.stringify([d.link, d.visao, d.nomeCfg]);
  if (assinatura !== local.assinatura) {
    local.assinatura = assinatura;
    local.geracao++;
    local.dados = d;
    local.cache.clear();
    local.prontas.clear();
  }
  local.formato ??= window.matchMedia?.(TELA_ESTREITA).matches ? 'story' : 'post';
  marcarFormato();
  status('');
  $('.dlg-link').hidden = true;
  if (typeof local.dlg.showModal === 'function') local.dlg.showModal();
  else local.dlg.setAttribute('open', '');
  local.dlg.querySelector(`[data-formato="${local.formato}"]`).focus();
  mostrarPrevia();
  // Depois, o outro formato, para a troca ser instantânea.
  const outro = local.formato === 'story' ? 'post' : 'story';
  const geracao = local.geracao;
  gerar(local.formato).then(() => { if (geracao === local.geracao) gerar(outro); });
}
