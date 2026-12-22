// Imagens do jogo (ícones de pokémons, pokébolas e itens) para a janela do hub.
//
// Os endereços seguem o próprio cliente do jogo (versão 1.488.1):
//  - pokémons: uma folha única com os ícones (marker-atlas: célula de 64 px, posição por looktype);
//  - itens: assets/items-icons.json (id do item -> caminho em assets/);
//  - pokébolas: os mesmos caminhos fixos do cliente.
// Cada imagem é baixada do site do jogo na primeira vez que aparece e fica guardada em dados/jogo-cache/img.
// A janela pede pelo endereço hubimg://jogo/<caminho>; só caminhos de imagem do jogo são aceitos.
import { net, protocol } from 'electron';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { nomesParaIcones, quadroDoRetrato } from '../src/icones.js';
import { iconesDeItens, ICONE_ITEM_GENERICO } from '../src/icones-itens.js';
import { CAMINHO_RESERVA, caminhoDaReserva, ehPng, mapaDaReserva, reservaDoLooktype, urlDaReserva } from '../src/sprites-reserva.js';

export const ESQUEMA = 'hubimg';
const ORIGEM = 'https://pokeidle.io';
const CAMINHO_OK = /^\/(assets|img)\/[A-Za-z0-9_\-./]+\.(png|gif|webp|svg)$/;
const TIPOS = { png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };
const VERSAO_OK = /^[A-Za-z0-9]{1,24}$/;
const UM_DIA = 24 * 3_600_000;

// Pokébolas: o mesmo mapa do cliente (SPRITE_BOLA); relativo = dentro de /assets/.
const BOLAS = { 1: 'site/assets/ui/ball-poke.png', 2: 'site/assets/ui/ball-great.png', 3: '/img/ball-super.png', 4: 'site/assets/ui/ball-ultra.png', 5: '/img/ball-beast.png' };
const caminhoDe = (rel) => (String(rel).startsWith('/') ? String(rel) : `/assets/${rel}`);
export const enderecoDe = (rel, versao = null) => `${ESQUEMA}://jogo${caminhoDe(rel)}${versao ? `?v=${versao}` : ''}`;

// Tem de rodar antes do app ficar pronto.
export function registrarEsquema() {
  // corsEnabled: a janela lê os pixels da folha de ícones (canvas) para recortar cada desenho pelo contorno.
  protocol.registerSchemesAsPrivileged([{ scheme: ESQUEMA, privileges: { standard: true, secure: true, corsEnabled: true } }]);
}

export class ImagensDoJogo {
  constructor({ pasta, log = () => {}, reservaLigada = () => true }) {
    this.pasta = join(pasta, 'img');
    this.pastaReserva = join(pasta, 'reserva-pokeapi');
    this.reservaLigada = reservaLigada;
    this.mapaReserva = null;
    this.especiesDoMapa = null;
    this.log = log;
    this.baixando = new Map();
    this.falhou = new Map();
    this.retratos = new Map();
  }

  /**
   * Retrato de um pokémon fora da folha de ícones (Megas, formas, skins): o quadro de frente da folha de
   * animação do jogo (assets/asset-packs). { imagem: endereço hubimg, x, y, w, h } ou null (sem desenho no jogo).
   */
  retrato(looktype) {
    const lt = Number(looktype);
    if (!Number.isInteger(lt) || lt <= 1 || lt > 999_999) return Promise.resolve(null);
    if (!this.retratos.has(lt)) {
      const p = (async () => {
        const indice = await this.json('/assets/asset-packs/outfits-index.json');
        const e = indice?.outfits?.[String(lt)];
        const man = typeof e?.manifest === 'string' ? e.manifest.replace(/^\/assets-packs/, '/assets/asset-packs') : null;
        if (!man || !/^\/assets\/asset-packs\/[A-Za-z0-9_\-./]+\.json$/.test(man) || man.includes('..')) return null;
        const q = quadroDoRetrato(await this.json(man));
        return q ? { ...q, imagem: enderecoDe(q.imagem) } : null;
      })().catch(() => null);
      this.retratos.set(lt, p);
      if (this.retratos.size > 2000) this.retratos.delete(this.retratos.keys().next().value);
    }
    return this.retratos.get(lt);
  }

