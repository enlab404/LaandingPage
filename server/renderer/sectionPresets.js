// Presets usados só para preencher uma seção nova vazia (add_section). Depois de inserida,
// a seção vira uma árvore comum de colunas/blocos, editável como qualquer outra.
export const sectionPresets = {
  hero: {
    estilo: { fundo: { tipo: 'cor', valor: '#16213a' }, texto: '#fff', alinhamento: 'center', padding: { desktop: 120, mobile: 56 } },
    colunas: [{ blocos: [
      { tipo: 'titulo', nivel: 1, texto: 'Título principal' },
      { tipo: 'paragrafo', texto: 'Uma frase curta explicando o que você oferece.' },
      { tipo: 'botao', texto: 'Fale conosco', link: '#contato' },
    ] }],
  },
  recursos: {
    estilo: { padding: { desktop: 80, mobile: 48 }, colunasGrade: 3 },
    colunas: [1, 2, 3].map((n) => ({ blocos: [
      { tipo: 'icone_texto', icone: '✦', titulo: `Recurso ${n}`, texto: 'Descreva este item em uma ou duas frases.' },
    ] })),
  },
  imagem_texto: {
    estilo: { padding: { desktop: 80, mobile: 48 }, colunasGrade: 2 },
    colunas: [
      { blocos: [{ tipo: 'imagem', src: 'https://placehold.co/600x400' }] },
      { blocos: [{ tipo: 'titulo', nivel: 2, texto: 'Sobre nós' }, { tipo: 'paragrafo', texto: 'Conte sua história aqui.' }] },
    ],
  },
  cta: {
    estilo: { fundo: { tipo: 'cor', valor: 'var(--cor-primaria)' }, texto: '#fff', padding: { desktop: 64, mobile: 40 } },
    colunas: [{ blocos: [{ tipo: 'titulo', nivel: 2, texto: 'Pronto para começar?' }, { tipo: 'botao', texto: 'Entrar em contato', link: '#contato' }] }],
  },
  precos: {
    estilo: { padding: { desktop: 80, mobile: 48 } },
    colunas: [{ blocos: [{ tipo: 'tabela_precos', planos: [
      { nome: 'Básico', preco: 'R$ 49', itens: ['Item incluído'], botao: 'Assinar' },
      { nome: 'Profissional', preco: 'R$ 99', destaque: true, itens: ['Item incluído'], botao: 'Assinar' },
      { nome: 'Empresa', preco: 'R$ 199', itens: ['Item incluído'], botao: 'Assinar' },
    ] }] }],
  },
  depoimentos: {
    estilo: { fundo: { tipo: 'cor', valor: '#f4f6fb' }, padding: { desktop: 80, mobile: 48 } },
    colunas: [{ blocos: [{ tipo: 'depoimentos', itens: [
      { nome: 'Cliente A', texto: 'O que o cliente disse sobre o trabalho.' },
      { nome: 'Cliente B', texto: 'Outro depoimento de exemplo.' },
    ] }] }],
  },
  faq: {
    estilo: { padding: { desktop: 80, mobile: 48 }, largura: 760 },
    colunas: [{ blocos: [
      { tipo: 'titulo', nivel: 2, texto: 'Perguntas frequentes' },
      { tipo: 'faq', itens: [1, 2, 3].map((n) => ({ pergunta: `Pergunta ${n}?`, resposta: 'Resposta objetiva.' })) },
    ] }],
  },
  galeria: { estilo: { padding: { desktop: 80, mobile: 48 } }, colunas: [{ blocos: [{ tipo: 'galeria' }] }] },
  formulario_contato: {
    estilo: { padding: { desktop: 64, mobile: 40 }, largura: 560 },
    colunas: [{ blocos: [{ tipo: 'formulario', campos: [
      { nome: 'nome', tipo: 'text', rotulo: 'Seu nome', obrigatorio: true },
      { nome: 'email', tipo: 'email', rotulo: 'Seu e-mail', obrigatorio: true },
      { nome: 'mensagem', tipo: 'textarea', rotulo: 'Sua mensagem' },
    ] }] }],
  },
  rodape: {
    estilo: { fundo: { tipo: 'cor', valor: '#0f1626' }, texto: '#aab3c5', alinhamento: 'center', padding: { desktop: 40, mobile: 32 } },
    colunas: [{ blocos: [{ tipo: 'paragrafo', texto: '© 2026 Sua empresa. Todos os direitos reservados.' }] }],
  },
  vazia: { estilo: { padding: { desktop: 80, mobile: 48 } }, colunas: [{ blocos: [] }] },
};

export function novaSecao(tipo, id) {
  const preset = sectionPresets[tipo] || sectionPresets.vazia;
  return { id, tipo, estilo: structuredClone(preset.estilo), colunas: structuredClone(preset.colunas) };
}
