const links = [
  { id: 'sites', href: '#/', label: 'Sites' },
  { id: 'media', href: '#/midia', label: 'Biblioteca de mídia' },
  { id: 'inbox', href: '#/mensagens', label: 'Mensagens' },
];

export default function Shell({ active, children, onSair }) {
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand"><span className="brand-mark" />Builder</div>
        <nav>
          {links.map((l) => (
            <a key={l.id} href={l.href} className={active === l.id ? 'on' : ''}>{l.label}</a>
          ))}
          {onSair && <button className="ghost" onClick={onSair} style={{ marginTop: 12 }}>Sair</button>}
        </nav>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
