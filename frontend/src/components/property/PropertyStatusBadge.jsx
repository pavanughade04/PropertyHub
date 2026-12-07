const statusLabels = {
  draft: "Draft",
  pending: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
  active: "Active",
  inactive: "Inactive",
  sold: "Sold",
  rented: "Rented",
};

export default function PropertyStatusBadge({ status }) {
  return <span className={`pm-status pm-status-${status}`}>{statusLabels[status] ?? status}</span>;
}
