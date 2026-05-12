import React, { useEffect, useState } from 'react';
import NickelfoxSidebar from './NickelfoxSidebar';
import NickelfoxTopbar from './NickelfoxTopbar';
import MobileFloatingMenu from '../MobileFloatingMenu';
import BottomActionBar from '../BottomActionBar';
import EmailVerificationBanner from '../EmailVerificationBanner';
import TrialBanner from '../TrialBanner';
import { useAuth } from '@/contexts/AuthContext';
import { useApi } from '@/hooks/useApi';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { emailVerificationPending, user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    const saved = localStorage.getItem('sidebarOpen');
    return saved !== null ? saved === 'true' : true;
  });
  
  // Fetch subscription data for trial banner
  const { data: subscriptionData } = useApi(`/api/subscriptions/status/${user?.organizationId}`);
  
  useEffect(() => {
    // Listen for sidebar state changes and update CSS variable
    const handleSidebarChange = () => {
      const sidebarOpenValue = localStorage.getItem('sidebarOpen') !== 'false';
      setSidebarOpen(sidebarOpenValue);
      const root = document.documentElement;
      root.style.setProperty('--sidebar-width', sidebarOpenValue ? '240px' : '64px');
      
      // Update body class to control main content positioning
      if (sidebarOpenValue) {
        document.body.classList.add('sidebar-expanded');
        document.body.classList.remove('sidebar-collapsed');
      } else {
        document.body.classList.add('sidebar-collapsed');
        document.body.classList.remove('sidebar-expanded');
      }
    };

    const handleSidebarToggle = (event: Event) => {
      const customEvent = event as CustomEvent<{ open: boolean }>;
      setSidebarOpen(customEvent.detail.open);
    };

    // Initialize platform customization on layout mount
    const initializeCustomization = () => {
      const saved = localStorage.getItem('platformCustomization');
      if (saved) {
        try {
          const settings = JSON.parse(saved);
          
          // Apply body classes
          document.body.className = document.body.className.replace(/nav-style-\w+|layout-\w+|card-style-\w+|font-\w+|icon-style-\w+|animation-\w+/g, '');
          
          document.body.classList.add(`nav-style-${settings.navigationStyle || 'freepik'}`);
          document.body.classList.add(`layout-${settings.layoutDensity || 'comfortable'}`);
          document.body.classList.add(`card-style-${settings.cardStyle || 'rounded'}`);
          document.body.classList.add(`font-${settings.fontFamily || 'system'}`);
          document.body.classList.add(`icon-style-${settings.iconStyle || 'outline'}`);
          document.body.classList.add(`animation-${settings.animationSpeed || 'normal'}`);
          
          // Apply effects
          document.body.classList.toggle('particles-enabled', settings.particleEffects || false);
          document.body.classList.toggle('color-temp-warm', settings.colorTemperature === 'warm');
          document.body.classList.toggle('color-temp-cool', settings.colorTemperature === 'cool');
          
        } catch (error) {
          console.log('Failed to initialize customization');
        }
      }
    };

    handleSidebarChange();
    initializeCustomization();
    window.addEventListener('storage', handleSidebarChange);
    window.addEventListener('sidebarToggle', handleSidebarToggle);
    
    return () => {
      window.removeEventListener('storage', handleSidebarChange);
      window.removeEventListener('sidebarToggle', handleSidebarToggle);
    };
  }, []);

  return (
    <div className="min-h-screen bg-black">
      {/* Nickelfox Sidebar */}
      <div className="hidden md:block">
        <NickelfoxSidebar />
      </div>
      
      {/* Nickelfox Topbar */}
      <div className="hidden md:block">
        <NickelfoxTopbar />
      </div>
      
      <main className="hidden md:block transition-all duration-300 ease-in-out bg-black" style={{ 
        marginTop: '60px', 
        marginLeft: sidebarOpen ? '250px' : '60px',
        width: sidebarOpen ? 'calc(100vw - 250px)' : 'calc(100vw - 60px)',
        minHeight: 'calc(100vh - 60px)',
        boxSizing: 'border-box',
      }}>
        {/* Email Verification Banner */}
        <EmailVerificationBanner />
        
        {/* Trial Banner */}
        {subscriptionData && (
          <TrialBanner
            isTrialActive={subscriptionData.isTrialActive}
            trialDaysRemaining={subscriptionData.trialDaysRemaining}
            isTrialExpired={subscriptionData.isTrialExpired}
            hasTrialAccess={subscriptionData.hasTrialAccess}
            plan={subscriptionData.plan}
          />
        )}
        
        <div className="animate-fade-in">
          {children}
        </div>
      </main>

      {/* Mobile Main */}
      <main className="md:hidden bg-black" style={{
        minHeight: '100vh',
      }}>
        {/* Email Verification Banner */}
        <EmailVerificationBanner />
        
        {/* Trial Banner */}
        {subscriptionData && (
          <TrialBanner
            isTrialActive={subscriptionData.isTrialActive}
            trialDaysRemaining={subscriptionData.trialDaysRemaining}
            isTrialExpired={subscriptionData.isTrialExpired}
            hasTrialAccess={subscriptionData.hasTrialAccess}
            plan={subscriptionData.plan}
          />
        )}
        
        <div className="animate-fade-in">
          {children}
        </div>
      </main>
      
      {/* Mobile Floating Menu */}
      <MobileFloatingMenu />
      
      {/* Bottom Action Bar */}
      <BottomActionBar />
    </div>
  );
};

export default Layout;