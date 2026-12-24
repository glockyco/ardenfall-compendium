export const origin = "https://ardenfall.compendiums.org";
export const siteName = "Ardenfall Compendium";

/** Every page that search engines may index. The sitemap and the tests read this list. */
export const pages = ["/", "/quests/between-a-rock-and-a-hard-place"] as const;
export const guidePath = pages[1];

export const reportUrl = "https://github.com/glockyco/ardenfall-compendium/issues/new";
export const supportUrl = "https://ko-fi.com/wowmuch";
export const demoUrl = "https://store.steampowered.com/app/1837770/Ardenfall_Demo/";
export const gameUrl = "https://store.steampowered.com/app/1154960/Ardenfall/";
export const discordUrl = "https://discord.com/invite/cWHusrm";
export const pressKitUrl = "https://ardenfall.com/press-kit";

/** The other compendiums, as compendiums.org lists them. */
export const compendiums = [
  { name: "Afallon", href: "https://afallon.compendiums.org" },
  { name: "Ancient Kingdoms", href: "https://ancient-kingdoms.compendiums.org" },
  { name: "Erenshor", href: "https://erenshor.compendiums.org" },
  { name: "Idle Raiders", href: "https://idle-raiders.compendiums.org" },
  { name: "The Bloodline", href: "https://the-bloodline.compendiums.org" },
];
