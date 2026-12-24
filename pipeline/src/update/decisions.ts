import Ajv2020 from "ajv/dist/2020";
import type { AcceptedFinding } from "../snapshot/findings.ts";

const text = { type: "string", minLength: 1 };
const SCHEMA = {
  type: "array",
  items: {
    type: "object",
    additionalProperties: false,
    required: ["rule", "subjects", "reason"],
    properties: {
      rule: text,
      subjects: { type: "array", minItems: 1, items: text },
      reason: text,
    },
  },
};

/** What a person decided about one update. The file has to exist, and it starts as an empty list. */
export async function readDecisions(path: string): Promise<AcceptedFinding[]> {
  const content: unknown = await Bun.file(path).json();
  const validate = new Ajv2020().compile<AcceptedFinding[]>(SCHEMA);
  if (validate(content)) return content;
  const [error] = validate.errors ?? [];
  throw new Error(`${path}${error?.instancePath}: ${error?.message}`);
}
