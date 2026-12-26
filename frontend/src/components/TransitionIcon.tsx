const PATHS = {
  people:
    "M15 21V19Q15 15 8.5 15T2 19V21M12 7.5A3.5 3.5 0 1 1 5 7.5A3.5 3.5 0 1 1 12 7.5M16 4Q22 7 16 11M17 15Q22 15 22 21",
  check:
    "M17 3H6Q3 3 3 6V18Q3 21 6 21H18Q21 21 21 18V11M8 10L12 14L22 4",
  clock: "M12 7V12L16 14M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12",
  alert: "M12 8V13M12 17V17.1M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12",
  list: "M4 6H5M4 12H5M4 18H5M10 6H21M10 12H21M10 18H21",
  chart: "M4 5V20H21M9 15V11M14 15V5M19 15V8",
  plus: "M5 12H19M12 5V19",
} as const;

export type TransitionIconName = keyof typeof PATHS;

export function TransitionIcon({
  name,
  className,
}: {
  name: TransitionIconName;
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
