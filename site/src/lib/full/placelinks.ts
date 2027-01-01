/** The page of a place. */
export const placePath = ({ address }: { readonly address: string }): string =>
  `/places/${address}`;
