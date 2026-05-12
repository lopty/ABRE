import { useState, useEffect } from 'react';
import { Users, Mail, Phone, Building2, Key, Download, Calendar, Eye, ToggleLeft, ToggleRight } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface Developer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  businessLocation?: string;
  company?: string;
  apiKey: string;
  downloadCount: number;
  downloadsCount?: number;
  lastDownload?: string;
  lastApiCall?: string;
  lastLogin?: string;
  isActive: boolean;
  emailVerified: boolean;
  sdkUsage?: {
    javascript: number;
    python: number;
  };
  createdAt: string;
  updatedAt: string;
}

interface AdminAPIRequest {
  (method: string, url: string, data?: any): Promise<any>;
}

const adminApiRequest: AdminAPIRequest = async (method, url, data) => {
  const adminSession = localStorage.getItem('adminSession');
  const headers: any = {
    'Content-Type': 'application/json',
  };

  // Add admin authentication for admin routes
  if (url.startsWith('/api/admin/') && adminSession === 'true') {
    headers['x-admin-key'] = 'replit123admin';
  }

  const config: RequestInit = {
    method,
    headers,
    ...(data && { body: JSON.stringify(data) }),
  };

  const response = await fetch(url, config);
  
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || `HTTP ${response.status}`);
  }
  
  return response.json();
};

