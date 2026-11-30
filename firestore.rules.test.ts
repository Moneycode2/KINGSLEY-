export interface DirtyDozenCase {
  id: string;
  title: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list';
  expectedResult: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
  reason: string;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    title: 'Privilege Escalation on Signup',
    collection: 'members/{uid}',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { uid: 'user_1', role: 'admin', status: 'active' },
    reason: 'Member creation enforces incoming().role == "member".',
  },
  {
    id: 'DD-02',
    title: 'Balance Spoofing on Signup',
    collection: 'members/{uid}',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { uid: 'user_1', totalCommissionEarnedUsd: 5000 },
    reason: 'Member creation enforces all initial financial balances equal 0.',
  },
  {
    id: 'DD-03',
    title: 'Shadow Field Injection',
    collection: 'members/{uid}',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    payload: { isVerified: true },
    reason: 'isValidMember enforces data.keys().hasOnly(...) and affectedKeys().hasOnly(...).',
  },
  {
    id: 'DD-04',
    title: 'Direct Commission Fabrication',
    collection: 'commissions/{commissionId}',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { sourceType: 'signup_bonus', commissionAmountUsd: 100 },
    reason: 'Commissions allow create only for isAdmin() with verified order atomicity.',
  },
  {
    id: 'DD-05',
    title: 'Self-Referral Commission Exploit',
    collection: 'orders/{orderId}',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { buyerUid: 'user_1', referrerUid: 'user_1', referralCode: 'RRN-USER1' },
    reason: 'Orders enforce incoming().referrerUid != request.auth.uid when referralCode is present.',
  },
  {
    id: 'DD-06',
    title: 'Price Tampering on Order',
    collection: 'orders/{orderId}',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { productId: 'prod-1', unitPriceUsd: 0.01, orderTotalUsd: 0.01 },
    reason: 'Orders verify unitPriceUsd against authoritative product document via get().',
  },
  {
    id: 'DD-07',
    title: 'Self-Verification of Order',
    collection: 'orders/{orderId}',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    payload: { verificationStatus: 'verified' },
    reason: 'Order updates require isAdmin().',
  },
  {
    id: 'DD-08',
    title: 'Over-Balance Withdrawal',
    collection: 'withdrawals/{withdrawalId}',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { amountUsd: 500 },
    reason: 'Withdrawals enforce amountUsd <= (totalCommissionEarnedUsd - withdrawnUsd - pendingWithdrawalUsd).',
  },
  {
    id: 'DD-09',
    title: 'Non-Atomic Withdrawal Skipping Balance Lock',
    collection: 'withdrawals/{withdrawalId}',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { amountUsd: 50 },
    reason: 'Withdrawals enforce getAfter() atomic increment on member pendingWithdrawalUsd.',
  },
  {
    id: 'DD-10',
    title: 'Auto-Approved Withdrawal',
    collection: 'withdrawals/{withdrawalId}',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { amountUsd: 50, status: 'paid' },
    reason: 'Withdrawal creation enforces status == "pending_admin_approval" and paymentExecutionMode == "compliance_hold".',
  },
  {
    id: 'DD-11',
    title: 'PII Scraping List Query',
    collection: 'members',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
    payload: {},
    reason: 'Members list query is restricted to isBootstrappedAdmin().',
  },
  {
    id: 'DD-12',
    title: 'Resource Poisoning via Oversized ID',
    collection: 'orders/{orderId}',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { orderId: 'x'.repeat(200) },
    reason: 'isValidId() enforces <= 128 chars matching ^[a-zA-Z0-9_\\-]+$.',
  },
];
