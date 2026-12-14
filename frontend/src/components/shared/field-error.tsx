/**
 * GEN-02: a validation message shown under the field it belongs to. Pair it with
 * `aria-invalid` and `aria-describedby={id}` on the input so screen readers read
 * the message with the field; `role="alert"` announces it when it first appears.
 */
export function FieldError({ id, message }: { id: string; message?: string | null }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs leading-snug text-status-danger">
      {message}
    </p>
  );
}
