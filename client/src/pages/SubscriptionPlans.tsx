import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { 
  Crown, 
  Check, 
  X, 
  Users,
  BarChart3,
  Lightbulb,
  HeadphonesIcon,
  Puzzle,
  Target,
  Brain,
  Zap,
  Calendar,
  Shield,
  Star,
  ArrowLeft
} from 'lucide-react';

interface SubscriptionPlan {
  id: string;
  name: string;
  price: string;
  currency: string;
  period: string;
  subtitle: string;
  features: string[];
  popular?: boolean;
  current?: boolean;
  buttonText: string;
}

const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'free',
    name: 'Trial',
    price: '0',
    currency: '€',
    period: '30-day trial',
    subtitle: 'No credit card',
    features: [
      'Unlimited projects',
      'All features',
      'TeamIT Live'
    ],
    current: false,
    popular: false,
    buttonText: 'Try it out'
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '20',
    currency: '$',
    period: 'Per month, per user',
    subtitle: 'Save $36/user/year with annual billing',
    features: [
      'Unlimited projects',
      'All features',
      'TeamIT Live'
    ],
    current: false,
    popular: true,
    buttonText: 'Start'
  },
  {
    id: 'business',
    name: 'Team',
    price: '60',
    currency: '$',
    period: 'Per month, for 3 users*',
    subtitle: '*$17/user/month with annual billing',
    features: [
      'Unlimited projects',
      'All features',
      'TeamIT Live',
      'Business modules',
      'Customised reports'
    ],
    current: false,
    popular: false,
    buttonText: 'Contact us'
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: '',
    currency: '',
    period: 'Personalised',
    subtitle: '',
    features: [
      'Unlimited projects',
      'All features',
      'TeamIT Live'
    ],
    current: true,
    popular: false,
    buttonText: 'Contact us'
  }
];

const SubscriptionPlans: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedPlan, setSelectedPlan] = useState<string>('free');

  const getFeatureIcon = (feature: string) => {
    if (feature.includes('team') || feature.includes('member')) return <Users className="h-4 w-4" />;
    if (feature.includes('analytics') || feature.includes('reporting')) return <BarChart3 className="h-4 w-4" />;
    if (feature.includes('AI') || feature.includes('Smart')) return <Lightbulb className="h-4 w-4" />;
    if (feature.includes('support')) return <HeadphonesIcon className="h-4 w-4" />;
    if (feature.includes('gamification')) return <Puzzle className="h-4 w-4" />;
    if (feature.includes('security')) return <Shield className="h-4 w-4" />;
    if (feature.includes('integrations') || feature.includes('API')) return <Zap className="h-4 w-4" />;
    if (feature.includes('workflows')) return <Target className="h-4 w-4" />;
    return <Check className="h-4 w-4" />;
  };

  const handlePlanSelect = (planId: string) => {
    setSelectedPlan(planId);
    // Navigate to the working upgrade page with payment integration
    navigate('/subscription/upgrade');
  };

  return (
    <div className="min-h-screen bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/subscription')}
            className="inline-flex items-center text-gray-400 hover:text-gray-900 dark:hover:text-white mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Subscription
          </button>
          
          <div className="text-center">
            <h1 className="text-4xl font-bold text-white mb-4">
              Choose Your Plan
            </h1>
            <p className="text-xl text-gray-300 max-w-3xl mx-auto">
              Select the perfect plan for your team's needs. All plans include core features with varying limits and capabilities.
            </p>
          </div>
        </div>

        {/* Plans Grid */}
        <div className="flex flex-wrap justify-center gap-4 mb-12 overflow-x-auto">
          {SUBSCRIPTION_PLANS.map((plan) => (
            <div
              key={plan.id}
              className="relative bg-gray-800 shadow-md border border-gray-700 transition-all duration-200 w-72 flex-shrink-0"
            >
              <div className="p-6">
                {/* Plan Header */}
                <div className="text-center mb-6">
                  <h3 className="text-lg font-medium text-white mb-2">
                    {plan.name}
                  </h3>
                  <div className="mb-1">
                    {plan.price && (
                      <>
                        <span className="text-4xl font-light text-white">
                          {plan.price}
                        </span>
                        <span className="text-xl font-light text-white">
                          {plan.currency}
                        </span>
                      </>
                    )}
                    {!plan.price && (
                      <span className="text-2xl font-light text-white">
                        Personalised
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">
                    {plan.period}
                  </p>
                  {plan.subtitle && (
                    <p className="text-xs text-gray-400 dark:text-gray-500">
                      {plan.subtitle}
                    </p>
                  )}
                </div>

                {/* Features */}
                <div className="space-y-3 mb-8">
                  {plan.features.map((feature, index) => (
                    <div key={index} className="flex items-center space-x-3">
                      <div className="w-2 h-2 bg-blue-500 flex-shrink-0"></div>
                      <span className="text-sm text-gray-300">
                        {feature}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Action Button */}
                <button
                  onClick={() => handlePlanSelect(plan.id)}
                  disabled={plan.current}
                  className={`w-full py-3 px-4 text-sm font-medium transition-all duration-200 ${
                    plan.current
                      ? 'bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                      : plan.popular
                      ? 'bg-blue-600 hover:bg-blue-700 text-white'
                      : 'bg-gray-600 hover:bg-gray-700 text-white dark:bg-gray-600 dark:hover:bg-gray-500'
                  }`}
                >
                  {plan.buttonText}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* FAQ Section */}
        <div className="bg-gray-800 shadow-xl p-8">
          <h2 className="text-2xl font-bold text-white mb-6 text-center">
            Frequently Asked Questions
          </h2>
          
          <div className="grid md:grid-cols-2 gap-8">
            <div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Can I change my plan anytime?
              </h3>
              <p className="text-gray-400">
                Yes, you can upgrade or downgrade your plan at any time. Changes will be prorated and reflected in your next billing cycle.
              </p>
            </div>
            
            <div>
              <h3 className="text-lg font-semibold text-white mb-2">
                What payment methods do you accept?
              </h3>
              <p className="text-gray-400">
                We accept all major credit cards, PayPal, and bank transfers for annual plans.
              </p>
            </div>
            
            <div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Is there a free trial?
              </h3>
              <p className="text-gray-400">
                Our Free plan gives you access to core features. You can upgrade anytime to access advanced features.
              </p>
            </div>
            
            <div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Do you offer discounts for annual billing?
              </h3>
              <p className="text-gray-400">
                Yes, we offer a 20% discount when you choose annual billing for any paid plan.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SubscriptionPlans;