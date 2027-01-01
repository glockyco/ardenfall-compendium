export const origin = "https://ardenfall.compendiums.org";
export const siteName = "Ardenfall Compendium";
/** The pages that need no documents. `indexed.server.ts` adds the others for the sitemap. */
export const pages = ["/", "/game-mechanics", "/about", "/demo-guide"] as const;
/** The quest that home shows with its endings. */
export const guidePath = "/quests/between-a-rock-and-a-hard-place";
/**
 * What the game never explains, such as what a crime costs. Links to a part of it take `ruleUrl` in `statlinks.ts`.
 */
export const rulesRoute = pages[1];
export const aboutPath = pages[2];
/** All chosen pictures of the game. The icons of items lie below `/pictures`. */
export const galleryPath = "/gallery";
export const galleryName = "Pictures";
/** The game with the pictures of places. */
export const guessPath = "/guess-the-place";
export const guessName = "Guess the place";
/** The way through the whole Demo. Pages link to it by `demoPath` in `build.ts`. */
export const demoRoute = pages[3];
/** The pages that tell of the Demo alone. */
export const demoPages: readonly string[] = [demoRoute];

export const reportUrl =
  "https://github.com/glockyco/ardenfall-compendium-feedback/issues/new?template=mistake.yml";
export const supportUrl = "https://ko-fi.com/wowmuch";
/** Leads to a chat with wow_much on Discord. */
export const contactUrl = "https://ancient-kingdoms.compendiums.org/contact";
export const demoUrl = "https://store.steampowered.com/app/1837770/Ardenfall_Demo/";
export const gameUrl = "https://store.steampowered.com/app/1154960/Ardenfall/";
/** Our guide in the hub of the game. A comment on it reaches wow_much too. */
export const guideUrl = "https://steamcommunity.com/sharedfiles/filedetails/?id=3865831848";
export const discordUrl = "https://discord.com/invite/cWHusrm";

/** The main page of all compendiums. */
export const compendiumsUrl = "https://compendiums.org/";
/** The other compendiums, as compendiums.org lists them. */
export const compendiums = [
  { name: "Afallon", href: "https://afallon.compendiums.org" },
  { name: "Ancient Kingdoms", href: "https://ancient-kingdoms.compendiums.org" },
  { name: "Erenshor", href: "https://erenshor.compendiums.org" },
  { name: "Idle Raiders", href: "https://idle-raiders.compendiums.org" },
  { name: "The Bloodline", href: "https://the-bloodline.compendiums.org" },
];
