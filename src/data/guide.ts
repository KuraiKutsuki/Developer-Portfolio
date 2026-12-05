import { guideAsset } from "../lib/guide";

// Yuzu's model files live in the private portfolio-guide project; locally /live2d is a junction to them.
export const GUIDE_BASE: string = import.meta.env.PUBLIC_GUIDE_URL || "/live2d";
export const GUIDE_MODEL = guideAsset(GUIDE_BASE, "haru/haru_greeter_t05.model3.json");
export const GUIDE_STILL = guideAsset(GUIDE_BASE, "haru/still.webp");
// Loaded at runtime from Live2D's own host, never bundled (its license).
export const CUBISM_CORE_URL = "https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js";
export const GUIDE_CREDIT = "This content uses sample data owned and copyrighted by Live2D Inc.";
