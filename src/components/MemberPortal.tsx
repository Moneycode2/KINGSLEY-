import { useEffect, useState } from 'react';
import { Check, Copy, Link2, Lock, ShieldAlert, UserPlus } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  BLUEPRINT_LIMITS,
  formatUsd,
  generateDefaultReferralCode,
  roundCurrency,
  sanitizeCodeInput,
  validateReferralCode,
} from '../lib/validation';
import {
  registerMemberAccount,
  requestMemberWithdrawal,
  updateMemberProfileSettings,
} from '../services/marketplaceService';

type MemberTab = 'links' | 'purchases' | 'commissions' | 'withdrawals';

export function MemberPortal() {
  const {
    user,
    authReady,
    memberProfile,
    memberLoaded,
    platformSettings,
    products,
    activeReferral,
    memberClicks,
    memberReferredOrders,
    memberPurchases,
    memberCommissions,
    memberWithdrawals,
    signInWithGoogle,
    authError,
  } = useMarketplace();

  const [activeTab, setActiveTab] = useState<MemberTab>('links');

  // Registration state
  const [regName, setRegName] = useState('');
  const [regCode, setRegCode] = useState('');
  const [regReferredBy, setRegReferredBy] = useState('');
  const [regPayoutLabel, setRegPayoutLabel] = useState('ACH Bank Transfer (Pending Compliance)');
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  // Referral Link Studio state
  const [selectedProductSlug, setSelectedProductSlug] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Profile edit state
  const [editName, setEditName] = useState('');
  const [editPayout, setEditPayout] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  // Withdrawal form state
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawDest, setWithdrawDest] = useState('');
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawSuccess, setWithdrawSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (user && !memberProfile) {
      setRegName((prev) => prev || user.displayName || '');
      setRegCode((prev) =>
        prev || generateDefaultReferralCode(user.displayName || user.email || 'RRN')
      );
      if (activeReferral?.code) {
        setRegReferredBy((prev) => prev || activeReferral.code);
      }
    }
  }, [user, memberProfile, activeReferral]);

  useEffect(() => {
    if (memberProfile) {
      setEditName(memberProfile.displayName);
      setEditPayout(memberProfile.payoutMethodLabel);
      setWithdrawDest((prev) => prev || memberProfile.payoutMethodLabel);
    }
  }, [memberProfile]);

  if (!authReady) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="h-40 bg-slate-100 rounded-xl animate-pulse" />
      </div>
    );
  }

  // Signed-out state
  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-20">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
              Member Portal
            </p>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Sign in or register as a Partner
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Access your unique referral links, real-time purchase verification status,
              commission history ledger, and withdrawal requests.
            </p>
          </div>

          {authError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={signInWithGoogle}
            className="w-full py-3 px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Continue with Google
          </button>

          <p className="text-xs text-slate-500 leading-relaxed">
            Verified Google authentication is required. Members earn commissions exclusively from
            verified digital product and online service purchases—never from member recruitment.
          </p>
        </div>
      </div>
    );
  }

  if (!memberLoaded) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        <div className="h-24 bg-slate-100 rounded-xl animate-pulse" />
        <div className="h-64 bg-slate-100 rounded-xl animate-pulse" />
      </div>
    );
  }

  // Registration Form for authenticated users without a member profile
  if (!memberProfile) {
    const handleRegister = async (e: React.FormEvent) => {
      e.preventDefault();
      setRegError(null);

      const cleanName = regName.trim();
      if (cleanName.length < BLUEPRINT_LIMITS.displayNameMinLength) {
        setRegError('Display name must be at least 2 characters.');
        return;
      }

      const cleanCode = sanitizeCodeInput(regCode);
      const codeErr = validateReferralCode(cleanCode);
      if (codeErr) {
        setRegError(codeErr);
        return;
      }

      setRegSubmitting(true);
      try {
        await registerMemberAccount({
          uid: user.uid,
          email: user.email || '',
          displayName: cleanName,
          referralCode: cleanCode,
          referredByCode: regReferredBy,
          payoutMethodLabel: regPayoutLabel,
        });
      } catch (err) {
        setRegError(err instanceof Error ? err.message : 'Unable to complete registration.');
      } finally {
        setRegSubmitting(false);
      }
    };

    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-14">
        <form
          onSubmit={handleRegister}
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-start gap-3 pb-4 border-b border-slate-200">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                Complete Partner Registration
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Signed in as {user.email}. Claim your unique referral code to start sharing
                products.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="reg-name"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Full Name or Business Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.displayNameMaxLength}
                className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="reg-code"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Your Unique Referral Code
              </label>
              <input
                id="reg-code"
                type="text"
                required
                value={regCode}
                onChange={(e) => setRegCode(sanitizeCodeInput(e.target.value))}
                maxLength={BLUEPRINT_LIMITS.codeMaxLength}
                className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                4–32 uppercase characters, digits, hyphens, or underscores.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="reg-payout"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Preferred Payout Method Label
              </label>
              <input
                id="reg-payout"
                type="text"
                value={regPayoutLabel}
                onChange={(e) => setRegPayoutLabel(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.payoutLabelMaxLength}
                className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="reg-inviter"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Invited By Code (Optional Attribution)
              </label>
              <input
                id="reg-inviter"
                type="text"
                value={regReferredBy}
                onChange={(e) => setRegReferredBy(sanitizeCodeInput(e.target.value))}
                placeholder="Optional"
                maxLength={BLUEPRINT_LIMITS.codeMaxLength}
                className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Attribution only: $0.00 commission is awarded for signing up.
              </p>
            </div>
          </div>

          {regError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-2 text-xs text-red-800">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{regError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={regSubmitting}
            className="w-full py-3 px-4 bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {regSubmitting ? 'Creating Member Account...' : 'Create Partner Account'}
          </button>
        </form>
      </div>
    );
  }

  // Registered Member Dashboard
  const availableBalance = Math.max(
    0,
    roundCurrency(
      memberProfile.totalCommissionEarnedUsd -
        memberProfile.withdrawnUsd -
        memberProfile.pendingWithdrawalUsd
    )
  );

  const pendingVerificationTotal = roundCurrency(
    memberReferredOrders
      .filter((o) => o.verificationStatus === 'pending_verification')
      .reduce((sum, o) => sum + o.commissionAmountUsd, 0)
  );

  const primaryReferralUrl = `${window.location.origin}/?ref=${memberProfile.referralCode}`;
  const chosenProduct =
    products.find((p) => p.slug === selectedProductSlug) || products[0] || null;
  const productReferralUrl = chosenProduct
    ? `${window.location.origin}/?ref=${memberProfile.referralCode}&product=${chosenProduct.slug}`
    : primaryReferralUrl;

  const copyLink = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileSavedMsg(null);
    try {
      await updateMemberProfileSettings(memberProfile.uid, editName, editPayout);
      setProfileSavedMsg('Profile preferences saved.');
      setTimeout(() => setProfileSavedMsg(null), 3000);
    } finally {
      setProfileSaving(false);
    }
  };

  const handleWithdrawalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawError(null);
    setWithdrawSuccess(null);

    const amount = roundCurrency(Number(withdrawAmount));
    if (!Number.isFinite(amount) || amount < platformSettings.minWithdrawalUsd) {
      setWithdrawError(
        `Minimum withdrawal amount is ${formatUsd(platformSettings.minWithdrawalUsd)}.`
      );
      return;
    }
    if (amount > availableBalance) {
      setWithdrawError(
        `Requested amount exceeds your available balance (${formatUsd(availableBalance)}).`
      );
      return;
    }
    if (withdrawDest.trim().length < BLUEPRINT_LIMITS.payoutDestinationMinLength) {
      setWithdrawError('Please enter a valid payout destination description.');
      return;
    }

    setWithdrawSubmitting(true);
    try {
      const id = await requestMemberWithdrawal({
        member: memberProfile,
        amountUsd: amount,
        payoutDestination: withdrawDest,
      });
      setWithdrawAmount('');
      setWithdrawSuccess(
        `Withdrawal request ${id} submitted for administrator approval.`
      );
    } catch (err) {
      setWithdrawError(err instanceof Error ? err.message : 'Unable to submit withdrawal.');
    } finally {
      setWithdrawSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-blue-700">
            Partner Code: <span className="font-mono font-semibold">{memberProfile.referralCode}</span> ·{' '}
            Status: {memberProfile.status === 'active' ? 'Active' : 'Suspended'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {memberProfile.displayName} — Earnings & Referral Portal
          </h1>
        </div>
        <div className="text-xs text-slate-500">
          Account Email: <span className="text-slate-700 font-medium">{memberProfile.email}</span>
        </div>
      </div>

      {memberProfile.status === 'suspended' && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3 text-sm text-red-800">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>
            This partner account is currently suspended by an administrator. New withdrawals and
            profile edits are disabled.
          </span>
        </div>
      )}

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Available for Withdrawal</p>
          <p className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {formatUsd(availableBalance)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Verified earnings minus payouts & locks
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Verified Commissions</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatUsd(memberProfile.totalCommissionEarnedUsd)}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {memberProfile.verifiedOrdersCount} verified customer orders
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Pending Order Verification</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatUsd(pendingVerificationTotal)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Unlocks upon admin purchase approval
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Withdrawals Locked / Paid</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatUsd(memberProfile.pendingWithdrawalUsd)} / {formatUsd(memberProfile.withdrawnUsd)}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {memberClicks.length} tracked referral visits
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(
          [
            { id: 'links', label: 'Unique Referral Links' },
            { id: 'purchases', label: 'Verified Purchase Tracking' },
            { id: 'commissions', label: 'Commission History' },
            { id: 'withdrawals', label: 'Withdrawal Requests' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Unique Referral Links & Profile */}
      {activeTab === 'links' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-center gap-2">
                <Link2 className="w-5 h-5 text-blue-700" />
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Your Unique Referral Links
                </h2>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Primary Marketplace Referral Link
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={primaryReferralUrl}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => copyLink('primary', primaryReferralUrl)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'primary' ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy Link
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <label
                  htmlFor="product-link-select"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Product-Specific Deep Referral Link
                </label>
                <select
                  id="product-link-select"
                  value={chosenProduct?.slug || ''}
                  onChange={(e) => setSelectedProductSlug(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.title} — {p.commissionRatePercent}% commission (
                      {formatUsd((p.priceUsd * p.commissionRatePercent) / 100)})
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={productReferralUrl}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => copyLink('product', productReferralUrl)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'product' ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy Product Link
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Tracked Referral Visits Table */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Tracked Referral Visits ({memberClicks.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Signed-in customer visits attributed to code {memberProfile.referralCode}.
                </p>
              </div>
              {memberClicks.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No tracked visits recorded yet. Share your unique referral link with customers.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Click ID</th>
                        <th className="px-4 py-3 font-semibold">Landing Path</th>
                        <th className="px-4 py-3 font-semibold">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {memberClicks.map((clk) => (
                        <tr key={clk.clickId} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono text-slate-800">{clk.clickId}</td>
                          <td className="px-4 py-3 text-slate-600 truncate max-w-xs">
                            {clk.landingPath}
                          </td>
                          <td className="px-4 py-3 text-slate-500 font-mono tabular-nums">
                            {clk.createdAt ? clk.createdAt.toDate().toLocaleString() : 'Just now'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Account Settings */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-bold text-slate-900">
                Partner Profile & Payout Settings
              </h2>
              <div>
                <label
                  htmlFor="edit-display-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Display Name
                </label>
                <input
                  id="edit-display-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.displayNameMaxLength}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-payout-label"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Default Payout Method Label
                </label>
                <input
                  id="edit-payout-label"
                  type="text"
                  required
                  value={editPayout}
                  onChange={(e) => setEditPayout(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.payoutLabelMaxLength}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={profileSaving || memberProfile.status !== 'active'}
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {profileSaving ? 'Saving...' : 'Save Preferences'}
              </button>
              {profileSavedMsg && (
                <p className="text-xs text-blue-700 font-medium">{profileSavedMsg}</p>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Tab 2: Verified Purchase Tracking */}
      {activeTab === 'purchases' && (
        <div className="space-y-8">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Referred Customer Purchases ({memberReferredOrders.length})
              </h2>
              <p className="text-xs text-slate-500">
                Commissions unlock once an administrator verifies the customer&apos;s digital
                purchase.
              </p>
            </div>
            {memberReferredOrders.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No referred customer purchases recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Order ID</th>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Offering</th>
                      <th className="px-4 py-3 font-semibold text-right">Order Total</th>
                      <th className="px-4 py-3 font-semibold text-right">Commission</th>
                      <th className="px-4 py-3 font-semibold">Verification Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {memberReferredOrders.map((ord) => (
                      <tr key={ord.orderId} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-slate-800">{ord.orderId}</td>
                        <td className="px-4 py-3 text-slate-700">{ord.buyerName}</td>
                        <td className="px-4 py-3 text-slate-900 font-medium">
                          {ord.productTitle} (×{ord.quantity})
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                          {formatUsd(ord.orderTotalUsd)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-blue-700">
                          {ord.commissionRatePercent}% · {formatUsd(ord.commissionAmountUsd)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-semibold ${
                              ord.verificationStatus === 'verified'
                                ? 'text-emerald-700'
                                : ord.verificationStatus === 'rejected'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {ord.verificationStatus === 'verified'
                              ? 'Verified Purchase'
                              : ord.verificationStatus === 'rejected'
                              ? 'Rejected'
                              : 'Pending Admin Verification'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Personal Orders Placed */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                Your Own Submitted Orders ({memberPurchases.length})
              </h3>
            </div>
            {memberPurchases.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                You have not submitted any marketplace orders yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Order ID</th>
                      <th className="px-4 py-3 font-semibold">Offering</th>
                      <th className="px-4 py-3 font-semibold text-right">Total</th>
                      <th className="px-4 py-3 font-semibold">Mode</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {memberPurchases.map((ord) => (
                      <tr key={ord.orderId} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-slate-800">{ord.orderId}</td>
                        <td className="px-4 py-3 text-slate-900 font-medium">
                          {ord.productTitle} (×{ord.quantity})
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {formatUsd(ord.orderTotalUsd)}
                        </td>
                        <td className="px-4 py-3 text-slate-600">Compliance Staging</td>
                        <td className="px-4 py-3 font-semibold text-slate-800">
                          {ord.verificationStatus === 'verified'
                            ? 'Verified'
                            : ord.verificationStatus === 'rejected'
                            ? 'Rejected'
                            : 'Pending Verification'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Commission History */}
      {activeTab === 'commissions' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Verified Commission History Ledger
            </h2>
            <p className="text-xs text-slate-500">
              Every ledger credit includes its exact transparent calculation formula. Zero
              commissions are generated from member signups.
            </p>
          </div>
          {memberCommissions.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No verified commissions credited yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Commission ID</th>
                    <th className="px-4 py-3 font-semibold">Order ID</th>
                    <th className="px-4 py-3 font-semibold">Product</th>
                    <th className="px-4 py-3 font-semibold">Transparent Formula</th>
                    <th className="px-4 py-3 font-semibold text-right">Earned</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {memberCommissions.map((com) => (
                    <tr key={com.commissionId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-slate-800">{com.commissionId}</td>
                      <td className="px-4 py-3 font-mono text-slate-600">{com.orderId}</td>
                      <td className="px-4 py-3 text-slate-900 font-medium">{com.productTitle}</td>
                      <td className="px-4 py-3 font-mono text-slate-700">
                        {com.calculationFormula}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-blue-700">
                        {formatUsd(com.commissionAmountUsd)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-emerald-700">
                        {com.status === 'earned' ? 'Verified & Earned' : 'Reversed'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Withdrawal Request System */}
      {activeTab === 'withdrawals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5">
            <form
              onSubmit={handleWithdrawalSubmit}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Request Commission Withdrawal
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Available Balance:{' '}
                  <strong className="font-mono text-blue-700">
                    {formatUsd(availableBalance)}
                  </strong>{' '}
                  · Minimum: {formatUsd(platformSettings.minWithdrawalUsd)}
                </p>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <p className="text-xs text-blue-950 leading-relaxed">
                  All withdrawal requests remain in <strong>Pending Admin Approval</strong>. Live
                  disbursements are not activated until payment provider and business compliance
                  approvals are completed.
                </p>
              </div>

              <div>
                <label
                  htmlFor="withdraw-amount"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Withdrawal Amount (USD)
                </label>
                <input
                  id="withdraw-amount"
                  type="number"
                  step="0.01"
                  min={platformSettings.minWithdrawalUsd}
                  max={availableBalance}
                  required
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder={`${platformSettings.minWithdrawalUsd}.00`}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="withdraw-dest"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Payout Destination Reference
                </label>
                <input
                  id="withdraw-dest"
                  type="text"
                  required
                  value={withdrawDest}
                  onChange={(e) => setWithdrawDest(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.payoutDestinationMaxLength}
                  placeholder="e.g. Corporate ACH Ending 4421"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900"
                />
              </div>

              {withdrawError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                  {withdrawError}
                </p>
              )}
              {withdrawSuccess && (
                <p className="text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded-lg p-3">
                  {withdrawSuccess}
                </p>
              )}

              <button
                type="submit"
                disabled={
                  withdrawSubmitting ||
                  memberProfile.status !== 'active' ||
                  availableBalance < platformSettings.minWithdrawalUsd
                }
                className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {withdrawSubmitting ? 'Submitting Request...' : 'Submit Withdrawal Request'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                Withdrawal Request History ({memberWithdrawals.length})
              </h3>
            </div>
            {memberWithdrawals.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No withdrawal requests submitted yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Request ID</th>
                      <th className="px-4 py-3 font-semibold text-right">Amount</th>
                      <th className="px-4 py-3 font-semibold">Destination</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Admin Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {memberWithdrawals.map((wdr) => (
                      <tr key={wdr.withdrawalId} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-slate-800">{wdr.withdrawalId}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatUsd(wdr.amountUsd)}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{wdr.payoutDestination}</td>
                        <td className="px-4 py-3 font-semibold">
                          <span
                            className={
                              wdr.status === 'paid'
                                ? 'text-emerald-700'
                                : wdr.status === 'rejected'
                                ? 'text-red-700'
                                : wdr.status === 'approved_compliance_hold'
                                ? 'text-blue-700'
                                : 'text-amber-700'
                            }
                          >
                            {wdr.status === 'pending_admin_approval'
                              ? 'Pending Admin Approval'
                              : wdr.status === 'approved_compliance_hold'
                              ? 'Approved (Compliance Hold)'
                              : wdr.status === 'paid'
                              ? 'Paid'
                              : 'Rejected'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-500">{wdr.adminNote || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
