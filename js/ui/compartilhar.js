// Diálogo "Compartilhar": prévia das duas imagens (ranking e "Minha fórmula", story ou post), compartilhar as imagens,
// baixar e copiar o link. As imagens são geradas ao abrir e ao trocar o formato; o clique só chama navigator.share
// (que exige o gesto do usuário).
// O código das imagens (canvas) só é baixado na primeira abertura do diálogo.
let modulosImagem = null;
const imagens = () => {
  modulosImagem ??= Promise.all([import('../imagem/cartao.js'), import('../imagem/cartaoFormula.js')])
    .then(([c, f]) => ({ gerarImagem: c.gerarImagem, gerarImagemFormula: f.gerarImagemFormula }))
    .catch((e) => { modulosImagem = null; throw e; });
  return modulosImagem;
};
const gerarImagem = (dados) => imagens().then((m) => m.gerarImagem(dados));
const gerarImagemFormula = (dados) => imagens().then((m) => m.gerarImagemFormula(dados));

export const NOME_ARQUIVO = 'meu-ranking-maiores-do-brasil.png';
export const NOME_ARQUIVO_FORMULA = 'minha-formula-maiores-do-brasil.png';
// Com a imagem da fórmula indisponível, só o ranking é baixado: mensagens no singular.
const msgBaixada = (par) => (par.formula ? 'Imagens baixadas' : 'Imagem baixada');
const msgBaixadaECopiado = (par) => `${msgBaixada(par)} e link copiado. Agora é só anexar no WhatsApp ou nas redes.`;
const msgBaixadaSemLink = (par) => `${msgBaixada(par)}. Não foi possível copiar o link sozinho: copie do campo abaixo.`;
const MSG_FORMULA_BAIXADA = 'Imagem da fórmula baixada.';
const MSG_FALTA_FORMULA = 'Ranking enviado. Agora compartilhe a imagem da fórmula.';
const MSG_GERANDO = 'Gerando imagens…';
const MSG_ERRO = 'Não foi possível gerar as imagens. Use "Copiar link".';
const ROTULOS = { ranking: 'Ranking', formula: 'Fórmula' };

// Navegador interno de app (quem chega por um link no Instagram, Facebook ou TikTok): ali, baixar e compartilhar
// imagens costuma não funcionar. Devolve o nome do app, ou '' num navegador comum.
const APPS = [[/Instagram/, 'Instagram'], [/FBAN|FBAV|FB_IAB|FBIOS/, 'Facebook'], [/musical_ly|BytedanceWebview|TikTok/i, 'TikTok'], [/LinkedInApp/, 'LinkedIn']];
export function navegadorDeApp(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent) {
  return APPS.find(([re]) => re.test(ua || ''))?.[1] || '';
}
export const avisoDeApp = (app) => `Você está no navegador do ${app}, que pode não salvar nem compartilhar as imagens. `
  + 'Se não funcionar, toque no menu (⋯) e escolha "Abrir no navegador".';
const TITULO = 'Os maiores do Brasil';
const FORMATOS = [['story', 'Story (1080×1920)'], ['post', 'Post (1080×1350)']];
const TELA_ESTREITA = '(max-width: 700px)';

export const mensagemDeCompartilhar = (link) => `Meu ranking dos maiores clubes do Brasil. Monte o seu: ${link}`;

const local = {
  dlg: null,
  formato: null, // escolhido pela pessoa nesta visita (ou o padrão da largura da tela)
  assinatura: '',
  geracao: 0, // muda junto com a assinatura: imagem de uma geração antiga não entra no cache
  dados: null, // retrato do estado tirado ao abrir o diálogo
  cache: new Map(), // formato -> Promise<{ ranking, formula } | null>; cada imagem { canvas, blob, file } (fórmula pode ser null)
  prontas: new Map(), // formato -> { ranking, formula } já geradas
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
    + '<p class="dlg-app" hidden></p>'
    + `<div class="dlg-previa"><p class="dlg-gerando">${MSG_GERANDO}</p></div>`
    + '<button type="button" class="btn primary dlg-principal" data-acao="compartilhar-imagem">Compartilhar imagens</button>'
    + '<button type="button" class="btn primary dlg-principal" data-acao="compartilhar-formula" hidden>Compartilhar fórmula</button>'
    + '<div class="dlg-sec"><button type="button" class="btn" data-acao="baixar-imagem">Baixar imagens</button>'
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
  for (const acao of ['compartilhar-imagem', 'compartilhar-formula', 'baixar-imagem']) $(`[data-acao="${acao}"]`).disabled = !pronta;
}

