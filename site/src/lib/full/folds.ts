/** Opens what is folded where an address leads, such as a result of the search. */
export function openFold(id: string): void {
  const part = id ? document.getElementById(id) : null;
  if (part?.matches(".fold")) part.querySelector("details")!.open = true;
}
