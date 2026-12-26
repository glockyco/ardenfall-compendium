/** The steps that a pin stands for. Several at one spot share it, such as `1, 3`. */
export const labelsOf = (label: string): string[] => label.split(", ");
