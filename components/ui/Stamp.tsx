/** A rubber stamp that thuds onto the page. */
export default function Stamp({
  children,
  rotate = -8,
  delay = 300,
  className = "",
  color,
  label,
}: {
  children: React.ReactNode;
  rotate?: number;
  delay?: number;
  className?: string;
  color?: string;
  label?: string;
}) {
  return (
    <span
      aria-label={label}
      role={label ? "img" : undefined}
      className={`stamp thud ${className}`}
      style={{ "--r": `${rotate}deg`, "--d": `${delay}ms`, ...(color ? { color } : {}) } as React.CSSProperties}
    >
      {children}
    </span>
  );
}
