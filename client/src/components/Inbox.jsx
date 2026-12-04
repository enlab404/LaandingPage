import { useEffect, useState } from 'react';
import { api } from '../api.js';

const fmt = (d) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export default function Inbox() {
  const [sites, setSites] = useState([]);
  const [siteId, setSiteId] = useState(null);
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(null);

  useEffect(() => { api.sites().then((s) => { setSites(s); setSiteId(s[0]?.id || null); }); }, []);
  const load = () => siteId && api.leads(siteId).then(setItems);
  useEffect(() => { load(); }, [siteId]);

  const ver = async (l) => {
    setOpen(open === l.id ? null : l.id);
    if (!l.lido) { await api.marcarLead(l.id, { lido: true }); load(); }
  };
  const remover = async (l) => { if (confirm('Excluir este lead?')) { await api.removerLead(l.id); load(); } };

  return (
    <section className="page">
      <header className="page-head row">
        <div><h1>Leads</h1><p>Tudo o que visitantes enviam pelos formulários dos seus sites.</p></div>
        {siteId && items?.length > 0 && <a className="btn" href={api.exportarLeadsCsv(siteId)} target="_blank" rel="noreferrer">Baixar CSV</a>}
      </header>
      {sites.length > 1 && (
        <select value={siteId || ''} onChange={(e) => setSiteId(Number(e.target.value))} style={{ marginBottom: 20 }}>
          {sites.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
        </select>
      )}
      {items === null && <p className="muted">Carregando…</p>}
      {items?.length === 0 && <p className="muted">Nenhum lead ainda. Adicione um bloco de formulário e publique a página.</p>}
      <ul className="inbox">
        {items?.map((l) => (
          <li key={l.id} className={l.lido ? '' : 'unread'}>
            <button className="inbox-row" onClick={() => ver(l)} aria-expanded={open === l.id}>
              <strong>{l.dados.nome || l.dados.name || l.dados.email || 'Sem nome'}</strong>
              <span>{l.pagina}</span>
              <time>{fmt(l.criado_em)}</time>
            </button>
            {open === l.id && (
              <div className="inbox-body">
                <dl>{Object.entries(l.dados).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl>
                <select value={l.status} onChange={async (e) => { await api.marcarLead(l.id, { status: e.target.value }); load(); }}>
                  {['novo', 'contatado', 'cliente', 'descartado'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <button className="btn danger" onClick={() => remover(l)}>Excluir</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
