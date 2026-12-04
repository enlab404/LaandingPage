// Ferramentas que a IA chama (function calling) para alterar a página — as mesmas operações
// que o usuário faria à mão no editor. A IA nunca escreve HTML solto (seção 6 do documento).
import { pool } from '../db.js';
import { novaSecao } from '../renderer/sectionPresets.js';

async function carregarPagina(paginaId) {
  const { rows: [p] } = await pool.query('SELECT * FROM paginas WHERE id=$1', [paginaId]);
  if (!p) throw Object.assign(new Error('Página não encontrada.'), { status: 404 });
  return p;
}
async function salvarRascunho(paginaId, rascunho) {
  await pool.query('UPDATE paginas SET rascunho=$1, atualizado_em=now() WHERE id=$2', [rascunho, paginaId]);
  return rascunho;
}
const novoId = (prefixo) => `${prefixo}_${Math.random().toString(36).slice(2, 9)}`;

// Nenhum schema abaixo tem paginaId/siteId/workspaceId: o servidor sempre injeta o id da página/site
// realmente aberta no editor antes de executar (ver agente.js) e ignora qualquer id que o modelo
// mande, porque deixar o modelo "escolher" esses ids foi a causa de um bug real — ele às vezes
// repetia o id de uma conversa anterior e a mudança acabava indo parar num site/página diferente.
export const toolSchemas = [
  { type: 'function', function: {
    name: 'get_page', description: 'Lê a árvore atual da página (seções, colunas e blocos).',
    parameters: { type: 'object', properties: {} },
  } },
  { type: 'function', function: {
    name: 'add_section', description: 'Insere uma seção de um tipo conhecido numa posição da página.',
    parameters: { type: 'object', properties: {
      tipo: { type: 'string', enum: ['hero', 'recursos', 'imagem_texto', 'cta', 'precos', 'depoimentos', 'faq', 'galeria', 'formulario_contato', 'rodape', 'vazia'] },
      posicao: { type: 'integer', description: 'Índice onde inserir (0 = topo); se omitido, insere no final.' },
    }, required: ['tipo'] },
  } },
  { type: 'function', function: {
    name: 'update_block',
    description: 'Altera o conteúdo de um bloco existente pelo id, ou da própria seção quando blocoId é omitido. '
      + 'Para mudar a aparência da seção, use alteracoes.estilo com ESTAS chaves (nenhuma outra é lida de volta): '
      + 'fundo (string de cor hex, ex. "#eef6ff"), texto (cor do texto), alinhamento ("left"|"center"|"right"), '
      + 'padding (número em px, ou {desktop,mobile}), colunasGrade (número), largura (número em px). '
      + 'Para animação de entrada da seção use alteracoes.animacao: {entrada, duracao, atraso}.',
    parameters: { type: 'object', properties: {
      secaoId: { type: 'string' }, blocoId: { type: 'string' },
      alteracoes: { type: 'object', description: 'Campos a mesclar no bloco (ex.: {"texto":"Novo título"}) ou na seção (ex.: {"estilo":{"fundo":"#eef6ff"}}).' },
    }, required: ['secaoId', 'alteracoes'] },
  } },
  { type: 'function', function: {
    name: 'remove_node', description: 'Remove uma seção inteira (blocoId omitido) ou um bloco específico dentro dela.',
    parameters: { type: 'object', properties: { secaoId: { type: 'string' }, blocoId: { type: 'string' } }, required: ['secaoId'] },
  } },
  { type: 'function', function: {
    name: 'move_node', description: 'Reordena uma seção para uma nova posição na página.',
    parameters: { type: 'object', properties: { secaoId: { type: 'string' }, novaPosicao: { type: 'integer' } }, required: ['secaoId', 'novaPosicao'] },
  } },
  { type: 'function', function: {
    name: 'set_theme',
    description: 'Altera cores, fontes e tokens globais do tema do site. Use EXATAMENTE estes nomes de campo — '
      + 'qualquer outro nome é ignorado e a mudança não aparece em lugar nenhum.',
    parameters: { type: 'object', properties: {
      tokens: { type: 'object', properties: {
        cores: { type: 'object', description: 'Cores em hexadecimal, ex.: "#4f46e5".', properties: {
          primaria: { type: 'string' }, secundaria: { type: 'string' }, fundo: { type: 'string' }, texto: { type: 'string' }, destaque: { type: 'string' },
        } },
        fontes: { type: 'object', description: 'Nome de uma fonte do Google Fonts.', properties: {
          titulo: { type: 'string' }, corpo: { type: 'string' },
        } },
        raio: { type: 'integer', description: 'Raio dos cantos em px.' },
        estiloBotao: { type: 'string', enum: ['solido', 'contorno', 'texto'] },
      } },
    }, required: ['tokens'] },
  } },
  { type: 'function', function: {
    name: 'generate_image', description: 'Gera uma imagem com IA a partir de uma descrição e salva na biblioteca de mídia.',
    parameters: { type: 'object', properties: { prompt: { type: 'string' }, proporcao: { type: 'string', enum: ['quadrada', 'paisagem', 'retrato'] } }, required: ['prompt'] },
  } },
  { type: 'function', function: {
    name: 'search_stock_media', description: 'Busca fotos em banco de imagens gratuito para usar como placeholder.',
    parameters: { type: 'object', properties: { termo: { type: 'string' } }, required: ['termo'] },
  } },
  { type: 'function', function: {
    name: 'set_seo', description: 'Grava título, descrição e dados estruturados de SEO da página.',
    parameters: { type: 'object', properties: { seo: { type: 'object' } }, required: ['seo'] },
  } },
  { type: 'function', function: {
    name: 'create_form', description: 'Cria um formulário com campos para uma página, para usar num bloco do tipo formulario.',
    parameters: { type: 'object', properties: {
      campos: { type: 'array', items: { type: 'object', properties: { nome: { type: 'string' }, tipo: { type: 'string' }, rotulo: { type: 'string' }, obrigatorio: { type: 'boolean' } } } },
    }, required: ['campos'] },
  } },
];

