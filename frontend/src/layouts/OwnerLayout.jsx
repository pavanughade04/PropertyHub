import OwnerSidebar from "../components/owner/OwnerSidebar.jsx";

export default function OwnerLayout({ eyebrow, title, description, actions, hideHeading = false, children }) {
  return (
    <section className="owner-page">
      <div className="container">
        {!hideHeading && (
          <header className="owner-page-heading">
            <div>
              <p className="eyebrow">{eyebrow || "Owner workspace"}</p>
              <h1>{title}</h1>
              {description && <p>{description}</p>}
            </div>
            {actions && <div className="owner-page-actions">{actions}</div>}
          </header>
        )}
        <div className="owner-layout">
          <OwnerSidebar />
          <div className="owner-content">{children}</div>
        </div>
      </div>
    </section>
  );
}
