// Abas "Ranking" | "Linha do tempo" | "Meu time" (esta só com time escolhido) acima da tabela (padrão ARIA de abas: setas trocam, só a aba ativa entra no Tab).
const ABAS = [['ranking', 'Ranking', 'painel-ranking'], ['linha', 'Linha do tempo', 'linha'], ['meu-time', 'Meu time', 'meu-time']];

// "Meu time" só existe depois que a pessoa escolhe o time do coração.
const abasVisiveis = (estado) => ABAS.filter(([k]) => k !== 'meu-time' || estado.meuTime);

export function renderAbas(el, estado, aoMudar) {
  const lista = abasVisiveis(estado);
  const assinatura = lista.map(([k]) => k).join();
  if (el.dataset.abas !== assinatura) {
    el.dataset.abas = assinatura;
    el.innerHTML = '<div class="abas" role="tablist" aria-label="Visão do ranking">'
      + lista.map(([k, nome, painel]) =>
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
    const i = lista.findIndex(([k]) => k === e.target.dataset?.aba);
    if (i < 0) return;
    const destino = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: lista.length - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    const k = lista[(destino + lista.length) % lista.length][0];
    if (k !== estado.aba) aoMudar(k);
    el.querySelector(`[data-aba="${k}"]`).focus();
  };
}
