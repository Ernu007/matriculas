/* Teste no Chrome sem instalar nada: node testes/navegador.mjs <pasta para as imagens>
   Espera por memória livre, porque o portátil tem 6 GB e outras sessões também trabalham nele. */
import http from 'node:http';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { codifica } from '../comum.js';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const saida = process.argv[2] ?? os.tmpdir();
const MINIMO = 650;
const dorme = (ms) => new Promise((r) => { setTimeout(r, ms); });
const livre = () => Math.round(os.freemem() / 1048576);

for (let i = 0; livre() < MINIMO; i += 1) {
  if (i >= 100) { console.log(`SEM MEMORIA: ${livre()} MB livres. Nada foi testado.`); process.exit(3); }
  await dorme(5000);
}

const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const servidor = http.createServer(async (q, r) => {
  const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
  try {
    const f = join(raiz, p.endsWith('/') || p.endsWith('\\') ? join(p, 'index.html') : p);
    const corpo = await readFile(f);
    r.writeHead(200, { 'content-type': `${tipos[extname(f)] ?? 'text/plain'}; charset=utf-8` }).end(corpo);
  } catch { r.writeHead(404).end('404'); }
}).listen(0, '127.0.0.1');
await new Promise((r) => { servidor.once('listening', r); });
const base = `http://127.0.0.1:${servidor.address().port}/`;

const perfil = await mkdtemp(join(os.tmpdir(), 'matriculas-'));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run',
  '--disable-extensions', '--renderer-process-limit=1', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, 'about:blank']);
