// Diálogo "Meu time do coração": lista de escudos para escolher o clube, com opção de remover a escolha.
// Mesmo padrão do diálogo de compartilhar: <dialog> da página, foco preso, Esc fecha e o foco volta ao controle.
import { htmlEscudo, escaparHtml } from '../escudos.js';

let dlg = null;
let contexto = null;

function focaveis() {
  return [...dlg.querySelectorAll('button')].filter((b) => !b.disabled);
}

// Tab e Shift+Tab circulam dentro do diálogo.
function prenderFoco(e) {
  if (e.key !== 'Tab') return;
  const lista = focaveis();
  if (!lista.length) return;
  const primeiro = lista[0];
  const ultimo = lista[lista.length - 1];
  const fora = !dlg.contains(document.activeElement);
  if (e.shiftKey && (document.activeElement === primeiro || fora)) {
    e.preventDefault();
    ultimo.focus();
  } else if (!e.shiftKey && (document.activeElement === ultimo || fora)) {
    e.preventDefault();
    primeiro.focus();
  }
}

function fechar() {
  if (dlg?.open) dlg.close();
}

function aoClicar(e) {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.acao === 'fechar') return fechar();
  if (b.dataset.acao === 'remover-time') {
    fechar();
    contexto.aoEscolher(null);
  } else if (b.dataset.clube) {
    fechar();
    contexto.aoEscolher(b.dataset.clube);
  }
}

function aoFechar() {
  // O foco volta ao controle do cabeçalho (a não ser que a escolha já o tenha levado a outro lugar).
  const a = document.activeElement;
  if (!a || a === document.body || dlg.contains(a)) document.querySelector('[data-acao="meu-time"]')?.focus();
}

function montar() {
  const el = document.createElement('dialog');
  el.className = 'dlg dlg-time';
  el.id = 'dlg-meu-time';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'dlg-time-titulo');
  el.addEventListener('click', aoClicar);
  el.addEventListener('keydown', prenderFoco);
  el.addEventListener('close', aoFechar);
  document.body.append(el);
  return el;
}

// ctx: { clubes: [{ nome, ... }] (objetos de clube da base, já na ordem desejada), atual: string | null, aoEscolher(nome | null) }
export function abrirEscolhaDeTime(ctx) {
  dlg ??= montar();
  contexto = ctx;
  dlg.innerHTML = '<div class="dlg-topo"><h2 id="dlg-time-titulo">Meu time do coração</h2>'
    + '<button type="button" class="dlg-fechar" data-acao="fechar" aria-label="Fechar">×</button></div>'
    + '<ul class="time-lista">'
    + ctx.clubes.map((c) => {
      const nome = escaparHtml(c.nome);
      return `<li><button type="button" class="time-opcao" data-clube="${nome}" aria-pressed="${c.nome === ctx.atual}">`
        + `${htmlEscudo(c, 26)}<span>${nome}</span></button></li>`;
    }).join('')
    + '</ul>'
    + (ctx.atual ? '<button type="button" class="btn dlg-remover" data-acao="remover-time">Remover</button>' : '');
  if (typeof dlg.showModal === 'function') dlg.showModal();
  else dlg.setAttribute('open', '');
  (dlg.querySelector('[aria-pressed="true"]') ?? dlg.querySelector('.time-opcao'))?.focus();
}
