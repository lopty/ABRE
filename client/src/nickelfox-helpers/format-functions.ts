export const currencyFormat = (
  amount: number | bigint,
  options: Intl.NumberFormatOptions = {},
): string => {
  return `AED ${new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 3,
    minimumFractionDigits: 0,
    useGrouping: true,
    notation: 'standard',
    ...options,
  }).format(amount)}`;
};
