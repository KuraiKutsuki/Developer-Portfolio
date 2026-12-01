/**
 * The home page's sections, in page order. Each section is a `<section id>`; the nav links to them.
 * The tab says what a recruiter looks for; the ids keep the System's names.
 */
export const sections = [
  { id: "quests", label: "Projects" },
  { id: "titles", label: "Awards" },
  { id: "guild", label: "Experience" },
  { id: "skills", label: "Skills" },
  { id: "contact", label: "Contact" },
] as const;
