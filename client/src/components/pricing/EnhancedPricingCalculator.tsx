import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle, Users, DollarSign, Calculator, AlertTriangle, Crown, Zap, Clock, TrendingUp } from 'lucide-react';

interface PricingPlan {
  id: string;
  name: string;
  price: number | string;
  currency: string;
  pricingType: 'per_user' | 'fixed' | 'contact_sales';
  features: string[];
  description: string;
  popular?: boolean;
  minUsers?: number;
  maxUsers?: number;
}

const ENHANCED_PLANS: PricingPlan[] = [
  {
    id: 'free',
    name: 'Free Trial',
    price: 0,
    currency: 'USD',
    pricingType: 'fixed',
    features: [
      'Up to 5 team members',
      'Basic enterprise productivity management',
      'Basic CRM (manual entry only)',
      'Real-time collaboration (Messages)',
      'Basic analytics',
      'Standard Email support',
      'Multi-branch management',
      'Performance Reports & Managers Evaluation',
      'Basic Marketplace Tools',
      'Task management',
      '3-day trial of all features'
    ],
    description: 'Perfect for small teams getting started',
    maxUsers: 5
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 20,
    currency: 'USD',
    pricingType: 'per_user',
    features: [
      'Flexible per-user billing',
      'Advanced CRM with CSV import',
      'Real-time collaboration (Messages)',
      'Advanced analytics',
      'Priority support',
      'Advanced team management & analytics',
      'Performance Reports & Managers Evaluation',
      'Custom Marketplace integrations',
      'Task management',
      'Gamification',
      'Behavior analytics',
      'Smart suggestions & AI insights'
    ],
    description: 'Pay-per-user pricing for scalable teams',
    popular: true,
    minUsers: 1,
    maxUsers: 24
  },
  {
    id: 'business',
    name: 'Business',
    price: 249.99,
    currency: 'USD',
    pricingType: 'fixed',
    features: [
      'Team size: up to 50 members',
      'Fixed monthly pricing',
      'Everything in Pro',
      'Full CRM with advanced features',
      'Custom AI Agents',
      'Integrated Chatbots',
      'Custom training sessions',
      'Advanced analytics & reporting',
      'Priority support',
      'Dedicated account manager',
      'White-label options',
      'On-premise deployment',
      'Custom workflows',
      'Advanced gamification'
    ],
    description: 'For large organizations with advanced needs',
    minUsers: 25,
    maxUsers: 50
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 'Contact Sales',
    currency: 'USD',
    pricingType: 'contact_sales',
    features: [
      'Team size: unlimited members',
      'Custom pricing available',
      'Everything in Business',
      'Full CRM with enterprise features',
      'White-label solutions',
      'Custom development',
      'SLA guarantees',
      'Dedicated support'
    ],
    description: 'Contact sales for custom enterprise solutions',
    minUsers: 51
  }
];

const BILLING_CYCLES = [
  { id: 'monthly', name: 'Monthly', months: 1, discount: 0, label: '' },
  { id: 'quarterly', name: 'Quarterly', months: 3, discount: 10, label: 'Save 10%' },
  { id: 'yearly', name: 'Yearly', months: 12, discount: 15, label: 'Save 15%' }
];

interface EnhancedPricingCalculatorProps {
  onSelectPlan?: (plan: PricingPlan, teamSize: number, billingCycle: string) => void;
  currentUserCount?: number;
  onClose?: () => void;
}