  /**
   * Ícone de reserva (PokeAPI/sprites) para um looktype sem ícone do jogo. Só o endereço hubimg://reserva/...;
   * a imagem é baixada quando a janela a pede. null: reserva desligada ou pokémon sem número da Pokédex.
   */
  reserva(looktype, especies = null) {
    if (!this.reservaLigada()) return null;
    if (especies && especies !== this.especiesDoMapa) { this.mapaReserva = mapaDaReserva(especies); this.especiesDoMapa = especies; }
    const r = reservaDoLooktype(looktype, this.mapaReserva);
    const caminho = r ? caminhoDaReserva(r) : null;
    return caminho ? { imagem: `${ESQUEMA}://reserva${caminho}`, reserva: true } : null;
  }

  // Bytes do sprite de reserva: do disco, ou baixa do GitHub do PokeAPI (uma vez) e guarda.
  async arquivoReserva(caminho) {
    const url = urlDaReserva(caminho);
    if (!url || !this.reservaLigada()) return null;
    const destino = join(this.pastaReserva, caminho);
    if (existsSync(destino)) return readFileSync(destino);
    const chave = `reserva:${caminho}`;
    if (Date.now() - (this.falhou.get(chave) ?? 0) < 30 * 60_000) return null;
    if (!this.baixando.has(chave)) {
      this.baixando.set(chave, (async () => {
        try {
          const r = await net.fetch(url, { redirect: 'error' });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          const b = Buffer.from(await r.arrayBuffer());
          if (!ehPng(b)) throw new Error('não é um PNG');
          mkdirSync(dirname(destino), { recursive: true });
          writeFileSync(destino, b);
          return b;
        } catch (e) {
          this.falhou.set(chave, Date.now());
          this.log(`Ícones de reserva: não consegui baixar ${caminho} (${e.message})`);
          return null;
        } finally {
          this.baixando.delete(chave);
        }
      })());
    }
    return this.baixando.get(chave);
  }

  // Bytes da imagem: do disco, ou baixa do site do jogo (uma vez) e guarda.
  async arquivo(caminho, versao = null) {
    if (!CAMINHO_OK.test(caminho) || caminho.includes('..')) return null;
    if (versao != null && !VERSAO_OK.test(versao)) return null;
    const destino = join(this.pasta, versao ? `${caminho}.${versao}` : caminho);
    if (existsSync(destino)) return readFileSync(destino);
    const chave = `${caminho}?${versao ?? ''}`;
    if (Date.now() - (this.falhou.get(chave) ?? 0) < 10 * 60_000) return null; // sem rede: tenta de novo em 10 min
    if (!this.baixando.has(chave)) {
      this.baixando.set(chave, (async () => {
        try {
          const r = await net.fetch(`${ORIGEM}${caminho}${versao ? `?v=${versao}` : ''}`);
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          const b = Buffer.from(await r.arrayBuffer());
          if (b.length > 12e6) throw new Error('grande demais');
          mkdirSync(dirname(destino), { recursive: true });
          writeFileSync(destino, b);
          return b;
        } catch {
          this.falhou.set(chave, Date.now());
          return null;
        } finally {
          this.baixando.delete(chave);
        }
      })());
    }
    return this.baixando.get(chave);
  }

