import { useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";

export default function PasswordField({
  id,
  label = "Password",
  value,
  onChange,
  autoComplete = "current-password",
  minLength,
  required = true,
  hint,
  error,
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
      <div className="password-input-wrap">
        <LockKeyhole size={16} aria-hidden="true" />
        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={72}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={[hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined}
        />
        <button
          className="password-visibility"
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          onClick={() => setVisible((shown) => !shown)}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {hint && <small id={`${id}-hint`} className="auth-field-hint">{hint}</small>}
      {error && <small id={`${id}-error`} className="auth-field-hint">{error}</small>}
    </div>
  );
}
