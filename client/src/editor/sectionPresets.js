// Espelha server/renderer/sectionPresets.js — usado para preencher uma seção nova no editor.
export const sectionPresets = {
  hero: {
    rotulo: 'Hero', categoria: 'Seções',
    estilo: { fundo: { tipo: 'cor', valor: '#16213a' }, texto: '#fff', alinhamento: 'center', padding: { desktop: 120, mobile: 56 } },
    colunas: [{ blocos: [
      { tipo: 'titulo', nivel: 1, texto: 'Título principal' },
      { tipo: 'paragrafo', texto: 'Uma frase curta explicando o que você oferece.' },
      { tipo: 'botao', texto: 'Fale conosco', link: '#contato' },
    ] }],
  },
  recursos: {
    rotulo: 'Recursos (3 colunas)', categoria: 'Seções',
    estilo: { padding: { desktop: 80, mobile: 48 }, colunasGrade: 3 },
    colunas: [1, 2, 3].map((n) => ({ blocos: [{ tipo: 'icone_texto', icone: '✦', titulo: `Recurso ${n}`, texto: 'Descreva este item em uma ou duas frases.' }] })),
  },
  imagem_texto: {
    rotulo: 'Imagem + texto', categoria: 'Seções',
    estilo: { padding: { desktop: 80, mobile: 48 }, colunasGrade: 2 },
    colunas: [
      { blocos: [{ tipo: 'imagem', src: 'https://placehold.co/600x400' }] },
      { blocos: [{ tipo: 'titulo', nivel: 2, texto: 'Sobre nós' }, { tipo: 'paragrafo', texto: 'Conte sua história aqui.' }] },
    ],
  },
  cta: {
    rotulo: 'Chamada para ação', categoria: 'Seções',
    estilo: { fundo: { tipo: 'cor', valor: 'var(--cor-primaria)' }, texto: '#fff', padding: { desktop: 64, mobile: 40 } },
    colunas: [{ blocos: [{ tipo: 'titulo', nivel: 2, texto: 'Pronto para começar?' }, { tipo: 'botao', texto: 'Entrar em contato', link: '#contato' }] }],
  },
  precos: {
    rotulo: 'Tabela de preços', categoria: 'Seções',
    estilo: { padding: { desktop: 80, mobile: 48 } },
    colunas: [{ blocos: [{ tipo: 'tabela_precos', planos: [
      { nome: 'Básico', preco: 'R$ 49', itens: ['Item incluído'], botao: 'Assinar' },
      { nome: 'Profissional', preco: 'R$ 99', destaque: true, itens: ['Item incluído'], botao: 'Assinar' },
      { nome: 'Empresa', preco: 'R$ 199', itens: ['Item incluído'], botao: 'Assinar' },
    ] }] }],
  },
  depoimentos: {
    rotulo: 'Depoimentos', categoria: 'Seções',
    estilo: { fundo: { tipo: 'cor', valor: '#f4f6fb' }, padding: { desktop: 80, mobile: 48 } },
    colunas: [{ blocos: [{ tipo: 'depoimentos', itens: [
      { nome: 'Cliente A', texto: 'O que o cliente disse sobre o trabalho.' },
      { nome: 'Cliente B', texto: 'Outro depoimento de exemplo.' },
    ] }] }],
  },
  faq: {
    rotulo: 'Perguntas frequentes', categoria: 'Seções',
    estilo: { padding: { desktop: 80, mobile: 48 }, largura: 760 },
    colunas: [{ blocos: [
      { tipo: 'titulo', nivel: 2, texto: 'Perguntas frequentes' },
      { tipo: 'faq', itens: [1, 2, 3].map((n) => ({ pergunta: `Pergunta ${n}?`, resposta: 'Resposta objetiva.' })) },
    ] }],
  },
  galeria: { rotulo: 'Galeria', categoria: 'Seções', estilo: { padding: { desktop: 80, mobile: 48 } }, colunas: [{ blocos: [{ tipo: 'galeria' }] }] },
  formulario_contato: {
    rotulo: 'Formulário de contato', categoria: 'Seções',
    estilo: { padding: { desktop: 64, mobile: 40 }, largura: 560 },
    colunas: [{ blocos: [{ tipo: 'formulario', campos: [
      { nome: 'nome', tipo: 'text', rotulo: 'Seu nome', obrigatorio: true },
      { nome: 'email', tipo: 'email', rotulo: 'Seu e-mail', obrigatorio: true },
      { nome: 'mensagem', tipo: 'textarea', rotulo: 'Sua mensagem' },
    ] }] }],
  },
  rodape: {
    rotulo: 'Rodapé', categoria: 'Seções',
    estilo: { fundo: { tipo: 'cor', valor: '#0f1626' }, texto: '#aab3c5', alinhamento: 'center', padding: { desktop: 40, mobile: 32 } },
    colunas: [{ blocos: [{ tipo: 'paragrafo', texto: '© 2026 Sua empresa. Todos os direitos reservados.' }] }],
  },
  vazia: { rotulo: 'Seção vazia', categoria: 'Seções', estilo: { padding: { desktop: 80, mobile: 48 } }, colunas: [{ blocos: [] }] },
};

