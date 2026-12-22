// A publicação pelo repositório único: tags, notas, versionCode e os workflows que dependem deles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { changelog } from '../gerar-changelog.mjs';
import { codigoDoAndroid, notas, versaoDe } from '../notas-da-versao.mjs';

const ler = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const REPO = 'andersonlucasmb/pokehubidle';

test('notas: só com a tag da própria aplicação e na versão do package.json', async () => {
  for (const app of ['desktop', 'mobile']) {
    const v = versaoDe(app);
    assert.ok((await notas(app, `${app}-v${v}`)).startsWith(`## PokeHubIdle ${v} `));
    for (const t of [`v${v}`, `${app}-v0.0.1`, `${app === 'desktop' ? 'mobile' : 'desktop'}-v${v}`]) await assert.rejects(notas(app, t), /não é a versão/);
  }
  await assert.rejects(notas('__proto__'), /inválida/);
});

test('versionCode do Android cresce com a versão', () => {
  assert.equal(codigoDoAndroid('2.2.2'), 2_002_002);
  assert.ok(codigoDoAndroid('2.2.10') > codigoDoAndroid('2.2.9'));
  assert.ok(codigoDoAndroid('2.3.0') > codigoDoAndroid('2.2.999'));
  assert.ok(codigoDoAndroid('3.0.0') > codigoDoAndroid('2.999.999'));
  assert.throws(() => codigoDoAndroid('2.2'));
});

test('os dois apps procuram versão nova no repositório único', () => {
  const p = JSON.parse(ler('apps/desktop/package.json')).build.publish[0];
  assert.equal(`${p.owner}/${p.repo}`, REPO);
  assert.ok(ler('apps/mobile/nucleo/app/versoes.js').includes(`repos/${REPO}/releases?`));
});

test('workflows de versão: só o Desktop é "mais recente"; a chave só no job de assinar; escrita só no de publicar', () => {
  const d = ler('.github/workflows/versao-desktop.yml');
  const m = ler('.github/workflows/versao-mobile.yml');
  assert.match(d, /--verify-tag --latest \\/);
  assert.match(m, /--latest=false/);
  const jobs = Object.fromEntries(m.slice(m.indexOf('\njobs:')).split(/\n(?= {2}[a-z]+:\n)/).slice(1).map((t) => [t.trim().split(':')[0], t]));
  assert.deepEqual(Object.keys(jobs), ['montar', 'assinar', 'publicar']);
  assert.ok(jobs.assinar.includes('secrets.'));
  assert.ok(!/\bnpm\b|gradle|checkout|setup-node/.test(jobs.assinar), 'o job com a chave não roda código do repositório nem de pacotes');
  assert.ok(!jobs.montar.includes('secrets.') && !jobs.publicar.includes('secrets.'));
  for (const w of [d, m]) {
    assert.equal(w.match(/contents: write/g).length, 1);
    assert.equal((w.match(/actions\/checkout@/g) ?? []).length, (w.match(/persist-credentials: false/g) ?? []).length);
    assert.ok(!/\$\{\{ github\.(ref|head_ref|event)/.test(w), 'nome de tag nunca entra direto no comando');
  }
});

test('CHANGELOG.md: em dia com as Novidades dos apps, com as versões atuais no topo', () => {
  assert.equal(ler('CHANGELOG.md').replace(/\r\n/g, '\n'), changelog(), 'rode npm run changelog');
  for (const app of ['desktop', 'mobile']) assert.ok(changelog().includes(`/tag/${app}-v${versaoDe(app)})`), app);
});
