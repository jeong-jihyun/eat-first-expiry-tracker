export function Field({ name, label, error, hint, value, area, rows = 5, ...rest }: { name: string; label: string; error?: string; hint?: string; value?: string; area?: boolean; rows?: number; inputMode?: "numeric" | "text"; placeholder?: string }) {
  const p = { id: name, name, defaultValue: value, "aria-invalid": error ? (true as const) : undefined, "aria-describedby": error || hint ? `${name}-h` : undefined, ...rest };
  return <div className="pfield"><label htmlFor={name}>{label}</label>{area ? <textarea rows={rows} {...p} /> : <input autoComplete="off" {...p} />}{(error || hint) && <p id={`${name}-h`} className={error ? "ferr" : "hint"}>{error ?? hint}</p>}</div>;
}
