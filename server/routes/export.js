import { Router } from 'express';
import archiver from 'archiver';
import path from 'node:path';
import fs from 'node:fs';
import { pool, slugify } from '../db.js';
import { renderPage, renderSitemap, renderRobots } from '../render.js';
import { UPLOAD_DIR } from './midias.js';
import { requireAuth, requireSiteAccess } from '../auth.js';

const r = Router();

// Exportar HTML estático (plano Profissional/Agência) — seção 5 do documento.
r.post('/:siteId', requireAuth, requireSiteAccess, async (req, res, next) => {
  try {
    const { rows: [site] } = await pool.query('SELECT * FROM sites WHERE id=$1', [req.params.siteId]);
    const { rows: [tema] } = await pool.query('SELECT * FROM temas WHERE id=$1', [site.tema_id]);
    const { rows: paginas } = await pool.query('SELECT * FROM paginas WHERE site_id=$1', [site.id]);
    if (!paginas.length) return res.status(400).json({ error: 'Nenhuma página para exportar.' });

    const apiBase = process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
    const used = new Set();
    const nomeArquivo = (caminho) => (caminho === '/' ? 'index' : caminho.replace(/^\//, '').replace(/\//g, '-'));

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${slugify(site.nome) || 'site'}.zip"`);
    const zip = archiver('zip', { zlib: { level: 9 } });
    zip.on('error', next);
    zip.pipe(res);

    for (const pagina of paginas) {
      const slug = nomeArquivo(pagina.caminho);
      const { html, css } = renderPage({
        site: { ...site, url: apiBase }, pagina: { ...pagina, conteudo: pagina.rascunho }, tema,
        cssHref: `css/${slug}.css`, formEndpoint: `${apiBase}/api/leads/enviar/${site.id}`, analyticsEndpoint: `${apiBase}/api/analytics/evento/${site.id}`,
      });
      const marcado = html.replace(/\/uploads\/([^"')\s?#]+)/g, (_m, f) => { used.add(decodeURIComponent(f)); return `assets/${f}`; });
      zip.append(marcado, { name: `${slug}.html` });
      zip.append(css, { name: `css/${slug}.css` });
    }

    zip.append(renderSitemap({ url: apiBase }, paginas), { name: 'sitemap.xml' });
    zip.append(renderRobots({ url: apiBase }), { name: 'robots.txt' });
    for (const f of used) {
      const p = path.join(UPLOAD_DIR, f);
      if (fs.existsSync(p)) zip.file(p, { name: `assets/${f}` });
    }
    zip.append(`Site exportado pela plataforma.\nAbra index.html no navegador ou envie a pasta para qualquer hospedagem estática.\nFormulários enviam para: ${apiBase}/api/leads/enviar/${site.id}\n`, { name: 'LEIA-ME.txt' });
    zip.finalize();
  } catch (e) { next(e); }
});

export default r;
