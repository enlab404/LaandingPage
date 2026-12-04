import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { useEditorStore } from './editor/store.js';
import Canvas from './editor/Canvas.jsx';
import LeftPanel from './editor/LeftPanel.jsx';
import PropertiesPanel from './editor/PropertiesPanel.jsx';
import Toolbar from './editor/Toolbar.jsx';
import Modal from './components/Modal.jsx';
import AiChat from './components/AiChat.jsx';
import { PagesPanel, VersionsPanel, SettingsPanel, PublishPanel } from './components/EditorPanels.jsx';

export default function Editor({ siteId }) {
  const [site, setSite] = useState(null);
  const [tema, setTema] = useState(null);
  const [paginas, setPaginas] = useState([]);
  const [paginaId, setPaginaId] = useState(null);
  const [panel, setPanel] = useState(null);
  const [aiOn, setAiOn] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [erro, setErro] = useState('');

  const secoes = useEditorStore((s) => s.secoes);
  const sujo = useEditorStore((s) => s.sujo);
  const carregar = useEditorStore((s) => s.carregar);
  const marcarSalvo = useEditorStore((s) => s.marcarSalvo);
  const dispositivo = useEditorStore((s) => s.dispositivo);
  const desfazer = useEditorStore((s) => s.desfazer);
  const refazer = useEditorStore((s) => s.refazer);

  useEffect(() => {
    api.site(siteId).then(setSite).catch((e) => setErro(e.message));
    api.tema(siteId).then(setTema).catch(() => {});
    api.paginas(siteId).then((ps) => {
      setPaginas(ps);
      setPaginaId(ps[0]?.id);
    }).catch((e) => setErro(e.message));
  }, [siteId]);

  useEffect(() => {
    if (!paginaId) return;
    api.pagina(siteId, paginaId).then((p) => carregar(p.rascunho)).catch((e) => setErro(e.message));
  }, [paginaId, siteId, carregar]);

  const salvar = useRef(async () => {});
  salvar.current = async () => {
    if (!paginaId) return;
    setSalvando(true);
    try { await api.salvarRascunho(siteId, paginaId, useEditorStore.getState().rascunhoAtual()); marcarSalvo(); }
    catch (e) { setErro(e.message); }
    finally { setSalvando(false); }
  };

  // Autosave a cada 5s quando há mudanças (seção 3/4 do documento)
  useEffect(() => {
    if (!sujo) return;
    const t = setTimeout(() => salvar.current(), 5000);
    return () => clearTimeout(t);
  }, [sujo, secoes]);

  useEffect(() => {
    function onKey(e) {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === 's') { e.preventDefault(); salvar.current(); }
      else if (mod && e.key === 'z' && e.shiftKey) { e.preventDefault(); refazer(); }
      else if (mod && e.key === 'z') { e.preventDefault(); desfazer(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [desfazer, refazer]);

  async function publicar() {
    setPublicando(true);
    try {
      await salvar.current();
      const res = await api.publicar(siteId, paginaId);
      if (res.alertas?.length) setPanel({ tipo: 'alertas', alertas: res.alertas, url: res.url });
      else setPanel({ tipo: 'publicado', url: res.url });
    } catch (e) {
      if (e.message.includes('Corrija')) setPanel({ tipo: 'bloqueado' });
      else setErro(e.message);
    } finally { setPublicando(false); }
  }

  const paginaAtual = paginas.find((p) => p.id === paginaId);

  return (
    <div className="editor-shell">
      <Toolbar
        siteName={site?.nome || '…'}
        onVoltar={() => { window.location.hash = '#/'; }}
        onSalvar={() => salvar.current()}
        onPublicar={publicar}
        salvando={salvando}
        publicando={publicando}
        aiOn={aiOn}
        onToggleAi={() => setAiOn((v) => !v)}
      />
      <div className="topbar" style={{ borderTop: '1px solid var(--line)' }}>
        <button className="chip btn" onClick={() => setPanel({ tipo: 'paginas' })}>Página: {paginaAtual?.titulo || paginaAtual?.caminho || '…'}</button>
        <button className="ghost" onClick={() => setPanel({ tipo: 'versoes' })}>Versões</button>
        <button className="ghost" onClick={() => setPanel({ tipo: 'config' })}>Configurações</button>
        {erro && <span className="error">{erro}</span>}
      </div>
      <div className="editor-body">
        <LeftPanel />
        <div className="work" style={{ flex: 1, display: 'flex', minWidth: 0 }}>
          <Canvas dispositivo={dispositivo} tema={tema} />
          {aiOn && paginaId && (
            <AiChat siteId={siteId} paginaId={paginaId} onClose={() => setAiOn(false)}
              onApplied={(rascunho, temaNovo) => { carregar(rascunho); if (temaNovo) setTema(temaNovo); }} />
          )}
        </div>
        <PropertiesPanel />
      </div>

      {panel?.tipo === 'paginas' && (
        <Modal title="Páginas" onClose={() => setPanel(null)} wide>
          <PagesPanel siteId={siteId} paginas={paginas} atual={paginaId}
            onSelecionar={(id) => { setPaginaId(id); setPanel(null); }}
            onMudou={(ps) => setPaginas(ps)} />
        </Modal>
      )}
      {panel?.tipo === 'versoes' && (
        <Modal title="Versões" onClose={() => setPanel(null)}>
          <VersionsPanel siteId={siteId} paginaId={paginaId} onRestaurado={(rascunho) => { carregar(rascunho); setPanel(null); }} />
        </Modal>
      )}
      {panel?.tipo === 'config' && site && (
        <Modal title="Configurações do site" onClose={() => setPanel(null)}>
          <SettingsPanel site={site} onSalvo={(s) => { setSite(s); setPanel(null); }} />
        </Modal>
      )}
      {(panel?.tipo === 'alertas' || panel?.tipo === 'bloqueado' || panel?.tipo === 'publicado') && (
        <Modal title="Publicar" onClose={() => setPanel(null)}>
          <PublishPanel panel={panel} onIgnorar={async () => { await api.publicar(siteId, paginaId, true); setPanel(null); }} />
        </Modal>
      )}
    </div>
  );
}
