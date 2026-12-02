import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARQUIVOS, montarBase, validarBase, carregarBase } from '../js/dados.js';
import { configPadrao } from '../js/config.js';
import { calcularRanking } from '../js/calculo.js';

const ler = (pasta, arq) => readFileSync(new URL(`${pasta}/${arq}`, import.meta.url), 'utf8');
const textos = (pasta) => Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [k, ler(pasta, a)]));
const ok = () => textos('./fixtures/ok');
const validar = (t) => validarBase(montarBase(t));
// Resposta falsa de fetch: o carregador lê os bytes (arrayBuffer) e decodifica.
const resposta = (bytes, status = 200) => ({ ok: status === 200, status, arrayBuffer: async () => Uint8Array.from(bytes).buffer });
const utf8 = (texto) => new TextEncoder().encode(texto);

test('monta a base', () => {
  const b = montarBase(ok());
  assert.ok(b.clubes instanceof Map);
  assert.equal(b.clubes.size, 4);
  const alfa = b.clubes.get('Alfa');
  assert.deepEqual(alfa, { nome: 'Alfa', sigla: 'ALF', estaduais: 10, estaduaisAntes: 8, torcida: 5, cor1: '#112233', cor2: '#FFFFFF', escudo: 'alfa.svg', estado: '' });
  assert.equal(b.br.length, 3);
  assert.deepEqual(b.br[1], { ano: 2001, campeao: ['Beta'], vice: ['Alfa', 'Gama'], terceiro: [], quarto: [], quedaB: [], quedaC: [], fora: ['Delta'] });
  assert.deepEqual(b.lib[0], { ano: 2000, campeao: ['Alfa'], vice: ['Beta'], semifinal: ['Gama', 'Delta'] });
  assert.equal(b.cb.length, 3);
  assert.equal(b.sul.length, 3);
  assert.deepEqual(b.mun, [{ ano: 2000, campeao: ['Alfa'] }, { ano: 2002, campeao: ['Beta'] }]);
  assert.equal(b.ultimoAno, 2002);
  assert.equal(b.primeiroAno, 2000);
  const v = validarBase(b);
  assert.deepEqual(v.erros, []);
  assert.deepEqual(v.avisos, []);
});

test('clube sem sigla e sem cor', () => {
  const beta = montarBase(ok()).clubes.get('Beta');
  assert.equal(beta.sigla, 'BET');
  assert.equal(beta.cor1, '#5E6670');
  assert.equal(beta.cor2, '#FFFFFF');
});

test('erro: nome desconhecido', () => {
  const t = ok();
  t.clubes += 'Grêmio;GRE;0;0;0;;;\n';
  t.br = t.br.replace('2001;Beta', '2001;Gremio');
  const { erros } = validar(t);
  assert.equal(erros.length, 1);
  assert.match(erros[0], /brasileirao\.csv/);
  assert.match(erros[0], /Gremio/);
  assert.match(erros[0], /2001/);
  assert.match(erros[0], /você quis dizer "Grêmio"\?/);
});

test('erro: grafia diferente só em acento ou maiúsculas de um clube cadastrado', () => {
  const t = ok();
  t.br = t.br.replace('2001;Beta', '2001;beta');
  const { erros, avisos } = validar(t);
  assert.deepEqual(avisos, []);
  assert.deepEqual(erros, ['brasileirao.csv, ano 2001: clube "beta" não existe em clubes.csv — você quis dizer "Beta"?']);
});

test('erro: acentos estragados pelo Excel (Ã) não passam como clube não acompanhado', () => {
  const t = ok();
  t.clubes += 'Grêmio;GRE;0;0;0;;;\nSÃ£o Paulo;SAO;0;0;0;;;\n';
  t.br = t.br.replace('2001;Beta', '2001;GrÃªmio').replace('2002;Alfa', '2002;São Paulo');
  const { erros, avisos } = validar(t);
  assert.deepEqual(avisos, []);
  assert.deepEqual(erros, [
    'brasileirao.csv, ano 2001: clube "GrÃªmio" não existe em clubes.csv — você quis dizer "Grêmio"?',
    'brasileirao.csv, ano 2002: clube "São Paulo" não existe em clubes.csv — você quis dizer "SÃ£o Paulo"?',
  ]);
});

test('aviso: clube fora de clubes.csv (Bahia) é ignorado', () => {
  const t = ok();
  t.br = t.br.replace('2001;Beta;Alfa/Gama;;;;;Delta', '2001;Beta;Alfa/Gama;Bahia;;;;Delta')
    .replace('2002;Alfa;Beta;Gama;;;Delta;', '2002;Alfa;Beta;Gama;;;Delta;Bahia'); // fora sem queda anterior: ignorado também
  const antes = calcularRanking(montarBase(ok()), configPadrao(montarBase(ok())), { competicao: 'todas', modo: 'tudo', periodo: 0 });
  const base = montarBase(t);
  const { erros, avisos } = validarBase(base);
  assert.deepEqual(erros, []);
  assert.deepEqual(avisos, [
    'clube "Bahia" em brasileirao.csv (ano 2001) não está em clubes.csv e será ignorado.',
    'clube "Bahia" em brasileirao.csv (ano 2002) não está em clubes.csv e será ignorado.',
  ]);
  const depois = calcularRanking(base, configPadrao(base), { competicao: 'todas', modo: 'tudo', periodo: 0 });
  assert.ok(!depois.some((l) => l.clube === 'Bahia'), 'Bahia não entra no ranking');
  assert.deepEqual(depois.map((l) => [l.clube, l.total]), antes.map((l) => [l.clube, l.total]));
});

