import { basics } from "#lib/full/documents.server.ts";
import { enchantments } from "#lib/full/enchantments.server.ts";

export const load = () => ({ enchantments, below: basics.belowSkill.enchantments });
