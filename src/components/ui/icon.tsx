const paths = {
  menu: "M3 7h18M3 12h18M3 17h18",
  down: "M6 9.5l6 6 6-6",
  previous: "M14.5 6l-6 6 6 6",
  next: "M9.5 6l6 6-6 6",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  close: "M5 5l14 14M19 5L5 19",
  filter: "M4 7h16M7 12h10M10 17h4",
  search: "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L21 21",
  wishlist:
    "M12 20.5C5 15.8 3 12.5 3 9a4.7 4.7 0 0 1 9-2 4.7 4.7 0 0 1 9 2c0 3.5-2 6.8-9 11.5z",
  compare: "M12 4v16M7 20h10M4.5 7.5h15M5.5 7.5L3 14h5zM18.5 7.5L16 14h5z",
};

export type IconName = keyof typeof paths;

/** Decorative only: the control around it carries the name. */
export function Icon({ name, filled = false }: { name: IconName; filled?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5 flex-none"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
