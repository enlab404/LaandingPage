import { sectionPresets, BLOCOS_BASICOS } from './sectionPresets.js';
import { useEditorStore } from './store.js';

function agrupar(lista, pegaCategoria) {
  const grupos = {};
  lista.forEach((item) => { (grupos[pegaCategoria(item)] ??= []).push(item); });
  return grupos;
}

export default function LeftPanel() {
  const adicionarSecao = useEditorStore((s) => s.adicionarSecao);
  const adicionarBloco = useEditorStore((s) => s.adicionarBloco);
  const secoes = useEditorStore((s) => s.secoes);
  const selecaoId = useEditorStore((s) => s.selecaoId);

  const secaoSelecionada = secoes.find((s) => s.id === selecaoId || s.colunas.some((c) => c.blocos.some((b) => b.id === selecaoId)));
  const colunaAlvo = secaoSelecionada ? 0 : null;

  const gruposBloco = agrupar(BLOCOS_BASICOS, (b) => b.categoria);

  return (
    <aside className="ed-side">
      <h4>Seções</h4>
      <div className="ed-blocos">
        {Object.entries(sectionPresets).filter(([t]) => t !== 'vazia').map(([tipo, def]) => (
          <button key={tipo} className="btn" onClick={() => adicionarSecao(tipo)} title={def.rotulo}>{def.rotulo}</button>
        ))}
      </div>

      {Object.entries(gruposBloco).map(([categoria, blocos]) => (
        <div key={categoria}>
          <h4>{categoria}</h4>
          <div className="ed-blocos">
            {blocos.map((b) => (
              <button
                key={b.tipo}
                className="btn"
                disabled={!secaoSelecionada}
                title={secaoSelecionada ? `Adicionar à seção selecionada` : 'Selecione uma seção primeiro'}
                onClick={() => secaoSelecionada && adicionarBloco(secaoSelecionada.id, colunaAlvo, b.tipo)}
              >
                {b.rotulo}
              </button>
            ))}
          </div>
        </div>
      ))}
    </aside>
  );
}
