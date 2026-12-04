import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEditorStore } from './store.js';
import { RenderBloco } from './blockRenderers.jsx';

function Bloco({ bloco, secaoId, colunaIndex }) {
  const selecaoId = useEditorStore((s) => s.selecaoId);
  const selecionar = useEditorStore((s) => s.selecionar);
  const removerBloco = useEditorStore((s) => s.removerBloco);
  const selecionado = selecaoId === bloco.id;
  return (
    <div
      className={`bloco-wrap${selecionado ? ' selecionado' : ''}`}
      onClick={(e) => { e.stopPropagation(); selecionar(bloco.id); }}
    >
      <RenderBloco bloco={bloco} />
      {selecionado && (
        <div className="secao-handle" style={{ top: -2, left: -2 }}>
          <button onClick={(e) => { e.stopPropagation(); removerBloco(bloco.id); }}>✕</button>
        </div>
      )}
    </div>
  );
}

function AdicionarBloco({ secaoId, colunaIndex }) {
  const adicionarBloco = useEditorStore((s) => s.adicionarBloco);
  return (
    <button className="btn bloco-add" onClick={(e) => { e.stopPropagation(); adicionarBloco(secaoId, colunaIndex, 'paragrafo'); }}>
      + bloco
    </button>
  );
}

// Tolera formatos "quase certos" que a IA às vezes inventa (ex.: fundo como string crua em vez de
// {tipo,valor}, ou dentro de backgroundColor/background) — não falha silenciosamente feito antes.
function fundoCss(fundo) {
  if (!fundo) return {};
  if (typeof fundo === 'string') return { backgroundColor: fundo };
  if (fundo.tipo === 'cor') return { backgroundColor: fundo.valor };
  if (fundo.tipo === 'imagem') return { backgroundImage: `url(${fundo.url})`, backgroundSize: 'cover', backgroundPosition: 'center' };
  if (fundo.tipo === 'gradiente') return { backgroundImage: fundo.valor };
  return {};
}

function Secao({ secao }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: secao.id });
  const selecaoId = useEditorStore((s) => s.selecaoId);
  const selecionar = useEditorStore((s) => s.selecionar);
  const removerSecao = useEditorStore((s) => s.removerSecao);
  const selecionada = selecaoId === secao.id;
  const style = { transform: CSS.Transform.toString(transform), transition };
  const e = secao.estilo || {};
  const cssVars = {
    ...fundoCss(e.fundo),
    color: e.texto,
    textAlign: e.alinhamento,
    padding: `${e.padding?.desktop ?? (typeof e.padding === 'number' ? e.padding : undefined) ?? 80}px 24px`,
  };
  return (
    <section
      ref={setNodeRef}
      style={{ ...style, ...cssVars }}
      className={`secao${selecionada ? ' selecionada' : ''}`}
      onClick={() => selecionar(secao.id)}
    >
      <div className="secao-handle">
        <button {...attributes} {...listeners}>⠿</button>
        <button onClick={(ev) => { ev.stopPropagation(); removerSecao(secao.id); }}>✕</button>
      </div>
      <div className="colunas" style={{ maxWidth: e.largura || 1120, margin: '0 auto', display: 'grid', gap: 24, gridTemplateColumns: `repeat(${e.colunasGrade || secao.colunas.length || 1}, 1fr)` }}>
        {secao.colunas.map((coluna, ci) => (
          <div className="coluna" key={ci}>
            {coluna.blocos.length
              ? coluna.blocos.map((b) => <Bloco key={b.id} bloco={b} secaoId={secao.id} colunaIndex={ci} />)
              : <div className="ed-secao-vazia">Seção vazia</div>}
            <AdicionarBloco secaoId={secao.id} colunaIndex={ci} />
          </div>
        ))}
      </div>
    </section>
  );
}

// Transforma os tokens do tema em variáveis CSS, as mesmas lidas pelas classes .bl-* e pela
// seção "cta" (que usa var(--cor-primaria) de propósito para acompanhar o tema) — sem isso o
// editor nunca refletia uma troca de tema feita à mão ou pela IA (só aparecia ao publicar).
function varsDoTema(tema) {
  const t = tema?.tokens || {};
  const cores = t.cores || {};
  return {
    '--cor-primaria': cores.primaria || '#4f46e5',
    '--cor-secundaria': cores.secundaria || '#0ea5e9',
    '--cor-fundo': cores.fundo || '#ffffff',
    '--cor-texto': cores.texto || '#111827',
    '--cor-destaque': cores.destaque || '#f59e0b',
    '--raio': `${t.raio ?? 12}px`,
    '--fonte-titulo': `'${t.fontes?.titulo || 'Poppins'}', sans-serif`,
    '--fonte-corpo': `'${t.fontes?.corpo || 'Inter'}', sans-serif`,
    background: 'var(--cor-fundo)', color: 'var(--cor-texto)',
  };
}

export default function Canvas({ dispositivo, tema }) {
  const secoes = useEditorStore((s) => s.secoes);
  const reordenarSecoes = useEditorStore((s) => s.reordenarSecoes);
  const selecionar = useEditorStore((s) => s.selecionar);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  function onDragEnd(ev) {
    const { active, over } = ev;
    if (over && active.id !== over.id) reordenarSecoes(active.id, over.id);
  }

  return (
    <div className="ed-canvas" onClick={() => selecionar(null)}>
      <div className={`ed-frame ${dispositivo}`} style={varsDoTema(tema)} onClick={(e) => e.stopPropagation()}>
        {secoes.length === 0 && <div className="ed-secao-vazia">Adicione uma seção pelo painel à esquerda.</div>}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={secoes.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            {secoes.map((secao) => <Secao key={secao.id} secao={secao} />)}
          </SortableContext>
        </DndContext>
      </div>
    </div>
  );
}
