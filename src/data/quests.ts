/** The home page’s Quests section: its title, and the lines Yuzu, the guild’s receptionist, says about it.
    She speaks about Tan in the third person. Each list rotates, so repeats come late. */
export const questsSection = {
  title: "Cleared Quests",
  plain: "Projects",
  /** The placard on her counter while she's away (her live model hasn't started loading yet). */
  away: { sign: "Back in a moment!", note: "Guild reception" },
  // draft: every line below, for the user to rewrite.
  lines: {
    welcome: "Welcome to the guild! I’m Yuzu, the receptionist. These are Tan’s cleared quests (projects): pick one and I’ll tell you about it.",
    welcomeBack: "Welcome back! The quest board is right where you left it.",
    next: [
      "Here are the next ones on the board.",
      "A few more cleared quests. Point at one and I’ll tell you about it.",
      "More from the board. Each one has a full record inside.",
    ],
    showAll: "Here’s the whole board, every quest Tan has cleared.",
    showFewer: "Back to a few at a time, then.",
    idle: [
      "Take your time. Each quest has a full record inside.",
      "If one catches your eye, open it. The dossier tells the whole story.",
      "The S-rank quests are the hardest Tan has cleared.",
      "Tan’s skills grow with every quest on this board.",
    ],
    clickHead: [
      "Oh! My hair’s fine, thank you.",
      "Is something on my head? I’ll check later.",
      "Careful, I only just tidied up.",
    ],
    // A tap on her face (her cheeks, eyes, nose or mouth): startled, then polite.
    clickFace: [
      "Eep! Was that my cheek? Please don’t poke the receptionist.",
      "Oh! Is there something on my face?",
      "My face isn’t a button, you know. The quest cards are, though.",
    ],
    // A poke at her body: she's on duty and a little annoyed, never flustered.
    clickBody: [
      "Hey! Hands to yourself, please. The quests are on the board.",
      "Excuse me! I’m on duty here.",
      "That’s not a quest. The board’s right over there.",
      "Ahem. Personal space, please. Ask me about a quest instead.",
    ],
    // Voice clips, once recorded, keyed by the exact line they say: paths in Yuzu's assets project
    // (PUBLIC_GUIDE_URL), e.g. { "Back to a few at a time, then.": "voice/show-fewer.mp3" }.
    voice: {},
  } satisfies {
    welcome: string;
    welcomeBack: string;
    next: string[];
    showAll: string;
    showFewer: string;
    idle: string[];
    clickHead: string[];
    clickFace: string[];
    clickBody: string[];
    voice: Record<string, string>;
  },
};
