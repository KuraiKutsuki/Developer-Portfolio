export const player = {
  name: "Asthan Eilexer Patanao",
  handle: "TAN",
  className: "Full Stack Developer",
  // The Player's rank on the character card; each letter is drawn a step smaller than the last.
  rank: "SSS",
  origin: "Ligao City, Albay · BSIT, Bicol University",
  status: "Open to OJT & internships",
  // The card's award strip: the event, then the award.
  title: { name: "NASA Space Apps 2026", award: "Grand Champion" },
  // `tag` is the colored pill before each ability on the card: "Passive", "Active" or "Special".
  abilities: [
    { tag: "Passive", name: "Pitcher", text: "Pitched SARO at two hackathons, winning 1st Runner-Up at AI4AI 2026." },
    { tag: "Active", name: "Team Lead", text: "Led the MerkadoGO capstone and wrote its manuscript." },
  ],
  contact: {
    email: "asthanpatanao29@gmail.com",
    github: "https://github.com/KuraiKutsuki",
    linkedin: "https://www.linkedin.com/in/asthan-patanao-437a07372/",
  },
  resume: "/resume.pdf",
} as const;
