import React, { createContext, useContext } from 'react';

interface PlanLimits {
  users: number;
  analytics: boolean;
  smartSuggestions: boolean;
  gamification: boolean;
  reporting: boolean;
  api: boolean;
}

interface SubscriptionContextType {
  subscription: any;
  isPro: boolean;
  hasProAccess: boolean;
  isSubscribed: boolean;
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
  limits: PlanLimits;
  hasFeature: (feature: string) => boolean;
  getUpgradeMessage: (feature: string) => string;
  canAddMembers: (currentUserCount?: number) => boolean;
}

const fullAccessLimits: PlanLimits = {
  users: 999999,
  analytics: true,
  smartSuggestions: true,
  gamification: true,
  reporting: true,
  api: true,
};

const fullAccessContext: SubscriptionContextType = {
  subscription: { plan: 'enterprise', effectivePlan: 'enterprise', subscriptionStatus: 'active' },
  isPro: true,
  hasProAccess: true,
  isSubscribed: true,
  isLoading: false,
  error: null,
  refetch: () => {},
  limits: fullAccessLimits,
  hasFeature: () => true,
  getUpgradeMessage: () => '',
  canAddMembers: () => true,
};

const SubscriptionContext = createContext<SubscriptionContextType>(fullAccessContext);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <SubscriptionContext.Provider value={fullAccessContext}>
      {children}
    </SubscriptionContext.Provider>
  );
};

export const useSubscription = () => {
  return useContext(SubscriptionContext);
};
