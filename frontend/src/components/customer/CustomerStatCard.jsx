export default function CustomerStatCard({ label, value, icon: Icon, detail }) {
  return (
    <article className="customer-stat-card">
      <span className="customer-stat-icon"><Icon size={18} aria-hidden="true" /></span>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        {detail && <small>{detail}</small>}
      </div>
    </article>
  );
}
