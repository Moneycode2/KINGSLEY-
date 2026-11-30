import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { BLUEPRINT_LIMITS, formatUsd } from '../lib/validation';
import {
  processWithdrawalAction,
  rejectOrder,
  saveMarketplaceProduct,
  seedCatalogAndSettings,
  setMemberAccountStatus,
  toggleMemberAdminRole,
  updatePlatformComplianceSettings,
  verifyOrderAndCreditCommission,
} from '../services/marketplaceService';
import type {
  ComplianceStatus,
  Product,
  ProductCategory,
} from '../types/marketplace';

type AdminTab = 'orders' | 'withdrawals' | 'catalog' | 'members' | 'compliance';

export function AdminDashboard() {
  const {
    user,
    isAdmin,
    platformSettings,
    products,
    isCatalogSeeded,
    allOrders,
    allCommissions,
    allWithdrawals,
    allMembers,
  } = useMarketplace();

  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adminFeedback, setAdminFeedback] = useState<string | null>(null);
  const [orderNotes, setOrderNotes] = useState<Record<string, string>>({});
  const [withdrawalNotes, setWithdrawalNotes] = useState<Record<string, string>>({});

  // Product Form State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodCategory, setProdCategory] = useState<ProductCategory>('digital_product');
  const [prodSubcategory, setProdSubcategory] = useState('');
  const [prodSummary, setProdSummary] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodDeliverables, setProdDeliverables] = useState('');
  const [prodPrice, setProdPrice] = useState('199');
  const [prodRate, setProdRate] = useState('20');
  const [prodImage, setProdImage] = useState('');
  const [prodActive, setProdActive] = useState(true);
  const [prodFeatured, setProdFeatured] = useState(false);

  // Compliance Settings State
  const [compStatus, setCompStatus] = useState<ComplianceStatus>(
    platformSettings.complianceStatus
  );
  const [compProvider, setCompProvider] = useState(platformSettings.paymentProvider);
  const [compPaymentsActive, setCompPaymentsActive] = useState(
    platformSettings.paymentsActive
  );
  const [compMinWithdraw, setCompMinWithdraw] = useState(
    String(platformSettings.minWithdrawalUsd)
  );

  useEffect(() => {
    setCompStatus(platformSettings.complianceStatus);
    setCompProvider(platformSettings.paymentProvider);
    setCompPaymentsActive(platformSettings.paymentsActive);
    setCompMinWithdraw(String(platformSettings.minWithdrawalUsd));
  }, [platformSettings]);

  if (!user || !isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-3">
          <ShieldAlert className="w-8 h-8 text-red-600 mx-auto" />
          <h1 className="font-display text-xl font-bold text-slate-900">
            Administrator Access Required
          </h1>
          <p className="text-sm text-slate-600">
            This console is restricted to verified platform administrators.
          </p>
        </div>
      </div>
    );
  }

  const pendingOrdersCount = allOrders.filter(
    (o) => o.verificationStatus === 'pending_verification'
  ).length;
  const pendingWithdrawalsCount = allWithdrawals.filter(
    (w) => w.status === 'pending_admin_approval'
  ).length;
  const totalVerifiedSalesUsd = allOrders
    .filter((o) => o.verificationStatus === 'verified')
    .reduce((sum, o) => sum + o.orderTotalUsd, 0);
  const totalCreditedCommissionsUsd = allCommissions
    .filter((c) => c.status === 'earned')
    .reduce((sum, c) => sum + c.commissionAmountUsd, 0);

  const loadProductIntoForm = (p: Product | null) => {
    setEditingProduct(p);
    if (p) {
      setProdTitle(p.title);
      setProdCategory(p.category);
      setProdSubcategory(p.subcategory);
      setProdSummary(p.summary);
      setProdDesc(p.description);
      setProdDeliverables(p.deliverables.join('\n'));
      setProdPrice(String(p.priceUsd));
      setProdRate(String(p.commissionRatePercent));
      setProdImage(p.imageUrl);
      setProdActive(p.isActive);
      setProdFeatured(p.featured);
    } else {
      setProdTitle('');
      setProdCategory('digital_product');
      setProdSubcategory('');
      setProdSummary('');
      setProdDesc('');
      setProdDeliverables('');
      setProdPrice('199');
      setProdRate('20');
      setProdImage('');
      setProdActive(true);
      setProdFeatured(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('product-form');
    setAdminFeedback(null);
    try {
      await saveMarketplaceProduct({
        existingProduct: editingProduct,
        title: prodTitle,
        category: prodCategory,
        subcategory: prodSubcategory,
        summary: prodSummary,
        description: prodDesc,
        deliverables: prodDeliverables.split('\n'),
        priceUsd: Number(prodPrice),
        commissionRatePercent: Number(prodRate),
        imageUrl: prodImage,
        isActive: prodActive,
        featured: prodFeatured,
      });
      setAdminFeedback(
        editingProduct
          ? `Updated offering "${prodTitle}".`
          : `Created new marketplace offering "${prodTitle}".`
      );
      loadProductIntoForm(null);
    } catch (err) {
      setAdminFeedback(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCompliance = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('compliance');
    setAdminFeedback(null);
    try {
      await updatePlatformComplianceSettings({
        complianceStatus: compStatus,
        paymentProvider: compProvider,
        paymentsActive: compStatus === 'approved' ? compPaymentsActive : false,
        minWithdrawalUsd: Number(compMinWithdraw) || 25,
      });
      setAdminFeedback('Platform payment & compliance settings updated.');
    } catch (err) {
      setAdminFeedback(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            Administrator Control Center
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            Righteous Referral Network Operations
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={async () => {
              setBusyId('seed');
              await seedCatalogAndSettings();
              setAdminFeedback('Catalog and platform compliance defaults synced to Firestore.');
              setBusyId(null);
            }}
            disabled={busyId === 'seed'}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-300 hover:border-blue-700 text-slate-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {isCatalogSeeded ? 'Sync Default Catalog' : 'Initialize Live Database'}
          </button>
        </div>
      </div>

      {adminFeedback && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-xs font-medium text-blue-900">
          {adminFeedback}
        </div>
      )}

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Pending Order Verifications</p>
          <p className="font-mono text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {pendingOrdersCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">{allOrders.length} total orders</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Pending Withdrawal Requests</p>
          <p className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {pendingWithdrawalsCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">{allWithdrawals.length} total requests</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Verified Sales Volume</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatUsd(totalVerifiedSalesUsd)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {formatUsd(totalCreditedCommissionsUsd)} partner commissions
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Registered Partners</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {allMembers.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {platformSettings.paymentsActive ? 'Payments Active' : 'Payments Compliance Hold'}
          </p>
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(
          [
            { id: 'orders', label: `Purchase Verification (${pendingOrdersCount})` },
            { id: 'withdrawals', label: `Withdrawals (${pendingWithdrawalsCount})` },
            { id: 'catalog', label: 'Catalog Control' },
            { id: 'members', label: 'Members & Roles' },
            { id: 'compliance', label: 'Payment & Compliance' },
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

      {/* Tab 1: Purchase Verification Queue */}
      {activeTab === 'orders' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Marketplace Orders & Purchase Verification
            </h2>
            <p className="text-xs text-slate-500">
              Verifying a referred purchase atomically writes the Commission Ledger record and
              credits the referrer&apos;s verified balance.
            </p>
          </div>
          {allOrders.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No marketplace orders have been submitted yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Order</th>
                    <th className="px-4 py-3 font-semibold">Buyer</th>
                    <th className="px-4 py-3 font-semibold">Product</th>
                    <th className="px-4 py-3 font-semibold text-right">Total</th>
                    <th className="px-4 py-3 font-semibold">Referral</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allOrders.map((ord) => (
                    <tr key={ord.orderId} className="hover:bg-slate-50 align-top">
                      <td className="px-4 py-3 font-mono text-slate-800">{ord.orderId}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{ord.buyerName}</p>
                        <p className="text-slate-500">{ord.buyerEmail}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-900 font-medium">
                        {ord.productTitle} (×{ord.quantity})
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                        {formatUsd(ord.orderTotalUsd)}
                      </td>
                      <td className="px-4 py-3 font-mono">
                        {ord.referralCode ? (
                          <span className="text-blue-700">
                            {ord.referralCode} ({ord.commissionRatePercent}% ·{' '}
                            {formatUsd(ord.commissionAmountUsd)})
                          </span>
                        ) : (
                          <span className="text-slate-400">Direct ($0.00)</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        <span
                          className={
                            ord.verificationStatus === 'verified'
                              ? 'text-emerald-700'
                              : ord.verificationStatus === 'rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                          }
                        >
                          {ord.verificationStatus === 'verified'
                            ? 'Verified'
                            : ord.verificationStatus === 'rejected'
                            ? 'Rejected'
                            : 'Pending Verification'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {ord.verificationStatus === 'pending_verification' ? (
                          <div className="space-y-2 min-w-[220px]">
                            <input
                              type="text"
                              placeholder="Verification note (optional)"
                              value={orderNotes[ord.orderId] || ''}
                              onChange={(e) =>
                                setOrderNotes((prev) => ({
                                  ...prev,
                                  [ord.orderId]: e.target.value,
                                }))
                              }
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={busyId === ord.orderId}
                                onClick={async () => {
                                  setBusyId(ord.orderId);
                                  await verifyOrderAndCreditCommission({
                                    order: ord,
                                    adminUid: user.uid,
                                    note:
                                      orderNotes[ord.orderId] ||
                                      'Purchase verified by administrator.',
                                  });
                                  setAdminFeedback(
                                    `Order ${ord.orderId} verified${
                                      ord.referrerUid
                                        ? ` and ${formatUsd(ord.commissionAmountUsd)} commission credited.`
                                        : '.'
                                    }`
                                  );
                                  setBusyId(null);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Verify
                              </button>
                              <button
                                type="button"
                                disabled={busyId === ord.orderId}
                                onClick={async () => {
                                  setBusyId(ord.orderId);
                                  await rejectOrder({
                                    orderId: ord.orderId,
                                    adminUid: user.uid,
                                    note: orderNotes[ord.orderId] || 'Rejected during review.',
                                  });
                                  setAdminFeedback(`Order ${ord.orderId} rejected.`);
                                  setBusyId(null);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-red-300 text-red-700 hover:bg-red-50 text-xs font-semibold rounded cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Reject
                              </button>
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-500">{ord.verificationNote || 'Reviewed'}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Withdrawal Approvals */}
      {activeTab === 'withdrawals' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Withdrawal Approval Queue
              </h2>
              <p className="text-xs text-slate-500">
                Marking a withdrawal as Paid requires live payments to be activated in Payment &
                Compliance settings.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <Lock className="w-3.5 h-3.5" />
              {platformSettings.paymentsActive ? 'Disbursements Active' : 'Disbursements Locked'}
            </span>
          </div>
          {allWithdrawals.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No withdrawal requests submitted yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Request ID</th>
                    <th className="px-4 py-3 font-semibold">Member</th>
                    <th className="px-4 py-3 font-semibold text-right">Amount</th>
                    <th className="px-4 py-3 font-semibold">Destination</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Review Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allWithdrawals.map((wdr) => (
                    <tr key={wdr.withdrawalId} className="hover:bg-slate-50 align-top">
                      <td className="px-4 py-3 font-mono text-slate-800">{wdr.withdrawalId}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{wdr.memberName}</p>
                        <p className="text-slate-500">{wdr.memberEmail}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-slate-900">
                        {formatUsd(wdr.amountUsd)}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{wdr.payoutDestination}</td>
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
                      <td className="px-4 py-3">
                        {wdr.status === 'pending_admin_approval' ||
                        wdr.status === 'approved_compliance_hold' ? (
                          <div className="space-y-2 min-w-[260px]">
                            <input
                              type="text"
                              placeholder="Admin note"
                              value={withdrawalNotes[wdr.withdrawalId] || ''}
                              onChange={(e) =>
                                setWithdrawalNotes((prev) => ({
                                  ...prev,
                                  [wdr.withdrawalId]: e.target.value,
                                }))
                              }
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                            />
                            <div className="flex flex-wrap gap-1.5">
                              {wdr.status === 'pending_admin_approval' && (
                                <button
                                  type="button"
                                  disabled={busyId === wdr.withdrawalId}
                                  onClick={async () => {
                                    setBusyId(wdr.withdrawalId);
                                    await processWithdrawalAction({
                                      withdrawal: wdr,
                                      action: 'approve_hold',
                                      adminUid: user.uid,
                                      adminNote: withdrawalNotes[wdr.withdrawalId] || '',
                                    });
                                    setAdminFeedback(
                                      `Withdrawal ${wdr.withdrawalId} approved into compliance hold.`
                                    );
                                    setBusyId(null);
                                  }}
                                  className="px-2.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded cursor-pointer"
                                >
                                  Approve (Hold)
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={
                                  busyId === wdr.withdrawalId || !platformSettings.paymentsActive
                                }
                                title={
                                  platformSettings.paymentsActive
                                    ? 'Mark withdrawal paid'
                                    : 'Enable live payments after compliance approval first'
                                }
                                onClick={async () => {
                                  setBusyId(wdr.withdrawalId);
                                  await processWithdrawalAction({
                                    withdrawal: wdr,
                                    action: 'mark_paid',
                                    adminUid: user.uid,
                                    adminNote: withdrawalNotes[wdr.withdrawalId] || '',
                                  });
                                  setAdminFeedback(`Withdrawal ${wdr.withdrawalId} marked paid.`);
                                  setBusyId(null);
                                }}
                                className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold rounded cursor-pointer"
                              >
                                Mark Paid
                              </button>
                              <button
                                type="button"
                                disabled={busyId === wdr.withdrawalId}
                                onClick={async () => {
                                  setBusyId(wdr.withdrawalId);
                                  await processWithdrawalAction({
                                    withdrawal: wdr,
                                    action: 'reject',
                                    adminUid: user.uid,
                                    adminNote: withdrawalNotes[wdr.withdrawalId] || '',
                                  });
                                  setAdminFeedback(
                                    `Withdrawal ${wdr.withdrawalId} rejected and balance unlocked.`
                                  );
                                  setBusyId(null);
                                }}
                                className="px-2.5 py-1.5 bg-white border border-red-300 text-red-700 hover:bg-red-50 text-xs font-semibold rounded cursor-pointer"
                              >
                                Reject & Refund
                              </button>
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-500">{wdr.adminNote || 'Completed'}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Catalog Control */}
      {activeTab === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5">
            <form
              onSubmit={handleSaveProduct}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {editingProduct ? 'Edit Catalog Offering' : 'Add Marketplace Offering'}
                </h2>
                {editingProduct && (
                  <button
                    type="button"
                    onClick={() => loadProductIntoForm(null)}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    + New Offering
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  minLength={BLUEPRINT_LIMITS.productTitleMinLength}
                  maxLength={BLUEPRINT_LIMITS.productTitleMaxLength}
                  value={prodTitle}
                  onChange={(e) => setProdTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value as ProductCategory)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="digital_product">Digital Product</option>
                    <option value="online_service">Online Service</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subcategory
                  </label>
                  <input
                    type="text"
                    required
                    minLength={BLUEPRINT_LIMITS.subcategoryMinLength}
                    maxLength={BLUEPRINT_LIMITS.subcategoryMaxLength}
                    value={prodSubcategory}
                    onChange={(e) => setProdSubcategory(e.target.value)}
                    placeholder="e.g. SaaS Operations"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Price (USD)
                  </label>
                  <input
                    type="number"
                    min={BLUEPRINT_LIMITS.minPriceUsd}
                    max={BLUEPRINT_LIMITS.maxPriceUsd}
                    required
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Commission Rate (%)
                  </label>
                  <input
                    type="number"
                    min={BLUEPRINT_LIMITS.minCommissionPercent}
                    max={BLUEPRINT_LIMITS.maxCommissionPercent}
                    required
                    value={prodRate}
                    onChange={(e) => setProdRate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Summary</label>
                <textarea
                  rows={2}
                  required
                  minLength={BLUEPRINT_LIMITS.summaryMinLength}
                  maxLength={BLUEPRINT_LIMITS.summaryMaxLength}
                  value={prodSummary}
                  onChange={(e) => setProdSummary(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Description
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={BLUEPRINT_LIMITS.descriptionMinLength}
                  maxLength={BLUEPRINT_LIMITS.descriptionMaxLength}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Deliverables (one per line)
                </label>
                <textarea
                  rows={3}
                  value={prodDeliverables}
                  onChange={(e) => setProdDeliverables(e.target.value)}
                  placeholder="Commercial license&#10;Deployment playbook"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="flex items-center gap-6">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={prodActive}
                    onChange={(e) => setProdActive(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700"
                  />
                  Active in Marketplace
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={prodFeatured}
                    onChange={(e) => setProdFeatured(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700"
                  />
                  Featured
                </label>
              </div>

              <button
                type="submit"
                disabled={busyId === 'product-form'}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {editingProduct ? 'Save Offering Changes' : 'Publish Marketplace Offering'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                Catalog Offerings ({products.length})
              </h3>
            </div>
            <div className="divide-y divide-slate-100">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{p.title}</p>
                    <p className="text-xs text-slate-500">
                      {p.category === 'online_service' ? 'Online Service' : 'Digital Product'} ·{' '}
                      {p.subcategory} ·{' '}
                      <span className="font-mono font-semibold text-slate-800">
                        {formatUsd(p.priceUsd)}
                      </span>{' '}
                      · <span className="font-mono text-blue-700">{p.commissionRatePercent}%</span>{' '}
                      · {p.isActive ? 'Active' : 'Hidden'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => loadProductIntoForm(p)}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Members & Roles */}
      {activeTab === 'members' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Registered Members & Role Control ({allMembers.length})
            </h2>
          </div>
          {allMembers.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No registered members yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Member</th>
                    <th className="px-4 py-3 font-semibold">Referral Code</th>
                    <th className="px-4 py-3 font-semibold text-right">Earned</th>
                    <th className="px-4 py-3 font-semibold text-right">Withdrawn</th>
                    <th className="px-4 py-3 font-semibold">Role / Status</th>
                    <th className="px-4 py-3 font-semibold">Admin Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allMembers.map((m) => (
                    <tr key={m.uid} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{m.displayName}</p>
                        <p className="text-slate-500">{m.email}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-blue-700 font-semibold">
                        {m.referralCode}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                        {formatUsd(m.totalCommissionEarnedUsd)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatUsd(m.withdrawnUsd)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-slate-900">
                          {m.role === 'admin' ? 'Admin' : 'Member'}
                        </span>{' '}
                        ·{' '}
                        <span className={m.status === 'active' ? 'text-emerald-700' : 'text-red-700'}>
                          {m.status === 'active' ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busyId === m.uid || m.uid === user.uid}
                            onClick={async () => {
                              setBusyId(m.uid);
                              const nextStatus = m.status === 'active' ? 'suspended' : 'active';
                              await setMemberAccountStatus(m.uid, nextStatus);
                              setAdminFeedback(
                                `Member ${m.displayName} set to ${nextStatus}.`
                              );
                              setBusyId(null);
                            }}
                            className="px-2.5 py-1 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40 text-slate-800 text-xs font-semibold rounded cursor-pointer"
                          >
                            {m.status === 'active' ? 'Suspend' : 'Reactivate'}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === m.uid || m.uid === user.uid}
                            onClick={async () => {
                              setBusyId(m.uid);
                              const makeAdmin = m.role !== 'admin';
                              await toggleMemberAdminRole({
                                member: m,
                                makeAdmin,
                                grantedByUid: user.uid,
                              });
                              setAdminFeedback(
                                `${m.displayName} role updated to ${
                                  makeAdmin ? 'admin' : 'member'
                                }.`
                              );
                              setBusyId(null);
                            }}
                            className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold rounded cursor-pointer"
                          >
                            {m.role === 'admin' ? 'Revoke Admin' : 'Grant Admin'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Payment Provider & Compliance Gate */}
      {activeTab === 'compliance' && (
        <div className="max-w-2xl">
          <form
            onSubmit={handleSaveCompliance}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex items-start gap-3 pb-4 border-b border-slate-200">
              <ShieldCheck className="w-6 h-6 text-blue-700 shrink-0" />
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Payment Provider & Business Compliance Gate
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Real payment execution remains strictly blocked until both the payment provider
                  underwriting and business compliance status are set to Approved.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Business & Provider Compliance Status
              </label>
              <select
                value={compStatus}
                onChange={(e) => {
                  const next = e.target.value as ComplianceStatus;
                  setCompStatus(next);
                  if (next !== 'approved') setCompPaymentsActive(false);
                }}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
              >
                <option value="pending_approval">Pending Provider & Compliance Approval</option>
                <option value="under_review">Under Compliance Review</option>
                <option value="approved">Approved (Underwriting Complete)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Provider Integration
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={compProvider}
                onChange={(e) => setCompProvider(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Minimum Withdrawal Threshold (USD)
              </label>
              <input
                type="number"
                min={10}
                max={1000}
                required
                value={compMinWithdraw}
                onChange={(e) => setCompMinWithdraw(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono"
              />
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
              <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-slate-900">
                <input
                  type="checkbox"
                  disabled={compStatus !== 'approved'}
                  checked={compStatus === 'approved' && compPaymentsActive}
                  onChange={(e) => setCompPaymentsActive(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700 disabled:opacity-40"
                />
                Activate Real Payment Disbursements
              </label>
              <p className="text-xs text-slate-600">
                {compStatus !== 'approved'
                  ? 'Locked: Compliance status must be Approved before live payments can be activated.'
                  : 'Compliance approved. You may enable live payment settlement.'}
              </p>
            </div>

            <div className="text-xs text-slate-600 bg-blue-50 border border-blue-200 rounded-xl p-3.5">
              <strong>Policy Invariant:</strong> Recruitment commissions are permanently disabled (
              <code className="font-mono">recruitmentCommissionAllowed = false</code>).
            </div>

            <button
              type="submit"
              disabled={busyId === 'compliance'}
              className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {busyId === 'compliance' ? 'Updating...' : 'Save Compliance Configuration'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
