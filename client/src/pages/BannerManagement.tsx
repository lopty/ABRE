import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Eye, BarChart3, Edit, Trash2 } from 'lucide-react';
import { BannerFormModal } from '@/components/BannerFormModal';
import { Banner } from '@/shared/schema';


function BannerManagement() {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedBanner, setSelectedBanner] = useState<Banner | null>(null);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  // Get banners
  const { data: banners = [], isLoading } = useQuery<Banner[]>({
    queryKey: ['/api/admin/banners'],
    queryFn: async () => {
      const response = await fetch('/api/admin/banners', {
        headers: {
          'x-admin-key': 'replit123admin'
        }
      });
      if (!response.ok) throw new Error('Failed to fetch banners');
      return response.json();
    }
  });

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-700 rounded mb-4"></div>
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-24 bg-gray-700 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Banner Management
            </h1>
            <p className="text-gray-400 mt-2">
              Create and manage promotional banners for your organization
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2"
          >
            <Plus className="h-4 w-4" />
            <span>Create Banner</span>
          </button>
        </div>
      </div>

      {/* Banner List */}
      <div className="space-y-4">
        {banners.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-500 dark:text-gray-400 mb-4">
              No banners created yet
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
            >
              Create Your First Banner
            </button>
          </div>
        ) : (
          banners.map((banner: Banner) => (
            <div
              key={banner.id}
              className="border border-gray-700 rounded-lg p-4 bg-gray-800"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <h3 className="text-lg font-semibold text-white">
                      {banner.title}
                    </h3>
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        banner.isActive
                          ? 'bg-green-900/30 text-green-300 dark:bg-green-900 dark:text-green-200'
                          : 'bg-gray-800 text-gray-300 dark:bg-gray-700 dark:text-gray-200'
                      }`}
                    >
                      {banner.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  
                  <p className="text-gray-400 mb-3">
                    {banner.content}
                  </p>
                  
                  <div className="flex items-center space-x-4 text-sm text-gray-500 dark:text-gray-400">
                    <span>Priority: {banner.priority}</span>
                    {banner.startDate && (
                      <span>Starts: {new Date(banner.startDate).toLocaleDateString()}</span>
                    )}
                    {banner.endDate && (
                      <span>Ends: {new Date(banner.endDate).toLocaleDateString()}</span>
                    )}
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex items-center space-x-2 ml-4">
                  <button
                    onClick={() => {
                      setSelectedBanner(banner);
                      setShowAnalytics(true);
                    }}
                    className="p-2 text-gray-500 hover:text-blue-600 hover:bg-gray-700 rounded"
                    title="View Analytics"
                  >
                    <BarChart3 className="h-4 w-4" />
                  </button>
                  
                  <button
                    onClick={() => {
                      setSelectedBanner(banner);
                      setShowEditModal(true);
                    }}
                    className="p-2 text-gray-500 hover:text-green-600 hover:bg-gray-700 rounded"
                    title="Edit Banner"
                  >
                    <Edit className="h-4 w-4" />
                  </button>
                  
                  <button
                    onClick={() => {
                      if (confirm('Are you sure you want to delete this banner?')) {
                        // Delete banner logic would go here
                        console.log('Delete banner:', banner.id);
                      }
                    }}
                    className="p-2 text-gray-500 hover:text-red-600 hover:bg-gray-700 rounded"
                    title="Delete Banner"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Banner preview */}
              <div 
                className="mt-4 p-3 rounded-lg text-sm"
                style={{
                  backgroundColor: banner.backgroundColor || '#667eea',
                  color: banner.textColor || '#ffffff'
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    {banner.imageUrl && (
                      <img 
                        src={banner.imageUrl} 
                        alt="Banner" 
                        className="w-10 h-10 rounded object-cover flex-shrink-0"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    )}
                    <div>
                      <div className="font-medium">{banner.title}</div>
                      <div className="opacity-90">{banner.content}</div>
                    </div>
                  </div>
                  {banner.linkText && banner.linkUrl && (
                    <a 
                      href={banner.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs bg-white/20 hover:bg-white/30 px-2 py-1 rounded transition-colors cursor-pointer inline-block"
                      data-testid={`banner-link-${banner.id}`}
                    >
                      {banner.linkText}
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Banner Form Modals */}
      <BannerFormModal
        banner={null}
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
      />

      <BannerFormModal
        banner={selectedBanner}
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setSelectedBanner(null);
        }}
      />

      {showAnalytics && selectedBanner && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
          <div className="bg-gray-800 rounded-lg p-6 w-full max-w-lg h-fit">
            <div className="text-center">
              <h3 className="text-lg font-medium text-white mb-4">
                Banner Analytics
              </h3>
              <p className="text-gray-400 mb-6">
                Analytics for "{selectedBanner.title}" will be shown here
              </p>
              <button
                onClick={() => {
                  setShowAnalytics(false);
                  setSelectedBanner(null);
                }}
                className="bg-gray-700 dark:bg-gray-700 text-gray-800 dark:text-gray-200 px-4 py-2 rounded"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BannerManagement;