import { useId, type ComponentProps, type ReactNode } from "react";
import { Icon } from "./icon";

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  /** Shown after the label of a field that may be left empty. */
  marker?: string;
};

const control =
  "min-h-11 w-full border bg-white px-3 py-2 text-navy placeholder:text-slate";
const outline = (error?: string) =>
  error ? "border-danger" : "border-control";

/** Links the hint and error to the control for screen readers. */
function useField({ hint, error }: FieldProps, givenId?: string) {
  const generated = useId();
  const id = givenId ?? generated;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`]
    .filter(Boolean)
    .join(" ");
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy || undefined,
  };
}

function Field({
  id,
  label,
  hint,
  error,
  marker = "optional",
  required,
  children,
}: FieldProps & { id: string; required?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
        {!required && marker && (
          <span className="font-normal text-slate"> ({marker})</span>
        )}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-slate">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} className="font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  hint,
  error,
  marker,
  ...input
}: FieldProps & ComponentProps<"input">) {
  const field = useField({ label, hint, error }, input.id);
  return (
    <Field {...{ label, hint, error, marker }} id={field.id} required={input.required}>
      <input
        type="text"
        {...input}
        {...field}
        className={`${control} ${outline(error)}`}
      />
    </Field>
  );
}

export function TextArea({
  label,
  hint,
  error,
  marker,
  ...input
}: FieldProps & ComponentProps<"textarea">) {
  const field = useField({ label, hint, error }, input.id);
  return (
    <Field {...{ label, hint, error, marker }} id={field.id} required={input.required}>
      <textarea
        rows={4}
        {...input}
        {...field}
        className={`${control} ${outline(error)}`}
      />
    </Field>
  );
}

export type Option = { value: string; label: string };

/** Always has a value, so it is never marked optional. */
export function SelectField({
  label,
  hint,
  error,
  options,
  ...input
}: FieldProps & ComponentProps<"select"> & { options: readonly Option[] }) {
  const field = useField({ label, hint, error }, input.id);
  return (
    <Field {...{ label, hint, error }} id={field.id} required>
      {/* Safari ignores the height of a select drawn in its own style. */}
      <div className="relative">
        <select
          {...input}
          {...field}
          className={`${control} appearance-none pr-10 ${outline(error)}`}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
          <Icon name="down" />
        </span>
      </div>
    </Field>
  );
}
