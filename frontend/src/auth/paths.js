export function roleHome(role) {
  if (role === "admin") return "/admin/portal";
  if (role === "owner") return "/owner/dashboard";
  return "/customer/dashboard";
}
