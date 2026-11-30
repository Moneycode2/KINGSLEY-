import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_PLATFORM_SETTINGS,
  INITIAL_MARKETPLACE_CATALOG,
} from '../data/catalogSeed';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  calculateCommissionBreakdown,
  generateSafeId,
  roundCurrency,
  sanitizeCodeInput,
  slugifyTitle,
} from '../lib/validation';
import type {
  ComplianceStatus,
  MemberProfile,
  MemberStatus,
  OrderRecord,
  PlatformSettings,
  Product,
  ProductCategory,
  ReferralCodeRecord,
  WithdrawalRecord,
} from '../types/marketplace';

export async function lookupReferralCode(codeRaw: string): Promise<ReferralCodeRecord | null> {
  const code = sanitizeCodeInput(codeRaw);
  if (code.length < BLUEPRINT_LIMITS.codeMinLength) return null;
  const path = `referralCodes/${code}`;
  try {
    const snap = await getDoc(doc(db, 'referralCodes', code));
    if (!snap.exists()) return null;
    const data = snap.data() as ReferralCodeRecord;
    return data.isActive ? data : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function registerMemberAccount(params: {
  uid: string;
  email: string;
  displayName: string;
  referralCode: string;
  referredByCode: string;
  payoutMethodLabel: string;
}): Promise<void> {
  const cleanCode = sanitizeCodeInput(params.referralCode);
  const cleanReferredBy = sanitizeCodeInput(params.referredByCode);
  const cleanName = params.displayName.trim().slice(0, BLUEPRINT_LIMITS.displayNameMaxLength);
  const cleanPayout = params.payoutMethodLabel
    .trim()
    .slice(0, BLUEPRINT_LIMITS.payoutLabelMaxLength) || 'Bank Transfer (Pending Compliance)';

  // Check if referral code already exists
  try {
    const existingCodeSnap = await getDoc(doc(db, 'referralCodes', cleanCode));
    if (existingCodeSnap.exists()) {
      throw new Error(`Referral code "${cleanCode}" is already claimed. Please choose another.`);
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('already claimed')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, `referralCodes/${cleanCode}`);
  }

  // Validate optional referredByCode exists if provided
  let verifiedReferredBy = '';
  if (cleanReferredBy) {
    if (cleanReferredBy === cleanCode) {
      throw new Error('You cannot enter your own referral code as an inviter.');
    }
    const refDoc = await lookupReferralCode(cleanReferredBy);
    if (!refDoc) {
      throw new Error(`Inviting partner code "${cleanReferredBy}" was not found or is inactive.`);
    }
    verifiedReferredBy = refDoc.code;
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'referralCodes', cleanCode), {
      code: cleanCode,
      memberUid: params.uid,
      memberDisplayName: cleanName,
      isActive: true,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'members', params.uid), {
      uid: params.uid,
      displayName: cleanName,
      email: params.email.slice(0, BLUEPRINT_LIMITS.emailMaxLength),
      referralCode: cleanCode,
      referredByCode: verifiedReferredBy,
      role: 'member',
      status: 'active',
      payoutMethodLabel: cleanPayout,
      totalReferralClicks: 0,
      verifiedOrdersCount: 0,
      totalCommissionEarnedUsd: 0,
      pendingCommissionUsd: 0,
      withdrawnUsd: 0,
      pendingWithdrawalUsd: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `members/${params.uid}`);
  }
}

export async function updateMemberProfileSettings(
  uid: string,
  displayName: string,
  payoutMethodLabel: string
): Promise<void> {
  const path = `members/${uid}`;
  try {
    await updateDoc(doc(db, 'members', uid), {
      displayName: displayName.trim().slice(0, BLUEPRINT_LIMITS.displayNameMaxLength),
      payoutMethodLabel: payoutMethodLabel.trim().slice(0, BLUEPRINT_LIMITS.payoutLabelMaxLength),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordReferralClick(params: {
  referralCode: string;
  memberUid: string;
  visitorUid: string;
  productId?: string;
  landingPath: string;
}): Promise<void> {
  const clickId = generateSafeId('clk');
  const path = `referralClicks/${clickId}`;
  try {
    await setDoc(doc(db, 'referralClicks', clickId), {
      clickId,
      referralCode: sanitizeCodeInput(params.referralCode),
      memberUid: params.memberUid,
      visitorUid: params.visitorUid,
      productId: (params.productId || '').slice(0, BLUEPRINT_LIMITS.idMaxLength),
      landingPath: params.landingPath.slice(0, 200),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitMarketplaceOrder(params: {
  buyerUid: string;
  buyerName: string;
  buyerEmail: string;
  product: Product;
  quantity: number;
  referralAttribution: ReferralCodeRecord | null;
}): Promise<string> {
  const orderId = generateSafeId('ord');
  const path = `orders/${orderId}`;

  const isSelfReferral =
    params.referralAttribution !== null &&
    params.referralAttribution.memberUid === params.buyerUid;
  const validReferral =
    params.referralAttribution !== null && !isSelfReferral
      ? params.referralAttribution
      : null;

  const breakdown = calculateCommissionBreakdown(
    params.product.priceUsd,
    params.quantity,
    params.product.commissionRatePercent,
    validReferral !== null
  );

  try {
    await setDoc(doc(db, 'orders', orderId), {
      orderId,
      buyerUid: params.buyerUid,
      buyerName: params.buyerName.trim().slice(0, BLUEPRINT_LIMITS.displayNameMaxLength),
      buyerEmail: params.buyerEmail.slice(0, BLUEPRINT_LIMITS.emailMaxLength),
      productId: params.product.id,
      productTitle: params.product.title.slice(0, BLUEPRINT_LIMITS.productTitleMaxLength),
      productCategory: params.product.category,
      unitPriceUsd: params.product.priceUsd,
      quantity: Math.max(1, Math.min(BLUEPRINT_LIMITS.maxQuantity, Math.floor(params.quantity))),
      orderTotalUsd: breakdown.orderTotalUsd,
      referralCode: validReferral ? validReferral.code : '',
      referrerUid: validReferral ? validReferral.memberUid : '',
      commissionRatePercent: breakdown.appliedRatePercent,
      commissionAmountUsd: breakdown.commissionAmountUsd,
      paymentMode: 'compliance_staging',
      verificationStatus: 'pending_verification',
      verifiedByUid: '',
      verificationNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return orderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function requestMemberWithdrawal(params: {
  member: MemberProfile;
  amountUsd: number;
  payoutDestination: string;
}): Promise<string> {
  const withdrawalId = generateSafeId('wdr');
  const cleanAmount = roundCurrency(params.amountUsd);
  const path = `withdrawals/${withdrawalId}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'withdrawals', withdrawalId), {
      withdrawalId,
      memberUid: params.member.uid,
      memberName: params.member.displayName.slice(0, BLUEPRINT_LIMITS.displayNameMaxLength),
      memberEmail: params.member.email.slice(0, BLUEPRINT_LIMITS.emailMaxLength),
      amountUsd: cleanAmount,
      payoutDestination: params.payoutDestination
        .trim()
        .slice(0, BLUEPRINT_LIMITS.payoutDestinationMaxLength),
      status: 'pending_admin_approval',
      paymentExecutionMode: 'compliance_hold',
      adminNote: '',
      reviewedByUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'members', params.member.uid), {
      pendingWithdrawalUsd: roundCurrency(params.member.pendingWithdrawalUsd + cleanAmount),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return withdrawalId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Admin Operations
// ---------------------------------------------------------------------------

export async function seedCatalogAndSettings(): Promise<void> {
  try {
    const batch = writeBatch(db);
    const settingsRef = doc(db, 'settings', 'platform');
    const settingsSnap = await getDoc(settingsRef);
    if (!settingsSnap.exists()) {
      batch.set(settingsRef, {
        ...DEFAULT_PLATFORM_SETTINGS,
        updatedAt: serverTimestamp(),
      });
    }

    for (const item of INITIAL_MARKETPLACE_CATALOG) {
      const prodRef = doc(db, 'products', item.id);
      const prodSnap = await getDoc(prodRef);
      if (!prodSnap.exists()) {
        batch.set(prodRef, {
          ...item,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function verifyOrderAndCreditCommission(params: {
  order: OrderRecord;
  adminUid: string;
  note: string;
}): Promise<void> {
  const { order, adminUid, note } = params;
  const path = `orders/${order.orderId}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.orderId), {
      verificationStatus: 'verified',
      verifiedByUid: adminUid,
      verificationNote: note.trim().slice(0, BLUEPRINT_LIMITS.noteMaxLength),
      updatedAt: serverTimestamp(),
    });

    if (order.referrerUid && order.commissionAmountUsd > 0) {
      const commissionId = generateSafeId('com');
      const formula = `${order.orderTotalUsd.toFixed(2)} USD × ${order.commissionRatePercent}% = ${order.commissionAmountUsd.toFixed(2)} USD`;

      batch.set(doc(db, 'commissions', commissionId), {
        commissionId,
        orderId: order.orderId,
        referrerUid: order.referrerUid,
        buyerUid: order.buyerUid,
        productId: order.productId,
        productTitle: order.productTitle.slice(0, BLUEPRINT_LIMITS.productTitleMaxLength),
        orderTotalUsd: order.orderTotalUsd,
        commissionRatePercent: order.commissionRatePercent,
        commissionAmountUsd: order.commissionAmountUsd,
        calculationFormula: formula.slice(0, 160),
        sourceType: 'verified_product_purchase',
        status: 'earned',
        approvedByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'members', order.referrerUid), {
        verifiedOrdersCount: increment(1),
        totalCommissionEarnedUsd: increment(order.commissionAmountUsd),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function rejectOrder(params: {
  orderId: string;
  adminUid: string;
  note: string;
}): Promise<void> {
  const path = `orders/${params.orderId}`;
  try {
    await updateDoc(doc(db, 'orders', params.orderId), {
      verificationStatus: 'rejected',
      verifiedByUid: params.adminUid,
      verificationNote: (params.note.trim() || 'Rejected by administrator').slice(
        0,
        BLUEPRINT_LIMITS.noteMaxLength
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function processWithdrawalAction(params: {
  withdrawal: WithdrawalRecord;
  action: 'approve_hold' | 'mark_paid' | 'reject';
  adminUid: string;
  adminNote: string;
}): Promise<void> {
  const { withdrawal, action, adminUid, adminNote } = params;
  const path = `withdrawals/${withdrawal.withdrawalId}`;
  const cleanNote = adminNote.trim().slice(0, BLUEPRINT_LIMITS.noteMaxLength);

  try {
    const batch = writeBatch(db);
    if (action === 'approve_hold') {
      batch.update(doc(db, 'withdrawals', withdrawal.withdrawalId), {
        status: 'approved_compliance_hold',
        reviewedByUid: adminUid,
        adminNote: cleanNote || 'Approved by admin; held until live payment compliance clearance.',
        updatedAt: serverTimestamp(),
      });
    } else if (action === 'mark_paid') {
      batch.update(doc(db, 'withdrawals', withdrawal.withdrawalId), {
        status: 'paid',
        reviewedByUid: adminUid,
        adminNote: cleanNote || 'Marked as settled after compliance clearance.',
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'members', withdrawal.memberUid), {
        pendingWithdrawalUsd: increment(-withdrawal.amountUsd),
        withdrawnUsd: increment(withdrawal.amountUsd),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(doc(db, 'withdrawals', withdrawal.withdrawalId), {
        status: 'rejected',
        reviewedByUid: adminUid,
        adminNote: cleanNote || 'Rejected by administrator; funds returned to available balance.',
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'members', withdrawal.memberUid), {
        pendingWithdrawalUsd: increment(-withdrawal.amountUsd),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveMarketplaceProduct(params: {
  existingProduct?: Product | null;
  title: string;
  category: ProductCategory;
  subcategory: string;
  summary: string;
  description: string;
  deliverables: string[];
  priceUsd: number;
  commissionRatePercent: number;
  imageUrl: string;
  isActive: boolean;
  featured: boolean;
}): Promise<void> {
  const productId = params.existingProduct?.id || generateSafeId('prod');
  const slug = params.existingProduct?.slug || slugifyTitle(params.title);
  const path = `products/${productId}`;

  const cleanDeliverables = params.deliverables
    .map((d) => d.trim().slice(0, 160))
    .filter(Boolean)
    .slice(0, 10);

  if (cleanDeliverables.length === 0) {
    cleanDeliverables.push('Digital fulfillment package & commercial license');
  }

  const payload = {
    id: productId,
    slug,
    title: params.title.trim().slice(0, BLUEPRINT_LIMITS.productTitleMaxLength),
    category: params.category,
    subcategory: params.subcategory.trim().slice(0, BLUEPRINT_LIMITS.subcategoryMaxLength),
    summary: params.summary.trim().slice(0, BLUEPRINT_LIMITS.summaryMaxLength),
    description: params.description.trim().slice(0, BLUEPRINT_LIMITS.descriptionMaxLength),
    deliverables: cleanDeliverables,
    priceUsd: roundCurrency(params.priceUsd),
    commissionRatePercent: Number(params.commissionRatePercent),
    imageUrl: params.imageUrl.trim().slice(0, 300),
    isActive: params.isActive,
    featured: params.featured,
    updatedAt: serverTimestamp(),
  };

  try {
    if (params.existingProduct) {
      await updateDoc(doc(db, 'products', productId), payload);
    } else {
      await setDoc(doc(db, 'products', productId), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updatePlatformComplianceSettings(params: {
  paymentsActive: boolean;
  complianceStatus: ComplianceStatus;
  paymentProvider: string;
  minWithdrawalUsd: number;
}): Promise<void> {
  const path = 'settings/platform';
  const safePaymentsActive =
    params.complianceStatus === 'approved' ? params.paymentsActive : false;

  try {
    await setDoc(doc(db, 'settings', 'platform'), {
      paymentsActive: safePaymentsActive,
      complianceStatus: params.complianceStatus,
      paymentProvider: params.paymentProvider.trim().slice(0, 100),
      recruitmentCommissionAllowed: false,
      minWithdrawalUsd: Number(params.minWithdrawalUsd),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setMemberAccountStatus(
  memberUid: string,
  status: MemberStatus
): Promise<void> {
  const path = `members/${memberUid}`;
  try {
    await updateDoc(doc(db, 'members', memberUid), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleMemberAdminRole(params: {
  member: MemberProfile;
  makeAdmin: boolean;
  grantedByUid: string;
}): Promise<void> {
  const { member, makeAdmin, grantedByUid } = params;
  const path = `admins/${member.uid}`;
  try {
    if (makeAdmin) {
      await setDoc(doc(db, 'admins', member.uid), {
        email: member.email,
        grantedBy: grantedByUid,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'members', member.uid), {
        role: 'admin',
        updatedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'admins', member.uid));
      await updateDoc(doc(db, 'members', member.uid), {
        role: 'member',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
