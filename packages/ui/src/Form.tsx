import { cloneElement, type InputHTMLAttributes, type ReactElement, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cx } from "./cx.ts";
import { Icon, type IconName } from "./Icon.tsx";

// The controls' look (Figma: 32 px, radius 6, surface/2, no border, Regular 13/19). The amber focus ring and the
// danger ring of an invalid control are proposed (not in Figma).
const CONTROL =
  "block w-full rounded-[6px] border-0 bg-surface-2 px-2.5 font-sans text-body text-fg placeholder:text-fg-muted " +
  "outline-none focus-visible:ring-1 focus-visible:ring-amber aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-danger " +
  "disabled:opacity-50 disabled:cursor-default";

export type InputProps = InputHTMLAttributes<HTMLInputElement> & { icon?: IconName };

/** A one-line text field, with an optional leading icon (a search field's magnifier). */
export function Input({ icon, className, ...rest }: InputProps) {
  if (!icon) return <input className={cx(CONTROL, "h-8", className)} {...rest} />;
  return (
    <span className="relative block">
      <Icon name={icon} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-muted" />
      <input className={cx(CONTROL, "h-8 pl-[34px]", className)} {...rest} />
    </span>
  );
}

/** A text area, 76 px tall unless `rows` says otherwise; it grows downwards when dragged. */
export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(CONTROL, "min-h-[76px] py-1.5 resize-y", className)} {...rest} />;
}

/** A drop-down list, with Figma's chevron. */
export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block">
      <select className={cx(CONTROL, "h-8 appearance-none pr-8 cursor-pointer", className)} {...rest}>
        {children}
      </select>
      <Icon name="chevD" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-muted" />
    </span>
  );
}

export type FieldProps = {
  /** The control's id: the label, hint and error are tied to it. */
  id: string;
  label: ReactNode;
  required?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
  /** One control (Input, Textarea, Select): Field gives it its id, `required`, `aria-invalid` and `aria-describedby`. */
  children: ReactElement<{ id?: string; required?: boolean; "aria-invalid"?: boolean; "aria-describedby"?: string }>;
  className?: string;
};

/** A labelled control (Figma: label SemiBold 12/16 text/secondary, an amber * when required), with a hint or an error. */
export function Field({ id, label, required, hint, error, children, className }: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined, errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;
  const control = cloneElement(children, { id, required: required || undefined, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy });
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="flex items-center gap-1 text-label text-fg-secondary">
        {label}
        {required && <span aria-hidden="true" className="text-amber">*</span>}
      </label>
      {control}
      {error && <p id={errorId} className="m-0 text-small text-danger">{error}</p>}
      {hint && <p id={hintId} className="m-0 text-small text-fg-muted">{hint}</p>}
    </div>
  );
}
