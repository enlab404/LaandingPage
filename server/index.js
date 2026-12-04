import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initDb } from './db.js';
import auth from './routes/auth.js';
import sites from './routes/sites.js';
import paginas from './routes/paginas.js';
import ai from './routes/ai.js';
import midias, { UPLOAD_DIR } from './routes/midias.js';
import exportRoute from './routes/export.js';
import leads from './routes/leads.js';
import analytics from './routes/analytics.js';
import site, { siteHostMiddleware, previewRouter } from './routes/site.js';
import temas from './routes/temas.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));
app.use('/api/auth', auth);
app.use('/api/sites', sites);
app.use('/api/sites/:siteId/paginas', paginas);
app.use('/api/sites/:siteId/paginas', ai); // /api/sites/:siteId/paginas/:paginaId/conversa
app.use('/api/sites/:siteId/tema', temas);
app.use('/api/midias', midias);
app.use('/api/export', exportRoute);
app.use('/api/leads', leads);
app.use('/api/analytics', analytics);
app.use('/s', site); // sites publicados: /s/<slug>/ e /s/<slug>/<pagina>.html
app.use('/preview', previewRouter);
app.use(siteHostMiddleware()); // intercepta qualquer request cujo host seja subdomínio/domínio de um site, antes do painel

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.expose ? err.message : 'Erro interno no servidor.' });
});

const port = process.env.PORT || 3001;
initDb()
  .then(() => app.listen(port, () => console.log(`API em http://localhost:${port}`)))
  .catch((e) => { console.error('Falha ao conectar no PostgreSQL:', e.message); process.exit(1); });
