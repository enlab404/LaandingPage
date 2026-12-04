import { useRef, useState } from 'react';
import { useEditorStore } from './store.js';
import { videoEmbed } from '../video.js';
import { api } from '../api.js';
import { getWorkspaceId } from '../session.js';

// Botão "Escolher arquivo(s)" que sobe pra Biblioteca de mídia e devolve as URLs. É o que faltava:
// antes os blocos de imagem/galeria só tinham um campo de texto pra colar link, sem seletor nenhum.
function SeletorArquivo({ multiplo, aceita = 'image/*', onEnviado, children }) {
  const input = useRef();
  const [enviando, setEnviando] = useState(false);
  const workspaceId = getWorkspaceId();

  const enviar = async (files) => {
    if (!files?.length || !workspaceId) return;
    setEnviando(true);
    try { onEnviado(await api.upload(workspaceId, files)); }
    catch (e) { alert(`Falha ao enviar: ${e.message}`); }
    finally { setEnviando(false); }
  };

  return (
    <>
      <button type="button" className="btn" onClick={() => input.current.click()} disabled={enviando}>
        {enviando ? 'Enviando…' : children}
      </button>
      <input ref={input} type="file" accept={aceita} multiple={multiplo} hidden
        onChange={(e) => { enviar(e.target.files); e.target.value = ''; }} />
    </>
  );
}

function acharNoSelecionado(secoes, id) {
  for (const secao of secoes) {
    if (secao.id === id) return { tipo: 'secao', secao };
    for (const coluna of secao.colunas) {
      const bloco = coluna.blocos.find((b) => b.id === id);
      if (bloco) return { tipo: 'bloco', secao, bloco };
    }
  }
  return null;
}

const Campo = ({ rotulo, children }) => <label>{rotulo}{children}</label>;

