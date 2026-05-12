import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

// Custom hook to listen for subscription plan updates across components
export const useSubscriptionUpdates = (onPlanUpdate?: () => void) => {
  const queryClient = useQueryClient();
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    // Handle custom events (existing functionality)
    const handlePlanUpdate = (event: CustomEvent) => {
      console.log('Subscription plan updated:', event.detail);
      if (onPlanUpdate) {
        onPlanUpdate();
      }
    };

    // Listen for subscription plan updates
    window.addEventListener('subscriptionUpdated', handlePlanUpdate as EventListener);

    // Setup WebSocket connection for real-time updates
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.host}/ws/subscription-updates`;
    wsRef.current = new WebSocket(wsUrl);

    wsRef.current.onopen = () => {
      console.log('🔗 WebSocket connected for subscription updates');
      
      // Subscribe to organization updates
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      if (user.organizationId) {
        wsRef.current?.send(JSON.stringify({
          type: 'subscribe',
          organizationId: user.organizationId,
          userId: user.id
        }));
      }
    };

    wsRef.current.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        console.log('📡 Received subscription update:', message);
        
        if (message.type === 'plan_updated') {
          // Show notification to user about plan change
          toast.success(`Your plan has been updated to ${message.data.plan.charAt(0).toUpperCase() + message.data.plan.slice(1)}`);
          
          // Invalidate subscription-related queries to refresh data immediately
          queryClient.invalidateQueries({ queryKey: ['/api/subscription'] });
          queryClient.invalidateQueries({ queryKey: ['/api/subscriptions/status'] });
          
          // Also invalidate user profile to update any plan-related UI
          queryClient.invalidateQueries({ queryKey: ['/api/profile'] });
          
          // Call optional callback
          onPlanUpdate?.();
        }
        
        if (message.type === 'subscription_confirmed') {
          console.log('✅ Subscription to organization updates confirmed');
        }
      } catch (error) {
        console.error('❌ Error parsing WebSocket message:', error);
      }
    };

    wsRef.current.onerror = (error) => {
      console.error('❌ WebSocket error:', error);
    };

    wsRef.current.onclose = () => {
      console.log('🔌 WebSocket disconnected');
    };

    return () => {
      window.removeEventListener('subscriptionUpdated', handlePlanUpdate as EventListener);
      wsRef.current?.close();
    };
  }, [onPlanUpdate, queryClient]);
};

// Helper function to dispatch subscription update events
export const notifySubscriptionUpdate = (planData: any) => {
  const event = new CustomEvent('subscriptionUpdated', { 
    detail: planData 
  });
  window.dispatchEvent(event);
};