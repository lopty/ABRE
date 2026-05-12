import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useMutation, useQuery } from '@tanstack/react-query';
import { 
  Mail, 
  Send, 
  Users, 
  PlayCircle, 
  Eye, 
  Calendar,
  Target,
  Zap,
  Heart,
  Megaphone,
  MessageCircle
} from 'lucide-react';

interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

interface EmailPreview {
  type: string;
  template: EmailTemplate;
  preview: {
    from: string;
    to: string;
    subject: string;
    html: string;
    text: string;
  };
}

export default function EmailCampaignManager() {
  const { toast } = useToast();
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [customEmailData, setCustomEmailData] = useState({
    recipients: '',
    subject: '',
    message: ''
  });
  const [featureData, setFeatureData] = useState({
    featureName: '',
    featureDescription: ''
  });

  // Get email template preview
  const { data: templatePreview, isLoading: previewLoading } = useQuery({
    queryKey: ['email-template-preview', selectedTemplate],
    queryFn: async () => {
      if (!selectedTemplate) return null;
      const adminSession = localStorage.getItem('adminSession');
      const headers: any = {
        'Content-Type': 'application/json',
      };
      if (adminSession === 'true') {
        headers['x-admin-key'] = 'replit123admin';
      }
      
      const response = await fetch(`/api/admin/email-templates?type=${selectedTemplate}&developerName=John Doe`, {
        headers
      });
      return response.json();
    },
    enabled: !!selectedTemplate,
    retry: false
  });

  // Run automated campaigns
  const runAutomatedCampaignsMutation = useMutation({
    mutationFn: async () => {
      const adminSession = localStorage.getItem('adminSession');
      const headers: any = {
        'Content-Type': 'application/json',
      };
      if (adminSession === 'true') {
        headers['x-admin-key'] = 'replit123admin';
      }
      
      const response = await fetch('/api/admin/email-campaigns/run', {
        method: 'POST',
        headers
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Campaign Success",
        description: data.message,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Campaign Failed",
        description: error.message || "Failed to run automated campaigns",
        variant: "destructive",
      });
    }
  });

  // Send feature announcement
  const featureAnnouncementMutation = useMutation({
    mutationFn: async (data: { featureName: string; featureDescription: string }) => {
      const adminSession = localStorage.getItem('adminSession');
      const headers: any = {
        'Content-Type': 'application/json',
      };
      if (adminSession === 'true') {
        headers['x-admin-key'] = 'replit123admin';
      }
      
      const response = await fetch('/api/admin/email-campaigns/feature-announcement', {
        method: 'POST',
        headers,
        body: JSON.stringify(data)
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Announcement Sent",
        description: data.message,
      });
      setFeatureData({ featureName: '', featureDescription: '' });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Send",
        description: error.message || "Failed to send feature announcement",
        variant: "destructive",
      });
    }
  });

  // Send custom email
  const customEmailMutation = useMutation({
    mutationFn: async (data: { recipients: string[]; subject: string; message: string }) => {
      const adminSession = localStorage.getItem('adminSession');
      const headers: any = {
        'Content-Type': 'application/json',
      };
      if (adminSession === 'true') {
        headers['x-admin-key'] = 'replit123admin';
      }
      
      const response = await fetch('/api/admin/email-campaigns/custom', {
        method: 'POST',
        headers,
        body: JSON.stringify(data)
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Custom Email Sent",
        description: `Sent to ${data.successCount} developers`,
      });
      setCustomEmailData({ recipients: '', subject: '', message: '' });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Send",
        description: error.message || "Failed to send custom email",
        variant: "destructive",
      });
    }
  });

  const handleRunAutomatedCampaigns = () => {
    runAutomatedCampaignsMutation.mutate();
  };

  const handleSendFeatureAnnouncement = () => {
    if (!featureData.featureName || !featureData.featureDescription) {
      toast({
        title: "Missing Information",
        description: "Please provide both feature name and description",
        variant: "destructive",
      });
      return;
    }
    featureAnnouncementMutation.mutate(featureData);
  };

  const handleSendCustomEmail = () => {
    if (!customEmailData.recipients || !customEmailData.subject || !customEmailData.message) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    const emails = customEmailData.recipients.split(',').map(email => email.trim()).filter(email => email);
    
    if (emails.length === 0) {
      toast({
        title: "No Recipients",
        description: "Please provide at least one email address",
        variant: "destructive",
      });
      return;
    }

    customEmailMutation.mutate({
      recipients: emails,
      subject: customEmailData.subject,
      message: customEmailData.message
    });
  };

  const emailTypes = [
    { id: 'welcome', name: 'Welcome Email', icon: Heart, color: 'text-green-600', description: 'Sent to new developers' },
    { id: 'verification', name: 'Email Verification', icon: Target, color: 'text-red-600', description: 'Reminder for unverified emails' },
    { id: 'reengagement', name: 'Re-engagement', icon: Zap, color: 'text-purple-600', description: 'For inactive developers' },
    { id: 'appreciation', name: 'Appreciation', icon: Heart, color: 'text-pink-600', description: 'Thank high-activity developers' },
    { id: 'feature', name: 'Feature Announcement', icon: Megaphone, color: 'text-blue-600', description: 'New feature notifications' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Email Campaign Manager</h1>
          <p className="text-gray-400">Automated email campaigns and developer communications</p>
        </div>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PlayCircle className="w-5 h-5 text-blue-600" />
            Quick Campaign Actions
          </CardTitle>
          <CardDescription>
            Run automated email campaigns based on developer activity and behavior
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <Button
              onClick={handleRunAutomatedCampaigns}
              disabled={runAutomatedCampaignsMutation.isPending}
              className="flex items-center gap-2"
            >
              <PlayCircle className="w-4 h-4" />
              {runAutomatedCampaignsMutation.isPending ? 'Running...' : 'Run Automated Campaigns'}
            </Button>
            <Badge variant="outline" className="px-3 py-1">
              Sends welcome, verification, re-engagement, and appreciation emails
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Email Templates Preview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-purple-600" />
            Email Templates Preview
          </CardTitle>
          <CardDescription>
            Preview different email templates that are sent to developers
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            {emailTypes.map((type) => {
              const Icon = type.icon;
              return (
                <Button
                  key={type.id}
                  variant={selectedTemplate === type.id ? "default" : "outline"}
                  className="h-auto p-4 flex flex-col items-start gap-2"
                  onClick={() => setSelectedTemplate(type.id)}
                >
                  <div className="flex items-center gap-2 w-full">
                    <Icon className={`w-5 h-5 ${type.color}`} />
                    <span className="font-medium">{type.name}</span>
                  </div>
                  <span className="text-sm text-gray-400 text-left">
                    {type.description}
                  </span>
                </Button>
              );
            })}
          </div>

          {selectedTemplate && (
            <div className="border border-gray-700 rounded-lg p-4">
              <h3 className="font-semibold mb-2">Preview: {emailTypes.find(t => t.id === selectedTemplate)?.name}</h3>
              {previewLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : templatePreview ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="font-medium">From:</span> {templatePreview.preview.from}
                    </div>
                    <div>
                      <span className="font-medium">To:</span> {templatePreview.preview.to}
                    </div>
                  </div>
                  <div>
                    <span className="font-medium">Subject:</span> {templatePreview.preview.subject}
                  </div>
                  <div className="bg-gray-800 p-4 rounded-lg max-h-96 overflow-y-auto">
                    <div dangerouslySetInnerHTML={{ __html: templatePreview.preview.html }} />
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Feature Announcement */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-blue-600" />
            Feature Announcement
          </CardTitle>
          <CardDescription>
            Send feature announcements to all active verified developers
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Feature Name</label>
              <input
                type="text"
                placeholder="e.g., New Analytics API"
                value={featureData.featureName}
                onChange={(e) => setFeatureData(prev => ({ ...prev, featureName: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-600 rounded-md bg-gray-700 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Feature Description</label>
              <textarea
                placeholder="Describe the new feature and its benefits..."
                value={featureData.featureDescription}
                onChange={(e) => setFeatureData(prev => ({ ...prev, featureDescription: e.target.value }))}
                rows={3}
                className="w-full px-3 py-2 border border-gray-600 rounded-md bg-gray-700 text-white"
              />
            </div>
            <Button
              onClick={handleSendFeatureAnnouncement}
              disabled={featureAnnouncementMutation.isPending}
              className="flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              {featureAnnouncementMutation.isPending ? 'Sending...' : 'Send Feature Announcement'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Custom Email Campaign */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-green-600" />
            Custom Email Campaign
          </CardTitle>
          <CardDescription>
            Send custom emails to specific developers
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Recipients (comma-separated emails)</label>
              <textarea
                placeholder="john@example.com, jane@example.com, developer@company.com"
                value={customEmailData.recipients}
                onChange={(e) => setCustomEmailData(prev => ({ ...prev, recipients: e.target.value }))}
                rows={2}
                className="w-full px-3 py-2 border border-gray-600 rounded-md bg-gray-700 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Subject</label>
              <input
                type="text"
                placeholder="Email subject line"
                value={customEmailData.subject}
                onChange={(e) => setCustomEmailData(prev => ({ ...prev, subject: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-600 rounded-md bg-gray-700 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Message</label>
              <textarea
                placeholder="Your email message content..."
                value={customEmailData.message}
                onChange={(e) => setCustomEmailData(prev => ({ ...prev, message: e.target.value }))}
                rows={6}
                className="w-full px-3 py-2 border border-gray-600 rounded-md bg-gray-700 text-white"
              />
            </div>
            <Button
              onClick={handleSendCustomEmail}
              disabled={customEmailMutation.isPending}
              className="flex items-center gap-2"
            >
              <Mail className="w-4 h-4" />
              {customEmailMutation.isPending ? 'Sending...' : 'Send Custom Email'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Campaign Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-orange-600" />
            Automated Campaign Rules
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold mb-2 text-green-600">Welcome Emails</h4>
              <p className="text-sm text-gray-400">
                Sent to developers who registered in the last 24 hours and have verified their email
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-2 text-red-600">Verification Reminders</h4>
              <p className="text-sm text-gray-400">
                Sent to developers who registered 3+ days ago but haven't verified their email
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-2 text-purple-600">Re-engagement</h4>
              <p className="text-sm text-gray-400">
                Sent to developers who haven't made API calls in 30-35 days
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-2 text-pink-600">Appreciation</h4>
              <p className="text-sm text-gray-400">
                Sent to highly active developers (100+ API calls, 10+ downloads)
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}