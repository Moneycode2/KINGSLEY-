import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, Lock, Search, ShieldCheck, X } from 'lucide-react';
import { HERO_BANNER_IMAGE } from '../data/catalogSeed';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  BLUEPRINT_LIMITS,
  calculateCommissionBreakdown,
  formatUsd,
  sanitizeCodeInput,
} from '../lib/validation';
import type { Product, ProductCategory } from '../types/marketplace';
import { ProductCheckoutModal } from './ProductCheckoutModal';
import { ProductVisual } from './ProductVisual';

type CatalogFilter = 'all' | ProductCategory;

export function MarketplaceHome() {
  const {
    activeView,
    setActiveView,
    products,
    memberProfile,
    platformSettings,
    activeReferral,
    clearActiveReferral,
    applyReferralCode,
    user,
    signInWithGoogle,
  } = useMarketplace();

  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [copiedProductId, setCopiedProductId] = useState<string | null>(null);
  const [manualRefInput, setManualRefInput] = useState('');
  const [refFeedback, setRefFeedback] = useState<string | null>(null);
  const deepLinkedRef = useRef(false);

  // Commission Simulator State
  const [simProductId, setSimProductId] = useState<string>('');
  const [simQuantity, setSimQuantity] = useState<number>(2);
  const [simReferred, setSimReferred] = useState<boolean>(true);

  const activeProducts = useMemo(() => {
    return products.filter((p) => p.isActive);
  }, [products]);

  useEffect(() => {
    if (deepLinkedRef.current || activeProducts.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const productSlug = params.get('product');
    if (productSlug) {
      const match = activeProducts.find((p) => p.slug === productSlug);
      if (match) {
        deepLinkedRef.current = true;
        setSelectedProduct(match);
      }
    }
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeProducts.filter((item) => {
      if (filter !== 'all' && item.category !== filter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subcategory.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });
  }, [activeProducts, filter, searchQuery]);

  const simProduct =
    activeProducts.find((p) => p.id === simProductId) || activeProducts[0] || null;

  const simBreakdown = simProduct
    ? calculateCommissionBreakdown(
        simProduct.priceUsd,
        simQuantity,
        simProduct.commissionRatePercent,
        simReferred
      )
    : null;

  const handleCopyProductLink = async (product: Product) => {
    if (!memberProfile) return;
    const url = `${window.location.origin}/?ref=${memberProfile.referralCode}&product=${product.slug}`;
    await navigator.clipboard.writeText(url);
    setCopiedProductId(product.id);
    setTimeout(() => setCopiedProductId(null), 2000);
  };

  const handleApplyManualCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeCodeInput(manualRefInput);
    if (!clean) return;
    const ok = await applyReferralCode(clean);
    if (ok) {
      setRefFeedback(null);
      setManualRefInput('');
    } else {
      setRefFeedback('Referral code not found or inactive.');
    }
  };

  return (
    <div>
      {/* Section 1: Storefront Hero (Shown on Marketplace view) */}
      {activeView === 'marketplace' && (
        <>
          <section className="bg-white border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                  <p className="text-xs font-semibold tracking-wide uppercase text-blue-700">
                    Verified Digital Commerce · Transparent Partner Payouts
                  </p>
                  <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] text-balance">
                    Digital products & online services built for verified partner referrals.
                  </h1>
                  <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                    Righteous Referral Network connects businesses with enterprise digital tools
                    and advisory services. Partners earn transparent commissions strictly from
                    verified customer purchases—never from recruiting new members.
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <a
                      href="#marketplace-catalog"
                      className="inline-flex items-center gap-2 px-5 py-3 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      Explore Marketplace
                      <ArrowRight className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        if (user) {
                          setActiveView('member-portal');
                        } else {
                          signInWithGoogle();
                        }
                      }}
                      className="inline-flex items-center gap-2 px-5 py-3 bg-white border border-slate-300 hover:border-blue-700 hover:text-blue-700 text-slate-800 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {memberProfile ? 'Open Partner Dashboard' : 'Register as Partner'}
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="h-full min-h-[280px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                    <img
                      src={HERO_BANNER_IMAGE}
                      alt="Righteous Referral Network architectural studio workspace"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Full-Width Transparency Strip */}
            <div className="border-t border-slate-200 bg-slate-50">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <div>
                  <p className="text-xs font-mono font-semibold text-blue-700 mb-1">
                    01. Purchase-Verified
                  </p>
                  <p className="text-sm font-semibold text-slate-900">Real Sales Only</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Commissions release only after an admin verifies a real digital purchase.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-mono font-semibold text-blue-700 mb-1">
                    02. Anti-MLM Policy
                  </p>
                  <p className="text-sm font-semibold text-slate-900">$0.00 Recruitment Pay</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    No bonuses or payouts are ever awarded for inviting new members.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-mono font-semibold text-blue-700 mb-1">
                    03. Clear Formulas
                  </p>
                  <p className="text-sm font-semibold text-slate-900">15% – 25% Per Sale</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Every listing states its exact commission percentage and dollar payout.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-mono font-semibold text-blue-700 mb-1">
                    04. Compliance Gate
                  </p>
                  <p className="text-sm font-semibold text-slate-900">
                    {platformSettings.paymentsActive ? 'Live Payments Active' : 'Staging Mode Active'}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Real payouts remain paused until provider & compliance approval.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Section 2: Product & Service Marketplace */}
          <section
            id="marketplace-catalog"
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8"
          >
            {/* Attribution Banner */}
            {activeReferral ? (
              <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-sm text-blue-950">
                  <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0" />
                  <span>
                    Active Referral Attribution:{' '}
                    <strong className="font-mono">{activeReferral.code}</strong> (Partner:{' '}
                    {activeReferral.memberDisplayName}) — Verified purchases will credit this partner.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={clearActiveReferral}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-800 hover:text-blue-950 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  Clear Attribution
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleApplyManualCode}
                className="bg-slate-50 border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
              >
                <p className="text-xs sm:text-sm text-slate-600">
                  Browsing directly. Have a partner referral code to attribute your purchase?
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={manualRefInput}
                    onChange={(e) => setManualRefInput(sanitizeCodeInput(e.target.value))}
                    placeholder="Enter code (e.g. RRN-XXXX)"
                    maxLength={BLUEPRINT_LIMITS.codeMaxLength}
                    className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Apply Code
                  </button>
                  {refFeedback && <span className="text-xs text-red-600">{refFeedback}</span>}
                </div>
              </form>
            )}

            {/* Header & Filter Controls */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                  Marketplace Catalog
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Digital software kits and online advisory services with transparent partner commissions.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'all', label: 'All Offerings' },
                      { id: 'digital_product', label: 'Digital Products' },
                      { id: 'online_service', label: 'Online Services' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilter(tab.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        filter === tab.id
                          ? 'bg-white text-blue-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search catalog..."
                    aria-label="Search catalog"
                    className="pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 w-48 sm:w-56 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
            </div>

            {/* 3-Column Product Grid */}
            {filteredProducts.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-12 text-center">
                <p className="text-sm font-semibold text-slate-900">No offerings match your filter</p>
                <p className="text-xs text-slate-500 mt-1">
                  Try clearing your search query or switching categories.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {filteredProducts.map((product) => {
                  const perSaleCommission =
                    Math.round((product.priceUsd * product.commissionRatePercent) / 100 * 100) /
                    100;
                  const isCopied = copiedProductId === product.id;

                  return (
                    <article
                      key={product.id}
                      className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-blue-300"
                    >
                      <ProductVisual
                        imageUrl={product.imageUrl}
                        title={product.title}
                        category={product.category}
                        subcategory={product.subcategory}
                      />

                      <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-slate-500">
                            {product.category === 'online_service'
                              ? 'Online Service'
                              : 'Digital Product'}{' '}
                            · {product.subcategory}
                          </p>
                          <h3 className="font-display text-lg font-semibold text-slate-900 leading-snug">
                            {product.title}
                          </h3>
                          <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                            {product.summary}
                          </p>
                        </div>

                        <div className="space-y-4 pt-4 border-t border-slate-100">
                          <div className="flex items-baseline justify-between gap-4">
                            <div>
                              <span className="block text-xs text-slate-500">Price</span>
                              <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                                {formatUsd(product.priceUsd)}
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="block text-xs text-slate-500">
                                Partner Commission
                              </span>
                              <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                                {product.commissionRatePercent}% ({formatUsd(perSaleCommission)})
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedProduct(product)}
                              className="flex-1 py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              View & Purchase
                            </button>
                            {memberProfile && (
                              <button
                                type="button"
                                onClick={() => handleCopyProductLink(product)}
                                title="Copy unique product referral link"
                                className="inline-flex items-center gap-1.5 py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-blue-700" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    Share
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* Section 3: Transparent Commission Model & Calculator (shown on both home bottom and Commission Model tab) */}
      <section className="bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                Transparent Commission & Compliance Model
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Every commission in the Righteous Referral Network is derived mathematically from
                a completed, admin-verified customer purchase of a real digital product or online
                service.
              </p>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    1. Verified Purchase Requirement
                  </p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Orders enter Compliance Staging and require administrator verification before
                    any commission enters a member&apos;s withdrawable ledger.
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100">
                  <p className="text-sm font-semibold text-slate-900">
                    2. Zero Recruitment Compensation
                  </p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Database security rules enforce{' '}
                    <code className="font-mono text-blue-700">
                      sourceType == &quot;verified_product_purchase&quot;
                    </code>
                    . Inviting new members alone always yields $0.00.
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100">
                  <p className="text-sm font-semibold text-slate-900">
                    3. Compliance-Gated Withdrawals
                  </p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    All withdrawal requests require admin review. Real disbursements remain
                    disabled until payment provider underwriting and business compliance are
                    approved.
                  </p>
                </div>
              </div>
            </div>

            {/* Interactive Transparency Calculator */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    Commission Calculation Simulator
                  </h3>
                  <p className="text-xs text-slate-500">
                    Inspect exact unit economics for any marketplace listing.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
                  <Lock className="w-3.5 h-3.5" />
                  {platformSettings.paymentsActive ? 'Live Settlement' : 'Compliance Staging'}
                </span>
              </div>

              {simProduct && simBreakdown && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="sim-product"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Select Offering
                      </label>
                      <select
                        id="sim-product"
                        value={simProduct.id}
                        onChange={(e) => setSimProductId(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      >
                        {activeProducts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} ({formatUsd(p.priceUsd)} · {p.commissionRatePercent}%)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="sim-qty"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Purchase Quantity
                      </label>
                      <input
                        id="sim-qty"
                        type="number"
                        min={1}
                        max={20}
                        value={simQuantity}
                        onChange={(e) =>
                          setSimQuantity(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSimReferred(true)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        simReferred
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Referred Customer Sale
                    </button>
                    <button
                      type="button"
                      onClick={() => setSimReferred(false)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        !simReferred
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Direct Sale (No Referral)
                    </button>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div>
                      <p className="text-xs text-slate-500">Order Total</p>
                      <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                        {formatUsd(simBreakdown.orderTotalUsd)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Rate Applied</p>
                      <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                        {simBreakdown.appliedRatePercent}%
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Partner Earns</p>
                      <p className="font-mono text-lg font-bold text-blue-700 tabular-nums mt-0.5">
                        {formatUsd(simBreakdown.commissionAmountUsd)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Signup Bonus</p>
                      <p className="font-mono text-lg font-bold text-slate-700 tabular-nums mt-0.5">
                        $0.00
                      </p>
                    </div>
                  </div>

                  <p className="text-xs font-mono text-slate-600">
                    Exact Calculation: {simBreakdown.formulaText}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <ProductCheckoutModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </div>
  );
}
