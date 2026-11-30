import { useEffect, useState } from 'react';
import { Check, Lock, Minus, Plus, ShieldAlert, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  BLUEPRINT_LIMITS,
  calculateCommissionBreakdown,
  formatUsd,
  sanitizeCodeInput,
} from '../lib/validation';
import { lookupReferralCode, submitMarketplaceOrder } from '../services/marketplaceService';
import type { Product, ReferralCodeRecord } from '../types/marketplace';
import { ProductVisual } from './ProductVisual';

interface ProductCheckoutModalProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductCheckoutModal({ product, onClose }: ProductCheckoutModalProps) {
  const {
    user,
    memberProfile,
    activeReferral,
    isCatalogSeeded,
    signInWithGoogle,
    setActiveView,
  } = useMarketplace();

  const [quantity, setQuantity] = useState(1);
  const [referralInput, setReferralInput] = useState('');
  const [appliedRef, setAppliedRef] = useState<ReferralCodeRecord | null>(null);
  const [refLookupStatus, setRefLookupStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (product) {
      setQuantity(1);
      setSubmitError(null);
      setConfirmedOrderId(null);
      setAppliedRef(activeReferral);
      setReferralInput(activeReferral?.code || '');
      setRefLookupStatus(null);
    }
  }, [product, activeReferral]);

  if (!product) return null;

  const isSelfReferral = Boolean(user && appliedRef && appliedRef.memberUid === user.uid);
  const validReferral = appliedRef && !isSelfReferral ? appliedRef : null;

  const breakdown = calculateCommissionBreakdown(
    product.priceUsd,
    quantity,
    product.commissionRatePercent,
    validReferral !== null
  );

  const handleApplyReferral = async () => {
    const clean = sanitizeCodeInput(referralInput);
    if (!clean) {
      setAppliedRef(null);
      setRefLookupStatus(null);
      return;
    }
    setRefLookupStatus('Checking code...');
    const found = await lookupReferralCode(clean);
    if (found) {
      setAppliedRef(found);
      setRefLookupStatus(
        user && found.memberUid === user.uid
          ? 'Self-referral is disabled: orders with your own code earn $0.00 commission.'
          : `Attributed to ${found.memberDisplayName} (${found.code})`
      );
    } else {
      setAppliedRef(null);
      setRefLookupStatus('Referral code not found or inactive.');
    }
  };

  const handleSubmitOrder = async () => {
    if (!user) {
      await signInWithGoogle();
      return;
    }
    if (!user.emailVerified) {
      setSubmitError('A verified Google email address is required to place an order.');
      return;
    }
    if (!isCatalogSeeded) {
      setSubmitError(
        'Marketplace catalog is not yet initialized in the database. An administrator must sign in first to publish live products.'
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const orderId = await submitMarketplaceOrder({
        buyerUid: user.uid,
        buyerName: memberProfile?.displayName || user.displayName || 'Marketplace Customer',
        buyerEmail: user.email || '',
        product,
        quantity,
        referralAttribution: validReferral,
      });
      setConfirmedOrderId(orderId);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'Unable to submit staging order.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-blue-700">
              {product.category === 'online_service' ? 'Online Service' : 'Digital Product'} ·{' '}
              {product.subcategory}
            </p>
            <h2 id="checkout-modal-title" className="font-display text-lg font-bold text-slate-900">
              {product.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product checkout"
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Product Details & Deliverables */}
          <div className="lg:col-span-6 p-6 border-b lg:border-b-0 lg:border-r border-slate-200 space-y-5">
            <ProductVisual
              imageUrl={product.imageUrl}
              title={product.title}
              category={product.category}
              subcategory={product.subcategory}
              className="aspect-[4/3] rounded-xl border border-slate-200"
            />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-1.5">Overview</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2">Included Deliverables</h3>
              <ul className="space-y-2">
                {product.deliverables.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <Check className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Column: Contiguous Purchase & Commission Module */}
          <div className="lg:col-span-6 p-6 bg-slate-50 flex flex-col justify-between space-y-5">
            {confirmedOrderId ? (
              <div className="my-auto py-8 space-y-4">
                <div className="w-11 h-11 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center">
                  <Check className="w-6 h-6" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  Order Submitted for Verification
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Order <span className="font-mono font-semibold text-slate-900">{confirmedOrderId}</span>{' '}
                  has been recorded in Compliance Staging mode. Once an administrator verifies the
                  purchase, any eligible partner commission ({formatUsd(breakdown.commissionAmountUsd)})
                  will be credited to the referring member&apos;s verified ledger.
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      setActiveView('member-portal');
                    }}
                    className="px-4 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
                  >
                    Track Order Status
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Back to Marketplace
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-5">
                  {/* Price & Quantity */}
                  <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                    <div>
                      <p className="text-xs text-slate-500">Unit Price</p>
                      <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                        {formatUsd(product.priceUsd)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-600 mr-1">Qty</span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        aria-label="Decrease quantity"
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-mono text-sm font-semibold w-8 text-center tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setQuantity((q) => Math.min(BLUEPRINT_LIMITS.maxQuantity, q + 1))
                        }
                        aria-label="Increase quantity"
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Referral Attribution */}
                  <div>
                    <label
                      htmlFor="checkout-ref-code"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Referring Partner Code (Optional)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="checkout-ref-code"
                        type="text"
                        value={referralInput}
                        onChange={(e) => setReferralInput(sanitizeCodeInput(e.target.value))}
                        placeholder="e.g. RRN-PARTNER01"
                        maxLength={BLUEPRINT_LIMITS.codeMaxLength}
                        className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      <button
                        type="button"
                        onClick={handleApplyReferral}
                        className="px-3.5 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Verify Code
                      </button>
                    </div>
                    {refLookupStatus && (
                      <p
                        className={`text-xs mt-1.5 ${
                          isSelfReferral || !appliedRef ? 'text-amber-700' : 'text-blue-700'
                        }`}
                      >
                        {refLookupStatus}
                      </p>
                    )}
                    {isSelfReferral && !refLookupStatus && (
                      <p className="text-xs text-amber-700 mt-1.5">
                        Self-referral detected. You cannot earn commission on your own purchase.
                      </p>
                    )}
                  </div>

                  {/* Transparent Commission Breakdown */}
                  <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                    <p className="text-xs font-semibold text-slate-900">
                      Transparent Order & Commission Breakdown
                    </p>
                    <div className="flex justify-between text-sm text-slate-600">
                      <span>Order Total ({quantity} × {formatUsd(product.priceUsd)})</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatUsd(breakdown.orderTotalUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm text-slate-600">
                      <span>Catalog Commission Rate</span>
                      <span className="font-mono tabular-nums">
                        {validReferral ? `${product.commissionRatePercent}%` : '0% (Direct)'}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm text-slate-600">
                      <span>Partner Commission on Verification</span>
                      <span className="font-mono font-semibold text-blue-700 tabular-nums">
                        {formatUsd(breakdown.commissionAmountUsd)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-slate-100 text-xs font-mono text-slate-500">
                      Formula: {breakdown.formulaText}
                    </div>
                  </div>

                  {/* Compliance Hold Banner */}
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                    <p className="text-xs text-blue-950 leading-relaxed">
                      <strong>Compliance Staging Active:</strong> Live card or bank payments are
                      not enabled until payment provider underwriting and business compliance are
                      approved. No charge will be processed now.
                    </p>
                  </div>

                  {submitError && (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-2 text-xs text-red-800">
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{submitError}</span>
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmitOrder}
                    className="w-full py-3 px-4 bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    {!user
                      ? 'Sign In with Google to Submit Order'
                      : submitting
                      ? 'Recording Staging Order...'
                      : `Submit Compliance Staging Order (${formatUsd(breakdown.orderTotalUsd)})`}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
