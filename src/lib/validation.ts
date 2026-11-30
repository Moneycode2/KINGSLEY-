// Verbatim schema constraints synchronized with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMaxLength: 128,
  slugPattern: /^[a-z0-9-]+$/,
  slugMaxLength: 100,
  codePattern: /^[A-Z0-9_-]+$/,
  codeMinLength: 4,
  codeMaxLength: 32,
  displayNameMinLength: 2,
  displayNameMaxLength: 80,
  emailMaxLength: 120,
  payoutLabelMaxLength: 120,
  payoutDestinationMinLength: 4,
  payoutDestinationMaxLength: 160,
  productTitleMinLength: 3,
  productTitleMaxLength: 120,
  subcategoryMinLength: 2,
  subcategoryMaxLength: 60,
  summaryMinLength: 10,
  summaryMaxLength: 280,
  descriptionMinLength: 10,
  descriptionMaxLength: 2000,
  noteMaxLength: 300,
  minPriceUsd: 5,
  maxPriceUsd: 50000,
  minCommissionPercent: 1,
  maxCommissionPercent: 50,
  minWithdrawalUsd: 25,
  maxQuantity: 20,
} as const;

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateCommissionBreakdown(
  unitPriceUsd: number,
  quantity: number,
  commissionRatePercent: number,
  hasValidReferral: boolean
): {
  orderTotalUsd: number;
  appliedRatePercent: number;
  commissionAmountUsd: number;
  platformNetUsd: number;
  formulaText: string;
} {
  const safeQty = Math.max(1, Math.min(BLUEPRINT_LIMITS.maxQuantity, Math.floor(quantity)));
  const orderTotalUsd = roundCurrency(unitPriceUsd * safeQty);
  const appliedRatePercent = hasValidReferral ? commissionRatePercent : 0;
  const commissionAmountUsd = hasValidReferral
    ? roundCurrency((orderTotalUsd * appliedRatePercent) / 100)
    : 0;
  const platformNetUsd = roundCurrency(orderTotalUsd - commissionAmountUsd);
  const formulaText = hasValidReferral
    ? `${formatUsd(orderTotalUsd)} × ${appliedRatePercent}% = ${formatUsd(commissionAmountUsd)}`
    : `${formatUsd(orderTotalUsd)} × 0% (Direct Purchase) = $0.00`;

  return {
    orderTotalUsd,
    appliedRatePercent,
    commissionAmountUsd,
    platformNetUsd,
    formulaText,
  };
}

export function sanitizeCodeInput(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, BLUEPRINT_LIMITS.codeMaxLength);
}

export function validateReferralCode(code: string): string | null {
  if (code.length < BLUEPRINT_LIMITS.codeMinLength || code.length > BLUEPRINT_LIMITS.codeMaxLength) {
    return `Referral code must be ${BLUEPRINT_LIMITS.codeMinLength}–${BLUEPRINT_LIMITS.codeMaxLength} characters.`;
  }
  if (!BLUEPRINT_LIMITS.codePattern.test(code)) {
    return 'Referral code may only contain uppercase letters, numbers, hyphens, and underscores.';
  }
  return null;
}

export function slugifyTitle(title: string): string {
  const cleaned = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BLUEPRINT_LIMITS.slugMaxLength);
  return cleaned || `product-${Date.now()}`;
}

export function generateSafeId(prefix: string): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  const timePart = Date.now().toString(36);
  return `${prefix}-${timePart}-${randomPart}`.slice(0, BLUEPRINT_LIMITS.idMaxLength);
}

export function generateDefaultReferralCode(nameOrEmail: string): string {
  const base = nameOrEmail
    .split('@')[0]
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  const suffix = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  return `RRN-${base || 'PARTNER'}${suffix}`.slice(0, BLUEPRINT_LIMITS.codeMaxLength);
}
