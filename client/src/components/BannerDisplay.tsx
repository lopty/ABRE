import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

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
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [dismissedBanners, setDismissedBanners] = useState<string[]>([]);
  const [hasTrackedView, setHasTrackedView] = useState<Set<string>>(new Set());

  const { data: banners = [] } = useQuery({
    queryKey: ['/api/banners'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Filter out dismissed banners
  const activeBanners = banners.filter((banner: Banner) => 
    !dismissedBanners.includes(banner.id)
  );

  // Auto-advance banners every 5 seconds if multiple banners
  useEffect(() => {
    if (activeBanners.length > 1) {
      const interval = setInterval(() => {
        setCurrentBannerIndex((prev) => (prev + 1) % activeBanners.length);
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [activeBanners.length]);

  // Track banner views when a new banner is displayed
  useEffect(() => {
    const currentBanner = activeBanners[currentBannerIndex];
    if (currentBanner && !hasTrackedView.has(currentBanner.id)) {
      // Track view
      fetch(`/api/banners/${currentBanner.id}/view`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      }).catch(console.error);
      
      setHasTrackedView(prev => new Set([...prev, currentBanner.id]));
    }
  }, [currentBannerIndex, activeBanners, hasTrackedView]);

  const handleDismiss = (bannerId: string) => {
    setDismissedBanners(prev => [...prev, bannerId]);
    
    // If we dismissed the current banner and there are others, move to next
    if (activeBanners.length > 1) {
      setCurrentBannerIndex(prev => 
        prev >= activeBanners.length - 1 ? 0 : prev
      );
    }
  };

  const handleBannerClick = async (banner: Banner) => {
    if (banner.linkUrl) {
      // Track click
      try {
        await fetch(`/api/banners/${banner.id}/click`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        });
      } catch (error) {
        console.error('Failed to track banner click:', error);
      }
      
      // Open link
      window.open(banner.linkUrl, '_blank');
    }
  };

  const nextBanner = () => {
    setCurrentBannerIndex((prev) => (prev + 1) % activeBanners.length);
  };

  const prevBanner = () => {
    setCurrentBannerIndex((prev) => 
      prev === 0 ? activeBanners.length - 1 : prev - 1
    );
  };

  if (activeBanners.length === 0) {
    return null;
  }

  const currentBanner = activeBanners[currentBannerIndex];

  return (
    <div className={`w-full ${className}`}>
      <Card 
        className="relative overflow-hidden border-0 shadow-lg transition-all duration-300 hover:shadow-xl"
        style={{
          backgroundColor: currentBanner.backgroundColor || 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          background: currentBanner.backgroundColor || 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: currentBanner.textColor || '#ffffff'
        }}
      >
        {/* Navigation arrows for multiple banners */}
        {activeBanners.length > 1 && (
          <>
            <Button
              variant="ghost"
              size="sm"
              className="absolute left-2 top-1/2 transform -translate-y-1/2 z-10 text-white hover:bg-white/20"
              onClick={prevBanner}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="absolute right-12 top-1/2 transform -translate-y-1/2 z-10 text-white hover:bg-white/20"
              onClick={nextBanner}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </>
        )}

        {/* Dismiss button */}
        <Button
          variant="ghost"
          size="sm"
          className="absolute right-2 top-2 z-10 text-white hover:bg-white/20"
          onClick={() => handleDismiss(currentBanner.id)}
        >
          <X className="h-4 w-4" />
        </Button>

        {/* Banner content */}
        <div className="flex items-center p-4 pr-16">
          {/* Banner image */}
          {currentBanner.imageUrl && (
            <div className="flex-shrink-0 mr-4">
              <img
                src={currentBanner.imageUrl}
                alt={currentBanner.title}
                className="w-12 h-12 object-cover rounded-lg"
              />
            </div>
          )}

          {/* Banner text content */}
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold mb-1 truncate">
              {currentBanner.title}
            </h3>
            <p className="text-sm opacity-90 line-clamp-2">
              {currentBanner.content}
            </p>
          </div>

          {/* Call-to-action button */}
          {currentBanner.linkUrl && (
            <div className="flex-shrink-0 ml-4">
              <Button
                variant="secondary"
                size="sm"
                className="bg-white/20 hover:bg-white/30 text-white border-white/30"
                onClick={() => handleBannerClick(currentBanner)}
              >
                {currentBanner.linkText || 'Learn More'}
                <ExternalLink className="ml-2 h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        {/* Progress dots for multiple banners */}
        {activeBanners.length > 1 && (
          <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 flex space-x-2">
            {activeBanners.map((_, index) => (
              <button
                key={index}
                className={`w-2 h-2 rounded-full transition-all duration-300 ${
                  index === currentBannerIndex
                    ? 'bg-white'
                    : 'bg-white/40 hover:bg-white/60'
                }`}
                onClick={() => setCurrentBannerIndex(index)}
              />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

export default BannerDisplay;