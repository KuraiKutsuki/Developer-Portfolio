// Every line Zest speaks lives here, always in square brackets.
export const zest = {
  questsEmpty: "[No quests cleared. The Player's record awaits.]",
  skillsEmpty: "[No skills registered.]",
  /** The gate intro's question, split so the caller can wrap `guest` (system) and `player` (player) in Keywords. */
  gateQuestion: { before: "[A ", guest: "guest", middle: " has reached the gate to the ", player: "Player's", after: " records. Enter?]" },
  gateError: "[Error. That option is unavailable.]",
  mobileNotice: "[Mobile device detected. Effects reduced.]",
  /** Shown while Yuzu's live model loads (Quests section, desktop at Full). */
  summoning: "[Summoning the guide…]",
};
