import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

interface Banner {
  id: string;
  title: string;
  content: string;
  imageUrl?: string;
  linkUrl?: string;
  linkText?: string;
  backgroundColor?: string;
  textColor?: string;
  isActive: boolean;
  priority: number;
  showToEveryone: boolean;
  targetRoles?: string[];
  targetPlans?: string[];
  targetOrganizations?: string[];
  startDate?: string;
  endDate?: string;
}

interface BannerDisplayProps {
  className?: string;
}

function BannerDisplay({ className = '' }: BannerDisplayProps) {
  const { user } = useAuth();
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [dismissedBanners, setDismissedBanners] = useState<string[]>([]);
  const [hasTrackedView, setHasTrackedView] = useState<Set<string>>(new Set());

  // Get banners for current user
  const { data: banners = [] } = useQuery({
    queryKey: ['/api/banners'],
    enabled: !!user,
  });

  // Filter out dismissed banners and get active ones
  const activeBanners = banners.filter((banner: Banner) => 
    banner.isActive && 
    !dismissedBanners.includes(banner.id) &&
    // Check date range
    (!banner.startDate || new Date(banner.startDate) <= new Date()) &&
    (!banner.endDate || new Date(banner.endDate) >= new Date())
  );

  // Auto-advance banners every 5 seconds if there are multiple
  useEffect(() => {
    if (activeBanners.length > 1) {
      const interval = setInterval(() => {
        setCurrentBannerIndex((prev) => (prev + 1) % activeBanners.length);
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [activeBanners.length]);

  // Track banner view
  useEffect(() => {
    const currentBanner = activeBanners[currentBannerIndex];
    if (currentBanner && !hasTrackedView.has(currentBanner.id)) {
      // Track view
      fetch(`/api/banners/${currentBanner.id}/view`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json',
        },
      }).catch(console.error);
      
      setHasTrackedView(prev => new Set([...prev, currentBanner.id]));
    }
  }, [currentBannerIndex, activeBanners, hasTrackedView]);

  const handleBannerClick = async (banner: Banner) => {
    // Track click
    try {
      await fetch(`/api/banners/${banner.id}/click`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json',
        },
      });
    } catch (error) {
      console.error('Failed to track banner click:', error);
    }

    // Open link
    if (banner.linkUrl) {
      window.open(banner.linkUrl, '_blank');
    }
  };

  const handleDismiss = (bannerId: string) => {
    setDismissedBanners(prev => [...prev, bannerId]);
    // Reset to first banner if current one is dismissed
    if (currentBannerIndex >= activeBanners.length - 1) {
      setCurrentBannerIndex(0);
    }
  };

  const nextBanner = () => {
    setCurrentBannerIndex((prev) => (prev + 1) % activeBanners.length);
  };

  const prevBanner = () => {
    setCurrentBannerIndex((prev) => (prev - 1 + activeBanners.length) % activeBanners.length);
  };

  if (activeBanners.length === 0) {
    return null;
  }

  const currentBanner = activeBanners[currentBannerIndex];

  return (
    <div className={`mb-6 ${className}`}>
      <div 
        className="relative rounded-lg overflow-hidden shadow-lg transition-all duration-300 min-h-[80px]"
        style={{
          backgroundColor: currentBanner.backgroundColor || '#667eea',
          color: currentBanner.textColor || '#ffffff'
        }}
      >
        {/* Dismiss button - top right corner */}
        <button
          className="absolute right-3 top-3 z-20 text-white hover:bg-white/20 p-1.5 rounded-full transition-colors"
          onClick={() => handleDismiss(currentBanner.id)}
          title="Dismiss banner"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Main banner content area with proper padding */}
        <div className="px-6 py-4 pr-12">
          <div className="flex items-center space-x-4">
            {/* Banner image */}
            {currentBanner.imageUrl && (
              <div className="flex-shrink-0">
                <img
                  src={currentBanner.imageUrl}
                  alt={currentBanner.title}
                  className="w-12 h-12 object-cover rounded-lg shadow-sm"
                />
              </div>
            )}

            {/* Banner text content */}
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-semibold mb-1 truncate">
                {currentBanner.title}
              </h3>
              <p className="text-sm opacity-90 line-clamp-2 leading-relaxed">
                {currentBanner.content}
              </p>
            </div>

            {/* Call-to-action button */}
            {currentBanner.linkUrl && (
              <div className="flex-shrink-0">
                <button
                  className="bg-white/20 hover:bg-white/30 text-white border border-white/30 px-4 py-2 rounded-lg text-sm font-medium flex items-center transition-all duration-200 hover:scale-105"
                  onClick={() => handleBannerClick(currentBanner)}
                  title={`Go to ${currentBanner.linkUrl}`}
                >
                  {currentBanner.linkText || 'Learn More'}
                  <ExternalLink className="ml-2 h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Navigation controls for multiple banners - bottom section */}
        {activeBanners.length > 1 && (
          <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-4 py-2 bg-black/10">
            {/* Left navigation */}
            <button
              className="text-white hover:bg-white/20 p-1.5 rounded-full transition-colors"
              onClick={prevBanner}
              title="Previous banner"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {/* Progress dots */}
            <div className="flex space-x-2">
              {activeBanners.map((_, index) => (
                <button
                  key={index}
                  className={`w-2.5 h-2.5 rounded-full transition-all duration-200 ${
                    index === currentBannerIndex 
                      ? 'bg-white scale-110' 
                      : 'bg-white/50 hover:bg-white/70'
                  }`}
                  onClick={() => setCurrentBannerIndex(index)}
                  title={`Go to banner ${index + 1}`}
                />
              ))}
            </div>

            {/* Right navigation */}
            <button
              className="text-white hover:bg-white/20 p-1.5 rounded-full transition-colors"
              onClick={nextBanner}
              title="Next banner"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Banner counter for accessibility */}
        {activeBanners.length > 1 && (
          <div className="absolute top-3 left-3 text-xs opacity-75 bg-black/20 px-2 py-1 rounded">
            {currentBannerIndex + 1} / {activeBanners.length}
          </div>
        )}
      </div>
    </div>
  );
}

export default BannerDisplay;