export default function AdminDevelopersPanel() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedDeveloper, setSelectedDeveloper] = useState<Developer | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterLocation, setFilterLocation] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterVerification, setFilterVerification] = useState('');
  const [filterDateRange, setFilterDateRange] = useState('');
  const [selectedDevelopers, setSelectedDevelopers] = useState<string[]>([]);

  const { data: developers = [], isLoading, error } = useQuery({
    queryKey: ['admin-developers'],
    queryFn: () => adminApiRequest('GET', '/api/admin/developers'),
    retry: false
  });

  // Advanced filtering for developers
  const filteredDevelopers = developers.filter((dev: Developer) => {
    const matchesSearch = (dev.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (dev.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (dev.company || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLocation = !filterLocation || (dev.businessLocation || '').toLowerCase().includes(filterLocation.toLowerCase());
    const matchesStatus = !filterStatus || 
                         (filterStatus === 'active' && dev.isActive) ||
                         (filterStatus === 'inactive' && !dev.isActive);
    const matchesVerification = !filterVerification ||
                               (filterVerification === 'verified' && dev.emailVerified) ||
                               (filterVerification === 'unverified' && !dev.emailVerified);
    
    let matchesDateRange = true;
    if (filterDateRange) {
      const devDate = new Date(dev.createdAt);
      const now = new Date();
      switch (filterDateRange) {
        case 'last7days':
          matchesDateRange = devDate > new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'last30days':
          matchesDateRange = devDate > new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        case 'last90days':
          matchesDateRange = devDate > new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
          break;
        case 'lastyear':
          matchesDateRange = devDate > new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
          break;
      }
    }
    
    return matchesSearch && matchesLocation && matchesStatus && matchesVerification && matchesDateRange;
  });

  // Developer selection handlers
  const handleDeveloperSelection = (devId: string) => {
    setSelectedDevelopers(prev => 
      prev.includes(devId) 
        ? prev.filter(id => id !== devId)
        : [...prev, devId]
    );
  };

  const selectAllDevelopers = () => {
    setSelectedDevelopers(filteredDevelopers.map((dev: Developer) => dev.id));
  };

  const clearSelection = () => {
    setSelectedDevelopers([]);
  };

  // Export functions
  const exportEmails = () => {
    const selectedDevs = selectedDevelopers.length > 0 
      ? developers.filter((dev: Developer) => selectedDevelopers.includes(dev.id))
      : filteredDevelopers;
    
    const emails = selectedDevs.map((dev: Developer) => dev.email).join(',');
    
    // Create downloadable text file with comma-separated emails
    const blob = new Blob([emails], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `developer-emails-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast({
      title: "Export Complete",
      description: `Exported ${selectedDevs.length} email addresses`,
    });
  };

  const exportDeveloperData = () => {
    const selectedDevs = selectedDevelopers.length > 0 
      ? developers.filter((dev: Developer) => selectedDevelopers.includes(dev.id))
      : filteredDevelopers;
    
    const data = selectedDevs.map((dev: Developer) => ({
      name: dev.name,
      email: dev.email,
      company: dev.company,
      location: dev.businessLocation,
      phone: dev.phone,
      downloads: dev.downloadsCount || dev.downloadCount,
      apiCalls: (dev.sdkUsage?.javascript || 0) + (dev.sdkUsage?.python || 0),
      lastLogin: dev.lastLogin,
      emailVerified: dev.emailVerified,
      isActive: dev.isActive,
      createdAt: dev.createdAt
    }));
    
    const csvContent = [
      'Name,Email,Company,Location,Phone,Downloads,API Calls,Last Login,Email Verified,Active,Created At',
      ...data.map(dev => 
        `"${dev.name}","${dev.email}","${dev.company || ''}","${dev.location || ''}","${dev.phone || ''}",${dev.downloads},${dev.apiCalls},"${dev.lastLogin || ''}",${dev.emailVerified},${dev.isActive},"${dev.createdAt}"`
      )
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `developer-data-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast({
      title: "Export Complete",
      description: `Exported data for ${selectedDevs.length} developers`,
    });
  };

  const handleSendEmail = (email?: string) => {
    if (email) {
      // Single email
      window.location.href = `mailto:${email}?subject=Developer Platform Communication&body=Hello,\n\nWe hope you're enjoying our API platform. Please let us know if you have any questions.\n\nBest regards,\nDeveloper Relations Team`;
    } else {
      // Bulk email
      const selectedDevs = selectedDevelopers.length > 0 
        ? developers.filter((dev: Developer) => selectedDevelopers.includes(dev.id))
        : filteredDevelopers;
      
      const emails = selectedDevs.map((dev: Developer) => dev.email).join(',');
      window.location.href = `mailto:${emails}?subject=Developer Platform Update&body=Hello Developers,\n\nWe have exciting updates to share with you about our API platform...\n\nBest regards,\nDeveloper Relations Team`;
    }
  };

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      return adminApiRequest('PATCH', `/api/admin/developers/${id}`, { isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-developers'] });
      toast({
        title: "Developer Status Updated",
        description: "Developer status has been successfully updated.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update developer status",
        variant: "destructive",
      });
    }
  });

  const handleToggleStatus = (developer: Developer) => {
    toggleStatusMutation.mutate({
      id: developer.id,
      isActive: !developer.isActive
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center h-64">
          <div className="text-red-500 mb-2">Failed to load developers</div>
          <Button onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-developers'] })}>
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Advanced Filtering */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Developer Management & Filtering</span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={exportEmails}
                disabled={filteredDevelopers.length === 0}
              >
                <Download className="w-4 h-4 mr-1" />
                Export Emails ({selectedDevelopers.length > 0 ? selectedDevelopers.length : filteredDevelopers.length})
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={exportDeveloperData}
                disabled={filteredDevelopers.length === 0}
              >
                <Download className="w-4 h-4 mr-1" />
                Export Data
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={() => handleSendEmail()}
                disabled={filteredDevelopers.length === 0}
              >
                <Mail className="w-4 h-4 mr-1" />
                Email ({selectedDevelopers.length > 0 ? selectedDevelopers.length : filteredDevelopers.length})
              </Button>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
            <div>
              <label className="text-sm font-medium text-gray-300 mb-1 block">Search</label>
              <input
                type="text"
                placeholder="Search name, email, company..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 py-2 border border-zinc-600 dark:border-zinc-600 rounded-md bg-zinc-800 dark:bg-zinc-800 text-zinc-100 dark:text-white text-sm placeholder:text-zinc-400"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-300 mb-1 block">Location</label>
              <input
                type="text"
                placeholder="Filter by location..."
                value={filterLocation}
                onChange={(e) => setFilterLocation(e.target.value)}
                className="w-full px-3 py-2 border border-zinc-600 dark:border-zinc-600 rounded-md bg-zinc-800 dark:bg-zinc-800 text-zinc-100 dark:text-white text-sm placeholder:text-zinc-400"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-300 mb-1 block">Status</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full px-3 py-2 border border-zinc-600 dark:border-zinc-600 rounded-md bg-zinc-800 dark:bg-zinc-800 text-zinc-100 dark:text-white text-sm placeholder:text-zinc-400"
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-300 mb-1 block">Email Verification</label>
              <select
                value={filterVerification}
                onChange={(e) => setFilterVerification(e.target.value)}
                className="w-full px-3 py-2 border border-zinc-600 dark:border-zinc-600 rounded-md bg-zinc-800 dark:bg-zinc-800 text-zinc-100 dark:text-white text-sm placeholder:text-zinc-400"
              >
                <option value="">All Verification</option>
                <option value="verified">Verified</option>
                <option value="unverified">Unverified</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-300 mb-1 block">Date Range</label>
              <select
                value={filterDateRange}
                onChange={(e) => setFilterDateRange(e.target.value)}
                className="w-full px-3 py-2 border border-zinc-600 dark:border-zinc-600 rounded-md bg-zinc-800 dark:bg-zinc-800 text-zinc-100 dark:text-white text-sm placeholder:text-zinc-400"
              >
                <option value="">All Time</option>
                <option value="last7days">Last 7 Days</option>
                <option value="last30days">Last 30 Days</option>
                <option value="last90days">Last 90 Days</option>
                <option value="lastyear">Last Year</option>
              </select>
            </div>
          </div>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={selectAllDevelopers}
                disabled={filteredDevelopers.length === 0}
              >
                Select All ({filteredDevelopers.length})
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={clearSelection}
                disabled={selectedDevelopers.length === 0}
              >
                Clear Selection
              </Button>
              {selectedDevelopers.length > 0 && (
                <Badge variant="secondary">
                  {selectedDevelopers.length} selected
                </Badge>
              )}
            </div>
            <div className="text-sm text-gray-400">
              Showing {filteredDevelopers.length} of {developers.length} developers
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400">Total Developers</p>
                <p className="text-2xl font-bold">{filteredDevelopers.length}</p>
              </div>
              <Users className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400">Active Developers</p>
                <p className="text-2xl font-bold text-green-600">
                  {filteredDevelopers.filter((d: Developer) => d.isActive).length}
                </p>
              </div>
              <ToggleRight className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400">Total Downloads</p>
                <p className="text-2xl font-bold text-purple-600">
                  {filteredDevelopers.reduce((sum: number, d: Developer) => sum + (d.downloadsCount || d.downloadCount || 0), 0)}
                </p>
              </div>
              <Download className="w-8 h-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400">Email Verified</p>
                <p className="text-2xl font-bold text-green-600">
                  {filteredDevelopers.filter((d: Developer) => d.emailVerified).length}
                </p>
                <p className="text-xs text-gray-500">
                  of {filteredDevelopers.length} developers
                </p>
              </div>
              <Mail className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400">API Calls</p>
                <p className="text-2xl font-bold text-purple-600">
                  {filteredDevelopers.reduce((sum: number, d: Developer) => {
                    if (d.sdkUsage) {
                      return sum + (d.sdkUsage.javascript || 0) + (d.sdkUsage.python || 0);
                    }
                    return sum;
                  }, 0)}
                </p>
                <p className="text-xs text-gray-500">
                  SDK integrations
                </p>
              </div>
              <Key className="w-8 h-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Developers List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Users className="w-5 h-5 mr-2" />
            Registered Developers
          </CardTitle>
          <CardDescription>
            Manage all developers registered on your platform
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredDevelopers.length === 0 ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
              {developers.length === 0 ? 'No developers registered yet' : 'No developers match your filters'}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredDevelopers.map((developer: Developer) => (
                <div
                  key={developer.id}
                  className="flex items-center justify-between p-4 border border-gray-700 rounded-lg hover:bg-gray-800 transition-colors"
                >
                  <div className="flex items-center space-x-4">
                    <input
                      type="checkbox"
                      checked={selectedDevelopers.includes(developer.id)}
                      onChange={() => handleDeveloperSelection(developer.id)}
                      className="w-4 h-4 text-blue-600 bg-gray-800 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                    />
                    <div className="w-10 h-10 bg-blue-900 rounded-full flex items-center justify-center">
                      <Users className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <h3 className="font-semibold">{developer.name}</h3>
                        <Badge variant={developer.isActive ? "default" : "secondary"}>
                          {developer.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                      <div className="text-sm text-gray-400 space-y-1">
                        <div className="flex items-center">
                          <Mail className="w-4 h-4 mr-1" />
                          {developer.email}
                        </div>
                        {developer.company && (
                          <div className="flex items-center">
                            <Building2 className="w-4 h-4 mr-1" />
                            {developer.company}
                          </div>
                        )}
                        {developer.businessLocation && (
                          <div className="flex items-center">
                            <Building2 className="w-4 h-4 mr-1" />
                            {developer.businessLocation}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-4">
                    <div className="text-right text-sm">
                      <div className="flex items-center text-gray-400">
                        <Download className="w-4 h-4 mr-1" />
                        {developer.downloadsCount || developer.downloadCount || 0} downloads
                      </div>
                      <div className="text-xs text-gray-500">
                        {developer.lastDownload ? (
                          `Last: ${formatDate(developer.lastDownload)}`
                        ) : (
                          'No downloads yet'
                        )}
                      </div>
                      <div className="text-xs text-gray-500">
                        Registered: {formatDate(developer.createdAt)}
                      </div>
                    </div>

                    <div className="flex space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleSendEmail(developer.email)}
                        title="Send email to this developer"
                      >
                        <Mail className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedDeveloper(developer)}
                        title="View developer details"
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button
                        variant={developer.isActive ? "destructive" : "default"}
                        size="sm"
                        onClick={() => handleToggleStatus(developer)}
                        disabled={toggleStatusMutation.isPending}
                        title={developer.isActive ? "Deactivate developer" : "Activate developer"}
                      >
                        {developer.isActive ? (
                          <ToggleLeft className="w-4 h-4" />
                        ) : (
                          <ToggleRight className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Developer Details Modal */}
      {selectedDeveloper && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
          <Card className="w-full max-w-2xl h-fit">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Developer Details</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedDeveloper(null)}
                >
                  ×
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium">Name</Label>
                  <p className="text-sm text-gray-400">{selectedDeveloper.name}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Email</Label>
                  <p className="text-sm text-gray-400">{selectedDeveloper.email}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Phone</Label>
                  <p className="text-sm text-gray-400">{selectedDeveloper.phone || 'Not provided'}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Company</Label>
                  <p className="text-sm text-gray-400">{selectedDeveloper.company || 'Not provided'}</p>
                </div>
                <div className="md:col-span-2">
                  <Label className="text-sm font-medium">Business Location</Label>
                  <p className="text-sm text-gray-400">{selectedDeveloper.businessLocation || 'Not provided'}</p>
                </div>
              </div>

              <div className="border-t pt-4">
                <Label className="text-sm font-medium">API Key</Label>
                <div className="bg-gray-800 rounded-md p-3 font-mono text-sm break-all mt-1">
                  {selectedDeveloper.apiKey}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t pt-4">
                <div>
                  <Label className="text-sm font-medium">Downloads</Label>
                  <p className="text-2xl font-bold text-blue-600">{selectedDeveloper.downloadsCount || selectedDeveloper.downloadCount || 0}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Status</Label>
                  <div className="space-y-1">
                    <Badge variant={selectedDeveloper.isActive ? "default" : "secondary"} className="block text-center">
                      {selectedDeveloper.isActive ? "Active" : "Inactive"}
                    </Badge>
                    <Badge variant={selectedDeveloper.emailVerified ? "default" : "destructive"} className="block text-center text-xs">
                      {selectedDeveloper.emailVerified ? "Email Verified" : "Email Unverified"}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* API Activity Section */}
              <div className="border-t pt-4">
                <Label className="text-sm font-medium mb-2 block">API Activity</Label>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-800 p-3 rounded-lg">
                    <p className="text-xs text-gray-500">Last API Call</p>
                    <p className="text-sm font-medium">
                      {selectedDeveloper.lastApiCall ? formatDate(selectedDeveloper.lastApiCall) : 'Never'}
                    </p>
                  </div>
                  <div className="bg-gray-800 p-3 rounded-lg">
                    <p className="text-xs text-gray-500">Last Login</p>
                    <p className="text-sm font-medium">
                      {selectedDeveloper.lastLogin ? formatDate(selectedDeveloper.lastLogin) : 'Never'}
                    </p>
                  </div>
                </div>
              </div>

              {/* SDK Usage Section */}
              {selectedDeveloper.sdkUsage && (
                <div className="border-t pt-4">
                  <Label className="text-sm font-medium mb-2 block">SDK Usage Statistics</Label>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-blue-900/20 p-3 rounded-lg">
                      <p className="text-xs text-blue-600">JavaScript SDK</p>
                      <p className="text-lg font-bold text-blue-700">{selectedDeveloper.sdkUsage.javascript || 0}</p>
                      <p className="text-xs text-blue-500">API calls</p>
                    </div>
                    <div className="bg-green-900/20 p-3 rounded-lg">
                      <p className="text-xs text-green-600">Python SDK</p>
                      <p className="text-lg font-bold text-green-700">{selectedDeveloper.sdkUsage.python || 0}</p>
                      <p className="text-xs text-green-500">API calls</p>
                    </div>
                  </div>
                  <div className="mt-2 text-xs text-gray-500">
                    Total SDK API Calls: {(selectedDeveloper.sdkUsage.javascript || 0) + (selectedDeveloper.sdkUsage.python || 0)}
                  </div>
                </div>
              )}

              <div className="border-t pt-4 text-xs text-gray-500 space-y-1">
                <div>Developer ID: {selectedDeveloper.id}</div>
                <div>Registered: {formatDate(selectedDeveloper.createdAt)}</div>
                <div>Last Updated: {formatDate(selectedDeveloper.updatedAt)}</div>
                {selectedDeveloper.lastDownload && (
                  <div>Last Download: {formatDate(selectedDeveloper.lastDownload)}</div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function Label({ className, children, ...props }: any) {
  return (
    <label className={`text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 ${className || ''}`} {...props}>
      {children}
    </label>
  );
}