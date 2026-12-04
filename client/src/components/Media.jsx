import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { getWorkspaceId } from '../session.js';

export default function Media() {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [filter, setFilter] = useState('all');
  const [erro, setErro] = useState('');
  const input = useRef();
  const workspaceId = getWorkspaceId();

  const load = () => api.midias(workspaceId).then(setItems).catch((e) => setErro(e.message));
  useEffect(() => { if (workspaceId) load(); }, [workspaceId]);

  const enviar = async (files) => {
    if (!files?.length) return;
    setBusy(true); setErro('');
    try { await api.upload(workspaceId, files); load(); } catch (e) { setErro(e.message); } finally { setBusy(false); }
  };
  const remover = async (m) => {
    if (!confirm('Excluir este arquivo? Páginas que usam ele vão perder a referência.')) return;
    await api.removerMidia(m.id); load();
  };
  const copiar = (m) => navigator.clipboard?.writeText(location.origin + m.url);
  const shown = items.filter((m) => filter === 'all' || m.tipo === filter);
  const kb = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.ceil((n || 0) / 1024)} KB`);

  return (
    <section className="page">
      <header className="page-head">
        <h1>Biblioteca de mídia</h1>
        <p>Imagens, vídeos, áudios, PDFs e fontes ficam disponíveis em todos os sites do seu workspace.</p>
      </header>

      <div className={`drop ${drag ? 'over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); enviar(e.dataTransfer.files); }}>
        <p>{busy ? 'Enviando…' : 'Solte arquivos aqui'}</p>
        <button className="primary" onClick={() => input.current.click()} disabled={busy}>Escolher arquivos</button>
        <input ref={input} type="file" multiple hidden accept="image/*,video/*,audio/*,application/pdf,.woff,.woff2,.ttf,.otf"
          onChange={(e) => enviar(e.target.files)} />
      </div>
      {erro && <p className="error">{erro}</p>}

      <div className="seg" role="tablist">
        {[['all', 'Tudo'], ['image', 'Imagens'], ['video', 'Vídeos'], ['audio', 'Áudios']].map(([v, l]) => (
          <button key={v} className={filter === v ? 'on' : ''} onClick={() => setFilter(v)}>{l}</button>
        ))}
      </div>

      {!shown.length && <p className="muted">Nada aqui ainda.</p>}
      <ul className="media-grid">
        {shown.map((m) => (
          <li key={m.id}>
            <div className="thumb">
              {m.tipo === 'image' && <img src={m.url} alt={m.alt || ''} loading="lazy" />}
              {m.tipo === 'video' && <video src={m.url} muted preload="metadata" />}
              {m.tipo === 'audio' && <span>Áudio</span>}
            </div>
            <div className="meta"><span title={m.url}>{m.url.split('/').pop()}</span><small>{m.origem === 'ia' ? 'IA' : kb(m.tamanho)}</small></div>
            <div className="meta-actions">
              <button className="btn" onClick={() => copiar(m)}>Copiar link</button>
              <button className="btn danger" onClick={() => remover(m)}>Excluir</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
