// Every line Zest speaks lives here, always in square brackets.
export const zest = {
  /** Split so the caller can wrap `level` in a player Keyword (the level is the Player's, so tangerine). */
  statusCheck: (level: number) => ({ before: "[Status check complete. The Player is ", level: `Lv. ${level}`, after: ".]" }),
  questsEmpty: "[No quests cleared. The Player's record awaits.]",
  skillsEmpty: "[No skills registered.]",
  /** The gate intro's question, split so the caller can wrap `guest` (system) and `player` (player) in Keywords. */
  gateQuestion: { before: "[A ", guest: "guest", middle: " has reached the gate to the ", player: "Player's", after: " records. Enter?]" },
  gateError: "[Error. That option is unavailable.]",
  mobileNotice: "[Mobile device detected. Effects reduced.]",
};
