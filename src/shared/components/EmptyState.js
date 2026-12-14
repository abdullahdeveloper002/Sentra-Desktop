// What a page shows when there is nothing on it yet: say why, and what to do.
export default function EmptyState({ Icon, title, text, children }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon size={22} /></span>
      <h2>{title}</h2>
      <p>{text}</p>
      {children && <div className="btn-row">{children}</div>}
    </div>
  );
}
