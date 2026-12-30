// The site says the two sentences apart, because the chance differs from place to place and what to do about it doesn't.

/** On how many days something is there, such as `14% chance to be there each day.` */
export const chanceEachDay = (share: string): string => `${share} chance to be there each day.`;
/** What a player does on the other days. */
export const TRY_AGAIN = "If nobody is there, come back the next day.";
