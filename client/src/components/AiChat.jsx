import { useEffect, useRef, useState } from 'react';
import { api, getToken } from '../api.js';
import { getWorkspaceId } from '../session.js';

export default function AiChat({ siteId, paginaId, onClose, onApplied }) {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [imagens, setImagens] = useState([]);
  const [enviandoImg, setEnviandoImg] = useState(false);
  const [busy, setBusy] = useState(false);
  const [passos, setPassos] = useState([]);
  const [erro, setErro] = useState('');
  const fileRef = useRef();
  const endRef = useRef();

  useEffect(() => {
    api.conversaIa(siteId, paginaId)
      .then((hist) => setMsgs(hist.filter((m) => m.role === 'user' || m.role === 'assistant').map((m, i) => ({
        id: i, role: m.role, content: typeof m.content === 'string' ? m.content : '',
      })).filter((m) => m.content)))
      .catch(() => {});
  }, [siteId, paginaId]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [msgs, busy, passos]);

  const anexar = async (files) => {
    const lista = [...files].filter((f) => f.type.startsWith('image/'));
    if (!lista.length) return;
    setEnviandoImg(true);
    try {
      const midias = await api.upload(getWorkspaceId(), lista);
      setImagens((cur) => [...cur, ...midias.map((m) => m.url)].slice(0, 6));
    } catch (e) { setErro(e.message); } finally { setEnviandoImg(false); }
  };

  const enviar = async (e) => {
    e?.preventDefault();
    if (busy || enviandoImg || (!text.trim() && !imagens.length)) return;
    const mensagem = text.trim();
    const imgsEnviadas = imagens;
    setMsgs((m) => [...m, { id: Date.now(), role: 'user', content: mensagem || '(imagem anexada)', imagens: imgsEnviadas }]);
    setText(''); setImagens([]); setBusy(true); setErro(''); setPassos([]);

    try {
      const resp = await fetch(`/api/sites/${siteId}/paginas/${paginaId}/conversa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ mensagem, imagens: imgsEnviadas }),
      });
      if (!resp.ok || !resp.body) {
        const body = await resp.json().catch(() => ({}));
        throw new Error(body.error || `Erro ${resp.status}`);
      }
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const partes = buffer.split('\n\n');
        buffer = partes.pop();
        for (const parte of partes) {
          if (!parte.startsWith('data: ')) continue;
          const evento = JSON.parse(parte.slice(6));
          if (evento.tipo === 'ferramenta') setPassos((p) => [...p, evento.texto]);
          else if (evento.tipo === 'erro') setErro(evento.mensagem);
          else if (evento.tipo === 'resultado') {
            onApplied(evento.rascunho, evento.tema);
            setMsgs((m) => [...m, { id: Date.now() + 1, role: 'assistant', content: evento.resposta }]);
          }
        }
      }
    } catch (err) { setErro(err.message); } finally { setBusy(false); setPassos([]); }
  };

  const limpar = async () => { if (confirm('Apagar o histórico desta conversa?')) { await api.limparConversaIa(siteId, paginaId); setMsgs([]); } };

  return (
    <aside className="ai" aria-label="Assistente">
      <header>
        <strong>Assistente</strong>
        <div>
          {msgs.length > 0 && <button className="ghost" onClick={limpar}>Limpar</button>}
          <button className="icon" onClick={onClose} aria-label="Fechar">×</button>
        </div>
      </header>
      <div className="ai-log">
        {!msgs.length && !busy && (
          <div className="ai-empty">
            <p>Descreva o que quer mudar nesta página, ou anexe uma imagem (logo, foto, referência de layout). Toda alteração aparece no editor e pode ser desfeita com Ctrl+Z.</p>
            {['Crie uma seção de depoimentos', 'Use tons de verde no tema', 'Deixe o título do hero mais direto', 'Adicione um formulário de contato'].map((s) => (
              <button key={s} className="sugg" onClick={() => setText(s)}>{s}</button>
            ))}
          </div>
        )}
        {msgs.map((m) => (
          <div key={m.id} className={`bubble ${m.role}`}>
            {m.imagens?.length > 0 && <div className="bubble-imgs">{m.imagens.map((s) => <img key={s} src={s} alt="" />)}</div>}
            <p>{m.content}</p>
          </div>
        ))}
        {busy && (
          <div className="bubble assistant typing">
            {passos.length
              ? passos.map((p, i) => <p key={i} style={{ opacity: i === passos.length - 1 ? 1 : .55 }}>{p}</p>)
              : <p>Pensando…</p>}
          </div>
        )}
        <div ref={endRef} />
      </div>
      {erro && <p className="error ai-err">{erro}</p>}
      <form className="ai-input" onSubmit={enviar}
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); anexar(e.dataTransfer.files); }}>
        {imagens.length > 0 && (
          <div className="ai-thumbs">
            {imagens.map((s) => (
              <span key={s}><img src={s} alt="" /><button type="button" aria-label="Remover imagem" onClick={() => setImagens(imagens.filter((x) => x !== s))}>×</button></span>
            ))}
          </div>
        )}
        <textarea rows={3} value={text} placeholder="Descreva a mudança, ou anexe uma imagem…" disabled={busy}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => e.clipboardData.files.length && anexar(e.clipboardData.files)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) enviar(e); }} />
        <div className="ai-actions">
          <button type="button" className="ghost" onClick={() => fileRef.current.click()} disabled={busy || enviandoImg}>
            {enviandoImg ? 'Enviando…' : 'Anexar imagem'}
          </button>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { anexar(e.target.files); e.target.value = ''; }} />
          <button className="primary" disabled={busy || enviandoImg || (!text.trim() && !imagens.length)}>Enviar</button>
        </div>
      </form>
    </aside>
  );
}
