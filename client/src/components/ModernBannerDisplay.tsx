import React, { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { X, ExternalLink } from 'lucide-react';

interface Banner {
  id: string;
  title: string;
  content: string;
  imageUrl?: string;
  linkUrl?: string;
  linkText?: string;
  backgroundColor: string;
  textColor: string;
  priority: number;
  isActive: boolean;
}

export function ModernBannerDisplay() {
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [viewedBanners, setViewedBanners] = useState<Set<string>>(new Set());
  const [dismissedBanners, setDismissedBanners] = useState<Set<string>>(() => {
    // Load dismissed banners per user - use user ID from token if available
    try {
      const token = localStorage.getItem('token');
      let userId = 'anonymous';
      if (token) {
        // Try to decode user ID from token payload (base64)
        const payload = JSON.parse(atob(token.split('.')[1]));
        userId = payload.id || payload.userId || 'anonymous';
      }
      const userDismissedKey = `dismissedBanners_${userId}`;
      return new Set(JSON.parse(localStorage.getItem(userDismissedKey) || '[]'));
    } catch (error) {
      console.log('Banner dismissal loading error (harmless):', error);
      return new Set();
    }
  });
  const [lastActivityTime, setLastActivityTime] = useState<number>(Date.now());
  const [shouldShowBanner, setShouldShowBanner] = useState<boolean>(true);

  // Get banners for current user
  const { data: banners = [], isLoading } = useQuery({
    queryKey: ['/api/banners'],
    retry: 1,
  });

  // Get subscription info to check for enterprise plan
  const { data: subscription } = useQuery({
    queryKey: ['/api/subscription'],
    retry: 1,
  });

  // Check if enterprise plan disables ads (disabled for now - showing banners for all plans)
  const isEnterpriseWithNoAds = false; // subscription?.plan === 'enterprise';

  // Filter out dismissed banners
  const activeBanners = banners.filter((banner: Banner) => 
    !dismissedBanners.has(banner.id)
  );

  // Record banner view
  const recordViewMutation = useMutation({
    mutationFn: async (bannerId: string) => {
      return apiRequest(`/api/banners/${bannerId}/view`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
    },
  });

  // Record banner click
  const recordClickMutation = useMutation({
    mutationFn: async (bannerId: string) => {
      return apiRequest(`/api/banners/${bannerId}/click`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
    },
  });

  // Auto-slide banners every 5 seconds if multiple banners
  useEffect(() => {
    if (activeBanners.length > 1) {
      const interval = setInterval(() => {
        setCurrentBannerIndex((prev) => (prev + 1) % activeBanners.length);
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [activeBanners.length]);

  // Track user activity for inactivity-based banner reappearance
  const updateActivity = useCallback(() => {
    setLastActivityTime(Date.now());
  }, []);

  // Set up activity tracking
  useEffect(() => {
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    
    events.forEach(event => {
      document.addEventListener(event, updateActivity, true);
    });

    return () => {
      events.forEach(event => {
        document.removeEventListener(event, updateActivity, true);
      });
    };
  }, [updateActivity]);

  // Check for inactivity every minute and reshow banners after 15 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const inactiveTime = now - lastActivityTime;
      const fifteenMinutes = 15 * 60 * 1000; // 15 minutes in milliseconds

      if (inactiveTime >= fifteenMinutes && dismissedBanners.size > 0) {
        // Clear dismissed banners after 15 minutes of inactivity (per-user)
        try {
          const token = localStorage.getItem('token');
          let userId = 'anonymous';
          if (token) {
            const payload = JSON.parse(atob(token.split('.')[1]));
            userId = payload.id || payload.userId || 'anonymous';
          }
          const userDismissedKey = `dismissedBanners_${userId}`;
          setDismissedBanners(new Set());
          localStorage.removeItem(userDismissedKey);
          setShouldShowBanner(true);
        } catch (error) {
          console.log('Banner reset error (harmless):', error);
        }
      }
    }, 60000); // Check every minute

    return () => clearInterval(interval);
  }, [lastActivityTime, dismissedBanners.size]);

  // Record view when banner changes
  useEffect(() => {
    if (activeBanners.length > 0 && activeBanners[currentBannerIndex] && shouldShowBanner) {
      const currentBanner = activeBanners[currentBannerIndex];
      if (!viewedBanners.has(currentBanner.id)) {
        recordViewMutation.mutate(currentBanner.id);
        setViewedBanners(prev => new Set([...prev, currentBanner.id]));
      }
    }
  }, [currentBannerIndex, activeBanners, shouldShowBanner]);

  const handleDismiss = useCallback((bannerId: string) => {
    // Only update local storage for this user, not organization-wide
    const newDismissedBanners = new Set(dismissedBanners);
    newDismissedBanners.add(bannerId);
    setDismissedBanners(newDismissedBanners);
    
    // Store dismissed banners per user in localStorage (user-specific dismissal)
    try {
      const token = localStorage.getItem('token');
      let userId = 'anonymous';
      if (token) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        userId = payload.id || payload.userId || 'anonymous';
      }
      const userDismissedKey = `dismissedBanners_${userId}`;
      localStorage.setItem(userDismissedKey, JSON.stringify([...newDismissedBanners]));
    } catch (error) {
      console.log('Banner dismissal error (harmless):', error);
    }
    
    // If this was the current banner, advance to next
    if (activeBanners[currentBannerIndex]?.id === bannerId) {
      setCurrentBannerIndex(0);
    }
    
    // Update activity time when user dismisses banner
    setLastActivityTime(Date.now());
  }, [dismissedBanners, activeBanners, currentBannerIndex]);

  const handleClick = (banner: Banner) => {
    if (banner.linkUrl) {
      recordClickMutation.mutate(banner.id);
      window.open(banner.linkUrl, '_blank');
    }
  };

  // Don't show banners if enterprise plan disables ads
  if (isEnterpriseWithNoAds) {
    return null;
  }

  if (isLoading || activeBanners.length === 0 || !shouldShowBanner) {
    return null;
  }

  const currentBanner = activeBanners[currentBannerIndex];

  return (
    <div className="relative overflow-hidden shadow-xl" style={{ maxWidth: '85%', margin: '1.5rem auto 1.5rem auto' }}>
      {/* Modern gradient background with image blend - fixed height 120px */}
      <div 
        className="relative"
        style={{
          background: `linear-gradient(135deg, ${currentBanner.backgroundColor}ee, ${currentBanner.backgroundColor}cc, ${currentBanner.backgroundColor}aa)`,
          minHeight: '120px',
          height: '120px',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        {/* Background image with blend overlay */}
        {currentBanner.imageUrl && (
          <div 
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage: `url(${currentBanner.imageUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              filter: 'blur(1px)',
            }}
          />
        )}

        {/* Content container - compact layout */}
        <div className="relative z-10 px-6 py-4 h-full flex items-center">
          {/* Close button */}
          <button
            onClick={() => handleDismiss(currentBanner.id)}
            className="absolute top-3 right-3 w-6 h-6 rounded-full bg-black/20 hover:bg-black/30 transition-all duration-200 flex items-center justify-center backdrop-blur-sm"
            style={{ color: currentBanner.textColor }}
          >
            <X className="h-3 w-3" />
          </button>

          <div className="flex items-center space-x-4 w-full">
            {/* Image section - compact */}
            {currentBanner.imageUrl && (
              <div className="relative flex-shrink-0">
                <div className="w-12 h-12 rounded-lg overflow-hidden border border-white/20 shadow-lg backdrop-blur-sm bg-white/10">
                  <img 
                    src={currentBanner.imageUrl} 
                    alt={currentBanner.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}
            
            {/* Content section */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center space-x-2 mb-1">
                <span 
                  className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-white/20 backdrop-blur-sm whitespace-nowrap"
                  style={{ color: currentBanner.textColor }}
                >
                  NEW
                </span>
              </div>
              
              <h3 
                className="text-base font-bold leading-tight truncate"
                style={{ color: currentBanner.textColor }}
              >
                {currentBanner.title}
              </h3>
              
              <p 
                className="text-xs opacity-90 leading-tight line-clamp-1"
                style={{ color: currentBanner.textColor }}
              >
                {currentBanner.content}
              </p>
            </div>
            
            {/* CTA Button - compact */}
            {currentBanner.linkUrl && (
              <button
                onClick={() => handleClick(currentBanner)}
                className="inline-flex items-center space-x-1 bg-white/20 hover:bg-white/30 backdrop-blur-sm border border-white/30 px-3 py-1.5 rounded text-xs font-semibold transition-all duration-200 hover:scale-105 hover:shadow-lg flex-shrink-0"
                style={{ color: currentBanner.textColor }}
              >
                <span>{currentBanner.linkText || 'Try'}</span>
                <ExternalLink className="h-2.5 w-2.5" />
              </button>
            )}
          </div>

          {/* Slide indicators - reduced margin for smaller height */}
          {activeBanners.length > 1 && (
            <div className="flex space-x-2 mt-4 justify-center">
              {activeBanners.map((_, index) => (
                <button
                  key={index}
                  className={`w-2 h-2 rounded-full transition-all duration-200 ${
                    index === currentBannerIndex 
                      ? 'bg-white scale-125' 
                      : 'bg-white/40 hover:bg-white/60'
                  }`}
                  onClick={() => setCurrentBannerIndex(index)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Decorative gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-white/5 pointer-events-none" />
      </div>
    </div>
  );
}