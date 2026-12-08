// Tarifa oficial da Veyra confirmada por André.
// Valores em centavos para evitar erro de arredondamento.
export const PRICING = Object.freeze({
  baseFeeCents: 500, // R$ 5,00
  perKmCents: 190, // R$ 1,90/km
  minFeeCents: 1000, // R$ 10,00
  commissionBps: 2500, // 25%
});

export function quotePrice(distanceKm, pricing = PRICING) {
  const km = Number(distanceKm);
  if (!Number.isFinite(km) || km <= 0 || km > 500) {
    throw new Error('distanceKm deve ser um número maior que 0 e até 500');
  }
  const raw = pricing.baseFeeCents + Math.round(km * pricing.perKmCents);
  const totalCents = Math.max(pricing.minFeeCents, raw);
  const commissionCents = Math.round((totalCents * pricing.commissionBps) / 10000);
  const courierPayoutCents = totalCents - commissionCents;
  return { distanceKm: km, totalCents, commissionCents, courierPayoutCents };
}

export const brl = (cents) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
