#!/usr/bin/env python3
"""Conversão única da planilha do autor (.xlsx) para os CSVs do site.

Uso: python3 ferramentas/migrar_planilha.py <caminho.xlsx> <pasta_dados>
"""
import csv
import os
import sys

import openpyxl

CLUBES = [
    # nome, sigla, estaduais, torcida_milhoes, relevancia, cor_primaria, cor_secundaria
    ("Atlético-MG", "CAM", 50, 5, 1, "#111111", "#FFFFFF"),
    ("Athletico", "CAP", 26, 3, 1, "#C8102E", "#111111"),
    ("Botafogo", "BOT", 21, 2, 2, "#111111", "#FFFFFF"),
    ("Corinthians", "COR", 31, 30, 3, "#FFFFFF", "#111111"),
    ("Cruzeiro", "CRU", 38, 9, 2, "#0033A0", "#FFFFFF"),
    ("Flamengo", "FLA", 39, 42, 3, "#C8102E", "#111111"),
    ("Fluminense", "FLU", 33, 2, 1, "#7A1E3A", "#00704A"),
    ("Grêmio", "GRE", 43, 9, 2, "#0D80BF", "#111111"),
    ("Internacional", "INT", 46, 7, 2, "#D7141A", "#FFFFFF"),
    ("Palmeiras", "PAL", 26, 13, 2, "#006437", "#FFFFFF"),
    ("São Paulo", "SAO", 22, 17, 3, "#FFFFFF", "#D7141A"),
    ("Santos", "SAN", 22, 7, 3, "#FFFFFF", "#111111"),
    ("Vasco", "VAS", 24, 9, 1, "#111111", "#FFFFFF"),
]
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
CAB_CLUBES = ["nome", "sigla", "estaduais", "torcida_milhoes", "relevancia_internacional",
              "cor_primaria", "cor_secundaria", "escudo", "estado"]

# Nomes da planilha que viram o nome oficial do clube.
NORMALIZACAO_NOMES = {"Gremio": "Grêmio", "Galo": "Atlético-MG"}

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


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    xlsx, pasta = sys.argv[1], sys.argv[2]
    os.makedirs(pasta, exist_ok=True)
    wb = openpyxl.load_workbook(xlsx, data_only=True)

    escrever(pasta, "clubes.csv", CAB_CLUBES, [c + (ESCUDOS[c[1]], ESTADOS[c[1]]) for c in CLUBES])

    escrever(pasta, "brasileirao.csv",
             ["ano", "campeao", "vice", "terceiro", "quarto",
              "rebaixados_serie_b", "rebaixados_serie_c", "fora_da_serie_a"],
             [[ano, celula(r[C]), celula(r[E]), celula(r[G]), celula(r[I]),
               celula(r[K]), "", juntar(r[M], r[O])]
              for ano, r in linhas_da_aba(wb["Brasileirão"])])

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
