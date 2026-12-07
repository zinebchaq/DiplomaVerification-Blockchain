export function shortenAddress(value: string, chars = 6): string {
  if (!value) {
    return "";
  }
  if (value.length <= chars * 2 + 3) {
    return value;
  }
  return `${value.slice(0, chars + 2)}…${value.slice(-chars)}`;
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat("fr-FR").format(value);
}
