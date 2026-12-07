import CustomerSidebar from "../components/customer/CustomerSidebar.jsx";

export default function CustomerLayout({ eyebrow, title, description, actions, children }) {
  return (
    <section className="customer-page">
      <div className="container">
        <header className="customer-page-heading">
          <div>
            <p className="eyebrow">{eyebrow || "Customer workspace"}</p>
            <h1>{title}</h1>
            {description && <p>{description}</p>}
          </div>
          {actions && <div className="customer-page-actions">{actions}</div>}
        </header>
        <div className="customer-layout">
          <CustomerSidebar />
          <div className="customer-content">{children}</div>
        </div>
      </div>
    </section>
  );
}
