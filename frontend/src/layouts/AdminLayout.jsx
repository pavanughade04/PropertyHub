import AdminSidebar from "../components/admin/AdminSidebar.jsx";

export default function AdminLayout({ title, description, actions, children }) {
  return (
    <section className="admin-page">
      <div className="container">
        <header className="admin-page-heading">
          <div><p className="eyebrow">Private administration</p><h1>{title}</h1>{description && <p>{description}</p>}</div>
          {actions && <div className="admin-page-actions">{actions}</div>}
        </header>
        <div className="admin-layout">
          <AdminSidebar />
          <div className="admin-content">{children}</div>
        </div>
      </div>
    </section>
  );
}