const uid = (p) => `${p}_${Math.random().toString(36).slice(2, 9)}`;

export function novaSecao(tipo) {
  const preset = sectionPresets[tipo] || sectionPresets.vazia;
  const clone = structuredClone({ estilo: preset.estilo, colunas: preset.colunas });
  clone.colunas.forEach((c) => c.blocos.forEach((b) => { b.id = uid('b'); }));
  return { id: uid('sec'), tipo, ...clone };
}

export const BLOCOS_BASICOS = [
  { tipo: 'titulo', rotulo: 'Título', categoria: 'Básicos', padrao: { nivel: 2, texto: 'Escreva um título' } },
  { tipo: 'paragrafo', rotulo: 'Parágrafo', categoria: 'Básicos', padrao: { texto: 'Escreva seu texto aqui.' } },
  { tipo: 'botao', rotulo: 'Botão', categoria: 'Básicos', padrao: { texto: 'Clique aqui', link: '#' } },
  { tipo: 'lista', rotulo: 'Lista', categoria: 'Básicos', padrao: { itens: ['Primeiro item', 'Segundo item'] } },
  { tipo: 'citacao', rotulo: 'Citação', categoria: 'Básicos', padrao: { texto: 'Uma frase de destaque.' } },
  { tipo: 'espacador', rotulo: 'Espaçador', categoria: 'Básicos', padrao: { altura: 64 } },
  { tipo: 'divisor', rotulo: 'Divisor', categoria: 'Básicos', padrao: {} },
  { tipo: 'tabela', rotulo: 'Tabela', categoria: 'Básicos', padrao: { colunas: ['Coluna 1', 'Coluna 2'], linhas: [['Valor', 'Valor']] } },
  { tipo: 'imagem', rotulo: 'Imagem', categoria: 'Mídia', padrao: { src: 'https://placehold.co/800x500', alt: '' } },
  { tipo: 'galeria', rotulo: 'Galeria', categoria: 'Mídia', padrao: {} },
  { tipo: 'video', rotulo: 'Vídeo por link', categoria: 'Mídia', padrao: { url: '' } },
  { tipo: 'mapa', rotulo: 'Mapa', categoria: 'Mídia', padrao: { endereco: '' } },
  { tipo: 'audio', rotulo: 'Áudio', categoria: 'Mídia', padrao: { src: '' } },
  { tipo: 'formulario', rotulo: 'Formulário', categoria: 'Conversão', padrao: { campos: [{ nome: 'nome', tipo: 'text', rotulo: 'Seu nome' }] } },
  { tipo: 'botao_whatsapp', rotulo: 'Botão de WhatsApp', categoria: 'Conversão', padrao: { numero: '', texto: 'Falar no WhatsApp' } },
  { tipo: 'contagem_regressiva', rotulo: 'Contagem regressiva', categoria: 'Conversão', padrao: { ate: '' } },
  { tipo: 'depoimentos', rotulo: 'Depoimentos', categoria: 'Prova social', padrao: { itens: [{ nome: 'Cliente', texto: 'Depoimento.' }] } },
  { tipo: 'numeros', rotulo: 'Números animados', categoria: 'Prova social', padrao: { itens: [{ valor: '500+', rotulo: 'Clientes' }] } },
  { tipo: 'faq', rotulo: 'FAQ', categoria: 'Estrutura', padrao: { itens: [{ pergunta: 'Pergunta?', resposta: 'Resposta.' }] } },
  { tipo: 'tabela_precos', rotulo: 'Tabela de preços', categoria: 'Estrutura', padrao: { planos: [{ nome: 'Plano', preco: 'R$ 0' }] } },
  { tipo: 'html', rotulo: 'HTML personalizado', categoria: 'Avançado', padrao: { conteudo: '<!-- seu HTML -->' } },
];

export function novoBloco(tipo) {
  const def = BLOCOS_BASICOS.find((b) => b.tipo === tipo);
  return { id: uid('b'), tipo, ...structuredClone(def?.padrao || {}) };
}

export const TIPOS_SECAO = Object.keys(sectionPresets).filter((t) => t !== 'vazia');
