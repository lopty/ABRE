import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Check, X, ArrowRight, Star, Shield, Zap, Crown, CreditCard } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { apiCall } from '../hooks/useApi';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import PayPalCheckoutButton from '../components/PayPalCheckoutButton';

// Per-user pricing: $20/month per user, $17/month per user (yearly)
const PER_USER_MONTHLY = 20;
const PER_USER_YEARLY = 17; // per month when paid yearly

const plans = {
  free: {
    name: 'Free',
    price: { monthly: 0, quarterly: 0, annually: 0 },
    users: 'Up to 5 team members',
    perUser: false,
    features: [
      'Basic enterprise productivity management',
      'Essential analytics',
      'Standard support',
      'Basic reporting'
    ],
    limitations: [
      'Limited to 5 users',
      'Basic features only',
      'No advanced analytics',
      'No smart suggestions',
      'No gamification',
      'No performance tracking'
    ]
  },
  pro: {
    name: 'Pro',
    price: { 
      monthly: PER_USER_MONTHLY, // $20/user/month
      quarterly: PER_USER_MONTHLY * 0.9, // 10% discount
      annually: PER_USER_YEARLY // $17/user/month when paid yearly
    },
    users: 'Per user pricing',
    perUser: true,
    features: [
      'All features unlocked',
      'Advanced enterprise productivity management',
      'Smart suggestions & AI insights',
      'Advanced analytics & reporting',
      'Role-based access control',
      'Gamification features',
      'Meeting management',
      'Performance tracking',
      'Team collaboration tools',
      'Priority support'
    ],
    limitations: []
  },
  business: {
    name: 'Business',
    price: { 
      monthly: PER_USER_MONTHLY, // $20/user/month
      quarterly: PER_USER_MONTHLY * 0.9, // 10% discount
      annually: PER_USER_YEARLY // $17/user/month when paid yearly
    },
    users: 'Per user pricing',
    perUser: true,
    features: [
      'Everything in Pro',
      'Advanced team analytics',
      'Custom integrations',
      'API access',
      'Multi-branch management',
      'Custom workflows'
    ],
    limitations: []
  },
  enterprise: {
    name: 'Enterprise',
    price: { 
      monthly: PER_USER_MONTHLY, // $20/user/month
      quarterly: PER_USER_MONTHLY * 0.9, // 10% discount
      annually: PER_USER_YEARLY // $17/user/month when paid yearly
    },
    users: 'Per user pricing',
    perUser: true,
    features: [
      'Everything in Business',
      'Unlimited team members',
      'White-label solution',
      'Custom development',
      'On-premise deployment',
      'Advanced security features',
      'Custom SLA',
      '24/7 premium support'
    ],
    limitations: []
  }
};

interface SubscriptionUpgradeProps {}

