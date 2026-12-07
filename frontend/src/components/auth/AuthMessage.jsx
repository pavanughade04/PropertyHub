import { CircleAlert, CircleCheck } from "lucide-react";

export function AuthError({ children }) {
  if (!children) return null;
  return <p className="auth-message auth-message-error" role="alert"><CircleAlert size={16} />{children}</p>;
}

export function AuthSuccess({ children }) {
  if (!children) return null;
  return <p className="auth-message auth-message-success" role="status"><CircleCheck size={16} />{children}</p>;
}
