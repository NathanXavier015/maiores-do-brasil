// Abas "Ranking" | "Linha do tempo" acima da tabela (padrão ARIA de abas: setas trocam, só a aba ativa entra no Tab).
const ABAS = [['ranking', 'Ranking', 'painel-ranking'], ['linha', 'Linha do tempo', 'linha']];

export function renderAbas(el, estado, aoMudar) {
  if (!el.firstChild) {
    el.innerHTML = '<div class="abas" role="tablist" aria-label="Visão do ranking">'
      + ABAS.map(([k, nome, painel]) =>
        `<button type="button" class="aba" role="tab" id="aba-${k}" data-aba="${k}" aria-controls="${painel}">${nome}</button>`).join('')
      + '</div>';
  }
  // Atualiza os botões no lugar: o foco não se perde ao trocar de aba.
  for (const b of el.querySelectorAll('[data-aba]')) {
    const ativa = b.dataset.aba === estado.aba;
    b.setAttribute('aria-selected', String(ativa));
    b.tabIndex = ativa ? 0 : -1;
  }
  el.onclick = (e) => {
    const b = e.target.closest('[data-aba]');
    if (b && b.dataset.aba !== estado.aba) aoMudar(b.dataset.aba);
  };
  el.onkeydown = (e) => {
    const i = ABAS.findIndex(([k]) => k === e.target.dataset?.aba);
    if (i < 0) return;
    const destino = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: ABAS.length - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    const k = ABAS[(destino + ABAS.length) % ABAS.length][0];
    if (k !== estado.aba) aoMudar(k);
    el.querySelector(`[data-aba="${k}"]`).focus();
  };
}
