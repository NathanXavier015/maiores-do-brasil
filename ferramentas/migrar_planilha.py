#!/usr/bin/env python3
"""Conversão única da planilha do autor (.xlsx) para os CSVs do site.

A planilha vai até 2025. A partir da temporada 2026 os CSVs de dados/ são atualizados à mão (COMO_ATUALIZAR.md):
rodar este script de novo sobre dados/ apagaria as temporadas novas. Para conferir a conversão, rode numa pasta
à parte e compare com testes/fixtures/base-2025/.

Uso: python3 ferramentas/migrar_planilha.py <caminho.xlsx> <pasta_dados>
"""
import csv
import os
import sys

import openpyxl

CLUBES = [
    # nome, sigla, cor_primaria, cor_secundaria (a torcida vem de TORCIDA_DATAFOLHA_2026; a relevância internacional
    # saiu das contas em 2026-12; os estaduais, com o ano de cada título, ficam em dados/estaduais.csv, mantido à mão e
    # não gerado por este script)
    ("Atlético-MG", "CAM", "#111111", "#FFFFFF"),
    ("Athletico", "CAP", "#C8102E", "#111111"),
    ("Botafogo", "BOT", "#111111", "#FFFFFF"),
    ("Corinthians", "COR", "#FFFFFF", "#111111"),
    ("Cruzeiro", "CRU", "#0033A0", "#FFFFFF"),
    ("Flamengo", "FLA", "#C8102E", "#111111"),
    ("Fluminense", "FLU", "#7A1E3A", "#00704A"),
    ("Grêmio", "GRE", "#0D80BF", "#111111"),
    ("Internacional", "INT", "#D7141A", "#FFFFFF"),
    ("Palmeiras", "PAL", "#006437", "#FFFFFF"),
    ("São Paulo", "SAO", "#FFFFFF", "#D7141A"),
    ("Santos", "SAN", "#FFFFFF", "#111111"),
    ("Vasco", "VAS", "#111111", "#FFFFFF"),
]
# Torcida em milhões, por sigla: pesquisa Datafolha nacional de julho de 2026 sobre o time de preferência (2.004
# entrevistas, 16 anos ou mais, 139 municípios, campo em 22 e 23/07/2026, divulgada em 01/08/2026, margem de erro de
# 2 pontos percentuais). Percentual × população do Censo 2022 do IBGE (203,1 milhões), arredondado para inteiro.
# Não vem mais da planilha (as estimativas antigas do autor eram de 2019–2020).
TORCIDA_DATAFOLHA_2026 = {
    "FLA": 45,  # 22%
    "COR": 28,  # 14%
    "PAL": 14,  # 7%
    "SAO": 12,  # 6%
    "CRU": 8,   # 4%
    "VAS": 6,   # 3%
    "GRE": 6,   # 3%
    "CAM": 4,   # 2%
    "INT": 4,   # 2%
    "SAN": 4,   # 2%
    "FLU": 4,   # 2%
    "BOT": 2,   # 1%
    "CAP": 2,   # 1%
}
# Arquivo do escudo em img/escudos/, por sigla (sigla minúscula + extensão).
ESCUDOS = {
    "BOT": "bot.svg", "CAM": "cam.svg", "CAP": "cap.svg", "COR": "cor.png", "CRU": "cru.svg",
    "FLA": "fla.svg", "FLU": "flu.svg", "GRE": "gre.svg", "INT": "int.svg", "PAL": "pal.svg",
    "SAO": "sao.svg", "SAN": "san.png", "VAS": "vas.svg",
}
# Sigla da UF do clube, por sigla do clube.
ESTADOS = {
    "BOT": "RJ", "CAM": "MG", "CAP": "PR", "COR": "SP", "CRU": "MG",
    "FLA": "RJ", "FLU": "RJ", "GRE": "RS", "INT": "RS", "PAL": "SP",
    "SAO": "SP", "SAN": "SP", "VAS": "RJ",
}
CAB_CLUBES = ["nome", "sigla", "torcida_milhoes",
              "cor_primaria", "cor_secundaria", "escudo", "estado"]

# Nomes da planilha que viram o nome oficial do clube.
NORMALIZACAO_NOMES = {"Gremio": "Grêmio", "Galo": "Atlético-MG"}

# Brasileirão: linhas que a planilha não tem (títulos que a CBF unificou em 2010). Fonte: pt.wikipedia, artigos
# "Campeonato Brasileiro de Futebol de 1959", "... de 1960", "... de 1967 (Torneio Roberto Gomes Pedrosa)" e
# "... de 1968 (Torneio Roberto Gomes Pedrosa)". Só os clubes acompanhados (Bahia, Fortaleza e Santa Cruz ficam vazios).
# Taça Brasil 1959 e 1960: campeão, vice, 3º e 4º da classificação final, como nos outros anos de Taça Brasil.
# Robertão 1967 e 1968: segunda linha do ano (a primeira é a Taça Brasil), só com o campeão, por decisão do autor.
BR_LINHAS_EXTRAS = {
    # ano: linhas a pôr antes (anos que a planilha não tem) ou depois da linha do ano na planilha
    1959: ["1959", "", "Santos", "Grêmio", "Vasco", "", "", ""],
    1960: ["1960", "Palmeiras", "", "Fluminense", "", "", "", ""],
}
BR_SEGUNDA_LINHA = {
    1967: ["1967", "Palmeiras", "", "", "", "", "", ""],  # Robertão 1967
    1968: ["1968", "Santos", "", "", "", "", "", ""],     # Robertão 1968
}
# Correções na queda de divisão que a planilha não tem (pedido do autor, 2026-12-06). Fluminense: a queda de 1996 foi
# anulada pela CBF (sai); jogou a Série A de 1997 e caiu; em 1998 caiu da Série B para a C; 1999 foi o ano do acesso
# (campeão da Série C, de volta à elite em 2000 pela Copa João Havelange) e, como nos outros anos de acesso, não tira
# pontos. Fonte: pt.wikipedia, "Fluminense Football Club" e os artigos das Séries A de 1996 e 1997 e B de 1998.
# (ano, clube): (coluna de onde sai ou None, coluna para onde vai ou None)
BR_CORRECOES_QUEDA = {
    (1996, "Fluminense"): ("rebaixados_serie_b", None),
    (1997, "Fluminense"): ("fora_da_serie_a", "rebaixados_serie_b"),
    (1998, "Fluminense"): (None, "rebaixados_serie_c"),
}
CAB_BR = ["ano", "campeao", "vice", "terceiro", "quarto",
          "rebaixados_serie_b", "rebaixados_serie_c", "fora_da_serie_a"]

