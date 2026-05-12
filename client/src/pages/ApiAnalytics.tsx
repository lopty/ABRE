import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Activity, 
  Users, 
  Globe, 
  Monitor, 
  Smartphone, 
  Tablet,
  Bot,
  TrendingUp,
  Calendar,
  Clock,
  ExternalLink,
  Download
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';

export default function ApiAnalytics() {
  const [timeRange, setTimeRange] = useState(30);
  const [activeTab, setActiveTab] = useState('timeline');

  const { data: apiStats, isLoading: statsLoading } = useQuery({
    queryKey: [`/api/admin/api-usage/stats`, timeRange],
    queryFn: async () => {
      const response = await fetch(`/api/admin/api-usage/stats?days=${timeRange}`);
      return response.json();
    },
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const { data: endpointStats, isLoading: endpointsLoading } = useQuery({
    queryKey: [`/api/admin/api-usage/endpoints`, timeRange],
    queryFn: async () => {
      const response = await fetch(`/api/admin/api-usage/endpoints?days=${timeRange}`);
      return response.json();
    },
    refetchInterval: 30000,
  });

  const { data: timeline, isLoading: timelineLoading } = useQuery({
    queryKey: [`/api/admin/api-usage/timeline`, timeRange],
    queryFn: async () => {
      const response = await fetch(`/api/admin/api-usage/timeline?days=${timeRange}`);
      return response.json();
    },
    refetchInterval: 30000,
  });

  const deviceColors = ['#8884d8', '#82ca9d', '#ffc658', '#ff7300'];
  const browserColors = ['#8884d8', '#82ca9d', '#ffc658', '#ff7300', '#0088fe'];

  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  };

  if (statsLoading || endpointsLoading || timelineLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">API Analytics</h1>
          <p className="text-gray-400">Monitor who's using your open API</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.location.href = '/19041999/platform'}
            className="mr-2"
          >
            <Users className="h-4 w-4 mr-1" />
            Developer Management
          </Button>
          <Button
            variant={timeRange === 7 ? "default" : "outline"}
            size="sm"
            onClick={() => setTimeRange(7)}
          >
            7 Days
          </Button>
          <Button
            variant={timeRange === 30 ? "default" : "outline"}
            size="sm"
            onClick={() => setTimeRange(30)}
          >
            30 Days
          </Button>
          <Button
            variant={timeRange === 90 ? "default" : "outline"}
            size="sm"
            onClick={() => setTimeRange(90)}
          >
            90 Days
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total API Calls</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(apiStats?.totalRequests || 0)}</div>
            <p className="text-xs text-muted-foreground">
              {apiStats?.totalRequests > 0 ? `in last ${timeRange} days` : 'No external usage yet'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Unique Developers</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(apiStats?.uniqueVisitors || 0)}</div>
            <p className="text-xs text-muted-foreground">
              {apiStats?.uniqueVisitors > 0 ? 'distinct IP addresses' : 'Awaiting first external user'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Endpoints</CardTitle>
            <Globe className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{endpointStats?.length || 0}</div>
            <p className="text-xs text-muted-foreground">endpoints in use</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Growth Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {apiStats?.totalRequests > 0 ? 'Ready' : 'Waiting'}
            </div>
            <p className="text-xs text-muted-foreground">
              {apiStats?.totalRequests > 0 ? 'for developer adoption' : 'for first API user'}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="timeline">Usage Timeline</TabsTrigger>
          <TabsTrigger value="endpoints">Popular Endpoints</TabsTrigger>
          <TabsTrigger value="users">User Analytics</TabsTrigger>
          <TabsTrigger value="leads">Lead Generation</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>API Usage Over Time</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={timeline || []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="requests" stroke="#8884d8" name="API Calls" />
                  <Line type="monotone" dataKey="uniqueVisitors" stroke="#82ca9d" name="Unique Users" />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="endpoints" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Most Popular Endpoints</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {endpointStats && Array.isArray(endpointStats) && endpointStats.slice(0, 10).map((endpoint, index) => (
                  <div key={index} className="flex items-center justify-between p-3 border rounded">
                    <div className="flex items-center gap-3">
                      <Badge variant="secondary" className="text-xs">
                        {endpoint.method}
                      </Badge>
                      <span className="font-mono text-sm">{endpoint.endpoint}</span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-gray-600">
                      <div className="flex items-center gap-1">
                        <Activity className="h-3 w-3" />
                        {formatNumber(endpoint.requests)} calls
                      </div>
                      <div className="flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        {endpoint.uniqueUsers} users
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {Math.round(endpoint.avgResponseTime || 0)}ms
                      </div>
                    </div>
                  </div>
                )) || (
                  <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                    {!endpointStats ? 'Loading endpoint statistics...' : 'No endpoint data available'}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Device Types</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  <Monitor className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Device analytics will appear here</p>
                  <p className="text-xs mt-1">When developers start using your API</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Geographic Distribution</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  <Globe className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Geographic data will appear here</p>
                  <p className="text-xs mt-1">When developers start using your API</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="leads" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Lead Generation Strategy</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="text-center py-4">
                  <h3 className="text-lg font-semibold mb-2">Ready to Attract API Users?</h3>
                  <p className="text-gray-400 mb-4">
                    Your API tracking system is ready. Here's how to get real developers using your API:
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">1. Share Your API</h4>
                    <ul className="text-sm space-y-1 text-gray-400">
                      <li>• Post on GitHub, Reddit, Discord</li>
                      <li>• Share in developer communities</li>
                      <li>• Add to API directories</li>
                      <li>• Create blog posts about your API</li>
                    </ul>
                  </div>
                  
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">2. Improve Documentation</h4>
                    <ul className="text-sm space-y-1 text-gray-400">
                      <li>• Add more code examples</li>
                      <li>• Create tutorial videos</li>
                      <li>• Provide use case examples</li>
                      <li>• Add interactive API explorer</li>
                    </ul>
                  </div>
                  
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">3. Add Value</h4>
                    <ul className="text-sm space-y-1 text-gray-400">
                      <li>• Solve real developer problems</li>
                      <li>• Provide unique data/functionality</li>
                      <li>• Ensure fast response times</li>
                      <li>• Keep the API simple to use</li>
                    </ul>
                  </div>
                  
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">4. Track & Convert</h4>
                    <ul className="text-sm space-y-1 text-gray-400">
                      <li>• Monitor usage patterns here</li>
                      <li>• Identify heavy users</li>
                      <li>• Contact high-value prospects</li>
                      <li>• Offer Team-IT subscriptions</li>
                    </ul>
                  </div>
                </div>
                
                <div className="text-center pt-4">
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Once developers start using your API, this dashboard will show real usage analytics and identify potential customers.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Real-time Activity Feed */}
      <Card>
        <CardHeader>
          <CardTitle>Recent API Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {apiStats?.totalRequests > 0 ? (
              // TODO: Replace with actual recent activity when available
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Recent API calls will appear here</p>
                <p className="text-xs mt-1">Currently showing development test data only</p>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Waiting for first API call</p>
                <p className="text-xs mt-1">Activity will appear here when developers start using your API</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}