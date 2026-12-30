import { TIPOS, CORES, limpa, descodifica, telefone, mostraTelefone, mt, primeiroPagamento, mensagem, linkZap } from './comum.js';

const $ = (id) => document.getElementById(id);
const cria = (tag, props = {}, ...filhos) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...filhos);
  return e;
};

/* ?c=slug -> casas/slug.json: página paga, ou proposta se o ficheiro disser proposta: true. #dados -> proposta ou pré-visualização. */
async function dados() {
  const slug = new URLSearchParams(location.search).get('c');
  if (slug && /^[a-z0-9-]{2,40}$/.test(slug)) {
    try {
      const r = await fetch(`../casas/${slug}.json`);
      if (r.ok) { const j = await r.json(); return { d: limpa(j), oficial: j.proposta !== true }; }
    } catch { /* sem rede: mostra o aviso de link incompleto */ }
    return { d: null };
  }
  return { d: descodifica(location.hash.slice(1)), oficial: false };
}

let d = null;
/* Dentro do construtor nada é enviado: mostra-se o texto que a secretaria receberia. */
const PREVIA = window.parent !== window;
const escolhida = () => d.classes.find((c) => c.n === document.querySelector('input[name=classe]:checked')?.value);

function conta() {
  const c = escolhida();
  const t = TIPOS[d.tipo];
  const caixa = $('conta');
  caixa.replaceChildren();
  if (!c || (d.taxa === null && c.p === null)) { caixa.hidden = true; return; }
  const linha = (n, v, cl = '') => cria('p', { className: cl }, cria('span', { textContent: n }), cria('b', { textContent: v }));
  if (d.taxa !== null) caixa.append(linha(t.taxa, mt(d.taxa)));
  caixa.append(linha(t.mensal ? '1.ª mensalidade' : t.preco, c.p === null ? 'a confirmar' : mt(c.p)));
  const total = primeiroPagamento(d, c);
  if (total !== null) caixa.append(linha('Para começar', mt(total), 'total'));
  caixa.hidden = false;
}

function mostra(oficial) {
  const t = TIPOS[d.tipo];
  document.documentElement.style.setProperty('--cor', CORES[d.cor]);
  document.title = `${t.titulo} ${d.ano}: ${d.nome}`;
  $('aviso').hidden = oficial || PREVIA;
  $('ano').textContent = `${t.titulo} ${d.ano}`;
  $('nome').textContent = d.nome;
  $('zona').textContent = d.zona;
  $('prazo').textContent = d.prazo; $('prazo').hidden = !d.prazo;
  $('nota').textContent = d.nota; $('nota').hidden = !d.nota;
  $('pergunta').textContent = t.escolhaPergunta;
  $('l-aluno').textContent = t.pessoa;
  $('l-nasc').textContent = t.nascimento;
  $('b-enc').hidden = !t.responsavel;
  $('b-transp').hidden = !d.transporte;
  $('b-docs').hidden = !d.docs.length;

  /* Nomes compridos (averbamentos, cursos) pedem caixas largas, para nenhuma palavra se partir. */
  $('classes').classList.toggle('largas', d.classes.some((c) => c.n.length > 16));
  $('classes').replaceChildren(...d.classes.map((c) => cria('label', {},
    cria('input', { type: 'radio', name: 'classe', value: c.n }),
    cria('span', { className: 'cl', textContent: c.n }),
    cria('span', { className: 'pr', textContent: c.p === null ? 'preço a confirmar' : mt(c.p) + (t.mensal ? '/mês' : '') }))));
  $('situacao').replaceChildren(...t.situacao.map((s, i) => cria('label', { className: 'marca' },
    cria('input', { type: 'radio', name: 'situacao', value: s, checked: i === 0 }), cria('span', { textContent: s }))));
  $('docs').replaceChildren(...d.docs.map((x, i) => cria('label', { className: 'marca' },
    cria('input', { type: 'checkbox', name: 'doc', value: String(i) }), cria('span', { textContent: x }))));

  if (d.zona) { $('mapa').href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${d.nome} ${d.zona}`)}`; $('mapa').hidden = false; }
  $('ligar').href = `tel:+${d.zap}`; $('ligar').textContent = `Ligar: ${mostraTelefone(d.zap)}`; $('ligar').hidden = PREVIA;
  $('ficha').hidden = false; $('vazio').hidden = true;
  conta();
}

function falha(id, mostrar, alvo) {
  $(`e-${id}`).hidden = !mostrar;
  if (alvo) alvo.setAttribute('aria-invalid', String(mostrar));
  return mostrar ? alvo : null;
}

$('ficha').addEventListener('change', (e) => { if (e.target.name === 'classe') { $('e-classe').hidden = true; conta(); } });
$('ficha').addEventListener('submit', (e) => {
  e.preventDefault();
  const c = escolhida();
  const contacto = $('contacto').value.trim();
  const erros = [
    falha('classe', !c, document.querySelector('input[name=classe]')),
    falha('aluno', $('aluno').value.trim().length < 3, $('aluno')),
    falha('contacto', contacto !== '' && !telefone(contacto), $('contacto')),
  ].filter(Boolean);
  if (erros.length) { erros[0].focus(); return; }
  const texto = mensagem(d, {
    classe: c.n, aluno: $('aluno').value.trim(), nascimento: $('nascimento').value,
    situacao: document.querySelector('input[name=situacao]:checked').value,
    encarregado: $('encarregado').value.trim(), contacto, transporte: $('transporte').checked,
    docs: [...document.querySelectorAll('input[name=doc]:checked')].map((x) => Number(x.value)),
  });
  if (PREVIA) {
    $('recebe').textContent = texto; $('previa').hidden = false;
    $('previa').scrollIntoView({ block: 'nearest' });
    return;
  }
  const url = linkZap(d.zap, texto);
  const janela = window.open(url, '_blank');
  if (janela) janela.opener = null; else location.href = url;
});

async function arranca() {
  const r = await dados();
  d = r.d;
  if (d && d.nome && d.zap && d.classes.length) mostra(r.oficial);
  else { $('ficha').hidden = true; $('vazio').hidden = false; }
}
addEventListener('hashchange', arranca);
arranca();
