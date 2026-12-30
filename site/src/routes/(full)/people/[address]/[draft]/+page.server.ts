import { names, people } from "#lib/full/documents.server.ts";
import { personAt } from "#lib/full/people.server.ts";
import { talkAt } from "#lib/full/talk.server.ts";

// Three drafts of the part about what someone says, for a decision. `talk` is the page that the third one leads to.
const drafts = ["folds", "open", "excerpt", "talk"] as const;
type Draft = (typeof drafts)[number];

export const entries = () =>
  [...people.values()]
    .filter(({ talk }) => talk !== null)
    .flatMap(({ address }) => drafts.map((draft) => ({ address, draft })));

export const load = ({ params }: { params: { address: string; draft: string } }) => ({
  ...personAt(params.address),
  names,
  draft: params.draft as Draft,
  talk: talkAt(params.address),
});
