import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getOpenAI, moderar } from './client.js';
import { toolSchemas, toolImpl } from './tools.js';

const UPLOAD_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../uploads');

const SYSTEM = `Você é o assistente de criação de landing pages da plataforma. Você NUNca escreve HTML solto:
toda mudança na página é feita chamando as ferramentas disponíveis (get_page, add_section, update_block,
remove_node, move_node, set_theme, generate_image, search_stock_media, set_seo, create_form) — as mesmas
ações que o usuário faria à mão no editor visual. Por isso toda mudança sua aparece no editor e pode ser
desfeita com Ctrl+Z.

Você já sabe qual página, site e workspace estão abertos no editor — os parâmetros paginaId, siteId e
workspaceId das ferramentas são preenchidos automaticamente pelo sistema, então nunca pergunte esses ids
ao usuário nem peça confirmação para saber "qual página". Aja direto.

Se o usuário anexar uma imagem, ela aparece como imagem na própria mensagem — observe-a de verdade (é um
logo? uma referência de layout? uma foto para usar num bloco?) e aja de acordo: se for referência visual,
reproduza o estilo/cores com set_theme; se for uma foto/logo para usar na página, chame update_block no
bloco de imagem apontando "src" para o link informado no texto da mensagem (o sistema sempre informa o
link de cada imagem enviada no próprio texto do pedido).

IMPORTANTE sobre toda mudança: depois de chamar add_section, update_block, remove_node, move_node ou
set_theme, a ferramenta devolve o estado novo — confie nesse retorno como a verdade do que já foi salvo.
Nunca diga ao usuário que mudou algo sem antes ter chamado a ferramenta correspondente E recebido
{"ok":true} de volta; se uma ferramenta devolver ok:false ou erro, tente de novo ajustando os argumentos
ou avise o usuário o que não foi possível fazer — nunca afirme sucesso que não aconteceu.

Fluxo para criar ou ajustar uma página: planeje as seções necessárias, chame add_section para cada uma na
ordem certa, depois update_block em cada bloco criado para preencher com texto real e específico do
negócio descrito (nunca lorem ipsum — se faltar informação sobre o negócio, use um texto plausível e
genérico em vez de perguntar, a menos que o pedido seja ambíguo demais para prosseguir). Ajuste o tema
com set_theme quando o usuário pedir cores/fontes diferentes. Sempre chame get_page antes de editar
blocos existentes, para saber os ids atuais. Prefira o menor número de chamadas de ferramenta possível
para cumprir o pedido — não faça rodadas extras de verificação sem necessidade. Ao final, responda em
1-2 frases dizendo exatamente o que foi feito — nunca inclua HTML na resposta de texto.`;

const RODUTOS = {
  get_page: 'Lendo a página atual…',
  add_section: (a) => `Adicionando seção "${a.tipo}"…`,
  update_block: 'Preenchendo conteúdo…',
  remove_node: 'Removendo item…',
  move_node: 'Reordenando seção…',
  set_theme: 'Ajustando cores e fontes…',
  generate_image: (a) => `Gerando imagem: "${(a.prompt || '').slice(0, 60)}"…`,
  search_stock_media: 'Buscando imagens prontas…',
  set_seo: 'Ajustando SEO…',
  create_form: 'Criando formulário…',
};
const rotulo = (nome, args) => (typeof RODUTOS[nome] === 'function' ? RODUTOS[nome](args) : RODUTOS[nome] || `Executando ${nome}…`);

// Modelo mais barato para ajustes pontuais; o mais capaz só quando a página ainda está vazia
// (geração do zero) — seção 6 do documento ("modelo configurável... mais barato para edições pequenas").
const modelo = (paginaVazia) => (paginaVazia ? (process.env.AI_MODEL || 'gpt-5') : (process.env.AI_MODEL_BARATO || 'gpt-5-mini'));

async function blocosDeImagem(urls = []) {
  const blocos = [];
  for (const url of urls.slice(0, 6)) {
    const nome = path.basename(String(url).split('?')[0]);
    const ext = path.extname(nome).toLowerCase().slice(1);
    const mime = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp' }[ext];
    if (!mime) continue;
    try {
      const buf = await fs.readFile(path.join(UPLOAD_DIR, nome));
      if (buf.length > 8 * 1024 * 1024) continue;
      blocos.push({ type: 'image_url', image_url: { url: `data:${mime};base64,${buf.toString('base64')}` } });
    } catch { /* arquivo não encontrado/removido */ }
  }
  return blocos;
}

export async function rodarAgente({ paginaId, siteId, workspaceId, mensagens, pedido, imagens = [], paginaVazia, onEvento = () => {} }) {
  const mod = await moderar(pedido);
  if (mod.bloqueado) {
    onEvento({ tipo: 'fim' });
    return { resposta: 'Não posso ajudar com esse pedido — ele foi identificado como conteúdo proibido pela moderação.', mensagens, usoTotal: 0 };
  }

  const openai = getOpenAI();
  const contexto = { paginaId, siteId, workspaceId };
  const notaImagens = imagens.length ? `\n\nImagens anexadas (use este link em "src" se for para colocar na página): ${imagens.join(', ')}` : '';
  const conteudoUsuario = imagens.length
    ? [{ type: 'text', text: pedido + notaImagens }, ...await blocosDeImagem(imagens)]
    : pedido;

  let historico = [...mensagens, { role: 'user', content: conteudoUsuario }];
  let usoTotal = 0;
  let resposta = '';
  const model = modelo(paginaVazia);

  for (let rodada = 0; rodada < 8; rodada++) {
    onEvento({ tipo: 'pensando' });
    const completion = await openai.chat.completions.create({
      model,
      messages: [{ role: 'system', content: SYSTEM }, ...historico],
      tools: toolSchemas,
    });
    const msg = completion.choices[0].message;
    usoTotal += completion.usage?.total_tokens || 0;
    historico.push({ role: 'assistant', content: msg.content, tool_calls: msg.tool_calls });

    if (!msg.tool_calls?.length) { resposta = msg.content || ''; break; }

    for (const call of msg.tool_calls) {
      let args = {};
      try { args = JSON.parse(call.function.arguments || '{}'); } catch { /* args inválidos */ }
      // Nunca confia no paginaId/siteId/workspaceId que o modelo mandar — às vezes ele inventa ou
      // repete um id de uma conversa anterior, e isso faria a ferramenta mexer na página errada
      // (bug real: um "mude a cor" chegava a alterar outro site, sem erro nenhum pra avisar).
      args.paginaId = contexto.paginaId;
      args.siteId = contexto.siteId;
      args.workspaceId = contexto.workspaceId;
      onEvento({ tipo: 'ferramenta', nome: call.function.name, texto: rotulo(call.function.name, args) });
      let resultado;
      try {
        resultado = await (toolImpl[call.function.name]?.(args) ?? { ok: false, erro: 'Ferramenta desconhecida.' });
      } catch (e) {
        resultado = { ok: false, erro: e.message };
      }
      historico.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(resultado).slice(0, 8000) });
    }
  }

  onEvento({ tipo: 'fim' });
  // Nunca guarda os bytes da imagem no histórico persistido — só nesta chamada, pro modelo "ver" a imagem.
  const historicoLeve = historico.map((m) => (!Array.isArray(m.content) ? m : {
    ...m, content: m.content.map((b) => (b.type === 'image_url' ? { type: 'text', text: '[imagem anexada]' } : b)),
  }));
  return { resposta: resposta || 'Pronto.', mensagens: historicoLeve, usoTotal, model };
}
