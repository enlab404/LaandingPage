import { Router } from 'express';
import crypto from 'node:crypto';
import { pool } from '../db.js';
import { requireAuth, requireSiteAccess, requirePapel, PAPEIS_EDITORES } from '../auth.js';
import { renderPage } from '../render.js';
import { verificarPagina } from '../verificador.js';

const r = Router({ mergeParams: true });
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
r.use(requireAuth, requireSiteAccess);

r.get('/', wrap(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, caminho, titulo, seo, publicada_versao_id, criado_em, atualizado_em FROM paginas WHERE site_id=$1 ORDER BY caminho',
    [req.params.siteId]);
  res.json(rows);
}));

r.post('/', requirePapel(PAPEIS_EDITORES), wrap(async (req, res) => {
  const caminho = (req.body?.caminho || '').trim() || `/pagina-${Date.now()}`;
  const { rows } = await pool.query(
    'INSERT INTO paginas (site_id, caminho, titulo) VALUES ($1,$2,$3) RETURNING id, caminho, titulo',
    [req.params.siteId, caminho.startsWith('/') ? caminho : `/${caminho}`, req.body?.titulo || 'Nova página']);
  res.status(201).json(rows[0]);
}));

r.get('/:paginaId', wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM paginas WHERE id=$1 AND site_id=$2', [req.params.paginaId, req.params.siteId]);
  if (!rows[0]) return res.status(404).json({ error: 'Página não encontrada.' });
  res.json(rows[0]);
}));

// Autosave do rascunho (chamado pelo editor a cada poucos segundos)
r.patch('/:paginaId/rascunho', requirePapel(PAPEIS_EDITORES), wrap(async (req, res) => {
  const { rowCount } = await pool.query(
    'UPDATE paginas SET rascunho=$1, atualizado_em=now() WHERE id=$2 AND site_id=$3',
    [req.body?.rascunho || { secoes: [] }, req.params.paginaId, req.params.siteId]);
  if (!rowCount) return res.status(404).json({ error: 'Página não encontrada.' });
  res.json({ ok: true });
}));

r.patch('/:paginaId', requirePapel(PAPEIS_EDITORES), wrap(async (req, res) => {
  const { titulo, caminho, seo } = req.body || {};
  const { rows: [cur] } = await pool.query('SELECT * FROM paginas WHERE id=$1 AND site_id=$2', [req.params.paginaId, req.params.siteId]);
  if (!cur) return res.status(404).json({ error: 'Página não encontrada.' });
  const { rows } = await pool.query(
    'UPDATE paginas SET titulo=$1, caminho=$2, seo=$3, atualizado_em=now() WHERE id=$4 RETURNING *',
    [titulo ?? cur.titulo, caminho ?? cur.caminho, seo ?? cur.seo, cur.id]);
  res.json(rows[0]);
}));

r.delete('/:paginaId', requirePapel(['dono', 'admin']), wrap(async (req, res) => {
  await pool.query('DELETE FROM paginas WHERE id=$1 AND site_id=$2', [req.params.paginaId, req.params.siteId]);
  res.status(204).end();
}));

// ---- Pré-visualização por link secreto ----
r.get('/:paginaId/preview-token', wrap(async (req, res) => {
  const token = crypto.createHash('sha256').update(`${req.params.paginaId}:${process.env.JWT_SECRET}`).digest('hex').slice(0, 24);
  res.json({ url: `${process.env.PUBLIC_URL || ''}/preview/${token}` });
}));

// ---- Publicação ----
r.post('/:paginaId/publicar', requirePapel(PAPEIS_EDITORES), wrap(async (req, res) => {
  const { rows: [pagina] } = await pool.query('SELECT * FROM paginas WHERE id=$1 AND site_id=$2', [req.params.paginaId, req.params.siteId]);
  if (!pagina) return res.status(404).json({ error: 'Página não encontrada.' });

  const alertas = verificarPagina(pagina.rascunho);
  if (alertas.some((a) => a.grave) && !req.body?.ignorarAlertas) {
    return res.status(422).json({ error: 'Corrija os erros antes de publicar.', alertas });
  }

  const { rows: [site] } = await pool.query('SELECT * FROM sites WHERE id=$1', [req.params.siteId]);
  const { rows: [tema] } = await pool.query('SELECT * FROM temas WHERE id=$1', [site.tema_id]);
  const { html, css } = renderPage({
    site, pagina: { ...pagina, conteudo: pagina.rascunho }, tema,
    cssHref: `${pagina.caminho === '/' ? 'index' : pagina.caminho.replace(/^\//, '')}.css`,
    formEndpoint: `/api/leads/enviar/${site.id}`,
    analyticsEndpoint: `/api/analytics/evento/${site.id}`,
  });

  const { rows: [{ proximo }] } = await pool.query(
    'SELECT COALESCE(MAX(numero),0)+1 AS proximo FROM versoes WHERE pagina_id=$1', [pagina.id]);
  const { rows: [versao] } = await pool.query(
    `INSERT INTO versoes (pagina_id, numero, conteudo, html, css, publicado_por) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, numero, criado_em`,
    [pagina.id, proximo, pagina.rascunho, html, css, req.usuario.id]);
  await pool.query('UPDATE paginas SET publicada_versao_id=$1 WHERE id=$2', [versao.id, pagina.id]);
  await pool.query(`UPDATE sites SET status='publicado' WHERE id=$1`, [site.id]);

  res.json({ versao, alertas, url: `/s/${site.slug}${pagina.caminho}` });
}));

r.delete('/:paginaId/publicar', requirePapel(PAPEIS_EDITORES), wrap(async (req, res) => {
  await pool.query('UPDATE paginas SET publicada_versao_id=NULL WHERE id=$1 AND site_id=$2', [req.params.paginaId, req.params.siteId]);
  res.status(204).end();
}));

// ---- Versões ----
r.get('/:paginaId/versoes', wrap(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, numero, publicado_por, criado_em FROM versoes WHERE pagina_id=$1 ORDER BY numero DESC LIMIT 100', [req.params.paginaId]);
  res.json(rows);
}));

r.post('/:paginaId/versoes/:versaoId/restaurar', requirePapel(PAPEIS_EDITORES), wrap(async (req, res) => {
  const { rows: [versao] } = await pool.query('SELECT * FROM versoes WHERE id=$1 AND pagina_id=$2', [req.params.versaoId, req.params.paginaId]);
  if (!versao) return res.status(404).json({ error: 'Versão não encontrada.' });
  await pool.query('UPDATE paginas SET rascunho=$1, publicada_versao_id=$2, atualizado_em=now() WHERE id=$3',
    [versao.conteudo, versao.id, req.params.paginaId]);
  res.json({ ok: true });
}));

export default r;
