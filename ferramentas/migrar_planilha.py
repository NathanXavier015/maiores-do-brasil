#!/usr/bin/env python3
"""Conversão única da planilha do autor (.xlsx) para os CSVs do site.

Uso: python3 ferramentas/migrar_planilha.py <caminho.xlsx> <pasta_dados>
"""
import csv
import os
import sys

import openpyxl

CLUBES = [
    # nome, sigla, estaduais, relevancia, cor_primaria, cor_secundaria (a torcida vem de TORCIDA_DATAFOLHA_2026)
    ("Atlético-MG", "CAM", 50, 1, "#111111", "#FFFFFF"),
    ("Athletico", "CAP", 26, 1, "#C8102E", "#111111"),
    # Bahia: fora da planilha, incluído em 2026-12. Estaduais até 2025 (pt.wikipedia, Campeonato Baiano: o de 2025 é o
    # 51º); relevância internacional 1 (nota do autor); cores do escudo do Commons.
    ("Bahia", "BAH", 51, 1, "#006CB5", "#ED3237"),
    ("Botafogo", "BOT", 21, 2, "#111111", "#FFFFFF"),
    ("Corinthians", "COR", 31, 3, "#FFFFFF", "#111111"),
    ("Cruzeiro", "CRU", 38, 2, "#0033A0", "#FFFFFF"),
    ("Flamengo", "FLA", 39, 3, "#C8102E", "#111111"),
    ("Fluminense", "FLU", 33, 1, "#7A1E3A", "#00704A"),
    ("Grêmio", "GRE", 43, 2, "#0D80BF", "#111111"),
    ("Internacional", "INT", 46, 2, "#D7141A", "#FFFFFF"),
    ("Palmeiras", "PAL", 26, 2, "#006437", "#FFFFFF"),
    ("São Paulo", "SAO", 22, 3, "#FFFFFF", "#D7141A"),
    ("Santos", "SAN", 22, 3, "#FFFFFF", "#111111"),
    ("Vasco", "VAS", 24, 1, "#111111", "#FFFFFF"),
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
    "BAH": 2,   # 1%
}
# Arquivo do escudo em img/escudos/, por sigla (sigla minúscula + extensão).
ESCUDOS = {
    "BOT": "bot.svg", "CAM": "cam.svg", "CAP": "cap.svg", "COR": "cor.png", "CRU": "cru.svg",
    "FLA": "fla.svg", "FLU": "flu.svg", "GRE": "gre.svg", "INT": "int.svg", "PAL": "pal.svg",
    "SAO": "sao.svg", "SAN": "san.png", "VAS": "vas.svg", "BAH": "bah.svg",
}
# Sigla da UF do clube, por sigla do clube.
ESTADOS = {
    "BOT": "RJ", "CAM": "MG", "CAP": "PR", "COR": "SP", "CRU": "MG",
    "FLA": "RJ", "FLU": "RJ", "GRE": "RS", "INT": "RS", "PAL": "SP",
    "SAO": "SP", "SAN": "SP", "VAS": "RJ", "BAH": "BA",
}
CAB_CLUBES = ["nome", "sigla", "estaduais", "torcida_milhoes", "relevancia_internacional",
              "cor_primaria", "cor_secundaria", "escudo", "estado"]

# Nomes da planilha que viram o nome oficial do clube.
NORMALIZACAO_NOMES = {"Gremio": "Grêmio", "Galo": "Atlético-MG"}

# Brasileirão: linhas que a planilha não tem (títulos que a CBF unificou em 2010). Fonte: pt.wikipedia, artigos
# "Campeonato Brasileiro de Futebol de 1959", "... de 1960", "... de 1967 (Torneio Roberto Gomes Pedrosa)" e
# "... de 1968 (Torneio Roberto Gomes Pedrosa)". Só os clubes acompanhados (Fortaleza e Santa Cruz ficam vazios).
# Taça Brasil 1959 e 1960: campeão, vice, 3º e 4º da classificação final, como nos outros anos de Taça Brasil.
# Robertão 1967 e 1968: segunda linha do ano (a primeira é a Taça Brasil), só com o campeão, por decisão do autor.
BR_LINHAS_EXTRAS = {
    # ano: linhas a pôr antes (anos que a planilha não tem) ou depois da linha do ano na planilha
    1959: ["1959", "Bahia", "Santos", "Grêmio", "Vasco", "", "", ""],
    1960: ["1960", "Palmeiras", "", "Fluminense", "", "", "", ""],
}
BR_SEGUNDA_LINHA = {
    1967: ["1967", "Palmeiras", "", "", "", "", "", ""],  # Robertão 1967
    1968: ["1968", "Santos", "", "", "", "", "", ""],     # Robertão 1968
}
# Bahia nos anos que a planilha já tem (as células dele estavam vazias, porque o clube não era acompanhado).
# Fonte: pt.wikipedia, artigo de cada edição (Série A, B ou C) e "Esporte Clube Bahia". Em 2000 (Módulo Azul da
# Copa João Havelange) e nos anos de acesso (2010, 2016, 2022) não há linha. 2007: subiu da C para a B, ainda fora da A.
BR_BAHIA = {
    "vice": [1961, 1963],
    "campeao": [1988],
    "quarto": [1990],
    "rebaixados_serie_b": [1997, 2003, 2014, 2021],
    "rebaixados_serie_c": [2005],
    "fora_da_serie_a": [1998, 1999, 2004, 2006, 2007, 2008, 2009, 2015],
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
    for coluna, anos in BR_BAHIA.items():
        i = CAB_BR.index(coluna)
        for ano in anos:
            linha = next(l for l in da_planilha if l[0] == str(ano))
            if coluna in ("campeao", "vice", "terceiro", "quarto") and linha[i]:
                sys.exit(f"Brasileirão {ano}: {coluna} já tem {linha[i]}")
            linha[i] = "/".join(n for n in (linha[i], "Bahia") if n)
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
             [(n, sg, est, TORCIDA_DATAFOLHA_2026[sg], rel, c1, c2, ESCUDOS[sg], ESTADOS[sg]) for n, sg, est, rel, c1, c2 in CLUBES])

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