// O campo "estilo" de uma seção tem um contrato fixo lido pelo editor e pelo renderizador — ao
// contrário do conteúdo de um bloco (livre por tipo), aqui normalizamos o que a IA manda pra nunca
// mais acontecer de ela inventar um campo (ex.: "backgroundColor") que ninguém lê de volta.
function normalizarEstilo(estiloNovo, estiloAtual = {}) {
  const out = { ...estiloAtual };
  const fundoBruto = estiloNovo.fundo ?? estiloNovo.backgroundColor ?? estiloNovo.background;
  if (fundoBruto != null) {
    out.fundo = typeof fundoBruto === 'string' ? { tipo: 'cor', valor: fundoBruto } : fundoBruto;
  }
  if (estiloNovo.texto) out.texto = estiloNovo.texto;
  if (estiloNovo.alinhamento) out.alinhamento = estiloNovo.alinhamento;
  if (estiloNovo.colunasGrade) out.colunasGrade = Number(estiloNovo.colunasGrade) || out.colunasGrade;
  if (typeof estiloNovo.largura === 'number') out.largura = estiloNovo.largura;
  if (estiloNovo.padding != null) {
    out.padding = typeof estiloNovo.padding === 'number'
      ? { ...out.padding, desktop: estiloNovo.padding }
      : { ...out.padding, ...estiloNovo.padding };
  }
  return out;
}

function acharBloco(rascunho, secaoId, blocoId) {
  const secao = rascunho.secoes.find((s) => s.id === secaoId);
  if (!secao) return {};
  if (!blocoId) return { secao };
  for (const coluna of secao.colunas || []) {
    const bloco = coluna.blocos.find((b) => b.id === blocoId);
    if (bloco) return { secao, coluna, bloco };
  }
  return { secao };
}

