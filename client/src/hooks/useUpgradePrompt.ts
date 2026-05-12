import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApiOptimized as useApi } from './useApiOptimized';

interface SubscriptionData {
  plan: string;
  status: string;
}

export const useUpgradePrompt = () => {
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const { user } = useAuth();
  const { data: subscription } = useApi<SubscriptionData>('/api/subscription');

  useEffect(() => {
    if (!user || !subscription) return;

    // Show upgrade prompts to managers and admins on free plan
    const isManagerOrAdmin = ['Admin', 'Branch Manager', 'Coordinator', 'Organization Owner'].includes(user.role);
    if (subscription.plan === 'free' && isManagerOrAdmin) {
      // Check if user has dismissed the modal recently
      const lastDismissed = localStorage.getItem('upgrade-modal-dismissed');
      const now = Date.now();
      
      // Show modal if never dismissed or if 1 minute has passed (for testing - originally 24 hours)
      if (!lastDismissed || now - parseInt(lastDismissed) > 60 * 1000) {
        // Small delay to let the dashboard load first
        const timer = setTimeout(() => {
          console.log('Showing upgrade modal for admin user on free plan');
          setShowUpgradeModal(true);
        }, 2000);

        return () => clearTimeout(timer);
      } else {
        console.log('Upgrade modal dismissed recently, not showing');
      }
    } else {
      console.log('User not admin or not on free plan, not showing upgrade modal');
    }
  }, [user, subscription]);

  const dismissModal = () => {
    setShowUpgradeModal(false);
    // Remember dismissal for 24 hours
    localStorage.setItem('upgrade-modal-dismissed', Date.now().toString());
  };

  return {
    showUpgradeModal,
    setShowUpgradeModal,
    dismissModal
  };
};