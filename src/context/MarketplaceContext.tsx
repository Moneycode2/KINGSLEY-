import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  DEFAULT_PLATFORM_SETTINGS,
  INITIAL_MARKETPLACE_CATALOG,
} from '../data/catalogSeed';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { sanitizeCodeInput } from '../lib/validation';
import {
  lookupReferralCode,
  recordReferralClick,
  seedCatalogAndSettings,
} from '../services/marketplaceService';
import type {
  CommissionRecord,
  MemberProfile,
  OrderRecord,
  PlatformSettings,
  Product,
  ReferralClick,
  ReferralCodeRecord,
  WithdrawalRecord,
} from '../types/marketplace';

export type AppView = 'marketplace' | 'commission-model' | 'member-portal' | 'admin';

const REF_STORAGE_KEY = 'rrn_active_referral_code';

interface MarketplaceContextValue {
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  isBootstrappedAdmin: boolean;
  memberProfile: MemberProfile | null;
  memberLoaded: boolean;
  platformSettings: PlatformSettings;
  products: Product[];
  isCatalogSeeded: boolean;
  productsLoading: boolean;
  activeReferral: ReferralCodeRecord | null;
  clearActiveReferral: () => void;
  applyReferralCode: (code: string) => Promise<boolean>;
  // Member scoped real-time lists
  memberClicks: ReferralClick[];
  memberReferredOrders: OrderRecord[];
  memberPurchases: OrderRecord[];
  memberCommissions: CommissionRecord[];
  memberWithdrawals: WithdrawalRecord[];
  // Admin global real-time lists
  allOrders: OrderRecord[];
  allCommissions: CommissionRecord[];
  allWithdrawals: WithdrawalRecord[];
  allMembers: MemberProfile[];
  // Actions
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  authError: string | null;
  setAuthError: (msg: string | null) => void;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const [activeView, setActiveView] = useState<AppView>('marketplace');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [isAdminDocPresent, setIsAdminDocPresent] = useState(false);
  const [memberProfile, setMemberProfile] = useState<MemberProfile | null>(null);
  const [memberLoaded, setMemberLoaded] = useState(false);

  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>({
    ...DEFAULT_PLATFORM_SETTINGS,
  });

  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);

  const [activeReferral, setActiveReferral] = useState<ReferralCodeRecord | null>(null);

  // Member scoped lists
  const [memberClicks, setMemberClicks] = useState<ReferralClick[]>([]);
  const [memberReferredOrders, setMemberReferredOrders] = useState<OrderRecord[]>([]);
  const [memberPurchases, setMemberPurchases] = useState<OrderRecord[]>([]);
  const [memberCommissions, setMemberCommissions] = useState<CommissionRecord[]>([]);
  const [memberWithdrawals, setMemberWithdrawals] = useState<WithdrawalRecord[]>([]);

  // Admin global lists
  const [allOrders, setAllOrders] = useState<OrderRecord[]>([]);
  const [allCommissions, setAllCommissions] = useState<CommissionRecord[]>([]);
  const [allWithdrawals, setAllWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [allMembers, setAllMembers] = useState<MemberProfile[]>([]);

  const clickLoggedSessionRef = useRef<string | null>(null);
  const autoSeededRef = useRef(false);

  const isBootstrappedAdmin =
    Boolean(user?.emailVerified) &&
    user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  const isAdmin = isBootstrappedAdmin || isAdminDocPresent;

  // 1. Auth state listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setMemberProfile(null);
        setMemberLoaded(true);
        setIsAdminDocPresent(false);
        setMemberClicks([]);
        setMemberReferredOrders([]);
        setMemberPurchases([]);
        setMemberCommissions([]);
        setMemberWithdrawals([]);
        setAllOrders([]);
        setAllCommissions([]);
        setAllWithdrawals([]);
        setAllMembers([]);
      }
    });
    return unsub;
  }, []);

  // 2. Capture ?ref=CODE from URL or localStorage on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRef = params.get('ref');
    const savedRef = localStorage.getItem(REF_STORAGE_KEY);
    const candidate = sanitizeCodeInput(urlRef || savedRef || '');
    if (!candidate) return;

    lookupReferralCode(candidate)
      .then((record) => {
        if (record) {
          setActiveReferral(record);
          localStorage.setItem(REF_STORAGE_KEY, record.code);
        } else {
          localStorage.removeItem(REF_STORAGE_KEY);
        }
      })
      .catch(() => {
        // Ignore lookup error on initial mount
      });
  }, []);

  // 3. Record referral click if signed-in verified user arrived with a referral code
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !activeReferral) return;
    if (activeReferral.memberUid === user.uid) return;
    const sessionKey = `${user.uid}:${activeReferral.code}`;
    if (clickLoggedSessionRef.current === sessionKey) return;

    const params = new URLSearchParams(window.location.search);
    const urlRef = params.get('ref');
    if (!urlRef) return; // Only log live referral link entries

    clickLoggedSessionRef.current = sessionKey;
    recordReferralClick({
      referralCode: activeReferral.code,
      memberUid: activeReferral.memberUid,
      visitorUid: user.uid,
      productId: params.get('product') || '',
      landingPath: `${window.location.pathname}${window.location.search}`,
    }).catch(() => {
      // Do not interrupt user flow if click logging fails
    });
  }, [authReady, user, activeReferral]);

  // 4. Platform settings listener (publicly readable singleton)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'platform'),
      (snap) => {
        if (snap.exists()) {
          setPlatformSettings(snap.data() as PlatformSettings);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'settings/platform');
      }
    );
    return unsub;
  }, []);

  // 5. Marketplace products listener
  useEffect(() => {
    const q = isBootstrappedAdmin
      ? query(collection(db, 'products'), orderBy('createdAt', 'asc'))
      : query(collection(db, 'products'), where('isActive', '==', true));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Product);
        setFirestoreProducts(list);
        setProductsLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'products');
      }
    );
    return unsub;
  }, [isBootstrappedAdmin]);

  // 6. Auto-seed catalog & settings once when bootstrapped admin signs in and catalog is empty
  useEffect(() => {
    if (!authReady || !isBootstrappedAdmin || productsLoading) return;
    if (firestoreProducts.length === 0 && !autoSeededRef.current) {
      autoSeededRef.current = true;
      seedCatalogAndSettings().catch((err) => {
        console.error('Auto-seed error:', err);
      });
    }
  }, [authReady, isBootstrappedAdmin, productsLoading, firestoreProducts.length]);

  // 7. Member profile & admin doc listeners
  useEffect(() => {
    if (!authReady || !user) return;
    setMemberLoaded(false);

    const unsubMember = onSnapshot(
      doc(db, 'members', user.uid),
      (snap) => {
        setMemberProfile(snap.exists() ? (snap.data() as MemberProfile) : null);
        setMemberLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `members/${user.uid}`);
      }
    );

    const unsubAdmin = onSnapshot(
      doc(db, 'admins', user.uid),
      (snap) => {
        setIsAdminDocPresent(snap.exists());
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `admins/${user.uid}`);
      }
    );

    return () => {
      unsubMember();
      unsubAdmin();
    };
  }, [authReady, user]);

  // 8. Member-scoped real-time collections
  useEffect(() => {
    if (!authReady || !user) return;

    const unsubClicks = onSnapshot(
      query(collection(db, 'referralClicks'), where('memberUid', '==', user.uid)),
      (snap) => {
        setMemberClicks(snap.docs.map((d) => d.data() as ReferralClick));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'referralClicks')
    );

    const unsubReferredOrders = onSnapshot(
      query(collection(db, 'orders'), where('referrerUid', '==', user.uid)),
      (snap) => {
        setMemberReferredOrders(snap.docs.map((d) => d.data() as OrderRecord));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
    );

    const unsubPurchases = onSnapshot(
      query(collection(db, 'orders'), where('buyerUid', '==', user.uid)),
      (snap) => {
        setMemberPurchases(snap.docs.map((d) => d.data() as OrderRecord));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
    );

    const unsubCommissions = onSnapshot(
      query(collection(db, 'commissions'), where('referrerUid', '==', user.uid)),
      (snap) => {
        setMemberCommissions(snap.docs.map((d) => d.data() as CommissionRecord));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'commissions')
    );

    const unsubWithdrawals = onSnapshot(
      query(collection(db, 'withdrawals'), where('memberUid', '==', user.uid)),
      (snap) => {
        setMemberWithdrawals(snap.docs.map((d) => d.data() as WithdrawalRecord));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'withdrawals')
    );

    return () => {
      unsubClicks();
      unsubReferredOrders();
      unsubPurchases();
      unsubCommissions();
      unsubWithdrawals();
    };
  }, [authReady, user]);

  // 9. Admin global listeners (bootstrapped admin)
  useEffect(() => {
    if (!authReady || !isBootstrappedAdmin) return;

    const unsubOrders = onSnapshot(
      collection(db, 'orders'),
      (snap) => setAllOrders(snap.docs.map((d) => d.data() as OrderRecord)),
      (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
    );

    const unsubComms = onSnapshot(
      collection(db, 'commissions'),
      (snap) => setAllCommissions(snap.docs.map((d) => d.data() as CommissionRecord)),
      (error) => handleFirestoreError(error, OperationType.LIST, 'commissions')
    );

    const unsubWdr = onSnapshot(
      collection(db, 'withdrawals'),
      (snap) => setAllWithdrawals(snap.docs.map((d) => d.data() as WithdrawalRecord)),
      (error) => handleFirestoreError(error, OperationType.LIST, 'withdrawals')
    );

    const unsubMembers = onSnapshot(
      collection(db, 'members'),
      (snap) => setAllMembers(snap.docs.map((d) => d.data() as MemberProfile)),
      (error) => handleFirestoreError(error, OperationType.LIST, 'members')
    );

    return () => {
      unsubOrders();
      unsubComms();
      unsubWdr();
      unsubMembers();
    };
  }, [authReady, isBootstrappedAdmin]);

  const products = useMemo<Product[]>(() => {
    if (firestoreProducts.length > 0) return firestoreProducts;
    return INITIAL_MARKETPLACE_CATALOG.map((item) => ({
      ...item,
      createdAt: null,
      updatedAt: null,
    }));
  }, [firestoreProducts]);

  const isCatalogSeeded = firestoreProducts.length > 0;

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sign in with Google.';
      setAuthError(msg);
    }
  };

  const signOutUser = async () => {
    await signOut(auth);
    if (activeView === 'admin' || activeView === 'member-portal') {
      setActiveView('marketplace');
    }
  };

  const clearActiveReferral = () => {
    setActiveReferral(null);
    localStorage.removeItem(REF_STORAGE_KEY);
  };

  const applyReferralCode = async (code: string): Promise<boolean> => {
    const rec = await lookupReferralCode(code);
    if (rec) {
      setActiveReferral(rec);
      localStorage.setItem(REF_STORAGE_KEY, rec.code);
      return true;
    }
    return false;
  };

  return (
    <MarketplaceContext.Provider
      value={{
        activeView,
        setActiveView,
        user,
        authReady,
        isAdmin,
        isBootstrappedAdmin,
        memberProfile,
        memberLoaded,
        platformSettings,
        products,
        isCatalogSeeded,
        productsLoading,
        activeReferral,
        clearActiveReferral,
        applyReferralCode,
        memberClicks,
        memberReferredOrders,
        memberPurchases,
        memberCommissions,
        memberWithdrawals,
        allOrders,
        allCommissions,
        allWithdrawals,
        allMembers,
        signInWithGoogle,
        signOutUser,
        authError,
        setAuthError,
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) {
    throw new Error('useMarketplace must be used inside MarketplaceProvider');
  }
  return ctx;
}
