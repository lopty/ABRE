import React, { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements
} from '@stripe/react-stripe-js';
import { useAuth } from '../../contexts/AuthContext';
import { apiCall } from '../../hooks/useApi';
import toast from 'react-hot-toast';
import { X, CreditCard, Shield, CheckCircle } from 'lucide-react';

const stripePublicKey = import.meta.env.VITE_STRIPE_PUBLIC_KEY;
const stripePromise = stripePublicKey ? loadStripe(stripePublicKey) : null;

interface StripeCheckoutProps {
  plan: string;
  billingCycle: 'monthly' | 'quarterly' | 'yearly';
  teamSize?: number;
  onClose: () => void;
  onSuccess: () => void;
}

const CheckoutForm: React.FC<{
  plan: string;
  billingCycle: 'monthly' | 'quarterly' | 'yearly';
  teamSize?: number;
  onClose: () => void;
  onSuccess: () => void;
}> = ({ plan, billingCycle, teamSize = 5, onClose, onSuccess }) => {
  const stripe = useStripe();
  const elements = useElements();
  const { user, token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [clientSecret, setClientSecret] = useState('');

  // Pricing configuration for streamlined tier system
  // Pro: $20/user/month (monthly), $17/user/month (annual)
  const pricing = {
    pro: {
      monthly: 20 * teamSize,
      quarterly: 20 * teamSize * 3 * 0.9,
      yearly: 17 * teamSize * 12,
    },
    business: {
      monthly: 249.99,
      quarterly: 249.99 * 3 * 0.9,
      yearly: 249.99 * 12 * 0.85,
    }
  };

  const currentPrice = pricing[plan as keyof typeof pricing]?.[billingCycle];

  useEffect(() => {
    // Create payment intent when component mounts
    const createPaymentIntent = async () => {
      try {
        const response = await fetch('/api/subscriptions/create-payment-intent', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify({
            planId: plan,
            teamSize,
            billingCycle,
            organizationId: user?.organizationId
          })
        });

        const data = await response.json();
        setClientSecret(data.clientSecret);
      } catch (error) {
        console.error('Error creating payment intent:', error);
        toast.error('Failed to initialize payment');
      }
    };

    if (user?.organizationId) {
      createPaymentIntent();
    }
  }, [plan, billingCycle, user?.organizationId]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!stripe || !elements || !clientSecret) {
      return;
    }

    setLoading(true);

    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/subscription?payment=success`,
        },
        redirect: 'if_required'
      });

      if (error) {
        console.error('Payment failed:', error);
        toast.error(error.message || 'Payment failed');
      } else if (paymentIntent?.status === 'succeeded') {
        toast.success('Payment successful! Your subscription has been upgraded.');
        
        // Simulate backend subscription update
        try {
          await apiCall('/api/subscriptions/simulate-success', {
            method: 'POST',
            body: {
              plan: plan,
              billingCycle: billingCycle,
              organizationId: user?.organizationId || 'temp-org'
            },
            token: token || ''
          });
          toast.success('Subscription upgraded successfully!');
        } catch (simulationError) {
          console.error('Simulation error:', simulationError);
        }
        
        onSuccess();
      }
    } catch (error) {
      console.error('Payment error:', error);
      toast.error('Payment failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-gray-800 rounded-xl max-w-md w-full max-h-[95vh] overflow-y-auto">
        <div className="sticky top-0 bg-gray-800 p-4 border-b border-gray-700 rounded-t-xl">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">
              {plan.charAt(0).toUpperCase() + plan.slice(1)} Plan - ${currentPrice}/{billingCycle.replace('ly', '')}
            </h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            {clientSecret && (
              <div className="border border-gray-600 rounded-lg p-3">
                <PaymentElement />
              </div>
            )}

            <div className="bg-blue-900/20 border border-blue-800 rounded-lg p-3">
              <div className="text-sm text-blue-200">
                <div className="font-medium mb-1">💳 Secure Payment</div>
                <div className="text-xs">Your payment information is encrypted and secure</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs text-green-600 dark:text-green-400">
              <div className="flex items-center gap-1">
                <CheckCircle className="w-3 h-3" />
                <span>Cancel anytime</span>
              </div>
              <div className="flex items-center gap-1">
                <CheckCircle className="w-3 h-3" />
                <span>Instant access</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={!stripe || loading || !clientSecret}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white py-3 px-4 rounded-lg font-medium transition-colors"
            >
              {loading ? 'Processing...' : `Complete Payment - $${currentPrice}/${billingCycle.replace('ly', '')}`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

const StripeCheckout: React.FC<StripeCheckoutProps> = (props) => {
  const [clientSecret, setClientSecret] = useState<string>('');
  const { user, token } = useAuth();
  
  // If Stripe is not configured, show a message
  if (!stripePromise) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-gray-800 rounded-xl max-w-md w-full p-6 relative">
          <button
            onClick={props.onClose}
            className="absolute top-4 right-4 text-gray-400 hover:text-white"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="text-center">
            <CreditCard className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">Payment Not Configured</h3>
            <p className="text-gray-400">Stripe payments are not configured. Please contact support to enable subscriptions.</p>
          </div>
        </div>
      </div>
    );
  }

  // Pre-fetch client secret for PaymentElement
  useEffect(() => {
    const createPaymentIntent = async () => {
      if (!token) {
        console.error('No auth token available');
        return;
      }
      
      try {
        console.log('Creating payment intent for:', { plan: props.plan, billingCycle: props.billingCycle, teamSize: props.teamSize });
        // Use apiCall with proper auth context
        const response = await apiCall('/api/subscriptions/create-payment-intent', {
          method: 'POST',
          body: {
            planId: props.plan,
            teamSize: props.teamSize || 5,
            billingCycle: props.billingCycle,
            organizationId: user?.organizationId
          },
          token: token
        });

        console.log('Payment intent response:', response);
        if (response.clientSecret) {
          setClientSecret(response.clientSecret);
        } else {
          console.error('No client secret in response:', response);
        }
      } catch (error) {
        console.error('Error pre-fetching payment intent:', error);
        toast.error('Failed to initialize payment. Please try again.');
      }
    };

    createPaymentIntent();
  }, [props.plan, props.billingCycle, token, user?.organizationId]);

  if (!clientSecret) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-gray-800 rounded-xl max-w-md w-full p-6 relative">
          <div className="text-center">
            <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"></div>
            <p className="text-gray-400">Initializing payment...</p>
          </div>
        </div>
      </div>
    );
  }

  const options = {
    clientSecret,
    appearance: {
      theme: 'stripe' as const,
    },
  };

  return (
    <Elements stripe={stripePromise} options={options}>
      <CheckoutForm {...props} />
    </Elements>
  );
};

export default StripeCheckout;