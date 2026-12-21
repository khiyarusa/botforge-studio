interface ProgressCreatureProps {
  label?: string;
  size?: "small" | "medium";
  /** Use inside a control that already has its own accessible status/label. */
  decorative?: boolean;
}

/**
 * A friendly little progress blob used instead of spinners while the studio
 * checks, generates or fetches something. Purely decorative when embedded in
 * an already-labelled control; otherwise it announces its label politely.
 */
export function ProgressCreature({
  label,
  size = "small",
  decorative = false,
}: ProgressCreatureProps) {
  const announce = !decorative && Boolean(label);
  return (
    <span
      className={`progress-creature progress-creature-${size}`}
      role={announce ? "status" : undefined}
      aria-live={announce ? "polite" : undefined}
      aria-hidden={announce ? undefined : true}
      data-testid={decorative ? undefined : "progress-creature"}
    >
      <span className="creature-blob" aria-hidden="true">
        <span className="creature-eye" />
        <span className="creature-eye" />
      </span>
      {label && !decorative ? <span>{label}</span> : null}
    </span>
  );
}
