export default function OwnerStatCard({ icon: Icon, label, value, note }) {
  return (
    <article className="owner-stat-card">
      <span className="owner-stat-icon"><Icon size={18} aria-hidden="true" /></span>
      <div>
        <p>{label}</p>
        <strong>{Number(value ?? 0).toLocaleString("en-IN")}</strong>
        {note && <small>{note}</small>}
      </div>
    </article>
  );
}
