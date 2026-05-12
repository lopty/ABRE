import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { Calendar, TrendingUp, Users, Globe, Eye, Clock } from 'lucide-react';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';

interface VisitorStats {
  date: string;
  uniqueVisitors: number;
  totalPageViews: number;
  uniqueIPs: number;
  bounceRate: number;
}

interface AnalyticsSummary {
  totalVisitors: number;
  totalPageViews: number;
  avgPageViewsPerVisitor: number;
  topCountries: Array<{ country: string; count: number }>;
  topBrowsers: Array<{ browser: string; count: number }>;
  topDeviceTypes: Array<{ device: string; count: number }>;
}

const VisitorAnalytics = () => {
  const [selectedPeriod, setSelectedPeriod] = useState('30');
  
  // Fetch visitor analytics data
  const { data: visitorData, isLoading: isVisitorLoading, error: visitorError } = useQuery({
    queryKey: ['/api/admin/visitor-analytics', selectedPeriod],
    queryFn: async () => {
      try {
        const response = await fetch(`/api/admin/visitor-analytics?days=${selectedPeriod}`, {
          headers: { 'x-admin-key': 'replit123admin' }
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        const data = await response.json();
        console.log('Visitor data fetched:', data);
        return data;
      } catch (error) {
        console.error('Error fetching visitor analytics:', error);
        throw error;
      }
    }
  });

  // Fetch analytics summary
  const { data: summaryData, isLoading: isSummaryLoading, error: summaryError } = useQuery({
    queryKey: ['/api/admin/visitor-summary', selectedPeriod],
    queryFn: async () => {
      try {
        const response = await fetch(`/api/admin/visitor-summary?days=${selectedPeriod}`, {
          headers: { 'x-admin-key': 'replit123admin' }
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        const data = await response.json();
        console.log('Summary data fetched:', data);
        return data;
      } catch (error) {
        console.error('Error fetching visitor summary:', error);
        throw error;
      }
    }
  });

  const periodOptions = [
    { value: '7', label: 'Last 7 days' },
    { value: '14', label: 'Last 14 days' },
    { value: '30', label: 'Last 30 days' },
    { value: '60', label: 'Last 60 days' },
    { value: '90', label: 'Last 90 days' },
    { value: '180', label: 'Last 6 months' },
    { value: '365', label: 'Last year' }
  ];

  // Calculate growth metrics
  const growthMetrics = useMemo(() => {
    if (!visitorData || visitorData.length < 2) return { visitorGrowth: 0, pageViewGrowth: 0 };
    
    const recent = visitorData.slice(-7).reduce((sum: number, day: VisitorStats) => sum + day.uniqueVisitors, 0);
    const previous = visitorData.slice(-14, -7).reduce((sum: number, day: VisitorStats) => sum + day.uniqueVisitors, 0);
    
    const recentViews = visitorData.slice(-7).reduce((sum: number, day: VisitorStats) => sum + day.totalPageViews, 0);
    const previousViews = visitorData.slice(-14, -7).reduce((sum: number, day: VisitorStats) => sum + day.totalPageViews, 0);
    
    return {
      visitorGrowth: previous > 0 ? ((recent - previous) / previous) * 100 : 0,
      pageViewGrowth: previousViews > 0 ? ((recentViews - previousViews) / previousViews) * 100 : 0
    };
  }, [visitorData]);

  // Handle errors
  if (visitorError || summaryError) {
    return (
      <div className="min-h-screen bg-gray-900 p-6">
        <div className="max-w-7xl mx-auto">
          <Card className="p-8 text-center">
            <CardContent>
              <div className="text-red-500 mb-4">
                <Globe className="h-12 w-12 mx-auto mb-4" />
              </div>
              <h2 className="text-xl font-semibold text-white mb-2">Error Loading Analytics</h2>
              <p className="text-gray-400 mb-4">
                {visitorError?.message || summaryError?.message || 'Failed to load visitor analytics data'}
              </p>
              <Button onClick={() => window.location.reload()}>
                Refresh Page
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (isVisitorLoading || isSummaryLoading) {
    return (
      <div className="min-h-screen bg-gray-900 p-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex justify-between items-center">
            <h1 className="text-3xl font-bold text-white">Website Visitor Analytics</h1>
            <div className="h-10 w-32 bg-gray-700 dark:bg-gray-700 rounded animate-pulse"></div>
          </div>
          
          {/* Loading skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-32 bg-gray-800 rounded-lg shadow animate-pulse"></div>
            ))}
          </div>
          
          <div className="h-96 bg-gray-800 rounded-lg shadow animate-pulse"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">Website Visitor Analytics</h1>
            <p className="text-gray-400">Track unique visitors, page views, and user engagement metrics</p>
          </div>
          
          <div className="flex items-center gap-3">
            <Calendar className="h-5 w-5 text-gray-500" />
            <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {periodOptions.map(option => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Key Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Visitors</CardTitle>
              <Users className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summaryData?.totalVisitors?.toLocaleString() || '0'}</div>
              <div className={`text-xs flex items-center ${growthMetrics.visitorGrowth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                <TrendingUp className="h-3 w-3 mr-1" />
                {growthMetrics.visitorGrowth.toFixed(1)}% from last week
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Page Views</CardTitle>
              <Eye className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summaryData?.totalPageViews?.toLocaleString() || '0'}</div>
              <div className={`text-xs flex items-center ${growthMetrics.pageViewGrowth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                <TrendingUp className="h-3 w-3 mr-1" />
                {growthMetrics.pageViewGrowth.toFixed(1)}% from last week
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg. Pages per Visitor</CardTitle>
              <Globe className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summaryData?.avgPageViewsPerVisitor?.toFixed(1) || '0.0'}</div>
              <p className="text-xs text-gray-400">Engagement metric</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Time Period</CardTitle>
              <Clock className="h-4 w-4 text-orange-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{selectedPeriod} days</div>
              <p className="text-xs text-gray-400">Analysis period</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Daily Unique Visitors & Page Views</CardTitle>
            <p className="text-sm text-gray-400">
              Track website traffic patterns over time
            </p>
          </CardHeader>
          <CardContent>
            <div className="h-96">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={visitorData || []}>
                  <defs>
                    <linearGradient id="visitors" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.1}/>
                    </linearGradient>
                    <linearGradient id="pageviews" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.1}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fontSize: 12 }}
                    tickFormatter={(value) => format(new Date(value), 'MMM dd')}
                  />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip 
                    labelFormatter={(value) => format(new Date(value), 'MMMM dd, yyyy')}
                    formatter={(value: number, name: string) => [
                      value.toLocaleString(),
                      name === 'uniqueVisitors' ? 'Unique Visitors' : 'Page Views'
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="uniqueVisitors"
                    stroke="#3b82f6"
                    fillOpacity={1}
                    fill="url(#visitors)"
                  />
                  <Area
                    type="monotone"
                    dataKey="totalPageViews"
                    stroke="#10b981"
                    fillOpacity={1}
                    fill="url(#pageviews)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Additional Analytics */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Top Countries */}
          <Card>
            <CardHeader>
              <CardTitle>Top Countries</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {summaryData?.topCountries?.slice(0, 5).map((country: any, index: number) => (
                  <div key={country.country} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="text-sm font-medium">#{index + 1}</div>
                      <div className="text-sm">{country.country || 'Unknown'}</div>
                    </div>
                    <div className="text-sm font-medium">{country.count}</div>
                  </div>
                )) || <p className="text-sm text-gray-500">No data available</p>}
              </div>
            </CardContent>
          </Card>

          {/* Top Browsers */}
          <Card>
            <CardHeader>
              <CardTitle>Top Browsers</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {summaryData?.topBrowsers?.slice(0, 5).map((browser: any, index: number) => (
                  <div key={browser.browser} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="text-sm font-medium">#{index + 1}</div>
                      <div className="text-sm">{browser.browser || 'Unknown'}</div>
                    </div>
                    <div className="text-sm font-medium">{browser.count}</div>
                  </div>
                )) || <p className="text-sm text-gray-500">No data available</p>}
              </div>
            </CardContent>
          </Card>

          {/* Top Device Types */}
          <Card>
            <CardHeader>
              <CardTitle>Device Types</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {summaryData?.topDeviceTypes?.slice(0, 5).map((device: any, index: number) => (
                  <div key={device.device} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="text-sm font-medium">#{index + 1}</div>
                      <div className="text-sm capitalize">{device.device || 'Unknown'}</div>
                    </div>
                    <div className="text-sm font-medium">{device.count}</div>
                  </div>
                )) || <p className="text-sm text-gray-500">No data available</p>}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default VisitorAnalytics;