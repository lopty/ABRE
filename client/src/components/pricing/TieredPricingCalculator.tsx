import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle, Users, DollarSign, Calculator, AlertTriangle, Crown } from 'lucide-react';
import { 
  PRICING_TIERS, 
  BILLING_CYCLES, 
  calculatePricing, 
  checkUpgradeRequired,
  TRIAL_CONFIG,
  type PricingTier,
  type BillingCycle
} from '@shared/pricingTiers';

interface TieredPricingCalculatorProps {
  onSelectPricing?: (tier: PricingTier, billingCycle: BillingCycle, teamSize: number) => void;
  defaultTeamSize?: number;
  currentUserCount?: number; // For existing customers
}

export default function TieredPricingCalculator({ 
  onSelectPricing, 
  defaultTeamSize = 5,
  currentUserCount 
}: TieredPricingCalculatorProps) {
  const [teamSize, setTeamSize] = useState(defaultTeamSize);
  const [selectedBillingCycle, setSelectedBillingCycle] = useState<BillingCycle>(BILLING_CYCLES[0]);
  const [showUpgradeWarning, setShowUpgradeWarning] = useState(false);

  // Check for upgrade requirements when team size changes
  useEffect(() => {
    if (currentUserCount && currentUserCount !== teamSize) {
      const upgradeCheck = checkUpgradeRequired(currentUserCount, teamSize);
      setShowUpgradeWarning(upgradeCheck.upgradeRequired);
    }
  }, [teamSize, currentUserCount]);

  const pricing = calculatePricing(teamSize, selectedBillingCycle);
  const upgradeInfo = currentUserCount ? checkUpgradeRequired(currentUserCount, teamSize) : null;

  const handleSelectPlan = () => {
    if (pricing.tier && onSelectPricing) {
      onSelectPricing(pricing.tier, selectedBillingCycle, teamSize);
    }
  };

  if (pricing.error) {
    return <div className="text-red-500">Error: {pricing.error}</div>;
  }

  const { tier, monthlyPrice, totalPrice, savings } = pricing;

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      {/* Team Size & Billing Cycle Inputs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5" />
            Calculate Your Pricing
          </CardTitle>
          <CardDescription>
            Get instant pricing for your team size with flexible billing options
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Team Size Input */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Team Size</label>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-gray-500" />
                <Input
                  type="number"
                  min="1"
                  max="1000"
                  value={teamSize}
                  onChange={(e) => setTeamSize(parseInt(e.target.value) || 1)}
                  className="flex-1"
                  placeholder="Number of users"
                />
              </div>
            </div>

            {/* Billing Cycle Selection */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Billing Cycle</label>
              <Select onValueChange={(value) => {
                const cycle = BILLING_CYCLES.find(c => c.id === value);
                if (cycle) setSelectedBillingCycle(cycle);
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select billing cycle" />
                </SelectTrigger>
                <SelectContent>
                  {BILLING_CYCLES.map((cycle) => (
                    <SelectItem key={cycle.id} value={cycle.id}>
                      <div className="flex items-center justify-between w-full">
                        <span>{cycle.name}</span>
                        {cycle.savings && (
                          <Badge variant="secondary" className="ml-2 text-xs">
                            {cycle.savings}
                          </Badge>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* 3-Day Trial Banner */}
          <Alert className="bg-blue-50 border-blue-200">
            <Crown className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-800">
              <strong>{TRIAL_CONFIG.description}</strong> - Full access to all features, no credit card required
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* Upgrade Warning */}
      {showUpgradeWarning && upgradeInfo && (
        <Alert className="bg-orange-50 border-orange-200">
          <AlertTriangle className="h-4 w-4 text-orange-600" />
          <AlertDescription className="text-orange-800">
            <strong>Plan Upgrade Required!</strong> Adding users will upgrade you from{' '}
            <strong>{upgradeInfo.currentTier?.name}</strong> to{' '}
            <strong>{upgradeInfo.newTier?.name}</strong> with an additional cost of{' '}
            <strong>${upgradeInfo.additionalCost?.toFixed(2)}/month</strong>
          </AlertDescription>
        </Alert>
      )}

      {/* Pricing Display */}
      {tier && (
        <Card className="bg-gradient-to-br from-blue-50 to-indigo-100 border-blue-200">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-2xl">{tier.name}</CardTitle>
                <CardDescription>{tier.minUsers}-{tier.maxUsers || '∞'} users</CardDescription>
              </div>
              {tier.isPopular && (
                <Badge className="bg-blue-500">Most Popular</Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Pricing Breakdown */}
            <div className="text-center space-y-2">
              <div className="text-4xl font-bold text-blue-600">
                ${totalPrice.toFixed(2)}
              </div>
              <div className="text-lg text-gray-600">
                {selectedBillingCycle.name === 'Monthly' ? 'per month' : `per ${selectedBillingCycle.name.toLowerCase()}`}
              </div>
              
              {tier.pricingType === 'per_user' && (
                <div className="text-sm text-gray-500">
                  ${tier.perUserPrice}/user/month × {teamSize} users
                </div>
              )}
              
              {savings > 0 && (
                <Badge className="bg-green-500">
                  Save ${savings.toFixed(2)} ({selectedBillingCycle.discountPercent}% off)
                </Badge>
              )}
            </div>

            {/* Monthly Breakdown */}
            {selectedBillingCycle.months > 1 && (
              <div className="bg-white/50 rounded-lg p-4 text-center">
                <div className="text-sm text-gray-600">Monthly equivalent</div>
                <div className="text-xl font-semibold">${monthlyPrice.toFixed(2)}/month</div>
              </div>
            )}

            {/* Features */}
            <div className="space-y-2">
              <h4 className="font-semibold">What's included:</h4>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {tier.features.map((feature, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>

            {/* Action Button */}
            <Button 
              onClick={handleSelectPlan}
              className="w-full bg-blue-600 hover:bg-blue-700 text-lg py-3"
            >
              Start {TRIAL_CONFIG.description} • Then ${monthlyPrice.toFixed(2)}/month
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Pricing Tiers Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PRICING_TIERS.map((tierOption) => {
          const tierPricing = calculatePricing(
            tierOption.pricingType === 'per_user' ? tierOption.maxUsers || 24 : tierOption.minUsers,
            selectedBillingCycle
          );
          
          return (
            <Card 
              key={tierOption.id}
              className={`cursor-pointer transition-all hover:shadow-lg ${
                tier?.id === tierOption.id ? 'ring-2 ring-blue-500' : ''
              }`}
            >
              <CardHeader>
                <CardTitle className="text-lg">{tierOption.name}</CardTitle>
                <CardDescription>
                  {tierOption.minUsers}-{tierOption.maxUsers || '∞'} users
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center mb-4">
                  {tierOption.id === 'enterprise_tier' ? (
                    <div className="text-xl font-bold">Contact Sales</div>
                  ) : (
                    <>
                      <div className="text-2xl font-bold">
                        ${tierPricing.monthlyPrice?.toFixed(2)}
                      </div>
                      <div className="text-sm text-gray-500">per month</div>
                    </>
                  )}
                </div>
                <ul className="space-y-1 text-sm">
                  {tierOption.features.slice(0, 3).map((feature, index) => (
                    <li key={index} className="flex items-center gap-2">
                      <CheckCircle className="h-3 w-3 text-green-500" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}