import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth, requireSiteAccess } from '../auth.js';
import { rodarAgente } from '../ia/agente.js';

const r = Router({ mergeParams: true });
const wrap = (fn) => (req, res, next) => fn(req, res).catch((e) => {
  if (e?.status && !e.expose) { e.expose = true; e.message = `Falha no assistente: ${e.message}`; }
  next(e);
});
r.use(requireAuth, requireSiteAccess);

const CREDITOS = { geracao_pagina: 10, edicao: 1, imagem: 5 };

async function creditarUso(workspaceId, tipo, tokens, modelo) {
  await pool.query('INSERT INTO ia_uso (workspace_id, tipo, modelo, tokens, creditos) VALUES ($1,$2,$3,$4,$5)',
    [workspaceId, tipo, modelo, tokens, CREDITOS[tipo] || 1]);
}

async function workspaceDoSite(siteId) {
  const { rows: [s] } = await pool.query('SELECT workspace_id FROM sites WHERE id=$1', [siteId]);
  return s.workspace_id;
}

async function temaDoSite(siteId) {
  const { rows: [site] } = await pool.query('SELECT tema_id FROM sites WHERE id=$1', [siteId]);
  const { rows: [tema] } = await pool.query('SELECT * FROM temas WHERE id=$1', [site.tema_id]);
  return tema;
}

r.get('/:paginaId/conversa', wrap(async (req, res) => {
  const { rows: [c] } = await pool.query('SELECT mensagens FROM ia_conversas WHERE pagina_id=$1', [req.params.paginaId]);
  res.json(c?.mensagens || []);
}));

r.delete('/:paginaId/conversa', wrap(async (req, res) => {
  await pool.query('DELETE FROM ia_conversas WHERE pagina_id=$1', [req.params.paginaId]);
  res.status(204).end();
}));

// Server-Sent Events: cada passo do agente (qual ferramenta está chamando) chega assim que acontece,
// em vez do cliente esperar em silêncio pela resposta final.
r.post('/:paginaId/conversa', wrap(async (req, res) => {
  const { mensagem = '', imagens = [] } = req.body || {};
  if (!mensagem.trim() && !imagens.length) return res.status(400).json({ error: 'Escreva o que você quer mudar ou anexe uma imagem.' });
  const { paginaId, siteId } = req.params;
  const workspaceId = await workspaceDoSite(siteId);

  const { rows: [existente] } = await pool.query('SELECT mensagens FROM ia_conversas WHERE pagina_id=$1', [paginaId]);
  const mensagensAnteriores = (existente?.mensagens || []).slice(-30);
  const { rows: [pag] } = await pool.query('SELECT rascunho FROM paginas WHERE id=$1', [paginaId]);
  const paginaVazia = !pag?.rascunho?.secoes?.length;

  res.writeHead(200, {
    'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no',
  });
  const emitir = (evento) => res.write(`data: ${JSON.stringify(evento)}\n\n`);

  try {
    const { resposta, mensagens, usoTotal, model } = await rodarAgente({
      paginaId: Number(paginaId), siteId: Number(siteId), workspaceId, mensagens: mensagensAnteriores,
      pedido: mensagem || '(ver imagem anexada)', imagens, paginaVazia, onEvento: emitir,
    });

    await pool.query(
      `INSERT INTO ia_conversas (pagina_id, mensagens, atualizado_em) VALUES ($1,$2,now())
       ON CONFLICT (pagina_id) DO UPDATE SET mensagens=$2, atualizado_em=now()`,
      [paginaId, JSON.stringify(mensagens.slice(-60))]);
    await creditarUso(workspaceId, paginaVazia ? 'geracao_pagina' : 'edicao', usoTotal, model);

    const { rows: [paginaFinal] } = await pool.query('SELECT rascunho FROM paginas WHERE id=$1', [paginaId]);
    const tema = await temaDoSite(siteId);
    emitir({ tipo: 'resultado', resposta, rascunho: paginaFinal.rascunho, tema });
  } catch (e) {
    emitir({ tipo: 'erro', mensagem: e.expose ? e.message : 'Falha no assistente de IA.' });
  } finally {
    res.end();
  }
}));

export default r;