  registrarProtocolo(sessao) {
    sessao.protocol.handle(ESQUEMA, async (pedido) => {
      let u;
      try { u = new URL(pedido.url); } catch { return new Response(null, { status: 400 }); }
      if (u.hostname === 'reserva') {
        const c = u.pathname;
        const b = CAMINHO_RESERVA.test(c) ? await this.arquivoReserva(c) : null;
        return b ? new Response(b, { headers: { 'content-type': 'image/png', 'cache-control': 'max-age=86400', 'access-control-allow-origin': '*' } }) : new Response(null, { status: 404 });
      }
      if (u.hostname !== 'jogo') return new Response(null, { status: 404 });
      const caminho = decodeURIComponent(u.pathname);
      const b = await this.arquivo(caminho, u.searchParams.get('v'));
      if (!b) return new Response(null, { status: 404 });
      const ext = caminho.split('.').pop().toLowerCase();
      return new Response(b, { headers: { 'content-type': TIPOS[ext] ?? 'application/octet-stream', 'cache-control': 'max-age=86400', 'access-control-allow-origin': '*' } });
    });
  }

  // JSON do site do jogo guardado em disco, renovado uma vez por dia (sem rede, usa o guardado).
  async json(caminho) {
    const destino = join(this.pasta, `${caminho}.json-cache`);
    let guardado = null;
    try { guardado = JSON.parse(readFileSync(destino, 'utf8')); } catch { /* ainda não tem */ }
    const velho = !guardado || Date.now() - statSync(destino).mtimeMs > UM_DIA;
    if (velho) {
      try {
        const r = await net.fetch(`${ORIGEM}${caminho}`);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const j = await r.json();
        mkdirSync(dirname(destino), { recursive: true });
        writeFileSync(destino, JSON.stringify(j));
        return j;
      } catch (e) {
        if (!guardado) this.log(`Ícones: não consegui baixar ${caminho} (${e.message})`);
      }
    }
    return guardado;
  }

  /**
   * Tudo que a janela precisa para desenhar os ícones, numa resposta só (a janela guarda).
   *  especies: Map pokeId -> espécie (para o nome -> looktype)
   */
  async catalogo(especies = new Map(), itensDoWelcome = null) {
    const [atlasJson, iconesJson, itensDoSite] = await Promise.all([
      this.json('/assets/site/assets/maps/marker-atlas.json'),
      this.json('/assets/items-icons.json'),
      this.json('/assets/items.json'),
    ]);
    let atlas = null;
    if (atlasJson?.slots && atlasJson.cell) {
      const img = String(atlasJson.image ?? '/assets/site/assets/maps/marker-atlas.png');
      const [caminho, consulta] = img.split('?');
      const versao = new URLSearchParams(consulta ?? '').get('v') ?? atlasJson.version ?? null;
      atlas = { imagem: enderecoDe(caminho, versao && VERSAO_OK.test(versao) ? versao : null), cell: Number(atlasJson.cell), cols: Number(atlasJson.cols), rows: Number(atlasJson.rows), slots: atlasJson.slots };
    }
    const itens = {};
    const mapa = iconesDeItens({ iconesJson, itensJson: itensDoSite, itensNossos: itensDoWelcome?.itensNossos ?? [] });
    for (const [id, rel] of Object.entries(mapa)) if (typeof rel === 'string' && CAMINHO_OK.test(caminhoDe(rel)) && !caminhoDe(rel).includes('..')) itens[id] = enderecoDe(rel);
    const generico = enderecoDe(ICONE_ITEM_GENERICO);
    const bolas = Object.fromEntries(Object.entries(BOLAS).map(([id, rel]) => [id, enderecoDe(rel)]));
    // Nome da espécie -> looktype (o feed de batalha só traz o nome). Fica a primeira que tem ícone na folha.
    const nomes = nomesParaIcones(especies, atlas?.slots ?? {});
    // Moedas: os mesmos ícones que o jogo usa no topo da tela (ouro, diamante e gema).
    const moedas = { ouro: enderecoDe('site/assets/ui/moeda-ouro.png'), diamantes: enderecoDe('/img/moeda-diamante.png'), gemas: enderecoDe('/img/moeda-gema.png') };
    return { atlas, itens, bolas, nomes, generico, moedas, comItensDoJogo: !!itensDoWelcome?.itensNossos };
  }
}
