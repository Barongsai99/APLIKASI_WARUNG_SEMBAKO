export interface UnitOption {
  id?: string;
  product_id?: string;
  unit_name: string;
  multiplier: number;
  sell_price: number;
  is_base?: boolean;
}

export function normalizeUnits(product: any, units: UnitOption[] = []): UnitOption[] {
  const baseUnit = product?.unit || 'pcs';
  const basePrice = Number(product?.sell_price ?? product?.price ?? 0);

  const list = Array.isArray(units)
    ? units
        .filter((u) => u && u.unit_name && Number(u.multiplier) > 0)
        .map((u) => ({
          id: u.id,
          product_id: u.product_id ?? product?.id,
          unit_name: String(u.unit_name).trim(),
          multiplier: Number(u.multiplier),
          sell_price: Number(u.sell_price ?? basePrice),
          is_base:
            Number(u.multiplier) === 1 &&
            String(u.unit_name).toLowerCase() === String(baseUnit).toLowerCase(),
        }))
    : [];

  if (list.length > 0) return list;

  return [
    {
      id: `base-${product?.id || 'default'}`,
      product_id: product?.id,
      unit_name: baseUnit,
      multiplier: 1,
      sell_price: basePrice,
      is_base: true,
    },
  ];
}

export function calculateStockDeduction(qty: number, multiplier: number): number {
  return Number(qty || 0) * Math.max(0.0001, Number(multiplier || 1));
}

export function calculateRestockAddition(qty: number, multiplier: number): number {
  return Number(qty || 0) * Math.max(0.0001, Number(multiplier || 1));
}

export function formatSoldProductName(name: string, unitName?: string): string {
  return unitName ? `${name} (${unitName})` : name;
}

export interface QuickUnitPreset {
  label: string;
  multiplier: number;
  kind: 'pack' | 'volume';
}

export function getQuickUnitPresets(baseUnit: string, productName = ''): UnitOption[] {
  const cleanBase = (baseUnit || 'pcs').trim();
  const lowerName = productName.toLowerCase();
  const lowerBase = cleanBase.toLowerCase();

  const baseOpt: UnitOption = {
    unit_name: cleanBase,
    multiplier: 1,
    sell_price: 0,
    is_base: true,
  };

  if (lowerBase.includes('liter') || lowerBase === 'l' || lowerName.includes('minyak')) {
    return [
      baseOpt,
      { unit_name: '1/4 L', multiplier: 0.25, sell_price: 0 },
      { unit_name: '1/2 L', multiplier: 0.5, sell_price: 0 },
      { unit_name: 'Jerigen 5L', multiplier: 5, sell_price: 0 },
    ];
  }

  if (lowerName.includes('ale') || lowerName.includes('aqua') || lowerName.includes('mie') || lowerBase === 'pcs' || lowerBase === 'botol') {
    return [
      baseOpt,
      { unit_name: 'Renteng/Pak', multiplier: 10, sell_price: 0 },
      { unit_name: 'Dus (24)', multiplier: 24, sell_price: 0 },
      { unit_name: 'Dus (48)', multiplier: 48, sell_price: 0 },
    ];
  }

  return [baseOpt];
}
