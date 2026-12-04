import { videoEmbed } from '../video.js';

// Espelha server/renderer/blockTypes.js, em React, para o preview ao vivo no editor.
export const blockRenderers = {
  titulo: (b) => { const Tag = `h${Math.min(6, Math.max(1, b.nivel || 1))}`; return <Tag className="bl-titulo">{b.texto || 'Escreva um título'}</Tag>; },
  paragrafo: (b) => <p className="bl-paragrafo">{b.texto || 'Escreva seu texto aqui.'}</p>,
  citacao: (b) => <blockquote className="bl-citacao"><p>“{b.texto}”</p>{b.autor && <footer>{b.autor}</footer>}</blockquote>,
  lista: (b) => <ul className="bl-lista">{(b.itens || []).map((i, idx) => <li key={idx}>{i}</li>)}</ul>,
  botao: (b) => <a className="bl-botao" href={b.link || '#'} onClick={(e) => e.preventDefault()}>{b.texto || 'Clique aqui'}</a>,
  espacador: (b) => <div className="bl-espacador" style={{ height: Number(b.altura) || 64 }} />,
  divisor: () => <hr className="bl-divisor" />,
  imagem: (b) => <img className="bl-imagem" src={b.src || 'https://placehold.co/800x500'} alt={b.alt || ''} />,
  galeria: (b) => <div className="bl-galeria">{(b.imagens?.length ? b.imagens : Array.from({ length: 4 }, () => ({ src: 'https://placehold.co/600x600' }))).map((i, idx) => <img key={idx} src={i.src} alt={i.alt || ''} />)}</div>,
  video: (b) => <div className="bl-video" dangerouslySetInnerHTML={{ __html: b.url ? videoEmbed(b.url) : '<p>Clique para colar o link do vídeo.</p>' }} />,
  audio: (b) => <audio className="bl-audio" controls src={b.src} />,
  mapa: (b) => <iframe className="bl-mapa" title="mapa" src={`https://maps.google.com/maps?q=${encodeURIComponent(b.endereco || '')}&output=embed`} />,
  tabela: (b) => (
    <table className="bl-tabela">
      <thead><tr>{(b.colunas || ['Coluna 1', 'Coluna 2']).map((c, i) => <th key={i}>{c}</th>)}</tr></thead>
      <tbody>{(b.linhas || [['Valor', 'Valor']]).map((l, i) => <tr key={i}>{l.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody>
    </table>
  ),
  tabela_precos: (b) => (
    <div className="bl-precos">{(b.planos || []).map((p, i) => (
      <div className={`plano${p.destaque ? ' destaque' : ''}`} key={i}>
        <h3>{p.nome}</h3><p className="preco">{p.preco}<small>{p.periodo || '/mês'}</small></p>
        <ul>{(p.itens || []).map((it, j) => <li key={j}>{it}</li>)}</ul>
        <a className="bl-botao" href={p.link || '#'} onClick={(e) => e.preventDefault()}>{p.botao || 'Assinar'}</a>
      </div>
    ))}</div>
  ),
  depoimentos: (b) => <div className="bl-depoimentos">{(b.itens || []).map((d, i) => <blockquote key={i}><p>“{d.texto}”</p><footer>{d.foto && <img src={d.foto} alt="" />}<strong>{d.nome}</strong></footer></blockquote>)}</div>,
  faq: (b) => <div className="bl-faq">{(b.itens || []).map((f, i) => <details key={i}><summary>{f.pergunta}</summary><p>{f.resposta}</p></details>)}</div>,
  numeros: (b) => <div className="bl-numeros">{(b.itens || []).map((n, i) => <div key={i}><strong>{n.valor}</strong><span>{n.rotulo}</span></div>)}</div>,
  icone_texto: (b) => <div className="bl-icone-texto"><span className="icone">{b.icone || '★'}</span><div><h4>{b.titulo}</h4><p>{b.texto}</p></div></div>,
  formulario: (b) => (
    <form className="bl-formulario" onSubmit={(e) => e.preventDefault()}>
      {(b.campos || []).map((c, i) => c.tipo === 'textarea'
        ? <textarea key={i} placeholder={c.rotulo} rows={4} readOnly />
        : <input key={i} type={c.tipo || 'text'} placeholder={c.rotulo} readOnly />)}
      <button type="button">{b.textoBotao || 'Enviar'}</button>
    </form>
  ),
  botao_whatsapp: (b) => <a className="bl-whatsapp" onClick={(e) => e.preventDefault()} href="#">{b.texto || 'Falar no WhatsApp'}</a>,
  contagem_regressiva: (b) => <div className="bl-contagem">Contagem até {b.ate || '—'}</div>,
  html: (b) => <div className="bl-html" dangerouslySetInnerHTML={{ __html: b.conteudo || '' }} />,
};

export function RenderBloco({ bloco }) {
  const fn = blockRenderers[bloco.tipo];
  return fn ? fn(bloco) : <div>Bloco desconhecido: {bloco.tipo}</div>;
}
