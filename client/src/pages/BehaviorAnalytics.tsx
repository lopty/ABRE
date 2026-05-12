import { BehaviorAnalyticsDashboard } from '@/components/BehaviorAnalyticsDashboard';
import { useAuth } from '../contexts/AuthContext';
import { Brain } from 'lucide-react';

export default function BehaviorAnalytics() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-300">Loading behavior analytics...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="bg-card rounded-lg p-6 max-w-md shadow-lg border">
          <div className="flex items-center gap-3">
            <Brain className="h-6 w-6 text-blue-500" />
            <div>
              <h3 className="font-medium text-white">Access Required</h3>
              <p className="text-sm text-gray-300">
                Please log in to access behavior analytics.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <BehaviorAnalyticsDashboard 
          userId={user.id} 
          userRole={user.role}
        />
      </div>
    </div>
  );
}