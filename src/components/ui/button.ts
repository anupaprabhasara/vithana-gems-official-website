const base =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 px-6 py-2.5 text-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";

/** Class names for a button, or for a link that should look like one. */
export const buttonStyles = {
  primary: `${base} bg-navy text-white hover:bg-navy/85`,
  secondary: `${base} border border-navy text-navy hover:bg-mist`,
  /** Sits on navy. */
  onNavy: `${base} bg-white text-navy hover:bg-white/85`,
};

export const textLinkStyles =
  "underline decoration-gold decoration-2 underline-offset-4 hover:decoration-navy";

/** A text link that stands on its own, with room for a finger. */
export const actionLinkStyles = `${textLinkStyles} inline-flex min-h-11 min-w-11 items-center wrap-anywhere`;
