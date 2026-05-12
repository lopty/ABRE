import { useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { notifySubscriptionUpdate } from './useSubscriptionUpdates';

// Hook to periodically check for plan changes (for manual updates by admin)
export const usePlanChangeListener = () => {
  const { user } = useAuth();

  useEffect(() => {
    if (!user?.organizationId) return;

    let lastKnownPlan = localStorage.getItem(`plan_${user.organizationId}`);
    
    const checkPlanChanges = async () => {
      try {
        const response = await fetch(`/api/subscriptions/status/${user.organizationId}`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json',
          },
        });
        
        if (response.ok) {
          const subscriptionData = await response.json();
          const currentPlan = subscriptionData.plan;
          
          // Check if plan changed
          if (lastKnownPlan && lastKnownPlan !== currentPlan) {
            console.log(`Plan changed from ${lastKnownPlan} to ${currentPlan}`);
            notifySubscriptionUpdate({
              oldPlan: lastKnownPlan,
              newPlan: currentPlan,
              subscriptionData
            });
          }
          
          // Update stored plan
          localStorage.setItem(`plan_${user.organizationId}`, currentPlan);
          lastKnownPlan = currentPlan;
        }
      } catch (error) {
        console.error('Error checking plan changes:', error);
      }
    };

    // Check immediately on mount
    checkPlanChanges();
    
    // Check every 30 seconds for plan changes
    const interval = setInterval(checkPlanChanges, 30000);
    
    return () => clearInterval(interval);
  }, [user?.organizationId]);
};