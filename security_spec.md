# Security Specification: Righteous Referral Network

## 1. Data Invariants
1. **Zero Recruitment Commissions**: Commissions can ONLY exist inside `/commissions/{commissionId}` when `sourceType == 'verified_product_purchase'` and an admin verifies an order referencing a real active marketplace `/products/{productId}` document. Registering a member with `referredByCode` grants $0.00 commission.
2. **No Self-Referral**: On `/orders/{orderId}` creation, if `referralCode` is non-empty, `referrerUid` MUST NOT equal `request.auth.uid` (`buyerUid`).
3. **Price & Rate Integrity**: Order `unitPriceUsd`, `orderTotalUsd`, and `commissionRatePercent` MUST match the authoritative `/products/{productId}` document at creation time.
4. **No Self-Assigned Admin or Balances**: Newly created `/members/{userId}` documents MUST have `role == 'member'`, `status == 'active'`, and all numeric balances (`totalCommissionEarnedUsd`, `pendingCommissionUsd`, `withdrawnUsd`, `pendingWithdrawalUsd`, `verifiedOrdersCount`, `totalReferralClicks`) initialized strictly to `0`.
5. **PII Isolation**: Member emails and personal balances live in `/members/{userId}` (readable only by owner or admin). Public referral link validation resolves against `/referralCodes/{code}` which stores zero PII (`code`, `memberUid`, `memberDisplayName`, `isActive`).
6. **Withdrawal Balance Lock & Pending Approval**: New `/withdrawals/{withdrawalId}` documents MUST start with `status == 'pending_admin_approval'`, `paymentExecutionMode == 'compliance_hold'`, `amountUsd >= 25`, `amountUsd <= availableBalance`, and atomically increment `pendingWithdrawalUsd` on `/members/{uid}` via `getAfter()`.
7. **Payment Provider Compliance Gate**: Orders strictly enforce `paymentMode == 'compliance_staging'` and withdrawals enforce `paymentExecutionMode == 'compliance_hold'` until live payment provider compliance is approved.
8. **Temporal Integrity**: Every `create` enforces `createdAt == request.time` and `updatedAt == request.time`; every `update` enforces `updatedAt == request.time` and `createdAt == existing().createdAt`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation on Signup**: Member creates `/members/{uid}` with `role: "admin"` -> `PERMISSION_DENIED`.
2. **Balance Spoofing on Signup**: Member creates `/members/{uid}` with `totalCommissionEarnedUsd: 5000` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Member updates `/members/{uid}` adding `{ "isVerified": true }` -> `PERMISSION_DENIED`.
4. **Direct Commission Fabrication**: Member attempts to create `/commissions/{id}` directly -> `PERMISSION_DENIED`.
5. **Self-Referral Commission Exploit**: Member creates `/orders/{id}` with `buyerUid == uid` and `referrerUid == uid` -> `PERMISSION_DENIED`.
6. **Price Tampering on Order**: Buyer creates `/orders/{id}` with `unitPriceUsd: 0.01` for a $299 product -> `PERMISSION_DENIED`.
7. **Self-Verification of Order**: Buyer updates `/orders/{id}` setting `verificationStatus: "verified"` -> `PERMISSION_DENIED`.
8. **Over-Balance Withdrawal**: Member with $50 available requests `/withdrawals/{id}` for `amountUsd: 500` -> `PERMISSION_DENIED`.
9. **Non-Atomic Withdrawal (Skipping Balance Lock)**: Member creates `/withdrawals/{id}` without atomically incrementing `pendingWithdrawalUsd` on `/members/{uid}` -> `PERMISSION_DENIED`.
10. **Auto-Approved Withdrawal**: Member creates `/withdrawals/{id}` with `status: "paid"` -> `PERMISSION_DENIED`.
11. **PII Scraping List Query**: Signed-in non-admin runs `list` on `/members` or `/orders` without ownership filter -> `PERMISSION_DENIED`.
12. **Resource Poisoning via Oversized ID**: Attacker writes document with 200-char ID or invalid characters -> `PERMISSION_DENIED`.