const SubscriptionUpgrade: React.FC<SubscriptionUpgradeProps> = () => {
  const navigate = useNavigate();
  const { token } = useAuth();
  const { data: subscriptionData } = useApi('/api/subscription');
  const [currentPlan, setCurrentPlan] = useState('free');
  const [selectedPlan, setSelectedPlan] = useState('pro');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'quarterly' | 'annually'>('monthly');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // Update current plan when subscription data loads
  useEffect(() => {
    if (subscriptionData?.plan) {
      setCurrentPlan(subscriptionData.plan);
    }
  }, [subscriptionData]);

  const handlePlanSelect = (planKey: string) => {
    if (planKey !== currentPlan) {
      setSelectedPlan(planKey);
    }
  };

  const calculateSavings = (plan: string, cycle: 'quarterly' | 'annually') => {
    const planData = plans[plan as keyof typeof plans];
    const monthly = planData.price.monthly;
    const cyclePrice = planData.price[cycle];
    const monthsInCycle = cycle === 'quarterly' ? 3 : 12;
    const fullPrice = monthly * monthsInCycle;
    const savings = fullPrice - cyclePrice;
    const percentage = Math.round((savings / fullPrice) * 100);
    return { savings, percentage };
  };

  const handleUpgrade = async () => {
    if (selectedPlan === currentPlan) {
      toast.error('You are already on this plan');
      return;
    }

    // Show payment modal instead of immediate upgrade
    setShowPaymentModal(true);
  };

  const handlePaymentComplete = async (paymentMethod: string, paymentData: any) => {
    // This function is no longer used since we removed fake success processing
    // Users must complete payments manually and contact support for verification
  };

  const handleDowngrade = async () => {
    if (selectedPlan === currentPlan) {
      toast.error('You are already on this plan');
      return;
    }

    const planNames = Object.keys(plans);
    const currentIndex = planNames.indexOf(currentPlan);
    const selectedIndex = planNames.indexOf(selectedPlan);

    if (selectedIndex >= currentIndex) {
      toast.error('This is not a downgrade');
      return;
    }

    setIsProcessing(true);
    try {
      const response = await apiCall('/api/subscription/downgrade', {
        method: 'POST',
        body: {
          newPlan: selectedPlan,
          billingCycle
        },
        token: token!
      });

      if (response) {
        toast.success(`Successfully downgraded to ${plans[selectedPlan as keyof typeof plans].name}`);
        navigate('/subscription');
      } else {
        throw new Error('Downgrade failed');
      }
    } catch (error) {
      console.error('Downgrade error:', error);
      toast.error('Failed to downgrade. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const getBillingCycleSavings = (cycle: 'quarterly' | 'annually') => {
    if (selectedPlan === 'free') return null;
    return calculateSavings(selectedPlan, cycle);
  };

  const planNames = Object.keys(plans);
  const currentIndex = planNames.indexOf(currentPlan);
  const selectedIndex = planNames.indexOf(selectedPlan);
  const isUpgrade = selectedIndex > currentIndex;
  const isDowngrade = selectedIndex < currentIndex;
  const isSamePlan = selectedIndex === currentIndex;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-cyan-50 dark:from-gray-900 dark:via-blue-900/20 dark:to-cyan-900/20">
      <div className="container mx-auto px-4 py-12">
        {/* Header */}
        <div className="text-center mb-12">
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-4xl font-bold text-white mb-4"
          >
            Choose Your Plan
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-xl text-gray-300 max-w-2xl mx-auto"
          >
            Upgrade or downgrade your subscription to match your team's needs
          </motion.p>
        </div>

        {/* Billing Cycle Toggle */}
        <div className="flex justify-center mb-12">
          <div className="bg-gray-800 rounded-2xl p-2 shadow-lg border border-gray-700">
            {(['monthly', 'quarterly', 'annually'] as const).map((cycle) => {
              const savings = cycle !== 'monthly' ? getBillingCycleSavings(cycle) : null;
              return (
                <button
                  key={cycle}
                  onClick={() => setBillingCycle(cycle)}
                  className={`px-6 py-3 rounded-xl font-semibold transition-all relative ${
                    billingCycle === cycle
                      ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg'
                      : 'text-gray-300 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  {cycle.charAt(0).toUpperCase() + cycle.slice(1)}
                  {savings && (
                    <span className="absolute -top-2 -right-1 bg-green-500 text-white text-xs px-2 py-1 rounded-full">
                      Save {savings.percentage}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Plans Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
          {Object.entries(plans).map(([planKey, plan], index) => {
            const isSelected = selectedPlan === planKey;
            const isCurrent = currentPlan === planKey;
            const price = plan.price[billingCycle];
            
            return (
              <motion.div
                key={planKey}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                onClick={() => handlePlanSelect(planKey)}
                className={`relative p-6 rounded-2xl border-2 cursor-pointer transition-all ${
                  isSelected
                    ? 'border-blue-500 bg-blue-900/20 shadow-xl scale-105'
                    : isCurrent
                    ? 'border-green-500 bg-green-900/20'
                    : 'border-gray-700 bg-gray-800 hover:border-blue-300 hover:shadow-lg'
                }`}
              >
                {/* Current Plan Badge */}
                {isCurrent && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                    <span className="bg-green-500 text-white px-3 py-1 rounded-full text-sm font-semibold">
                      Current Plan
                    </span>
                  </div>
                )}

                {/* Plan Icon */}
                <div className="flex justify-center mb-4">
                  {planKey === 'free' && <Shield className="h-12 w-12 text-gray-500" />}
                  {planKey === 'pro' && <Zap className="h-12 w-12 text-blue-500" />}
                  {planKey === 'business' && <Star className="h-12 w-12 text-purple-500" />}
                  {planKey === 'enterprise' && <Crown className="h-12 w-12 text-yellow-500" />}
                </div>

                {/* Plan Name */}
                <h3 className="text-2xl font-bold text-center text-white mb-2">
                  {plan.name}
                </h3>

                {/* Plan Price */}
                <div className="text-center mb-4">
                  <span className="text-4xl font-bold text-white">
                    ${price}
                  </span>
                  <span className="text-gray-400">
                    /{billingCycle === 'annually' ? 'year' : billingCycle === 'quarterly' ? 'quarter' : 'month'}
                  </span>
                  {billingCycle !== 'monthly' && planKey !== 'free' && (
                    <div className="text-green-600 text-sm mt-1">
                      Save {calculateSavings(planKey, billingCycle).percentage}% vs monthly
                    </div>
                  )}
                </div>

                {/* User Limit */}
                <p className="text-center text-gray-400 mb-6">
                  {plan.users}
                </p>

                {/* Features */}
                <div className="space-y-3">
                  {plan.features.map((feature, i) => (
                    <div key={i} className="flex items-center space-x-3">
                      <Check className="h-5 w-5 text-green-500 flex-shrink-0" />
                      <span className="text-gray-300 text-sm">{feature}</span>
                    </div>
                  ))}
                  {plan.limitations.map((limitation, i) => (
                    <div key={i} className="flex items-center space-x-3">
                      <X className="h-5 w-5 text-red-500 flex-shrink-0" />
                      <span className="text-gray-500 dark:text-gray-400 text-sm">{limitation}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Action Buttons */}
        <div className="flex justify-center space-x-4">
          <button
            onClick={() => navigate('/subscription')}
            className="px-8 py-3 border border-gray-600 text-gray-300 rounded-xl hover:bg-gray-700 transition-colors"
          >
            Cancel
          </button>
          
          {!isSamePlan && (
            <button
              onClick={isUpgrade ? handleUpgrade : handleDowngrade}
              disabled={isProcessing}
              className={`px-8 py-3 rounded-xl font-semibold transition-all flex items-center space-x-2 ${
                isUpgrade
                  ? 'bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white'
                  : 'bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white'
              } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {isProcessing ? (
                <div className="animate-spin w-5 h-5 border-2 border-white border-t-transparent rounded-full" />
              ) : (
                <>
                  <CreditCard className="h-5 w-5" />
                  <span>
                    {isUpgrade ? 'Upgrade' : 'Downgrade'} to {plans[selectedPlan as keyof typeof plans].name}
                  </span>
                  <ArrowRight className="h-5 w-5" />
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Payment Modal */}
      {showPaymentModal && (
        <PaymentModal
          plan={selectedPlan}
          billingCycle={billingCycle}
          amount={plans[selectedPlan as keyof typeof plans].price[billingCycle]}
          onPaymentComplete={handlePaymentComplete}
          onClose={() => setShowPaymentModal(false)}
          isProcessing={isProcessing}
        />
      )}
    </div>
  );
};

// Payment Modal Component
const PaymentModal: React.FC<{
  plan: string;
  billingCycle: string;
  amount: number;
  onPaymentComplete: (method: string, data: any) => void;
  onClose: () => void;
  isProcessing: boolean;
}> = ({ plan, billingCycle, amount, onPaymentComplete, onClose, isProcessing }) => {
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'paypal' | 'bitcoin' | 'usdt' | null>(null);

  const handlePaypalPayment = async () => {
    try {
      // Create PayPal order using the API
      const response = await fetch('/api/paypal/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          amount, 
          currency: 'USD',
          planName: plan
        })
      });

      const data = await response.json();
      
      if (data.orderID && data.approvalURL) {
        // Redirect to PayPal for payment approval
        window.location.href = data.approvalURL;
      } else {
        throw new Error('Failed to create PayPal order');
      }
    } catch (error) {
      console.error('PayPal payment error:', error);
      toast.error('Failed to initiate PayPal payment. Please try again.', { duration: 5000 });
    }
  };

  const handleBitcoinPayment = () => {
    // Copy Bitcoin address to clipboard and show instructions
    const btcAddress = '135uFKV8FTxRh5coXDkoZ7eKYKa2YWcxXu';
    navigator.clipboard.writeText(btcAddress);
    toast.success('Bitcoin address copied to clipboard! Complete payment manually.', { duration: 5000 });
    
    // Close modal and show payment pending status
    onClose();
    toast.error('Payment verification pending. Contact support to confirm payment and activate subscription.', { duration: 10000 });
  };

  const handleUsdtPayment = () => {
    // Copy USDT address to clipboard and show instructions
    const usdtAddress = 'TQk6KPthrLrcdW9YkF2BeabADnKRjz84xd';
    navigator.clipboard.writeText(usdtAddress);
    toast.success('USDT address copied to clipboard! Complete payment manually.', { duration: 5000 });
    
    // Close modal and show payment pending status
    onClose();
    toast.error('Payment verification pending. Contact support to confirm payment and activate subscription.', { duration: 10000 });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-gray-800 rounded-2xl p-8 max-w-md w-full h-fit shadow-2xl"
      >
        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold text-white mb-2">
            Complete Payment
          </h2>
          <p className="text-gray-400 mb-4">
            {plans[plan as keyof typeof plans].name} Plan - ${amount}/{billingCycle === 'annually' ? 'year' : billingCycle === 'quarterly' ? 'quarter' : 'month'}
          </p>
          <div className="bg-blue-900/20 p-4 rounded-lg border border-blue-800">
            <p className="text-sm text-blue-200">
              Select your preferred payment method below. You'll receive payment instructions after selection.
            </p>
          </div>
        </div>

        <div className="space-y-4 mb-6">
          {/* PayPal Option */}
          <div className="border-2 border-gray-600 rounded-xl p-4">
            <div className="flex items-center space-x-3 mb-2">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <CreditCard className="h-4 w-4 text-white" />
              </div>
              <div className="text-left">
                <p className="font-semibold text-white">PayPal</p>
                <p className="text-sm text-gray-400">Send $${amount} to:</p>
              </div>
            </div>
            <button
              onClick={handlePaypalPayment}
              className="w-full mt-3 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold"
            >
              Pay with PayPal - ${amount}
            </button>
          </div>

          {/* Bitcoin Option */}
          <div className="border-2 border-gray-600 rounded-xl p-4">
            <div className="flex items-center space-x-3 mb-2">
              <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-xs">₿</span>
              </div>
              <div className="text-left">
                <p className="font-semibold text-white">Bitcoin</p>
                <p className="text-sm text-gray-400">Send ~${amount} worth of BTC to:</p>
              </div>
            </div>
            <div className="bg-gray-700 p-3 rounded-lg flex items-center justify-between">
              <code className="text-sm text-white break-all">135uFKV8FTxRh5coXDkoZ7eKYKa2YWcxXu</code>
              <button
                onClick={handleBitcoinPayment}
                className="px-3 py-1 bg-orange-600 text-white text-xs rounded hover:bg-orange-700 ml-2"
              >
                Copy & Pay
              </button>
            </div>
          </div>

          {/* USDT Option */}
          <div className="border-2 border-gray-600 rounded-xl p-4">
            <div className="flex items-center space-x-3 mb-2">
              <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-xs">₮</span>
              </div>
              <div className="text-left">
                <p className="font-semibold text-white">USDT</p>
                <p className="text-sm text-gray-400">Send ${amount} USDT to:</p>
              </div>
            </div>
            <div className="bg-gray-700 p-3 rounded-lg flex items-center justify-between">
              <code className="text-sm text-white break-all">TQk6KPthrLrcdW9YkF2BeabADnKRjz84xd</code>
              <button
                onClick={handleUsdtPayment}
                className="px-3 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700 ml-2"
              >
                Copy & Pay
              </button>
            </div>
          </div>
        </div>

        <div className="flex justify-center">
          <button
            onClick={onClose}
            className="px-8 py-3 border border-gray-600 rounded-xl text-gray-300 hover:bg-gray-700 transition-colors"
          >
            Close
          </button>
        </div>

        <div className="mt-4 p-4 bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
          <p className="text-sm text-amber-800 dark:text-amber-200 text-center">
            <strong>Important:</strong> After completing payment, contact support to verify payment and activate your subscription.
          </p>
        </div>
      </motion.div>
    </div>
  );
};

export default SubscriptionUpgrade;