test('erro: ano duplicado na mesma competição', () => {
  const t = ok();
  t.lib += '2001;Alfa;;\n';
  const { erros } = validar(t);
  assert.ok(erros.some((e) => /libertadores\.csv/.test(e) && /2001/.test(e) && /duplicado|repetido/i.test(e)));
});

test('sul_americana.csv pode repetir ano; outras competições não', () => {
  const t = ok();
  t.sul += '2001;Alfa;;\n';
  const r = validar(t);
  assert.deepEqual(r.erros, []);
  assert.deepEqual(r.avisos, []);
  const t2 = ok();
  t2.mun += '2000;Beta\n';
  assert.ok(validar(t2).erros.some((e) => /mundial\.csv/.test(e) && /2000/.test(e)));
  const t3 = ok();
  t3.br += '2002;Beta;;;;;;\n';
  assert.ok(validar(t3).erros.some((e) => /brasileirao\.csv/.test(e) && /2002/.test(e)));
});

// Em 1967 e 1968 houve Taça Brasil e Robertão, os dois reconhecidos pela CBF como Brasileirão: duas linhas por ano.
test('brasileirao.csv aceita duas linhas só em 1967 e 1968 (Taça Brasil e Robertão)', () => {
  const t = ok();
  t.br += '1967;Alfa;Beta;;;;;\n1967;Alfa;;;;;;\n1968;Beta;;;;;;\n1968;Gama;;;;;;\n';
  const r = validar(t);
  assert.deepEqual(r.erros, [], 'o mesmo campeão nas duas linhas do ano não é "repetido"');
  const t2 = ok();
  t2.br += '1967;Alfa;;;;;;\n1967;Beta;;;;;;\n1967;Gama;;;;;;\n';
  assert.ok(validar(t2).erros.some((e) => /brasileirao\.csv/.test(e) && /1967/.test(e) && /3 linhas/.test(e)), 'três linhas em 1967 é erro');
  const t3 = ok();
  t3.br += '1969;Alfa;;;;;;\n1969;Beta;;;;;;\n';
  assert.ok(validar(t3).erros.some((e) => /brasileirao\.csv/.test(e) && /1969/.test(e) && /duplicado/.test(e)), 'outro ano repetido é erro');
  const t4 = ok();
  t4.br += '1967;Alfa;;Beta;;;;\n1967;Gama;;;Alfa/Alfa;;;\n';
  assert.ok(validar(t4).erros.some((e) => /1967/.test(e) && /repetido/.test(e)), 'a conferência por linha continua valendo');
});

test('erro: clube em duas posições', () => {
  const t = ok();
  t.cb = t.cb.replace('2000;Alfa;Beta;Gama/Delta', '2000;Alfa;Beta;Alfa/Delta');
  const { erros } = validar(t);
  assert.equal(erros.length, 1);
  assert.match(erros[0], /copa_do_brasil\.csv/);
  assert.match(erros[0], /Alfa/);
  assert.match(erros[0], /2000/);
});

test('erro: fora sem queda anterior', () => {
  const t = ok();
  t.br = t.br.replace('2001;Beta;Alfa/Gama;;;;;Delta', '2001;Beta;Alfa/Gama;;;;;Beta');
  const { erros } = validar(t);
  assert.ok(erros.some((e) => /brasileirao\.csv/.test(e) && /Beta/.test(e) && /2001/.test(e)));
  const t2 = ok();
  t2.br = t2.br.replace('2002;Alfa;Beta;Gama;;;Delta;', '2002;Alfa;Beta;Gama;;;Alfa;');
  assert.ok(validar(t2).erros.some((e) => /Alfa/.test(e) && /2002/.test(e)));
});

test('erro: coluna faltando', () => {
  const t = ok();
  t.lib = t.lib.replace('semifinalistas', 'outra');
  const { erros } = validar(t);
  assert.ok(erros.some((e) => /libertadores\.csv/.test(e) && /semifinalistas/.test(e)));
});

test('aviso: ano faltando', () => {
  const t = ok();
  t.cb = t.cb.replace('2001;Beta;;\n', '');
  const { erros, avisos } = validar(t);
  assert.deepEqual(erros, []);
  assert.equal(avisos.length, 1);
  assert.match(avisos[0], /copa_do_brasil\.csv/);
  assert.match(avisos[0], /2001/);
});

test('aviso de ano faltando não se aplica a mundial.csv', () => {
  const { avisos } = validar(ok()); // mundial pula 2001
  assert.deepEqual(avisos, []);
});

test('carregarBase com arquivo ausente', async () => {
  const buscar = async (url) => {
    const arq = String(url).split('/').pop();
    if (arq === 'mundial.csv') return resposta([], 404);
    return resposta(utf8(ler('./fixtures/ok', arq)));
  };
  const r = await carregarBase('dados/', buscar);
  assert.equal(r.base, null);
  assert.ok(r.erros.some((e) => /mundial\.csv/.test(e)));
});

test('carregarBase com todos os arquivos', async () => {
  const buscar = async (url) => resposta(utf8(ler('./fixtures/ok', String(url).split('/').pop())));
  const r = await carregarBase('dados/', buscar);
  assert.equal(r.base.ultimoAno, 2002);
  assert.deepEqual(r.erros, []);
});

test('carregarBase lê CSV salvo pelo Excel em windows-1252', async () => {
  const cab = (k) => ler('./fixtures/ok', ARQUIVOS[k]).split('\n')[0];
  const textos1252 = {
    clubes: `${cab('clubes')}\nSão Paulo;SAO;22;17;3;;;\nGrêmio;GRE;43;9;2;;;\n`,
    br: `${cab('br')}\n2000;São Paulo;Grêmio;;;;;\n`,
    lib: `${cab('lib')}\n2000;Grêmio;São Paulo;;\n`,
    cb: `${cab('cb')}\n`, sul: `${cab('sul')}\n`, mun: `${cab('mun')}\n`,
    est: `${cab('est')}\n1999;São Paulo\n`,
  };
  const porArquivo = Object.fromEntries(Object.entries(ARQUIVOS).map(([k, a]) => [a, textos1252[k]]));
  const buscar = async (url) => resposta(Buffer.from(porArquivo[String(url).split('/').pop()], 'latin1'));
  assert.notDeepEqual([...Buffer.from(porArquivo['clubes.csv'], 'latin1')], [...utf8(porArquivo['clubes.csv'])], 'bytes não são UTF-8');
  const r = await carregarBase('dados/', buscar);
  assert.deepEqual(r.erros, []);
  assert.deepEqual([...r.base.clubes.keys()], ['São Paulo', 'Grêmio']);
  assert.deepEqual(r.base.br[0].vice, ['Grêmio']);
  assert.deepEqual(r.base.lib[0].campeao, ['Grêmio']);
});

test('carregarBase com falha de rede vira erro', async () => {
  const r = await carregarBase('dados/', async () => { throw new Error('offline'); });
  assert.equal(r.base, null);
  assert.ok(r.erros.length >= 1);
});

test('base real é válida', () => {
  const { erros } = validar(textos('../dados'));
  assert.deepEqual(erros, []);
});

test('estado: lê a coluna opcional em maiúsculas; sem a coluna fica vazio', () => {
  const t = ok();
  const sem = montarBase(t);
  assert.equal(sem.clubes.get('Alfa').estado, '');
  const com = montarBase({ ...t, clubes: t.clubes.replace(/\r?\n$/, '').split(/\r?\n/).map((l, i) => l + (i === 0 ? ';estado' : i === 1 ? ';mg' : ';')).join('\n') + '\n' });
  assert.equal(com.clubes.get('Alfa').estado, 'MG');
  assert.equal(com.clubes.get('Beta').estado, '');
  assert.deepEqual(validarBase(com).avisos, []);
});

test('estado fora de 2 letras gera aviso, não erro', () => {
  const t = ok();
  const linhas = t.clubes.trim().split(/\r?\n/).map((l, i) => l + (i === 0 ? ';estado' : i === 1 ? ';Minas' : ';'));
  const v = validar({ ...t, clubes: linhas.join('\n') + '\n' });
  assert.deepEqual(v.erros, []);
  assert.ok(v.avisos.some((a) => a.includes('Alfa') && a.includes('estado')), v.avisos.join('|'));
});

test('estaduais.csv: clube não acompanhado é aviso; grafia errada de um clube cadastrado é erro', () => {
  const t = ok();
  t.est = t.est.replace('1999;Gama', '1999;Gama/Fortaleza').replace('2001;Beta', '2001;beta');
  const v = validarBase(montarBase(t));
  assert.ok(v.avisos.includes('clube "Fortaleza" em estaduais.csv (ano 1999) não está em clubes.csv e será ignorado.'));
  assert.ok(v.erros.some((e) => e.includes('estaduais.csv, ano 2001: clube "beta"')));
});

test('base sem estaduais.csv: a coluna estaduais de clubes.csv vale toda como bloco sem ano', () => {
  const t = ok();
  delete t.est;
  const b = montarBase(t);
  assert.equal(b.estaduaisPorAno, false);
  assert.deepEqual([b.clubes.get('Alfa').estaduais, b.clubes.get('Alfa').estaduaisAntes], [10, 10]);
});
