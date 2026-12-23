export const origin = "https://ardenfall.compendiums.org";
export const siteName = "Ardenfall Compendium";

/** Every page that search engines may index. The sitemap and the tests read this list. */
export const pages = ["/", "/quests/between-a-rock-and-a-hard-place"] as const;
export const guidePath = pages[1];

export const reportUrl = "https://github.com/glockyco/ardenfall-compendium/issues/new";

export const gameLinks = [
  { name: "Ardenfall on Steam", href: "https://store.steampowered.com/app/1154960/Ardenfall/" },
  {
    name: "Free Demo on Steam",
    href: "https://store.steampowered.com/app/1837770/Ardenfall_Demo/",
  },
  { name: "Ardenfall Discord", href: "https://discord.com/invite/cWHusrm" },
];

/** The other compendiums, as compendiums.org lists them. */
export const compendiums = [
  { name: "Afallon", href: "https://afallon.compendiums.org" },
  { name: "Ancient Kingdoms", href: "https://ancient-kingdoms.compendiums.org" },
  { name: "Erenshor", href: "https://erenshor.compendiums.org" },
  { name: "Idle Raiders", href: "https://idle-raiders.compendiums.org" },
  { name: "The Bloodline", href: "https://the-bloodline.compendiums.org" },
];
