import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Users, DollarSign, Calculator } from 'lucide-react';
import { PRICING_OPTIONS, getBestPricingOption, calculateMonthlyCost, type PricingOption } from '@shared/pricingConfig';

interface PricingCalculatorProps {
  onSelectPricing?: (option: PricingOption, teamSize: number) => void;
  defaultTeamSize?: number;
}

export default function PricingCalculator({ onSelectPricing, defaultTeamSize = 5 }: PricingCalculatorProps) {
  const [teamSize, setTeamSize] = useState(defaultTeamSize);
  const [selectedOption, setSelectedOption] = useState<PricingOption | null>(null);

  // Auto-select best option when team size changes
  useEffect(() => {
    const bestOption = getBestPricingOption(teamSize);
    setSelectedOption(bestOption);
  }, [teamSize]);

  const handleSelectOption = (option: PricingOption) => {
    setSelectedOption(option);
    if (onSelectPricing) {
      onSelectPricing(option, teamSize);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      {/* Team Size Input */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5" />
            Calculate Your Perfect Plan
          </CardTitle>
          <CardDescription>
            Enter your team size to see personalized pricing recommendations
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <Users className="h-5 w-5 text-gray-500" />
            <Input
              type="number"
              min="1"
              max="100"
              value={teamSize}
              onChange={(e) => setTeamSize(parseInt(e.target.value) || 1)}
              className="w-32"
              placeholder="Team size"
            />
            <span className="text-sm text-gray-600">team members</span>
          </div>
        </CardContent>
      </Card>

      {/* Pricing Options */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {PRICING_OPTIONS.map((option) => {
          const monthlyCost = calculateMonthlyCost(teamSize, option);
          const isSelected = selectedOption?.id === option.id;
          const isRecommended = option.recommended || (getBestPricingOption(teamSize).id === option.id);
          
          // Hide fixed plans if team is too large
          if (option.type === 'fixed_plan' && option.maxUsers && teamSize > option.maxUsers) {
            return null;
          }

          return (
            <Card 
              key={option.id}
              className={`relative cursor-pointer transition-all hover:shadow-lg ${
                isSelected ? 'ring-2 ring-blue-500 shadow-lg' : ''
              }`}
              onClick={() => handleSelectOption(option)}
            >
              {isRecommended && (
                <Badge 
                  className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-blue-500"
                >
                  {option.recommended ? 'Most Flexible' : 'Best Value'}
                </Badge>
              )}
              
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  {option.name}
                  {isSelected && <CheckCircle className="h-5 w-5 text-blue-500" />}
                </CardTitle>
                <CardDescription>{option.description}</CardDescription>
              </CardHeader>
              
              <CardContent className="space-y-4">
                {/* Pricing Display */}
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-600">
                    ${monthlyCost.toFixed(2)}
                  </div>
                  <div className="text-sm text-gray-500">
                    {option.type === 'per_user' 
                      ? `$${option.price}/user/month × ${teamSize} users`
                      : `${option.maxUsers} users included`
                    }
                  </div>
                  {option.savings && teamSize >= 10 && (
                    <Badge variant="secondary" className="mt-2">
                      {option.savings}
                    </Badge>
                  )}
                </div>

                {/* Features */}
                <ul className="space-y-2">
                  {option.features.map((feature, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm">
                      <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>

                <Button 
                  className={`w-full ${isSelected ? 'bg-blue-600' : ''}`}
                  variant={isSelected ? 'default' : 'outline'}
                >
                  {isSelected ? 'Selected' : 'Choose Plan'}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Cost Comparison */}
      {teamSize >= 10 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Cost Comparison for {teamSize} Users
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-lg font-semibold">Per-User Pricing</div>
                <div className="text-2xl text-blue-600">${(teamSize * 5).toFixed(2)}/month</div>
                <div className="text-sm text-gray-500">$5 × {teamSize} users</div>
              </div>
              {teamSize <= 25 && (
                <div>
                  <div className="text-lg font-semibold">Pro Plan</div>
                  <div className="text-2xl text-green-600">$149.99/month</div>
                  <div className="text-sm text-gray-500">Up to 25 users</div>
                  {teamSize * 5 > 149.99 && (
                    <Badge className="mt-1 bg-green-500">
                      Save ${((teamSize * 5) - 149.99).toFixed(2)}/month
                    </Badge>
                  )}
                </div>
              )}
              {teamSize <= 50 && (
                <div>
                  <div className="text-lg font-semibold">Business Plan</div>
                  <div className="text-2xl text-purple-600">$249.99/month</div>
                  <div className="text-sm text-gray-500">Up to 50 users</div>
                  {teamSize * 5 > 249.99 && (
                    <Badge className="mt-1 bg-purple-500">
                      Save ${((teamSize * 5) - 249.99).toFixed(2)}/month
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}