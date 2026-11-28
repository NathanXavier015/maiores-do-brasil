// Parser de CSV (RFC 4180) com detecção de separador entre ';' e ','.

function detectarSeparador(texto) {
  const primeira = texto.split(/\r?\n/, 1)[0];
  const pontoVirgulas = primeira.split(';').length - 1;
  const virgulas = primeira.split(',').length - 1;
  return virgulas > pontoVirgulas ? ',' : ';';
}

function dividirRegistros(texto, sep) {
  const registros = [];
  let registro = [];
  let campo = '';
  let entreAspas = false;

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (entreAspas) {
      if (c === '"') {
        if (texto[i + 1] === '"') {
          campo += '"';
          i++;
        } else {
          entreAspas = false;
        }
      } else {
        campo += c;
      }
    } else if (c === '"') {
      entreAspas = true;
    } else if (c === sep) {
      registro.push(campo);
      campo = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      registro.push(campo);
      registros.push(registro);
      registro = [];
      campo = '';
    } else {
      campo += c;
    }
  }
  if (campo !== '' || registro.length > 0) {
    registro.push(campo);
    registros.push(registro);
  }
  return registros;
}

export function parseCSV(texto) {
  const limpo = texto.replace(/^﻿/, '');
  const sep = detectarSeparador(limpo);
  const registros = dividirRegistros(limpo, sep)
    .map((r) => r.map((v) => v.trim()))
    .filter((r) => r.some((v) => v !== ''));
  if (registros.length === 0) return { cabecalho: [], linhas: [] };

  const cabecalho = registros[0].map((h) => h.toLowerCase());
  const linhas = registros.slice(1).map((r) =>
    Object.fromEntries(cabecalho.map((h, i) => [h, r[i] ?? '']))
  );
  return { cabecalho, linhas };
}

export function celulaParaClubes(valor) {
  const v = valor.trim();
  if (v === '' || v === '-') return [];
  return v.split('/').map((n) => n.trim()).filter((n) => n !== '');
}
