// Ações da fórmula no cabeçalho: seletor "Minhas fórmulas…", "Salvar fórmula" (campo de nome na página) e "Compartilhar"
// (abre o diálogo da imagem; o "Copiar link" de lá volta para copiarLink(), daqui).
import { escaparHtml } from '../escudos.js';

const PADRAO = 'Fórmula do autor (padrão)';
const local = { formAberto: false, nome: '', link: null, el: null, ctx: null };

function selecionarTudo(el) {
  const campo = el.querySelector('input[data-acao="link-manual"]');
  if (campo) { campo.focus(); campo.select(); }
}

// Copia o link da fórmula atual: "Link copiado" ou, se o navegador não deixar, o campo com o link para copiar à mão.
// Precisa ser chamada dentro do clique, antes de qualquer espera, para o navegador aceitar a cópia.
export function copiarLink() {
  const { el, ctx } = local;
  if (!el || !ctx) return;
  const link = ctx.montarLink();
  const refazer = () => renderAcoes(el, ctx);
  let copia;
  try { copia = navigator.clipboard.writeText(link); } catch { copia = Promise.reject(new Error('sem área de transferência')); }
  copia.then(() => {
    local.link = null;
    refazer();
    el.querySelector('button[data-acao="compartilhar"]')?.focus();
    ctx.aviso('Link copiado');
  }, () => {
    local.link = link;
    refazer();
    selecionarTudo(el);
    ctx.aviso('Não foi possível copiar sozinho. Copie o link do campo.');
  });
}

// ctx: { nomes, salvaAtual, nomeCfg, sugerirNome(), montarLink(), aoSelecionar(valor), aoSalvar(nome), aoCompartilhar(), aviso(texto) }
export function renderAcoes(el, ctx) {
  local.el = el;
  local.ctx = ctx;
  // Com o campo do link aberto, ele acompanha sempre a fórmula que está na tela.
  if (local.link) local.link = ctx.montarLink();
  const selecionado = ctx.nomeCfg === PADRAO ? '__padrao' : (ctx.salvaAtual ? `n:${ctx.salvaAtual}` : '');
  const opcao = (valor, texto) => `<option value="${escaparHtml(valor)}"${valor === selecionado ? ' selected' : ''}>${escaparHtml(texto)}</option>`;
  el.innerHTML = '<label class="vh" for="sel-formulas">Minhas fórmulas…</label>'
    + '<select id="sel-formulas" class="btn" data-acao="selecionar">'
    + `<option value=""${selecionado === '' ? ' selected' : ''} disabled>Minhas fórmulas…</option>`
    + opcao('__padrao', PADRAO) + ctx.nomes.map((n) => opcao(`n:${n}`, n)).join('') + '</select>'
    + '<button type="button" class="btn" data-acao="abrir-salvar">Salvar fórmula</button>'
    + '<button type="button" class="btn primary" data-acao="compartilhar" aria-haspopup="dialog">Compartilhar</button>'
    + (local.formAberto
      ? '<div class="fx-form"><label for="nome-formula">Nome da fórmula</label>'
        + `<input type="text" id="nome-formula" data-acao="nome" maxlength="40" value="${escaparHtml(local.nome)}">`
        + '<button type="button" class="btn primary" data-acao="salvar">Salvar</button>'
        + '<button type="button" class="btn" data-acao="cancelar">Cancelar</button></div>'
      : '')
    + (local.link
      ? '<div class="fx-form"><label for="link-manual">Copie o link</label>'
        + `<input type="text" id="link-manual" readonly data-acao="link-manual" value="${escaparHtml(local.link)}"></div>`
      : '');

  el.onchange = (e) => {
    if (e.target.dataset.acao === 'selecionar' && e.target.value) ctx.aoSelecionar(e.target.value);
  };
  el.oninput = (e) => {
    if (e.target.dataset.acao === 'nome') local.nome = e.target.value;
  };
  el.onkeydown = (e) => {
    if (e.target.dataset.acao !== 'nome') return;
    if (e.key === 'Enter') e.target.closest('.fx-form').querySelector('[data-acao="salvar"]').click();
    else if (e.key === 'Escape') e.target.closest('.fx-form').querySelector('[data-acao="cancelar"]').click();
  };
  el.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const refazer = () => renderAcoes(el, ctx);
    if (b.dataset.acao === 'abrir-salvar') {
      local.formAberto = true;
      local.nome = ctx.sugerirNome();
      refazer();
      el.querySelector('input[data-acao="nome"]').select();
    } else if (b.dataset.acao === 'cancelar') {
      local.formAberto = false;
      refazer();
      el.querySelector('button[data-acao="abrir-salvar"]').focus();
    } else if (b.dataset.acao === 'salvar') {
      const nome = local.nome.trim();
      if (!nome) { ctx.aviso('Digite um nome para a fórmula.'); return; }
      local.formAberto = false;
      ctx.aoSalvar(nome);
    } else if (b.dataset.acao === 'compartilhar') {
      ctx.aoCompartilhar();
    }
  };
}