export default function EnhancedPricingCalculator({ 
  onSelectPlan, 
  currentUserCount,
  onClose
}: EnhancedPricingCalculatorProps) {
  const [teamSize, setTeamSize] = useState(currentUserCount || 5);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [showUpgradeWarning, setShowUpgradeWarning] = useState(false);

  // Determine appropriate plan based on team size
  const getRecommendedPlan = (size: number): PricingPlan => {
    if (size <= 5) return ENHANCED_PLANS.find(p => p.id === 'free')!;
    if (size <= 24) return ENHANCED_PLANS.find(p => p.id === 'pro')!;
    if (size <= 50) return ENHANCED_PLANS.find(p => p.id === 'business')!;
    return ENHANCED_PLANS.find(p => p.id === 'enterprise')!;
  };

  const currentPlan = getRecommendedPlan(teamSize);
  
  // Check if adding users would trigger upgrade
  useEffect(() => {
    if (currentUserCount && currentUserCount !== teamSize) {
      const currentRecommended = getRecommendedPlan(currentUserCount);
      const newRecommended = getRecommendedPlan(teamSize);
      setShowUpgradeWarning(currentRecommended.id !== newRecommended.id);
    }
  }, [teamSize, currentUserCount]);

  // Calculate pricing based on plan and billing cycle
  const calculatePrice = (plan: PricingPlan, size: number, cycle: string) => {
    const cycleInfo = BILLING_CYCLES.find(c => c.id === cycle);
    if (!cycleInfo) return { monthly: 0, total: 0, savings: 0 };

    let monthlyPrice = 0;
    
    if (plan.pricingType === 'per_user' && typeof plan.price === 'number') {
      monthlyPrice = size * plan.price;
    } else if (plan.pricingType === 'fixed' && typeof plan.price === 'number') {
      monthlyPrice = plan.price;
    }

    const discountMultiplier = (100 - cycleInfo.discount) / 100;
    const totalPrice = monthlyPrice * cycleInfo.months * discountMultiplier;
    const savings = (monthlyPrice * cycleInfo.months) - totalPrice;

    return { monthly: monthlyPrice, total: totalPrice, savings };
  };

  const pricing = calculatePrice(currentPlan, teamSize, billingCycle);
  const cycleInfo = BILLING_CYCLES.find(c => c.id === billingCycle)!;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
      <div className="max-w-5xl w-full max-h-[95vh] overflow-y-auto bg-gray-900 rounded-2xl shadow-2xl border border-gray-700">
        <div className="p-8 space-y-8">
          {/* Header with Close Button */}
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-2xl font-semibold text-white mb-2">
                Pricing Calculator
              </h2>
              <p className="text-gray-400">
                Calculate exact costs for your team with automatic plan recommendations
              </p>
            </div>
            {onClose && (
              <button 
                onClick={onClose} 
                className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 transition-colors p-2 rounded-lg hover:bg-gray-800"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

      {/* Calculator Input */}
      <Card className="bg-gray-800 border-gray-700 shadow-sm">
        <CardHeader className="pb-6">
          <CardTitle className="text-lg font-medium text-white">
            Team Configuration
          </CardTitle>
          <CardDescription className="text-gray-400">
            Enter your team details to see pricing recommendations
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <label className="text-sm font-medium text-white">Team Size</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Users className="h-5 w-5 text-gray-400" />
                </div>
                <Input
                  type="number"
                  min="1"
                  max="1000"
                  value={teamSize}
                  onChange={(e) => setTeamSize(parseInt(e.target.value) || 1)}
                  className="pl-10 h-12 bg-gray-700 border-gray-600 text-white rounded-lg text-base"
                  placeholder="Enter team size"
                />
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Number of team members who will use the platform
              </p>
            </div>

            <div className="space-y-3">
              <label className="text-sm font-medium text-white">Billing Cycle</label>
              <Select onValueChange={setBillingCycle} value={billingCycle}>
                <SelectTrigger className="h-12 rounded-lg text-base">
                  <div className="flex items-center">
                    <Clock className="h-5 w-5 text-gray-400 mr-3" />
                    <SelectValue placeholder="Select billing cycle" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {BILLING_CYCLES.map((cycle) => (
                    <SelectItem key={cycle.id} value={cycle.id}>
                      <div className="flex items-center justify-between w-full">
                        <span>{cycle.name}</span>
                        {cycle.label && (
                          <Badge variant="secondary" className="ml-2 text-xs bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">
                            {cycle.label}
                          </Badge>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Choose your preferred billing frequency
              </p>
            </div>
          </div>

          {/* 3-Day Trial Banner */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border border-blue-800 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="bg-blue-800 p-2 rounded-lg">
                <Crown className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h4 className="font-medium text-blue-900 dark:text-blue-100">3-Day Free Trial</h4>
                <p className="text-sm text-blue-700 dark:text-blue-300">Full access to all features, no credit card required</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Upgrade Warning */}
      {showUpgradeWarning && (
        <Alert className="bg-orange-900/20 border-orange-800">
          <AlertTriangle className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          <AlertDescription className="text-orange-200">
            <strong>Plan Upgrade Required!</strong> Adding more users will automatically upgrade your plan.
          </AlertDescription>
        </Alert>
      )}

      {/* Current Plan Display */}
      <Card className="bg-gray-800 border-gray-700 shadow-lg">
        <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-b border-gray-700 rounded-t-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-blue-800 p-2 rounded-lg">
                <TrendingUp className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <CardTitle className="text-xl font-semibold text-white">
                  Recommended: {currentPlan.name} Plan
                </CardTitle>
                <CardDescription className="text-gray-400 mt-1">
                  {currentPlan.description}
                </CardDescription>
              </div>
            </div>
            {currentPlan.popular && (
              <Badge className="bg-blue-500 text-white px-3 py-1">Most Popular</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-8 pt-6">
          {/* Pricing Breakdown */}
          {currentPlan.pricingType !== 'contact_sales' && (
            <div className="bg-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-medium text-white mb-4">Pricing Breakdown</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-gray-700 rounded-lg p-4 border border-gray-600">
                  <div className="flex items-center gap-2 mb-2">
                    <DollarSign className="h-4 w-4 text-gray-500" />
                    <span className="text-sm font-medium text-gray-400">Monthly Cost</span>
                  </div>
                  <div className="text-2xl font-bold text-white">${pricing.monthly.toFixed(2)}</div>
                  {currentPlan.pricingType === 'per_user' && (
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      ${currentPlan.price}/user × {teamSize} users
                    </div>
                  )}
                </div>
                <div className="bg-gray-700 rounded-lg p-4 border border-gray-600">
                  <div className="flex items-center gap-2 mb-2">
                    <Calculator className="h-4 w-4 text-gray-500" />
                    <span className="text-sm font-medium text-gray-400">Total ({cycleInfo.name})</span>
                  </div>
                  <div className="text-2xl font-bold text-white">${pricing.total.toFixed(2)}</div>
                </div>
                {pricing.savings > 0 && (
                  <div className="bg-green-900/20 rounded-lg p-4 border border-green-800">
                    <div className="flex items-center gap-2 mb-2">
                      <Zap className="h-4 w-4 text-green-600" />
                      <span className="text-sm font-medium text-green-600 dark:text-green-400">You Save</span>
                    </div>
                    <div className="text-2xl font-bold text-green-600 dark:text-green-400">${pricing.savings.toFixed(2)}</div>
                    <div className="text-xs text-green-500 dark:text-green-400 mt-1">{cycleInfo.discount}% discount</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Features */}
          <div className="space-y-2">
            <h4 className="font-semibold text-white">What's included:</h4>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {currentPlan.features.map((feature, index) => (
                <li key={index} className="flex items-start gap-2 text-sm text-gray-300">
                  <CheckCircle className="h-4 w-4 text-green-500 dark:text-green-400 mt-0.5 flex-shrink-0" />
                  {feature}
                </li>
              ))}
            </ul>
          </div>

          {/* Action Button */}
          <div className="pt-4 border-t border-gray-700">
            <Button 
              onClick={() => onSelectPlan?.(currentPlan, teamSize, billingCycle)}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 dark:from-blue-500 dark:to-indigo-500 dark:hover:from-blue-600 dark:hover:to-indigo-600 text-white text-lg py-4 rounded-lg font-medium shadow-lg transition-all duration-200 hover:shadow-xl"
              disabled={currentPlan.pricingType === 'contact_sales'}
              size="lg"
            >
              {currentPlan.pricingType === 'contact_sales' ? (
                'Contact Sales Team'
              ) : (
                <>
                  <Crown className="w-5 h-5 mr-2" />
                  Start 3-Day Free Trial
                </>
              )}
            </Button>
            {currentPlan.pricingType !== 'contact_sales' && (
              <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-3">
                Then ${pricing.monthly.toFixed(2)}/month • Cancel anytime
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Plan Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {ENHANCED_PLANS.map((plan) => {
          const planPricing = calculatePrice(plan, plan.maxUsers || 25, billingCycle);
          const isCurrentPlan = plan.id === currentPlan.id;
          
          return (
            <Card 
              key={plan.id}
              className={`cursor-pointer transition-all hover:shadow-lg bg-gray-800 border-gray-700 ${
                isCurrentPlan ? 'ring-2 ring-blue-500 dark:ring-blue-400' : ''
              }`}
            >
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg text-white">{plan.name}</CardTitle>
                  {plan.popular && <Badge className="bg-blue-500 dark:bg-blue-600 text-xs">Popular</Badge>}
                </div>
                <CardDescription className="text-xs text-gray-400">{plan.description}</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-center mb-4">
                  {plan.pricingType === 'contact_sales' ? (
                    <div className="text-lg font-bold text-white">Contact Sales</div>
                  ) : (
                    <>
                      <div className="text-2xl font-bold text-white">
                        ${plan.pricingType === 'per_user' ? 
                          `${plan.price}` : 
                          planPricing.monthly.toFixed(2)
                        }
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {plan.pricingType === 'per_user' ? '/user/month' : '/month'}
                      </div>
                    </>
                  )}
                </div>
                <ul className="space-y-1 text-xs">
                  {plan.features.slice(0, 3).map((feature, index) => (
                    <li key={index} className="flex items-start gap-1">
                      <CheckCircle className="h-3 w-3 text-green-500 dark:text-green-400 mt-0.5 flex-shrink-0" />
                      <span className="line-clamp-2 text-gray-300">{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          );
        })}
        </div>
        </div>
      </div>
    </div>
  );
}