const arquivo = (blob, nome) => new File([blob], nome, { type: 'image/png' });

// As duas imagens do formato. A do ranking é obrigatória; se só a da fórmula falhar, segue com o ranking.
function gerar(formato) {
  if (!local.cache.has(formato)) {
    const geracao = local.geracao;
    const atual = () => geracao === local.geracao;
    const dados = { ...local.dados, formato };
    const ranking = gerarImagem(dados).then(({ canvas, blob }) => (blob ? { canvas, blob, file: arquivo(blob, NOME_ARQUIVO) } : null));
    const formula = gerarImagemFormula(dados).then(({ canvas, blob }) => (blob ? { canvas, blob, file: arquivo(blob, NOME_ARQUIVO_FORMULA) } : null))
      .catch(() => null);
    const p = Promise.all([ranking, formula]).then(([r, f]) => {
      if (!r) return null;
      const par = { ranking: r, formula: f, geracao };
      if (atual()) local.prontas.set(formato, par);
      return par;
    }).catch(() => null).then((par) => {
      // Falhou: sai do cache para a próxima abertura tentar de novo.
      // Falhou, ou só a fórmula falhou (o ranking segue sozinho): sai do cache para a próxima abertura tentar de novo.
      if ((!par || !par.formula) && atual() && local.cache.get(formato) === p) local.cache.delete(formato);
      return par;
    });
    local.cache.set(formato, p);
  }
  return local.cache.get(formato);
}

// Uma miniatura com legenda ("Ranking", "Fórmula").
function figura(tipo, imagem, formato) {
  const fig = document.createElement('figure');
  fig.className = 'dlg-fig';
  fig.dataset.tipo = tipo;
  const c = imagem.canvas;
  c.className = 'dlg-canvas';
  c.dataset.tipo = tipo;
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', `Prévia da imagem ${tipo === 'ranking' ? 'do ranking' : 'da fórmula'} (${formato === 'story' ? 'story' : 'post'})`);
  const legenda = document.createElement('figcaption');
  legenda.textContent = ROTULOS[tipo];
  fig.append(c, legenda);
  return fig;
}

// Mostra as prévias do formato atual assim que as imagens estiverem prontas.
async function mostrarPrevia() {
  const formato = local.formato;
  const caixa = $('.dlg-previa');
  habilitar(local.prontas.has(formato));
  if (!local.prontas.has(formato)) caixa.innerHTML = `<p class="dlg-gerando">${MSG_GERANDO}</p>`;
  const geracao = local.geracao;
  const par = await gerar(formato);
  if (formato !== local.formato || geracao !== local.geracao || !local.dlg.open) return;
  if (!par) {
    caixa.innerHTML = `<p class="dlg-gerando">${MSG_ERRO}</p>`;
    return;
  }
  caixa.replaceChildren(...[['ranking', par.ranking], ['formula', par.formula]].filter(([, img]) => img).map(([t, img]) => figura(t, img, formato)));
  habilitar(true);
}

function baixar(blob, nome) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.hidden = true;
  local.dlg.append(a); // dentro do diálogo: fora dele a página está inerte
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function baixarTodas(par) {
  baixar(par.ranking.blob, NOME_ARQUIVO);
  if (par.formula) baixar(par.formula.blob, NOME_ARQUIVO_FORMULA);
}

function mostrarLinkManual(link) {
  const caixa = $('.dlg-link');
  const campo = $('#link-dialogo');
  campo.value = link;
  caixa.hidden = false;
  campo.focus();
  campo.select();
}

// Sem compartilhamento de arquivos: baixa as imagens e copia o link (a cópia começa ainda dentro do clique).
function baixarECopiar(par, link) {
  baixarTodas(par);
  let copia;
  try { copia = navigator.clipboard.writeText(link); } catch { copia = Promise.reject(new Error('sem área de transferência')); }
  copia.then(() => status(msgBaixadaECopiado(par)), () => {
    status(msgBaixadaSemLink(par));
    mostrarLinkManual(link);
  });
}

