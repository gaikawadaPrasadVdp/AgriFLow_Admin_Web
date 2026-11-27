/**
 * Unit Conversion Utilities
 * Standard: 1 Quintal = 100 Kilograms (kg)
 */

export const quintalsToKg = (quintals: number | string | null | undefined): number => {
  if (quintals === null || quintals === undefined || quintals === '') return 0;
  const val = typeof quintals === 'string' ? parseFloat(quintals) : quintals;
  return isNaN(val) ? 0 : val * 100;
};

export const kgToQuintals = (kg: number | string | null | undefined, decimals: number = 2): number => {
  if (kg === null || kg === undefined || kg === '') return 0;
  const val = typeof kg === 'string' ? parseFloat(kg) : kg;
  if (isNaN(val)) return 0;
  const qtl = val / 100;
  return decimals !== undefined ? parseFloat(qtl.toFixed(decimals)) : qtl;
};

export const formatQuintals = (kg: number | string | null | undefined, decimals: number = 2): string => {
  return `${kgToQuintals(kg, decimals).toLocaleString('en-IN')} Quintals`;
};

export const formatQtl = (kg: number | string | null | undefined, decimals: number = 1): string => {
  return `${kgToQuintals(kg, decimals)} Qtl`;
};

export default {
  quintalsToKg,
  kgToQuintals,
  formatQuintals,
  formatQtl
};
