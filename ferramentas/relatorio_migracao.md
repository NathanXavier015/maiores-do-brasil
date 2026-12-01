# Relatório de migração

Total de cada clube na aba Times da planilha (linha "Total/competição", coluna "Total/decada").

| Clube | Total na planilha | App, fórmula padrão |
|---|---|---|
| Atlético-MG | 309 | 310 |
| Athletico | -19 | -19 |
| Botafogo | 108 | 109 |
| Corinthians | 603 | 605 |
| Cruzeiro | 250 | 251 |
| Flamengo | 778 | 780 |
| Fluminense | 146 | 195 |
| Grêmio | 330 | 342 |
| Internacional | 365 | 365 |
| Palmeiras | 693 | 695 |
| São Paulo | 806 | 812 |
| Santos | 515 | 504 |
| Vasco | 17 | 17 |

A coluna "App, fórmula padrão" vem de `js/calculo.js` com os valores padrão da seção 6 da spec. As diferenças em relação à planilha são esperadas:

- A planilha usa épocas por competição (ex.: peso 2 começa em 1986 no Brasileirão, 1989 na Libertadores, 1992 no Mundial) e peso 3 a partir de 2006. O app usa blocos de 10 anos comuns a todas as competições.
- Na planilha os multiplicadores de sequência foram digitados à mão e variam caso a caso (×2 na maioria, mas há ×3, ×4 e ×5, como Santos 1963–65 e São Paulo 2008). O app detecta as sequências automaticamente e aplica os multiplicadores configurados.
- O 4º lugar do Brasileirão vale às vezes 3, às vezes 4 na planilha. O app usa um único valor.