function podeCompartilhar(files) {
  try {
    return typeof navigator.canShare === 'function' && typeof navigator.share === 'function' && navigator.canShare({ files });
  } catch {
    return false;
  }
}

// Chama navigator.share já dentro do clique; `seFalhar` roda se der erro (desistir não conta).
function compartilhar(files, link, seFalhar, seDer = () => status('')) {
  let envio;
  try {
    envio = navigator.share({ files, title: TITULO, text: mensagemDeCompartilhar(link) });
  } catch (e) {
    envio = Promise.reject(e);
  }
  Promise.resolve(envio).then(seDer, (e) => {
    if (e?.name === 'AbortError') return; // a pessoa desistiu
    seFalhar();
  });
}

// As duas imagens num compartilhamento só; se o navegador só aceita um arquivo, vai o ranking e aparece
// "Compartilhar fórmula" para a segunda; sem compartilhamento de arquivos, baixa as duas e copia o link.
function compartilharImagem() {
  const par = local.prontas.get(local.formato);
  if (!par) return;
  const link = local.ctx.montarLink();
  const todos = [par.ranking.file, ...(par.formula ? [par.formula.file] : [])];
  if (podeCompartilhar(todos)) {
    compartilhar(todos, link, () => baixarECopiar(par, link));
  } else if (par.formula && podeCompartilhar([par.ranking.file])) {
    $('[data-acao="compartilhar-formula"]').hidden = false;
    compartilhar([par.ranking.file], link, () => baixarECopiar(par, link), () => status(MSG_FALTA_FORMULA));
  } else {
    baixarECopiar(par, link);
  }
}

function compartilharFormula() {
  const par = local.prontas.get(local.formato);
  if (!par?.formula) return;
  const link = local.ctx.montarLink();
  const baixarFormula = () => {
    baixar(par.formula.blob, NOME_ARQUIVO_FORMULA);
    status(MSG_FORMULA_BAIXADA);
  };
  if (!podeCompartilhar([par.formula.file])) {
    baixarFormula();
    return;
  }
  compartilhar([par.formula.file], link, baixarFormula);
}

function aoClicar(e) {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.formato) {
    local.formato = b.dataset.formato;
    marcarFormato();
    status('');
    $('[data-acao="compartilhar-formula"]').hidden = true;
    mostrarPrevia();
  } else if (b.dataset.acao === 'fechar') fechar();
  else if (b.dataset.acao === 'compartilhar-imagem') compartilharImagem();
  else if (b.dataset.acao === 'compartilhar-formula') compartilharFormula();
  else if (b.dataset.acao === 'baixar-imagem') {
    const par = local.prontas.get(local.formato);
    if (par) { baixarTodas(par); status(`${msgBaixada(par)}.`); }
  } else if (b.dataset.acao === 'copiar-link') {
    // Fecha e segue o fluxo de sempre ("Link copiado" ou o campo do link no cabeçalho), ainda dentro do clique.
    fechar();
    local.ctx.copiarLink();
  }
}

// ctx: { obterDados() → { linhas, linhasPadrao, base, cfg, padrao, visao, nomeCfg, meuTime, link } (uma vez por abertura), montarLink(), copiarLink() }
export function abrirCompartilhar(ctx) {
  local.dlg ??= montarDialogo();
  local.ctx = ctx;
  const d = ctx.obterDados();
  const assinatura = JSON.stringify([d.link, d.visao, d.nomeCfg, d.meuTime ?? null]);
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
  $('[data-acao="compartilhar-formula"]').hidden = true;
  const app = navegadorDeApp();
  $('.dlg-app').hidden = !app;
  $('.dlg-app').textContent = app ? avisoDeApp(app) : '';
  if (typeof local.dlg.showModal === 'function') local.dlg.showModal();
  else local.dlg.setAttribute('open', '');
  local.dlg.querySelector(`[data-formato="${local.formato}"]`).focus();
  mostrarPrevia();
  // Depois, o outro formato, para a troca ser instantânea.
  const outro = local.formato === 'story' ? 'post' : 'story';
  const geracao = local.geracao;
  gerar(local.formato).then(() => { if (geracao === local.geracao) gerar(outro); });
}
