import { guesses, guessPage } from "#lib/full/guesses.server.ts";

// Without pictures for it there is no such page.
export const prerender = guesses.length > 0;
export const load = guessPage;