export const toolImpl = {
  async get_page({ paginaId }) {
    const p = await carregarPagina(paginaId);
    return p.rascunho;
  },

  async add_section({ paginaId, tipo, posicao }) {
    const p = await carregarPagina(paginaId);
    const rascunho = structuredClone(p.rascunho || { secoes: [] });
    rascunho.secoes ||= [];
    const secao = novaSecao(tipo, novoId('sec'));
    if (posicao == null || posicao >= rascunho.secoes.length) rascunho.secoes.push(secao);
    else rascunho.secoes.splice(Math.max(0, posicao), 0, secao);
    await salvarRascunho(paginaId, rascunho);
    return { ok: true, secaoId: secao.id, rascunho };
  },

  async update_block({ paginaId, secaoId, blocoId, alteracoes }) {
    const p = await carregarPagina(paginaId);
    const rascunho = structuredClone(p.rascunho);
    const { secao, bloco } = acharBloco(rascunho, secaoId, blocoId);
    if (!secao) return { ok: false, erro: 'Seção não encontrada.' };
    const alvo = bloco || secao;
    const { estilo, animacao, ...resto } = alteracoes || {};
    Object.assign(alvo, resto);
    if (estilo) alvo.estilo = normalizarEstilo(estilo, alvo.estilo);
    if (animacao && !bloco) secao.animacao = { ...secao.animacao, ...animacao };
    await salvarRascunho(paginaId, rascunho);
    return { ok: true, rascunho };
  },

  async remove_node({ paginaId, secaoId, blocoId }) {
    const p = await carregarPagina(paginaId);
    const rascunho = structuredClone(p.rascunho);
    if (!blocoId) {
      rascunho.secoes = rascunho.secoes.filter((s) => s.id !== secaoId);
    } else {
      const secao = rascunho.secoes.find((s) => s.id === secaoId);
      if (secao) for (const coluna of secao.colunas || []) coluna.blocos = coluna.blocos.filter((b) => b.id !== blocoId);
    }
    await salvarRascunho(paginaId, rascunho);
    return { ok: true, rascunho };
  },

  async move_node({ paginaId, secaoId, novaPosicao }) {
    const p = await carregarPagina(paginaId);
    const rascunho = structuredClone(p.rascunho);
    const idx = rascunho.secoes.findIndex((s) => s.id === secaoId);
    if (idx === -1) return { ok: false, erro: 'Seção não encontrada.' };
    const [secao] = rascunho.secoes.splice(idx, 1);
    rascunho.secoes.splice(Math.max(0, Math.min(novaPosicao, rascunho.secoes.length)), 0, secao);
    await salvarRascunho(paginaId, rascunho);
    return { ok: true, rascunho };
  },

  async set_theme({ siteId, tokens = {} }) {
    const { rows: [site] } = await pool.query('SELECT tema_id FROM sites WHERE id=$1', [siteId]);
    const { rows: [tema] } = await pool.query('SELECT * FROM temas WHERE id=$1', [site.tema_id]);
    // Só aceita o formato que o editor e o renderizador realmente leem (cores/fontes/raio/estiloBotao);
    // qualquer outro campo que o modelo invente é descartado em vez de virar lixo acumulado no tema.
    const novosTokens = {
      ...tema.tokens,
      cores: { ...tema.tokens.cores, ...tokens.cores },
      fontes: { ...tema.tokens.fontes, ...tokens.fontes },
      ...(tokens.raio != null ? { raio: tokens.raio } : {}),
      ...(tokens.estiloBotao ? { estiloBotao: tokens.estiloBotao } : {}),
    };
    await pool.query('UPDATE temas SET tokens=$1 WHERE id=$2', [novosTokens, tema.id]);
    return { ok: true, tokens: novosTokens };
  },

  async generate_image({ workspaceId, prompt, proporcao }) {
    const { gerarImagem } = await import('./imagens.js');
    const midia = await gerarImagem({ workspaceId, prompt, proporcao });
    return midia;
  },

  async search_stock_media({ termo }) {
    // Sem chave de Unsplash/Pexels configurada: devolve placeholders identificados pelo termo buscado.
    if (process.env.UNSPLASH_ACCESS_KEY) {
      const r = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(termo)}&per_page=6`, {
        headers: { Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}` },
      });
      const data = await r.json();
      return { resultados: (data.results || []).map((f) => ({ src: f.urls.regular, alt: f.alt_description || termo })) };
    }
    return {
      resultados: Array.from({ length: 4 }, (_, i) => ({ src: `https://placehold.co/800x600?text=${encodeURIComponent(termo)}+${i + 1}`, alt: termo })),
      aviso: 'Nenhum provedor de banco de imagens configurado (UNSPLASH_ACCESS_KEY); usando placeholders.',
    };
  },

  async set_seo({ paginaId, seo }) {
    const p = await carregarPagina(paginaId);
    const novoSeo = { ...p.seo, ...seo };
    await pool.query('UPDATE paginas SET seo=$1 WHERE id=$2', [novoSeo, paginaId]);
    return { ok: true, seo: novoSeo };
  },

  async create_form({ paginaId, campos }) {
    const { rows: [form] } = await pool.query(
      'INSERT INTO formularios (pagina_id, campos) VALUES ($1,$2) RETURNING id', [paginaId, JSON.stringify(campos)]);
    return { ok: true, formularioId: form.id };
  },
};
