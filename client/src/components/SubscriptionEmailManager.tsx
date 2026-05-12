import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'react-hot-toast';
import { Send, Clock, AlertTriangle, RefreshCw } from 'lucide-react';

export default function SubscriptionEmailManager() {
  const [loading, setLoading] = useState<{[key: string]: boolean}>({});

  const triggerEmail = async (emailType: string, endpoint: string, description: string) => {
    setLoading(prev => ({ ...prev, [emailType]: true }));
    
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': 'replit123admin'
        }
      });

      if (response.ok) {
        const result = await response.json();
        toast.success(`${description} emails sent successfully!`);
      } else {
        throw new Error('Failed to trigger emails');
      }
    } catch (error) {
      console.error(`Error triggering ${emailType}:`, error);
      toast.error(`Failed to send ${description} emails`);
    } finally {
      setLoading(prev => ({ ...prev, [emailType]: false }));
    }
  };

  const emailCategories = [
    {
      id: 'upgrade-reminders',
      title: 'Daily Upgrade Reminders',
      description: 'Send upgrade prompts to all free plan users',
      endpoint: '/api/admin/emails/trigger-upgrade-reminders',
      icon: Send,
      color: 'blue'
    },
    {
      id: 'expiration-warnings',
      title: 'Expiration Warnings',
      description: 'Notify users with subscriptions expiring within 7 days',
      endpoint: '/api/admin/emails/trigger-expiration-warnings',
      icon: AlertTriangle,
      color: 'yellow'
    },
    {
      id: 'renewal-reminders',
      title: 'Renewal Reminders',
      description: 'Send renewal prompts to expired subscriptions',
      endpoint: '/api/admin/emails/trigger-renewal-reminders',
      icon: RefreshCw,
      color: 'green'
    }
  ];

  return (
    <div className="space-y-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-white mb-2">
          Subscription Email Automation
        </h2>
        <p className="text-gray-300">
          Manually trigger subscription-related email campaigns using your existing Mailgun integration
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {emailCategories.map((category) => {
          const IconComponent = category.icon;
          const isLoading = loading[category.id];
          
          return (
            <Card key={category.id} className="relative overflow-hidden">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className={`p-2 rounded-lg ${
                    category.color === 'blue' ? 'bg-blue-900' :
                    category.color === 'yellow' ? 'bg-yellow-900' :
                    'bg-green-900'
                  }`}>
                    <IconComponent className={`h-5 w-5 ${
                      category.color === 'blue' ? 'text-blue-600 dark:text-blue-400' :
                      category.color === 'yellow' ? 'text-yellow-600 dark:text-yellow-400' :
                      'text-green-600 dark:text-green-400'
                    }`} />
                  </div>
                  {isLoading && (
                    <div className="animate-spin h-4 w-4 border-2 border-gray-300 border-t-blue-600 rounded-full" />
                  )}
                </div>
                <CardTitle className="text-lg">{category.title}</CardTitle>
                <CardDescription className="text-sm">
                  {category.description}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  onClick={() => triggerEmail(category.id, category.endpoint, category.title)}
                  disabled={isLoading}
                  className={`w-full ${
                    category.color === 'blue' ? 'bg-blue-600 hover:bg-blue-700' :
                    category.color === 'yellow' ? 'bg-yellow-600 hover:bg-yellow-700' :
                    'bg-green-600 hover:bg-green-700'
                  } text-white`}
                >
                  {isLoading ? (
                    <>
                      <Clock className="h-4 w-4 mr-2 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <IconComponent className="h-4 w-4 mr-2" />
                      Send Now
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Automated Schedule
          </CardTitle>
          <CardDescription>
            Email automation runs automatically on the following schedule
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex justify-between items-center py-2 border-b">
              <span className="font-medium">Daily Upgrade Reminders</span>
              <span className="text-sm text-gray-500">Every day at 9:00 AM</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b">
              <span className="font-medium">Expiration Warnings</span>
              <span className="text-sm text-gray-500">Every Monday at 10:00 AM</span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className="font-medium">Renewal Reminders</span>
              <span className="text-sm text-gray-500">1st of each month at 11:00 AM</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}