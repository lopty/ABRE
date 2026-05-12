import React, { useState, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApi, apiCall } from '../hooks/useApi';
import { useSubscriptionUpdates } from '../hooks/useSubscriptionUpdates';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import StripeCheckout from '../components/subscription/StripeCheckout';
import { Check, Zap, ShieldCheck, ArrowRight } from 'lucide-react';

const SUBSCRIPTION_PLANS = [
  {
    id: 'free',
    name: 'Free Trial',
    price: 0,
    currency: 'USD',
    billingCycle: 'monthly' as const,
    features: [
      'Up to 5 team members',
      'Basic CRM (manual entry only)',
      'Basic enterprise productivity management',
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
    popular: false,
    pricingType: 'fixed' as const
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 20,
    currency: 'USD',
    billingCycle: 'monthly' as const,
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
    pricingType: 'per_user' as const,
    minUsers: 5
  },
  {
    id: 'enterprise', 
    name: 'Enterprise',
    price: 'Contact Sales',
    currency: 'USD',
    billingCycle: 'monthly' as const,
    features: [
      'Unlimited team members',
      'Everything in Pro',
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
    popular: false,
    pricingType: 'contact_sales' as const
  }
];

const Subscription: React.FC = () => {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [billingCycle, setBillingCycle] = useState<'Monthly' | 'Annual'>('Monthly');
  const [showCheckout, setShowCheckout] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<string>('');
  const [teamSize, setTeamSize] = useState(5);

  const { data: subscriptionData, loading, refetch } = useApi(`/api/subscriptions/status/${user?.organizationId}`);
  
  const handleSubscriptionUpdate = useCallback(() => {
    refetch();
    toast.success('Your subscription plan has been updated!');
  }, [refetch]);
  
  useSubscriptionUpdates(handleSubscriptionUpdate);
  
  const currentSubscription = subscriptionData || {
    plan: 'free',
    subscriptionStatus: 'active',
    currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    memberLimit: 5
  };

  const getPlanPrice = (plan: any) => {
    if (plan.id === 'free') return '$0';
    if (plan.id === 'enterprise') return 'Contact';
    
    if (billingCycle === 'Annual') {
      return '$17';
    }
    return '$20';
  };

  const handleSubscribe = (planId: string) => {
    if (planId === 'free') return;
    if (planId === 'enterprise') {
      window.open('mailto:support@albaselrealestate.ae?subject=Enterprise Plan Inquiry', '_blank');
      return;
    }
    
    setSelectedPlan(planId);
    setShowCheckout(true);
  };

  const handleCheckoutSuccess = () => {
    setShowCheckout(false);
    toast.success('Subscription updated successfully!');
    setTimeout(() => window.location.reload(), 2000);
  };

  const isCurrentPlan = (planId: string) => currentSubscription.plan === planId;

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#000000', color: '#ffffff' }}>
      {/* Header */}
      <header style={{ padding: '24px 32px 16px', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <h1 style={{ fontSize: '20px', fontWeight: 700, color: '#ffffff', margin: 0 }}>Subscription</h1>
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '4px', 
            padding: '2px 6px', 
            borderRadius: '4px', 
            backgroundColor: 'rgba(129,140,248,0.1)', 
            border: '1px solid rgba(129,140,248,0.2)' 
          }}>
            <span style={{ fontSize: '7px', fontWeight: 700, color: '#818cf8', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              {teamSize} SEATS ACTIVE
            </span>
          </div>
          <p style={{ fontSize: '10px', color: '#52525b', fontWeight: 500, marginLeft: '8px' }}>
            Tier management and capacity scaling.
          </p>
        </div>
      </header>

      {/* Control Row */}
      <div style={{ 
        padding: '6px 32px', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        borderBottom: '1px solid rgba(255,255,255,0.02)',
        backgroundColor: 'rgba(255,255,255,0.01)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '32px' }}>
          {/* Team Capacity - Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <span style={{ fontSize: '8px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              Choose team size
            </span>
            <select
              value={teamSize}
              onChange={(e) => setTeamSize(Number(e.target.value))}
              style={{ 
                backgroundColor: '#27272a', 
                color: '#f4f4f5',
                border: '1px solid rgba(255,255,255,0.1)', 
                padding: '8px 12px', 
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                minWidth: '120px'
              }}
            >
              {[5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 250, 300, 400, 500].map(seats => (
                <option key={seats} value={seats} style={{ backgroundColor: '#27272a' }}>
                  {seats} seats
                </option>
              ))}
            </select>
          </div>
          
          <div style={{ height: '16px', width: '1px', backgroundColor: 'rgba(255,255,255,0.05)' }} />
          
          {/* Or enter custom number */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <span style={{ fontSize: '8px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              Or enter custom
            </span>
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px', 
              backgroundColor: '#0a0a0a', 
              border: '1px solid rgba(255,255,255,0.05)', 
              padding: '4px 12px', 
              borderRadius: '8px' 
            }}>
              <input 
                type="number" 
                value={teamSize} 
                onChange={(e) => setTeamSize(Math.max(1, Number(e.target.value)))}
                style={{ 
                  width: '40px', 
                  backgroundColor: 'transparent', 
                  fontSize: '11px', 
                  fontWeight: 700, 
                  color: '#ffffff', 
                  border: 'none', 
                  outline: 'none',
                  textAlign: 'center'
                }}
              />
              <span style={{ fontSize: '9px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                SEATS
              </span>
            </div>
          </div>
          
          <div style={{ height: '16px', width: '1px', backgroundColor: 'rgba(255,255,255,0.05)' }} />
          
          {/* Billing Cycle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <span style={{ fontSize: '8px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              Billing Cycle
            </span>
            <div style={{ 
              display: 'flex', 
              padding: '2px', 
              backgroundColor: '#0a0a0a', 
              border: '1px solid rgba(255,255,255,0.05)', 
              borderRadius: '8px' 
            }}>
              {(['Monthly', 'Annual'] as const).map(cycle => (
                <button 
                  key={cycle}
                  onClick={() => setBillingCycle(cycle)}
                  style={{
                    padding: '4px 12px',
                    fontSize: '8px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.1em',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    backgroundColor: billingCycle === cycle ? '#ffffff' : 'transparent',
                    color: billingCycle === cycle ? '#000000' : '#3f3f46'
                  }}
                >
                  {cycle}
                </button>
              ))}
            </div>
          </div>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ShieldCheck style={{ width: '14px', height: '14px', color: '#3f3f46' }} />
          <span style={{ fontSize: '7px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            Encrypted Billing
          </span>
        </div>
      </div>

      {/* Tier Grid */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '40px 32px 160px' }}>
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(3, 1fr)', 
          gap: '24px', 
          maxWidth: '1200px', 
          margin: '0 auto' 
        }}>
          {SUBSCRIPTION_PLANS.map((plan) => {
            const isActive = isCurrentPlan(plan.id);
            
            return (
              <div 
                key={plan.name} 
                style={{
                  padding: '32px',
                  borderRadius: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  position: 'relative',
                  overflow: 'hidden',
                  backgroundColor: isActive ? 'rgba(129,140,248,0.05)' : 'rgba(255,255,255,0.02)',
                  border: isActive ? '1px solid rgba(129,140,248,0.3)' : '1px solid rgba(255,255,255,0.03)',
                  transition: 'all 0.3s'
                }}
              >
                {/* Popular Badge */}
                {plan.popular && (
                  <div style={{ position: 'absolute', top: '16px', right: '16px' }}>
                    <div style={{ 
                      padding: '2px 8px', 
                      borderRadius: '4px', 
                      backgroundColor: 'rgba(129,140,248,0.1)', 
                      border: '1px solid rgba(129,140,248,0.2)',
                      fontSize: '7px',
                      fontWeight: 700,
                      color: '#818cf8',
                      textTransform: 'uppercase',
                      letterSpacing: '0.1em'
                    }}>
                      MOST POPULAR
                    </div>
                  </div>
                )}

                <div style={{ marginBottom: '40px' }}>
                  <h3 style={{ 
                    fontSize: '12px', 
                    fontWeight: 700, 
                    color: '#52525b', 
                    textTransform: 'uppercase', 
                    letterSpacing: '0.3em', 
                    marginBottom: '16px' 
                  }}>
                    {plan.name}
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                    <span style={{ fontSize: '36px', fontWeight: 700, color: '#ffffff', letterSpacing: '-0.02em' }}>
                      {getPlanPrice(plan)}
                    </span>
                    {plan.id !== 'enterprise' && plan.id !== 'free' && (
                      <span style={{ fontSize: '10px', color: '#3f3f46', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                        / SEAT / MONTH
                      </span>
                    )}
                  </div>
                  <p style={{ marginTop: '16px', fontSize: '12px', color: '#52525b', lineHeight: 1.6, minHeight: '48px' }}>
                    {plan.description}
                  </p>
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                    <Zap style={{ width: '12px', height: '12px', color: '#3f3f46' }} />
                    <span style={{ fontSize: '8px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                      Features
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {plan.features.slice(0, 6).map((feature) => (
                      <div key={feature} style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                        <Check style={{ width: '14px', height: '14px', color: '#818cf8', flexShrink: 0, marginTop: '2px' }} />
                        <span style={{ fontSize: '11px', color: '#71717a', lineHeight: 1.4 }}>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ marginTop: '40px', paddingTop: '24px', borderTop: '1px solid rgba(255,255,255,0.03)' }}>
                  <button 
                    onClick={() => handleSubscribe(plan.id)}
                    disabled={isActive || loading}
                    style={{
                      width: '100%',
                      padding: '12px',
                      borderRadius: '12px',
                      fontSize: '9px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.3em',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      border: 'none',
                      cursor: isActive ? 'default' : 'pointer',
                      transition: 'all 0.2s',
                      backgroundColor: isActive ? '#0a0a0a' : '#ffffff',
                      color: isActive ? '#52525b' : '#000000'
                    }}
                  >
                    {isActive ? 'Current Plan' : plan.id === 'enterprise' ? 'Contact Sales' : 'Upgrade'} 
                    {!isActive && <ArrowRight style={{ width: '12px', height: '12px' }} />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Billing Disclaimer */}
        <div style={{ marginTop: '80px', maxWidth: '640px', margin: '80px auto 0', textAlign: 'center' }}>
          <p style={{ fontSize: '10px', color: '#3f3f46', fontWeight: 500, lineHeight: 1.6 }}>
            All plans are billed in USD. Seat adjustments are prorated across the current cycle.
          </p>
        </div>
      </div>

      {/* Stripe Checkout Modal */}
      {showCheckout && (
        <StripeCheckout
          plan={selectedPlan}
          billingCycle={billingCycle === 'Annual' ? 'yearly' : 'monthly'}
          teamSize={teamSize}
          onClose={() => setShowCheckout(false)}
          onSuccess={handleCheckoutSuccess}
        />
      )}
    </div>
  );
};

export default Subscription;
