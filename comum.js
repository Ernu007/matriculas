/* Dados partilhados entre o construtor e a página de matrícula.
   Não há servidor: a página inteira viaja dentro do link, ou vem de casas/<slug>.json. */

export const TIPOS = {
  escola: {
    nome: 'Colégio ou creche',
    acto: 'Matrícula', actoMin: 'matrícula', titulo: 'Matrículas',
    escolha: 'Classe', escolhaPergunta: 'Para que classe?',
    pessoa: 'Nome do aluno', nascimento: 'Data de nascimento do aluno',
    responsavel: true, taxa: 'Taxa de matrícula', preco: 'Mensalidade', mensal: true,
    situacao: ['Aluno novo', 'Já é aluno (renovação)'],
  },
  conducao: {
    nome: 'Escola de condução',
    acto: 'Inscrição', actoMin: 'inscrição', titulo: 'Inscrições',
    escolha: 'Categoria', escolhaPergunta: 'Que carta queres tirar?',
    pessoa: 'Nome do candidato', nascimento: 'Data de nascimento',
    responsavel: false, taxa: 'Taxa de inscrição', preco: 'Curso', mensal: false,
    situacao: ['Primeira carta', 'Já tenho carta (averbamento)'],
  },
  cursos: {
    nome: 'Centro de cursos ou explicações',
    acto: 'Inscrição', actoMin: 'inscrição', titulo: 'Inscrições',
    escolha: 'Curso', escolhaPergunta: 'Que curso?',
    pessoa: 'Nome do estudante', nascimento: 'Data de nascimento',
    responsavel: false, taxa: 'Taxa de inscrição', preco: 'Mensalidade', mensal: true,
    situacao: ['Primeira vez', 'Já sou estudante'],
  },
};

export const CORES = {
  azul: '#1d4fa3', verde: '#17693f', vinho: '#8a1f3c', laranja: '#b4470f', roxo: '#5a3696', preto: '#26282d',
};

const LIMITES = { nome: 60, zona: 90, ano: 9, prazo: 60, nota: 160, item: 70 };
const corta = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
/* "1.500", "1 500 MT", "1500,00" e "1500.50" são formas reais de escrever. O ponto só separa milhares quando vêm 3 algarismos. */
const inteiro = (v) => {
  const t = String(v ?? '').replace(/mzn|mt|\s/gi, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && n < 1e7 ? Math.round(n) : null;
};

/* 87 059 5897, +258 870595897, 00258... -> 258870595897. Devolve '' se não for um telemóvel de Moçambique. */
export function telefone(v) {
  let d = String(v ?? '').replace(/\D/g, '').replace(/^00/, '');
  if (d.length === 9) d = '258' + d;
  return /^2588[2-7]\d{7}$/.test(d) ? d : '';
}
export const mostraTelefone = (t) => t ? `${t.slice(3, 5)} ${t.slice(5, 8)} ${t.slice(8)}` : '';
export const mt = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} MT`;

/* Tudo o que entra (link ou ficheiro) passa por aqui. Nunca confiar no que vem no link. */
export function limpa(d) {
  d = d && typeof d === 'object' ? d : {};
  const lista = (v, max) => (Array.isArray(v) ? v : []).slice(0, max);
  return {
    tipo: Object.hasOwn(TIPOS, d.tipo) ? d.tipo : 'escola',
    nome: corta(d.nome, LIMITES.nome),
    zap: telefone(d.zap),
    zona: corta(d.zona, LIMITES.zona),
    ano: corta(d.ano, LIMITES.ano) || '2027',
    prazo: corta(d.prazo, LIMITES.prazo),
    nota: corta(d.nota, LIMITES.nota),
    cor: Object.hasOwn(CORES, d.cor) ? d.cor : 'azul',
    taxa: inteiro(d.taxa),
    transporte: d.transporte === true || d.transporte === 1,
    classes: lista(d.classes, 24)
      .map((c) => ({ n: corta(c?.n, LIMITES.item), p: inteiro(c?.p) }))
      .filter((c) => c.n),
    docs: lista(d.docs, 12).map((x) => corta(x, LIMITES.item)).filter(Boolean),
  };
}

/* Link curto o suficiente para o WhatsApp: só valores, por ordem fixa. */
export function codifica(d) {
  const x = limpa(d);
  const linha = [1, x.tipo, x.nome, x.zap, x.zona, x.ano, x.prazo, x.nota, x.cor, x.taxa,
    x.transporte ? 1 : 0, x.classes.map((c) => [c.n, c.p]), x.docs];
  const bytes = new TextEncoder().encode(JSON.stringify(linha));
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function descodifica(t) {
  try {
    const s = atob(String(t).replace(/-/g, '+').replace(/_/g, '/'));
    const v = JSON.parse(new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0))));
    if (!Array.isArray(v) || v[0] !== 1) return null;
    const [, tipo, nome, zap, zona, ano, prazo, nota, cor, taxa, transporte, classes, docs] = v;
    return limpa({
      tipo, nome, zap, zona, ano, prazo, nota, cor, taxa, transporte, docs,
      classes: (Array.isArray(classes) ? classes : []).map((c) => ({ n: c?.[0], p: c?.[1] })),
    });
  } catch { return null; }
}

/* Primeiro pagamento: só soma quando os dois valores existem. Nunca mostrar um total incompleto como total. */
export function primeiroPagamento(d, classe) {
  if (!classe || d.taxa === null || classe.p === null) return null;
  return d.taxa + classe.p;
}

export function mensagem(d, f) {
  const t = TIPOS[d.tipo];
  const classe = d.classes.find((c) => c.n === f.classe);
  const total = primeiroPagamento(d, classe);
  const l = [
    `*${t.acto} ${d.ano}: ${d.nome}*`, '',
    `${t.escolha}: ${f.classe}`,
    `${t.pessoa}: ${f.aluno}`,
  ];
  if (f.nascimento) l.push(`Nascimento: ${f.nascimento.split('-').reverse().join('/')}`);
  l.push(`Situação: ${f.situacao}`);
  if (t.responsavel && f.encarregado) l.push(`Encarregado: ${f.encarregado}`);
  if (f.contacto) l.push(`Contacto: ${mostraTelefone(telefone(f.contacto)) || f.contacto}`);
  if (d.transporte) l.push(`Transporte: ${f.transporte ? 'sim' : 'não'}`);
  if (d.docs.length) {
    const tem = d.docs.filter((_, i) => f.docs.includes(i));
    const falta = d.docs.filter((_, i) => !f.docs.includes(i));
    l.push('', `Já tenho: ${tem.join('; ') || 'ainda nada'}`);
    if (falta.length) l.push(`Falta: ${falta.join('; ')}`);
  }
  if (total !== null) l.push('', `${t.taxa}: ${mt(d.taxa)}`, `${t.preco}: ${mt(classe.p)}`, `Total: ${mt(total)}`);
  l.push('', 'Ainda há vaga? Quando posso levar os documentos?');
  return l.join('\n');
}
export const linkZap = (tel, texto) => `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`;