function CamposBloco({ bloco, atualizar }) {
  const set = (campo) => (e) => atualizar({ [campo]: e.target.value });
  switch (bloco.tipo) {
    case 'titulo':
      return <>
        <Campo rotulo="Texto"><input value={bloco.texto || ''} onChange={set('texto')} /></Campo>
        <Campo rotulo="Nível (H1–H6)">
          <select value={bloco.nivel || 1} onChange={(e) => atualizar({ nivel: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>H{n}</option>)}
          </select>
        </Campo>
      </>;
    case 'paragrafo': case 'citacao':
      return <Campo rotulo="Texto"><textarea rows={4} value={bloco.texto || ''} onChange={set('texto')} /></Campo>;
    case 'botao': case 'botao_whatsapp':
      return <>
        <Campo rotulo="Texto"><input value={bloco.texto || ''} onChange={set('texto')} /></Campo>
        <Campo rotulo={bloco.tipo === 'botao_whatsapp' ? 'Número (com DDI)' : 'Link'}>
          <input value={bloco.tipo === 'botao_whatsapp' ? bloco.numero || '' : bloco.link || ''} onChange={set(bloco.tipo === 'botao_whatsapp' ? 'numero' : 'link')} />
        </Campo>
      </>;
    case 'imagem':
      return <>
        {bloco.src && <img src={bloco.src} alt="" style={{ width: '100%', borderRadius: 8, marginBottom: 4 }} />}
        <SeletorArquivo onEnviado={([m]) => atualizar({ src: m.url })}>Escolher arquivo</SeletorArquivo>
        <Campo rotulo="ou cole o link da imagem"><input value={bloco.src || ''} onChange={set('src')} placeholder="https://…" /></Campo>
        <Campo rotulo="Texto alternativo (acessibilidade)"><input value={bloco.alt || ''} onChange={set('alt')} /></Campo>
      </>;
    case 'galeria': {
      const imagens = bloco.imagens || [];
      const remover = (i) => atualizar({ imagens: imagens.filter((_, idx) => idx !== i) });
      return <>
        {imagens.length > 0 && (
          <div className="ai-thumbs">
            {imagens.map((img, i) => (
              <span key={i}><img src={img.src} alt="" /><button type="button" onClick={() => remover(i)}>×</button></span>
            ))}
          </div>
        )}
        <SeletorArquivo multiplo onEnviado={(midias) => atualizar({ imagens: [...imagens, ...midias.map((m) => ({ src: m.url, alt: '' }))] })}>
          Escolher arquivos
        </SeletorArquivo>
      </>;
    }
    case 'video':
      return <Campo rotulo="Link do vídeo (YouTube, Vimeo, TikTok, Drive...)">
        <input defaultValue={bloco.url || ''} onBlur={(e) => atualizar({ url: e.target.value, embedHtml: e.target.value ? videoEmbed(e.target.value) : '' })} />
      </Campo>;
    case 'mapa':
      return <Campo rotulo="Endereço"><input value={bloco.endereco || ''} onChange={set('endereco')} /></Campo>;
    case 'audio':
      return <>
        <SeletorArquivo aceita="audio/*" onEnviado={([m]) => atualizar({ src: m.url })}>Escolher arquivo de áudio</SeletorArquivo>
        <Campo rotulo="ou cole o link do áudio"><input value={bloco.src || ''} onChange={set('src')} /></Campo>
      </>;
    case 'espacador':
      return <Campo rotulo="Altura (px)"><input type="number" value={bloco.altura || 64} onChange={(e) => atualizar({ altura: Number(e.target.value) })} /></Campo>;
    case 'lista':
      return <Campo rotulo="Itens (um por linha)">
        <textarea rows={4} value={(bloco.itens || []).join('\n')} onChange={(e) => atualizar({ itens: e.target.value.split('\n') })} />
      </Campo>;
    case 'formulario':
      return <Campo rotulo="Texto do botão"><input value={bloco.textoBotao || ''} onChange={set('textoBotao')} /></Campo>;
    case 'html':
      return <Campo rotulo="HTML personalizado"><textarea rows={8} className="mono" value={bloco.conteudo || ''} onChange={set('conteudo')} /></Campo>;
    default:
      return <p className="muted">Este bloco não tem opções simples de conteúdo — edite via JSON em "Avançado" (em breve) ou peça ao assistente de IA.</p>;
  }
}

function CamposSecao({ secao, atualizar }) {
  const estilo = secao.estilo || {};
  const setEstilo = (campo, valor) => atualizar({ estilo: { ...estilo, [campo]: valor } });
  return <>
    <Campo rotulo="Cor de fundo">
      <input type="color" value={estilo.fundo?.valor?.startsWith('#') ? estilo.fundo.valor : '#ffffff'}
        onChange={(e) => setEstilo('fundo', { tipo: 'cor', valor: e.target.value })} />
    </Campo>
    <Campo rotulo="Cor do texto">
      <input type="color" value={estilo.texto || '#111111'} onChange={(e) => setEstilo('texto', e.target.value)} />
    </Campo>
    <Campo rotulo="Alinhamento">
      <select value={estilo.alinhamento || 'left'} onChange={(e) => setEstilo('alinhamento', e.target.value)}>
        <option value="left">Esquerda</option><option value="center">Centro</option><option value="right">Direita</option>
      </select>
    </Campo>
    <Campo rotulo="Espaçamento vertical — desktop (px)">
      <input type="number" value={estilo.padding?.desktop ?? 80} onChange={(e) => setEstilo('padding', { ...estilo.padding, desktop: Number(e.target.value) })} />
    </Campo>
    <Campo rotulo="Espaçamento vertical — celular (px)">
      <input type="number" value={estilo.padding?.mobile ?? 48} onChange={(e) => setEstilo('padding', { ...estilo.padding, mobile: Number(e.target.value) })} />
    </Campo>
    <Campo rotulo="Colunas lado a lado">
      <input type="number" min={1} max={6} value={estilo.colunasGrade || secao.colunas.length} onChange={(e) => setEstilo('colunasGrade', Number(e.target.value))} />
    </Campo>
    <Campo rotulo="Animação de entrada">
      <select value={secao.animacao?.entrada || ''} onChange={(e) => atualizar({ animacao: { ...secao.animacao, entrada: e.target.value || undefined } })}>
        <option value="">Nenhuma</option>
        <option value="fade-up">Surgir de baixo</option>
        <option value="fade-down">Surgir de cima</option>
        <option value="slide-left">Deslizar da direita</option>
        <option value="slide-right">Deslizar da esquerda</option>
        <option value="zoom">Zoom</option>
      </select>
    </Campo>
  </>;
}

export default function PropertiesPanel() {
  const secoes = useEditorStore((s) => s.secoes);
  const selecaoId = useEditorStore((s) => s.selecaoId);
  const atualizarSecao = useEditorStore((s) => s.atualizarSecao);
  const atualizarBloco = useEditorStore((s) => s.atualizarBloco);

  if (!selecaoId) return <aside className="ed-right"><p className="muted">Selecione uma seção ou bloco para editar.</p></aside>;
  const achado = acharNoSelecionado(secoes, selecaoId);
  if (!achado) return <aside className="ed-right"><p className="muted">Nada selecionado.</p></aside>;

  return (
    <aside className="ed-right">
      {achado.tipo === 'bloco' ? (
        <>
          <h3>Bloco: {achado.bloco.tipo}</h3>
          <div className="stack"><CamposBloco bloco={achado.bloco} atualizar={(a) => atualizarBloco(achado.bloco.id, a)} /></div>
          <h3>Seção</h3>
          <div className="stack"><CamposSecao secao={achado.secao} atualizar={(a) => atualizarSecao(achado.secao.id, a)} /></div>
        </>
      ) : (
        <>
          <h3>Seção: {achado.secao.tipo}</h3>
          <div className="stack"><CamposSecao secao={achado.secao} atualizar={(a) => atualizarSecao(achado.secao.id, a)} /></div>
        </>
      )}
    </aside>
  );
}