# colunas (índice 0) de cada aba
B, C, E, G, I, K, M, O = 1, 2, 4, 6, 8, 10, 12, 14


def celula(v):
    """Normaliza uma célula: vazio e '-' viram '', 'Gremio' vira 'Grêmio', 'Galo' vira 'Atlético-MG'."""
    if v is None:
        return ""
    s = str(v).strip()
    if s in ("", "-"):
        return ""
    partes = [NORMALIZACAO_NOMES.get(p.strip(), p.strip()) for p in s.split("/")]
    return "/".join(p for p in partes if p)


def juntar(*valores):
    nomes = [n for v in valores for n in celula(v).split("/") if n]
    return "/".join(nomes)


def linhas_da_aba(ws):
    for r in ws.iter_rows(min_row=2, values_only=True):
        if r[B] is None:
            continue
        yield str(int(r[B])), r


def escrever(pasta, nome, cabecalho, linhas):
    with open(os.path.join(pasta, nome), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";", lineterminator="\n")
        w.writerow(cabecalho)
        w.writerows(linhas)


def totais_times(ws):
    totais = []
    for row in ws.iter_rows():
        for c in row:
            if c.value is None or c.row + 8 > ws.max_row:
                continue
            if ws.cell(c.row + 8, c.column).value == "Total/competição":
                totais.append((celula(c.value), ws.cell(c.row + 8, c.column + 9).value))
    return totais


def linhas_brasileirao(ws):
    da_planilha = [[ano, celula(r[C]), celula(r[E]), celula(r[G]), celula(r[I]),
                    celula(r[K]), "", juntar(r[M], r[O])]
                   for ano, r in linhas_da_aba(ws)]
    for (ano, clube), (de, para) in BR_CORRECOES_QUEDA.items():
        linha = next(l for l in da_planilha if l[0] == str(ano))
        if de is not None:
            i = CAB_BR.index(de)
            nomes = [n for n in linha[i].split("/") if n]
            if clube not in nomes:
                sys.exit(f"Brasileirão {ano}: {clube} não está em {de}")
            linha[i] = "/".join(n for n in nomes if n != clube)
        if para is not None:
            j = CAB_BR.index(para)
            linha[j] = "/".join(n for n in (linha[j], clube) if n)
    primeiro = int(da_planilha[0][0])
    linhas = [l for ano, l in sorted(BR_LINHAS_EXTRAS.items()) if ano < primeiro]
    for l in da_planilha:
        linhas.append(l)
        if int(l[0]) in BR_SEGUNDA_LINHA:
            linhas.append(BR_SEGUNDA_LINHA[int(l[0])])
    return linhas


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    xlsx, pasta = sys.argv[1], sys.argv[2]
    os.makedirs(pasta, exist_ok=True)
    wb = openpyxl.load_workbook(xlsx, data_only=True)

    escrever(pasta, "clubes.csv", CAB_CLUBES,
             [(n, sg, TORCIDA_DATAFOLHA_2026[sg], c1, c2, ESCUDOS[sg], ESTADOS[sg]) for n, sg, c1, c2 in CLUBES])

    escrever(pasta, "brasileirao.csv", CAB_BR, linhas_brasileirao(wb["Brasileirão"]))

    for aba, arq in [("Libertadores", "libertadores.csv"),
                     ("Copa do Brasil", "copa_do_brasil.csv"),
                     ("Sul-americana", "sul_americana.csv")]:
        escrever(pasta, arq, ["ano", "campeao", "vice", "semifinalistas"],
                 [[ano, celula(r[C]), celula(r[E]), juntar(r[G], r[I])]
                  for ano, r in linhas_da_aba(wb[aba])])

    escrever(pasta, "mundial.csv", ["ano", "campeao"],
             [[ano, celula(r[C])] for ano, r in linhas_da_aba(wb["Mundial"])])

    totais = totais_times(wb["Times"])
    caminho = os.path.join(os.path.dirname(os.path.abspath(__file__)), "relatorio_migracao.md")
    with open(caminho, "w", encoding="utf-8", newline="") as f:
        f.write("# Relatório de migração\n\n"
                "Total de cada clube na aba Times da planilha "
                "(linha \"Total/competição\", coluna \"Total/decada\").\n\n"
                "| Clube | Total na planilha |\n|---|---|\n")
        for nome, total in totais:
            f.write(f"| {nome} | {total} |\n")
    print(f"{len(totais)} clubes no relatório")


if __name__ == "__main__":
    main()
