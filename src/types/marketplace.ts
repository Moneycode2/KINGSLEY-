import type { Timestamp } from 'firebase/firestore';

export type ProductCategory = 'digital_product' | 'online_service';
export type ComplianceStatus = 'pending_approval' | 'under_review' | 'approved';
export type MemberRole = 'member' | 'admin';
export type MemberStatus = 'active' | 'suspended';
export type OrderVerificationStatus = 'pending_verification' | 'verified' | 'rejected';
export type CommissionStatus = 'earned' | 'reversed';
export type WithdrawalStatus =
  | 'pending_admin_approval'
  | 'approved_compliance_hold'
  | 'paid'
  | 'rejected';

export interface PlatformSettings {
  paymentsActive: boolean;
  complianceStatus: ComplianceStatus;
  paymentProvider: string;
  recruitmentCommissionAllowed: boolean;
  minWithdrawalUsd: number;
  updatedAt?: Timestamp | null;
}

export interface Product {
  id: string;
  slug: string;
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
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ReferralCodeRecord {
  code: string;
  memberUid: string;
  memberDisplayName: string;
  isActive: boolean;
  createdAt?: Timestamp | null;
}

export interface MemberProfile {
  uid: string;
  displayName: string;
  email: string;
  referralCode: string;
  referredByCode: string;
  role: MemberRole;
  status: MemberStatus;
  payoutMethodLabel: string;
  totalReferralClicks: number;
  verifiedOrdersCount: number;
  totalCommissionEarnedUsd: number;
  pendingCommissionUsd: number;
  withdrawnUsd: number;
  pendingWithdrawalUsd: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ReferralClick {
  clickId: string;
  referralCode: string;
  memberUid: string;
  visitorUid: string;
  productId: string;
  landingPath: string;
  createdAt?: Timestamp | null;
}

export interface OrderRecord {
  orderId: string;
  buyerUid: string;
  buyerName: string;
  buyerEmail: string;
  productId: string;
  productTitle: string;
  productCategory: ProductCategory;
  unitPriceUsd: number;
  quantity: number;
  orderTotalUsd: number;
  referralCode: string;
  referrerUid: string;
  commissionRatePercent: number;
  commissionAmountUsd: number;
  paymentMode: 'compliance_staging';
  verificationStatus: OrderVerificationStatus;
  verifiedByUid: string;
  verificationNote: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CommissionRecord {
  commissionId: string;
  orderId: string;
  referrerUid: string;
  buyerUid: string;
  productId: string;
  productTitle: string;
  orderTotalUsd: number;
  commissionRatePercent: number;
  commissionAmountUsd: number;
  calculationFormula: string;
  sourceType: 'verified_product_purchase';
  status: CommissionStatus;
  approvedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface WithdrawalRecord {
  withdrawalId: string;
  memberUid: string;
  memberName: string;
  memberEmail: string;
  amountUsd: number;
  payoutDestination: string;
  status: WithdrawalStatus;
  paymentExecutionMode: 'compliance_hold';
  adminNote: string;
  reviewedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}
