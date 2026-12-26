// The site uses it in the browser too, so it stands apart from what needs Node.

/**
 * Where something is, by the name of a spot: `in Westford`, `north of Westford` or `near Old Mill`. Some spots have the
 * name of who stands there, and nobody is in a merchant.
 */
export function atPlace(name: string): string {
  if (/^(?:Near|High above|[A-Z][a-z]+ of) /.test(name))
    return `${name.charAt(0).toLowerCase()}${name.slice(1)}`;
  return / (?:Merchant|Trader)$/.test(name) ? `at the ${name}` : `in ${name}`;
}
