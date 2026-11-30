import type { PlatformSettings, Product } from '../types/marketplace';

export const HERO_BANNER_IMAGE = '/src/assets/images/hero_digital_marketplace_1795937792513.jpg';

export const DEFAULT_PLATFORM_SETTINGS: Omit<PlatformSettings, 'updatedAt'> = {
  paymentsActive: false,
  complianceStatus: 'pending_approval',
  paymentProvider: 'Stripe Connect (Pending Compliance Review)',
  recruitmentCommissionAllowed: false,
  minWithdrawalUsd: 25,
};

export const INITIAL_MARKETPLACE_CATALOG: Omit<Product, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'prod-automation-suite',
    slug: 'workflow-automation-suite',
    title: 'Enterprise Workflow Automation Suite',
    category: 'digital_product',
    subcategory: 'SaaS Operations',
    summary:
      'Production-ready multi-channel automation blueprints, webhook orchestrators, and CRM sync templates for B2B operations.',
    description:
      'A complete digital software kit built for operational teams automating lead routing, invoicing reconciliations, and client onboarding. Includes modular TypeScript workflow scripts, documented API adapters, and deployment runbooks.',
    deliverables: [
      '24 production webhook and queue orchestration modules',
      'CRM and billing reconciliation schema pack',
      'Self-hosted Docker and Cloud Run deployment guide',
      'Commercial multi-seat team license',
    ],
    priceUsd: 240,
    commissionRatePercent: 20,
    imageUrl: '/src/assets/images/product_saas_toolkit_1795937792703.jpg',
    isActive: true,
    featured: true,
  },
  {
    id: 'prod-design-architecture',
    slug: 'cobalt-ui-design-system',
    title: 'Cobalt Enterprise UI Architecture Kit',
    category: 'digital_product',
    subcategory: 'Design Systems',
    summary:
      'Accessible React + Tailwind component library with strict tabular financial tables, dashboard layouts, and design tokens.',
    description:
      'Engineered for fintech, SaaS, and B2B product teams demanding crisp visual hierarchy and accessible form controls. Ships with full TypeScript source, token definitions, and responsive data-grid patterns.',
    deliverables: [
      '65+ accessible React & Tailwind CSS v4 components',
      'Financial ledger, KPI strip, and audit table patterns',
      'WCAG AA contrast-verified color token system',
      'Lifetime version updates for your organization',
    ],
    priceUsd: 180,
    commissionRatePercent: 25,
    imageUrl: '/src/assets/images/product_design_system_1795937792716.jpg',
    isActive: true,
    featured: true,
  },
  {
    id: 'srv-brand-positioning',
    slug: 'digital-brand-growth-playbook',
    title: 'B2B Go-To-Market & Positioning Advisory',
    category: 'online_service',
    subcategory: 'Brand & Strategy',
    summary:
      'Dedicated 2-week strategic engagement delivering ICP messaging matrices, pricing architecture, and launch conversion playbooks.',
    description:
      'Led directly by senior commercial strategists, this online advisory service audits your digital positioning, refines tier pricing, and delivers a concrete acquisition roadmap ready for executive rollout.',
    deliverables: [
      '90-minute stakeholder discovery & funnel audit',
      'Competitive positioning and messaging framework',
      'Tiered pricing & unit-economics sensitivity model',
      '30-60-90 day conversion execution roadmap',
    ],
    priceUsd: 650,
    commissionRatePercent: 15,
    imageUrl: '/src/assets/images/product_brand_strategy_1795937793450.jpg',
    isActive: true,
    featured: true,
  },
  {
    id: 'srv-security-compliance',
    slug: 'cloud-security-readiness-audit',
    title: 'Cloud Application Security & Rules Audit',
    category: 'online_service',
    subcategory: 'Security Engineering',
    summary:
      'Comprehensive line-by-line review of authentication flows, database access rules, and API authorization boundaries.',
    description:
      'Protect customer PII and financial ledgers before scaling traffic. Our engineering team conducts adversarial threat modeling, access-control verification, and delivers an actionable remediation report.',
    deliverables: [
      'Role-based access control & rule boundary audit',
      'Adversarial payload & privilege escalation test matrix',
      'PII isolation and data retention compliance checklist',
      'Executive sign-off summary & patch walkthrough',
    ],
    priceUsd: 480,
    commissionRatePercent: 18,
    imageUrl: '/src/assets/images/product_security_audit_1795937793879.jpg',
    isActive: true,
    featured: true,
  },
  {
    id: 'prod-revenue-analytics',
    slug: 'unit-economics-analytics-pack',
    title: 'SaaS Unit Economics & Attribution Pack',
    category: 'digital_product',
    subcategory: 'Financial Analytics',
    summary:
      'Cohort retention workbooks, LTV/CAC models, and SQL/spreadsheet attribution pipelines built for transparent revenue reporting.',
    description:
      'Eliminate guesswork in customer acquisition and partner attribution. Includes automated cohort scripts, margin calculators, and board-ready financial reporting templates.',
    deliverables: [
      'Cohort LTV, payback period, and net-retention workbook',
      'Partner attribution & payout reconciliation templates',
      'SQL & TypeScript metric calculation library',
      'Quarterly executive reporting deck template',
    ],
    priceUsd: 150,
    commissionRatePercent: 22,
    imageUrl: '/src/assets/images/product_growth_analytics_1795937793984.jpg',
    isActive: true,
    featured: false,
  },
  {
    id: 'srv-compliance-retainer',
    slug: 'payment-compliance-architecture-review',
    title: 'Payment Provider & KYC Compliance Blueprint',
    category: 'online_service',
    subcategory: 'Compliance & FinOps',
    summary:
      'Hands-on online consultation preparing digital marketplaces for payment processor underwriting, KYC flows, and payout governance.',
    description:
      'Designed for marketplace operators transitioning from staging to regulated payment rails. Covers merchant underwriting documentation, anti-MLM payout separation, and transparent ledger auditing.',
    deliverables: [
      'Payment processor underwriting readiness dossier',
      'Anti-recruitment-commission policy & ledger structure',
      'Withdrawal approval workflow & audit log design',
      'Two live compliance review sessions with specialists',
    ],
    priceUsd: 520,
    commissionRatePercent: 16,
    imageUrl: '',
    isActive: true,
    featured: false,
  },
];
