import { TIPOS, CORES, limpa, codifica, descodifica, telefone, mostraTelefone } from './comum.js';

const $ = (id) => document.getElementById(id);
const EXEMPLOS = {
  escola: { classes: '1ª classe = 1700\n2ª classe = 1800\n3ª classe = 1900\n7ª classe = 2500\n10ª classe = 3000', docs: 'BI, cédula ou boletim de nascimento\n3 fotos tipo passe\nDeclaração da classe anterior', taxa: '1500' },
  conducao: { classes: 'Ligeiros (B) = 8300\nMotociclos (A) =\nPesados (C) =', docs: 'BI\nCertificado de habilitações\nAtestado médico\nFotos tipo passe', taxa: '2000' },
  cursos: { classes: 'Informática = 1500\nInglês = 1000', docs: 'BI\n2 fotos tipo passe', taxa: '500' },
};
const linhas = (v) => v.split('\n').map((x) => x.trim()).filter(Boolean);

/* "1ª classe = 1700": o preço é o que vem depois do último "=". Sem "=", a linha toda é o nome. */
export function leClasses(texto) {
  return linhas(texto).map((l) => {
    const i = l.lastIndexOf('=');
    return i < 0 ? { n: l, p: null } : { n: l.slice(0, i).trim(), p: l.slice(i + 1).replace(/mt|mzn/i, '').trim() };
  });
}
const le = () => limpa({
  tipo: $('tipo').value, nome: $('nome').value, zap: $('zap').value, zona: $('zona').value,
  prazo: $('prazo').value, taxa: $('taxa').value, classes: leClasses($('classes').value), docs: linhas($('docs').value),
  transporte: $('transporte').checked, cor: document.querySelector('input[name=cor]:checked')?.value,
});

let espera;
function desenha() {
  clearTimeout(espera);
  espera = setTimeout(() => {
    const d = le();
    const t = TIPOS[d.tipo];
    $('l-taxa').textContent = t.taxa;
    $('l-classes').textContent = `${t.escolha}s e preços`;
    $('e-zap').hidden = !$('zap').value.trim() || Boolean(d.zap);
    /* Na pré-visualização nada é enviado, por isso o número de exemplo nunca é contactado. */
    const p = { ...d, nome: d.nome || 'Colégio Exemplo', zap: d.zap || '870000000' };
    const url = new URL('m/', location.href);
    url.hash = codifica(p);
    $('tela').contentWindow.location.replace(url);
  }, 250);
}
function exemplo() {
  const e = EXEMPLOS[$('tipo').value];
  $('classes').value = e.classes; $('docs').value = e.docs; $('taxa').value = e.taxa;
}

$('tipo').replaceChildren(...Object.entries(TIPOS).map(([k, v]) => new Option(v.nome, k)));
$('cores').replaceChildren(...Object.entries(CORES).map(([k, v], i) => {
  const r = Object.assign(document.createElement('input'), { type: 'radio', name: 'cor', value: k, checked: i === 0 });
  r.setAttribute('aria-label', k); r.style.setProperty('--c', v);
  return r;
}));

/* index.html#dados abre o construtor já preenchido, para a escola corrigir o que nós pusemos. */
const inicial = descodifica(location.hash.slice(1));
if (inicial) {
  $('tipo').value = inicial.tipo;
  for (const k of ['nome', 'zona', 'prazo']) $(k).value = inicial[k];
  $('zap').value = mostraTelefone(inicial.zap);
  $('taxa').value = inicial.taxa ?? '';
  $('classes').value = inicial.classes.map((c) => (c.p === null ? c.n : `${c.n} = ${c.p}`)).join('\n');
  $('docs').value = inicial.docs.join('\n');
  $('transporte').checked = inicial.transporte;
  document.querySelector(`input[name=cor][value=${inicial.cor}]`).checked = true;
} else exemplo();

$('monta').addEventListener('submit', (e) => e.preventDefault());
$('monta').addEventListener('input', (e) => { if (e.target.id === 'tipo') exemplo(); desenha(); });
$('copiar').addEventListener('click', async () => {
  const d = le();
  const falta = [!d.nome && 'o nome', !telefone($('zap').value) && 'o WhatsApp', !d.classes.length && 'pelo menos uma classe'].filter(Boolean);
  if (falta.length) { $('estado').textContent = `Falta ${falta.join(' e ')}.`; $(d.nome ? (d.zap ? 'classes' : 'zap') : 'nome').focus(); return; }
  const url = new URL('m/', location.href);
  url.hash = codifica(d);
  try { await navigator.clipboard.writeText(url.href); $('estado').textContent = 'Link copiado. Abre-o no telemóvel e experimenta.'; }
  catch { $('estado').replaceChildren('Copia este link: ', Object.assign(document.createElement('a'), { href: url.href, textContent: url.href })); }
});
desenha();
