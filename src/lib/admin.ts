/** Holds the administrator's session. The counts leave out browsers that have it. */
export const SESSION_COOKIE = "vithana_admin";

/** Administrator sections. Add each one in the part that builds its page. */
export const adminSections: readonly { href: string; label: string }[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/gems", label: "Gems" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/enquiries", label: "Enquiries" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/media", label: "Media" },
  { href: "/admin/imports", label: "Spreadsheets" },
  { href: "/admin/content", label: "Content" },
  { href: "/admin/privacy", label: "Personal data" },
  { href: "/admin/settings", label: "Settings" },
];
