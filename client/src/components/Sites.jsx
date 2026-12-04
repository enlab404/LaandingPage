import { useEffect, useState } from 'react';
import { api } from '../api.js';

const fmt = (d) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export default function Sites() {
  const [items, setItems] = useState(null);
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');

  const load = () => api.sites().then(setItems).catch((e) => setErro(e.message));
  useEffect(() => { load(); }, []);

  const criar = async (e) => {
    e.preventDefault();
    try {
      const s = await api.criarSite(nome.trim() || 'Site sem título');
      window.location.hash = `#/editor/${s.id}`;
    } catch (err) { setErro(err.message); }
  };
  const act = (fn) => async (...a) => { try { await fn(...a); load(); } catch (e) { setErro(e.message); } };
  const remover = act(async (s) => { if (confirm(`Excluir "${s.nome}" e todas as suas páginas?`)) await api.removerSite(s.id); });
  const duplicar = act((s) => api.duplicarSite(s.id));

  return (
    <section className="page">
      <header className="page-head">
        <h1>Sites</h1>
        <p>Crie landing pages arrastando blocos, com ajuda da IA, publique com um clique.</p>
      </header>

      <form className="create" onSubmit={criar}>
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do novo site" aria-label="Nome do novo site" />
        <button type="submit" className="primary">Criar site</button>
      </form>

      {erro && <p className="error">{erro}. Confira se a API está rodando.</p>}
      {items === null && !erro && <p className="muted">Carregando…</p>}
      {items?.length === 0 && <p className="muted">Nenhum site ainda. Crie o primeiro acima.</p>}

      <ul className="sites">
        {items?.map((s) => (
          <li key={s.id}>
            <a href={`#/editor/${s.id}`} className="site-main">
              <strong>{s.nome}</strong>
              <span>Editado em {fmt(s.atualizado_em)}</span>
            </a>
            <span className={s.status === 'publicado' ? 'badge live' : 'badge'}>{s.status === 'publicado' ? 'Publicado' : 'Rascunho'}</span>
            <div className="row-actions">
              {s.status === 'publicado' && <a className="btn" href={`/s/${s.slug}/`} target="_blank" rel="noreferrer">Ver site</a>}
              <button className="btn" onClick={() => duplicar(s)}>Duplicar</button>
              <button className="btn danger" onClick={() => remover(s)}>Excluir</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