const ws = await new Promise((r, j) => {
  let s = '';
  process.on('exit', () => chrome.kill());
  chrome.stderr.on('data', (b) => { s += b; const m = s.match(/ws:\/\/\S+/); if (m) r(m[0]); });
  setTimeout(() => j(new Error('o Chrome não arrancou')), 45000).unref();
});
const porta = new URL(ws).port;
const alvo = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find((x) => x.type === 'page');
const c = new WebSocket(alvo.webSocketDebuggerUrl);
await new Promise((r) => { c.onopen = r; });
let id = 0; const espera = new Map(); const erros = [];
c.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { espera.get(m.id)?.(m); espera.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') erros.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
};
const cmd = (method, params = {}) => new Promise((r) => { id += 1; espera.set(id, r); c.send(JSON.stringify({ id, method, params })); });
const js = async (e) => { const r = await cmd('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
const abre = async (u) => { await cmd('Page.navigate', { url: 'about:blank' }); await cmd('Page.navigate', { url: base + u }); await dorme(1200); };
const ecra = (w, h) => cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 });
const foto = async (n) => { const r = await cmd('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); await writeFile(join(saida, n), Buffer.from(r.result.data, 'base64')); };

let maus = 0;
const ve = (nome, ok) => { if (!ok) maus += 1; console.log(ok ? 'ok   ' : 'FALHA', nome); };
const semCorte = 'document.documentElement.scrollWidth <= innerWidth';

try {
  await cmd('Page.enable'); await cmd('Runtime.enable');
  const d = { tipo: 'escola', nome: 'Colégio Exemplo <b>', zap: '870000000', zona: 'Matola', prazo: 'Até 28 de Janeiro', taxa: 1500, cor: 'verde', transporte: true,
    classes: [{ n: '1ª classe', p: 1700 }, { n: '2ª classe', p: null }, { n: '10ª classe', p: 3000 }], docs: ['BI ou cédula', '3 fotos tipo passe'] };

  await ecra(360, 740); await abre(`m/#${codifica(d)}`);
  ve('mostra o nome como texto, sem interpretar HTML', await js('document.querySelector("h1").textContent') === d.nome);
  ve('aviso de proposta à vista', await js('!document.getElementById("aviso").hidden'));
  ve('360px sem corte lateral', await js(semCorte));
  await js('window.__u=[]; window.open=(u)=>{__u.push(u);return {}}; document.getElementById("enviar").click()');
  ve('sem classe nem nome não envia', await js('__u.length===0 && !document.getElementById("e-classe").hidden && !document.getElementById("e-aluno").hidden'));
  await js('document.querySelector("input[name=classe]").click(); document.getElementById("aluno").value="Ana Teste"; document.getElementById("contacto").value="123"; document.getElementById("enviar").click()');
  ve('telemóvel errado não envia', await js('__u.length===0 && !document.getElementById("e-contacto").hidden'));
  ve('conta certa: 1500 + 1700', (await js('document.getElementById("conta").textContent')).includes('3.200 MT'));
  await js('document.getElementById("contacto").value="84 000 0000"; document.querySelector("input[name=doc]").click(); document.getElementById("enviar").click()');
  const u = await js('__u');
  ve('abre um só WhatsApp, o da escola', u.length === 1 && u[0].startsWith('https://wa.me/258870000000?text='));
  ve('mensagem leva aluno, total e o que falta', ['Ana Teste', 'Total: 3.200 MT', 'Falta: 3 fotos tipo passe'].every((s) => decodeURIComponent(u[0] ?? '').includes(s)));
  await foto('ficha-360.png');
  await js('document.querySelectorAll("input[name=classe]")[1].click()');
  ve('preço em falta não dá total', !(await js('document.getElementById("conta").textContent')).includes('Para começar'));
  await abre('m/#estragado'); ve('link estragado avisa', await js('!document.getElementById("vazio").hidden && document.getElementById("ficha").hidden'));
  await abre('m/?c=nao-existe'); ve('escola que não existe avisa', await js('!document.getElementById("vazio").hidden'));

  await abre('m/?c=mira-flor');
  ve('proposta Mira Flor: 10 classes, com aviso', await js('document.querySelectorAll("input[name=classe]").length===10 && !document.getElementById("aviso").hidden'));
  await foto('mira-flor-360.png');

  await ecra(1280, 900); await abre(''); await dorme(1200);
  const t = 'document.getElementById("tela").contentDocument';
  ve('construtor mostra a pré-visualização', (await js(`${t}.querySelectorAll("input[name=classe]").length`)) === 5);
  await js('document.getElementById("nome").value="Escola Teste"; document.getElementById("nome").dispatchEvent(new Event("input",{bubbles:true}))'); await dorme(700);
  ve('escrever o nome muda a pré-visualização', await js(`${t}.querySelector("h1").textContent`) === 'Escola Teste');
  await js(`${t}.querySelector("input[name=classe]").click(); ${t}.getElementById("aluno").value="Ana"; ${t}.getElementById("enviar").click()`);
  ve('na pré-visualização mostra a mensagem e não envia', await js(`!${t}.getElementById("previa").hidden && ${t}.getElementById("recebe").textContent.includes("Ana")`));
  await js('document.getElementById("copiar").click()'); await dorme(200);
  ve('copiar sem WhatsApp diz o que falta', (await js('document.getElementById("estado").textContent')).includes('Falta o WhatsApp'));
  await foto('construtor-1280.png');
  await js('document.getElementById("tipo").value="conducao"; document.getElementById("tipo").dispatchEvent(new Event("input",{bubbles:true}))'); await dorme(700);
  ve('escola de condução troca as palavras', await js(`${t}.getElementById("pergunta").textContent`) === 'Que carta queres tirar?');
  await ecra(360, 740); await abre(''); ve('construtor a 360px sem corte lateral', await js(semCorte)); await foto('construtor-360.png');
  ve('nenhum erro de JavaScript', erros.length === 0); erros.forEach((e) => console.log(e));
} catch (e) { maus += 1; console.log('FALHA', e.message); } finally {
  chrome.once('exit', () => {}); await cmd('Browser.close').catch(() => {}); chrome.kill(); servidor.close(); await dorme(800);
  await rm(perfil, { recursive: true, force: true }).catch(() => {});
}
console.log(maus ? `${maus} falhas` : 'tudo certo');
process.exit(maus ? 1 : 0);
