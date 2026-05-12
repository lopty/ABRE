import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { Eye, MousePointer, TrendingUp, Users } from 'lucide-react';

interface BannerAnalyticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  banner: any;
}

export function BannerAnalyticsModal({ isOpen, onClose, banner }: BannerAnalyticsModalProps) {
  // Get banner analytics
  const { data: analytics } = useQuery({
    queryKey: ['/api/banners', banner?.id, 'analytics'],
    enabled: !!banner?.id,
    queryFn: async () => {
      const response = await fetch(`/api/banners/${banner.id}/analytics`, {
        headers: {
          'x-admin-key': 'replit123admin'
        }
      });
      if (!response.ok) throw new Error('Failed to fetch analytics');
      return response.json();
    }
  });

  // Get banner views/clicks data
  const { data: metricsData } = useQuery({
    queryKey: ['/api/banners', banner?.id, 'metrics'],
    enabled: !!banner?.id,
    queryFn: async () => {
      const response = await fetch(`/api/banners/${banner.id}/metrics`, {
        headers: {
          'x-admin-key': 'replit123admin'
        }
      });
      if (!response.ok) throw new Error('Failed to fetch metrics');
      return response.json();
    }
  });

  if (!banner) return null;

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString();
  };

  const clickThroughRate = analytics?.totalViews > 0 
    ? ((analytics?.totalClicks || 0) / analytics.totalViews * 100).toFixed(2)
    : '0.00';

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Banner Analytics: {banner.title}</DialogTitle>
          <DialogDescription>
            Performance metrics and insights for this banner
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Banner Details */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Banner Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">Status</p>
                  <Badge variant={banner.isActive ? "default" : "secondary"}>
                    {banner.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Priority</p>
                  <p className="font-medium">{banner.priority}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Start Date</p>
                  <p className="font-medium">
                    {banner.startDate ? formatDate(banner.startDate) : 'No start date'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">End Date</p>
                  <p className="font-medium">
                    {banner.endDate ? formatDate(banner.endDate) : 'No end date'}
                  </p>
                </div>
              </div>
              
              <div className="mt-4">
                <p className="text-sm text-gray-500 mb-2">Targeting</p>
                <div className="space-y-2">
                  {banner.showToEveryone ? (
                    <Badge variant="outline">Everyone</Badge>
                  ) : (
                    <div className="space-y-1">
                      {banner.targetRoles && banner.targetRoles.length > 0 && (
                        <div>
                          <span className="text-xs text-gray-500">Roles: </span>
                          {banner.targetRoles.map((role: string) => (
                            <Badge key={role} variant="outline" className="mr-1 text-xs">
                              {role}
                            </Badge>
                          ))}
                        </div>
                      )}
                      {banner.targetPlans && banner.targetPlans.length > 0 && (
                        <div>
                          <span className="text-xs text-gray-500">Plans: </span>
                          {banner.targetPlans.map((plan: string) => (
                            <Badge key={plan} variant="outline" className="mr-1 text-xs">
                              {plan}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Key Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Views</CardTitle>
                <Eye className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{analytics?.totalViews || 0}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Clicks</CardTitle>
                <MousePointer className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{analytics?.totalClicks || 0}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Click-Through Rate</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{clickThroughRate}%</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Unique Viewers</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{analytics?.uniqueViewers || 0}</div>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          {metricsData && metricsData.dailyMetrics && metricsData.dailyMetrics.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Views Chart */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Daily Views</CardTitle>
                  <CardDescription>Views over the last 30 days</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={metricsData.dailyMetrics}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis 
                          dataKey="date" 
                          tickFormatter={(value) => new Date(value).toLocaleDateString()}
                        />
                        <YAxis />
                        <Tooltip 
                          labelFormatter={(value) => new Date(value).toLocaleDateString()}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="views" 
                          stroke="#667eea" 
                          strokeWidth={2}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Clicks Chart */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Daily Clicks</CardTitle>
                  <CardDescription>Clicks over the last 30 days</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={metricsData.dailyMetrics}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis 
                          dataKey="date" 
                          tickFormatter={(value) => new Date(value).toLocaleDateString()}
                        />
                        <YAxis />
                        <Tooltip 
                          labelFormatter={(value) => new Date(value).toLocaleDateString()}
                        />
                        <Bar dataKey="clicks" fill="#10b981" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : (
            <Card>
              <CardContent className="p-8 text-center">
                <div className="text-gray-500 mb-2">No analytics data available yet</div>
                <p className="text-sm text-gray-400">
                  Analytics will appear once users start viewing and interacting with this banner
                </p>
              </CardContent>
            </Card>
          )}

          {/* Recent Activity */}
          {metricsData && metricsData.recentActivity && metricsData.recentActivity.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Recent Activity</CardTitle>
                <CardDescription>Latest interactions with this banner</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {metricsData.recentActivity.map((activity: any, index: number) => (
                    <div key={index} className="flex items-center justify-between p-2 bg-gray-800 rounded">
                      <div className="flex items-center space-x-2">
                        {activity.type === 'view' ? (
                          <Eye className="h-4 w-4 text-blue-500" />
                        ) : (
                          <MousePointer className="h-4 w-4 text-green-500" />
                        )}
                        <span className="text-sm">
                          {activity.type === 'view' ? 'Viewed' : 'Clicked'} by {activity.userEmail || 'Anonymous'}
                        </span>
                      </div>
                      <span className="text-xs text-gray-500">
                        {formatDate(activity.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}