import { guesses, guessPage } from "#lib/full/guesses.server.ts";

// No publication writes pictures for it so far, and then there is no such page.
export const prerender = guesses.length > 0;
export const load = guessPage;
