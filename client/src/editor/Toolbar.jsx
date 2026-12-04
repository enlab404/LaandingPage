import { useEditorStore } from './store.js';

export default function Toolbar({ siteName, onVoltar, onSalvar, onPublicar, salvando, publicando, aiOn, onToggleAi }) {
  const passado = useEditorStore((s) => s.passado);
  const futuro = useEditorStore((s) => s.futuro);
  const sujo = useEditorStore((s) => s.sujo);
  const desfazer = useEditorStore((s) => s.desfazer);
  const refazer = useEditorStore((s) => s.refazer);
  const dispositivo = useEditorStore((s) => s.dispositivo);
  const setDispositivo = useEditorStore((s) => s.setDispositivo);

  return (
    <div className="topbar">
      <button className="back" onClick={onVoltar}>← Sites</button>
      <strong className="site-name">{siteName}</strong>
      <div className="seg dev">
        {['desktop', 'tablet', 'mobile'].map((d) => (
          <button key={d} className={dispositivo === d ? 'on' : ''} onClick={() => setDispositivo(d)}>
            {{ desktop: '🖥️', tablet: '📱', mobile: '📱' }[d]}
          </button>
        ))}
      </div>
      <button className="icon" disabled={!passado.length} onClick={desfazer} title="Desfazer (Ctrl+Z)">↶</button>
      <button className="icon" disabled={!futuro.length} onClick={refazer} title="Refazer (Ctrl+Shift+Z)">↷</button>
      <span className="status">{salvando ? 'Salvando…' : sujo ? 'Alterações não salvas' : 'Tudo salvo'}</span>
      <div className="tools">
        <button className={`ghost${aiOn ? ' on' : ''}`} onClick={onToggleAi}>✨ Assistente</button>
        <button onClick={onSalvar}>Salvar</button>
        <button className="primary" onClick={onPublicar} disabled={publicando}>{publicando ? 'Publicando…' : 'Publicar'}</button>
      </div>
    </div>
  );
}
