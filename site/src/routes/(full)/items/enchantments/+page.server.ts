import { basics } from "#lib/full/documents.server.ts";
import { enchantments, purposes } from "#lib/full/enchantments.server.ts";

export const load = () => ({ enchantments, purposes, below: basics.belowSkill.enchantments });
