/* Depois de o dinheiro estar confirmado pelo Ernesto:
   node activar.mjs <slug>                               proposta que já existe: tira o aviso
   node activar.mjs <slug> "<link que a escola mandou>"  cria a página a partir do construtor
   O endereço da escola é m/?c=<slug>. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { descodifica, limpa } from './comum.js';

const [slug, link] = process.argv.slice(2);
if (!/^[a-z0-9-]{2,40}$/.test(slug ?? '')) throw new Error('slug: só letras minúsculas, números e hífen');
const ficheiro = new URL(`./casas/${slug}.json`, import.meta.url);
const existe = existsSync(ficheiro);
if (!link && !existe) throw new Error('não há proposta com esse nome; falta o link');
if (link && existe && !process.argv.includes('--substituir')) throw new Error('já existe; usa --substituir para mudar');
const d = link ? descodifica(link.split('#')[1] ?? '') : limpa(JSON.parse(readFileSync(ficheiro, 'utf8')));
if (!d?.nome || !d.zap || !d.classes.length) throw new Error('faltam nome, WhatsApp ou classes');
writeFileSync(ficheiro, `${JSON.stringify(d, null, 2)}\n`);
console.log(`m/?c=${slug} activa para ${d.nome} (${d.classes.length} linhas de preço)`);
