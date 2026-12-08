export function AdminFrame({ kicker, title, hint, extra, children }) {
  return (
    <div className="admin-section">
      <div className="admin-section-top">
        <div>
          <div className="admin-kicker">{kicker}</div>
          <h1 className="admin-section-title">{title}</h1>
          {hint ? <p className="admin-section-hint">{hint}</p> : null}
        </div>
        <div className="admin-section-side">
          {extra}
          <span className="admin-online">Онлайн</span>
        </div>
      </div>
      {children}
    </div>
  );
}

export function AdminCard({ title, hint, extra, children }) {
  return (
    <section className="admin-panel">
      <div className="admin-panel-head">
        <div>
          <h2>{title}</h2>
          {hint ? <p>{hint}</p> : null}
        </div>
        {extra}
      </div>
      {children}
    </section>
  );
}
