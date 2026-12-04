import { useEffect, useState } from 'react';
import { api } from '../api.js';

const fmt = (d) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

// ---------- Páginas ----------
export function PagesPanel({ siteId, paginas, atual, onSelecionar, onMudou }) {
  const [novoNome, setNovoNome] = useState('');
  const [sel, setSel] = useState(atual);
  const pagina = paginas.find((p) => p.id === sel);
  const [seo, setSeo] = useState(pagina?.seo || {});
  useEffect(() => { setSeo(paginas.find((p) => p.id === sel)?.seo || {}); }, [sel, paginas]);

  const recarregar = () => api.paginas(siteId).then(onMudou);

  const add = async (e) => {
    e.preventDefault();
    const nome = novoNome.trim() || 'Nova página';
    const caminho = `/${nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
    await api.criarPagina(siteId, caminho, nome);
    setNovoNome(''); recarregar();
  };
  const remover = async (p) => {
    if (paginas.length === 1) return alert('O site precisa de pelo menos uma página.');
    if (!confirm(`Excluir a página "${p.titulo}"?`)) return;
    await api.removerPagina(siteId, p.id); recarregar();
  };
  const salvarSeo = async () => { await api.atualizarPagina(siteId, sel, { seo }); recarregar(); };

  return (
    <div className="pages-panel">
      <div>
        <ul className="page-list">
          {paginas.map((p) => (
            <li key={p.id} className={p.id === sel ? 'on' : ''}>
              <button className="page-pick" onClick={() => setSel(p.id)}>
                <strong>{p.titulo || 'Sem nome'}</strong>
                <span>{p.caminho === '/' ? 'Página inicial' : p.caminho}</span>
              </button>
              <button className="icon danger" title="Excluir" onClick={() => remover(p)}>×</button>
            </li>
          ))}
        </ul>
        <form className="stack" onSubmit={add}>
          <input value={novoNome} onChange={(e) => setNovoNome(e.target.value)} placeholder="Nome da nova página" />
          <button className="primary" type="submit">Adicionar página</button>
        </form>
      </div>
      {pagina && (
        <div className="stack">
          <button className="btn" onClick={() => onSelecionar(pagina.id)}>Editar esta página</button>
          <h3>SEO</h3>
          <label>Título no Google<input value={seo.titulo || ''} onChange={(e) => setSeo({ ...seo, titulo: e.target.value })} /></label>
          <label>Descrição<textarea rows={3} value={seo.descricao || ''} onChange={(e) => setSeo({ ...seo, descricao: e.target.value })} maxLength={300} /></label>
          <label className="check"><input type="checkbox" checked={!!seo.noindex} onChange={(e) => setSeo({ ...seo, noindex: e.target.checked })} /> Esconder dos buscadores</label>
          <button className="btn" onClick={salvarSeo}>Salvar SEO</button>
        </div>
      )}
    </div>
  );
}

// ---------- Versões ----------
export function VersionsPanel({ siteId, paginaId, onRestaurado }) {
  const [items, setItems] = useState(null);
  const load = () => api.versoes(siteId, paginaId).then(setItems);
  useEffect(() => { if (paginaId) load(); }, [paginaId]);

  const restaurar = async (v) => {
    if (!confirm(`Restaurar a versão ${v.numero}? O rascunho atual será substituído.`)) return;
    await api.restaurarVersao(siteId, paginaId, v.id);
    const atualizado = await api.pagina(siteId, paginaId);
    onRestaurado(atualizado.rascunho);
  };

  return (
    <div className="stack">
      {items?.length === 0 && <p className="muted">Nenhuma versão publicada ainda.</p>}
      <ul className="rev-list">
        {items?.map((v) => (
          <li key={v.id}>
            <div><strong>Versão {v.numero}</strong><span>{fmt(v.criado_em)}</span></div>
            <button className="btn" onClick={() => restaurar(v)}>Restaurar</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- Configurações do site ----------
export function SettingsPanel({ site, onSalvo }) {
  const [nome, setNome] = useState(site.nome);
  const [slug, setSlug] = useState(site.slug);
  const [cfg, setCfg] = useState({ favicon: '', headCode: '', ...site.configuracoes });
  const [erro, setErro] = useState('');
  const set = (k) => (e) => setCfg({ ...cfg, [k]: e.target.value });

  const salvar = async (e) => {
    e.preventDefault();
    try { onSalvo(await api.atualizarSite(site.id, { nome, slug, configuracoes: cfg })); }
    catch (err) { setErro(err.message); }
  };
  return (
    <form className="stack" onSubmit={salvar}>
      <label>Nome do site<input value={nome} onChange={(e) => setNome(e.target.value)} /></label>
      <label>Rota de publicação<div className="prefix"><span>/s/</span><input value={slug} onChange={(e) => setSlug(e.target.value)} /></div></label>
      <label>Subdomínio (quando o DNS apontar para este sistema)<div className="prefix"><input value={site.subdominio || ''} disabled /></div></label>
      <label>Favicon (link da imagem)<input value={cfg.favicon} onChange={set('favicon')} placeholder="/uploads/icone.png" /></label>
      <label>Código no &lt;head&gt; (Analytics, Pixel, fontes…)
        <textarea rows={5} className="mono" value={cfg.headCode} onChange={set('headCode')} /></label>
      {erro && <p className="error">{erro}</p>}
      <button className="primary">Salvar configurações</button>
    </form>
  );
}

// ---------- Publicar ----------
export function PublishPanel({ panel, onIgnorar }) {
  if (panel.tipo === 'bloqueado') return <p className="error">Corrija os erros graves apontados pelo verificador antes de publicar.</p>;
  if (panel.tipo === 'publicado') return <p>Publicado! A página está no ar em <a href={panel.url} target="_blank" rel="noreferrer">{panel.url}</a>.</p>;
  return (
    <div className="stack">
      <p>O verificador encontrou alguns pontos de atenção (não bloqueiam a publicação):</p>
      <div className="alertas-publicar">
        {panel.alertas.map((a, i) => <div key={i} className={`alerta${a.grave ? ' grave' : ''}`}>{a.msg}</div>)}
      </div>
      <button className="primary" onClick={onIgnorar}>Publicar mesmo assim</button>
    </div>
  );
}
