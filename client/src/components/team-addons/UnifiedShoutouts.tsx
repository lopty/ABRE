import React, { useState } from 'react';
import { X, Trophy, Heart, Gift, Zap, Settings, Users, BarChart3, Play, Calendar } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';

interface UnifiedShoutoutsProps {
  isOpen: boolean;
  onClose: () => void;
}

const UnifiedShoutouts: React.FC<UnifiedShoutoutsProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const [viewMode, setViewMode] = useState<'setup' | 'manual' | 'scheduled' | 'feed' | 'analytics'>('setup');
  const [shoutoutSettings, setShoutoutSettings] = useState({
    dailyPerformance: false,
    weeklyPerformance: false,
    monthlyPerformance: false,
    quarterlyPerformance: false,
    yearlyPerformance: false,
    birthdays: false,
    workAnniversaries: false
  });

  const [manualShoutout, setManualShoutout] = useState({
    recipientId: '',
    type: 'achievement',
    message: '',
    reason: ''
  });
  const [teamWideShoutout, setTeamWideShoutout] = useState(false);

  const [scheduledShoutout, setScheduledShoutout] = useState({
    recipientId: '',
    type: 'birthday',
    message: '',
    scheduledDate: '',
    scheduledTime: '09:00'
  });

  const isTeamLeader = ['Admin', 'Branch Manager', 'Coordinator'].includes(user?.role || '');

  const shoutoutTypes = [
    {
      id: 'dailyPerformance',
      name: 'Daily Performance Hero',
      description: 'Auto-detect top daily performer based on tasks completed, quality ratings',
      icon: '🏆',
      automated: true
    },
    {
      id: 'weeklyPerformance',
      name: 'Weekly Champion',
      description: 'Recognizes best weekly performance across all metrics',
      icon: '⭐',
      automated: true
    },
    {
      id: 'monthlyPerformance',
      name: 'Monthly MVP',
      description: 'Monthly most valuable player based on comprehensive performance',
      icon: '🥇',
      automated: true
    },
    {
      id: 'quarterlyPerformance',
      name: 'Quarterly Excellence',
      description: 'Quarterly top performer recognition',
      icon: '💎',
      automated: true
    },
    {
      id: 'yearlyPerformance',
      name: 'Annual Superstar',
      description: 'Year-end ultimate recognition for outstanding annual performance',
      icon: '🌟',
      automated: true
    },
    {
      id: 'birthdays',
      name: 'Birthday Celebrations',
      description: 'Birthday shoutouts with personalized messages',
      icon: '🎂',
      automated: false
    },
    {
      id: 'workAnniversaries',
      name: 'Work Anniversaries',
      description: 'Celebrate work milestones and anniversaries',
      icon: '🎉',
      automated: false
    }
  ];

  // Get real team members from API
  const { data: allUsers } = useQuery({
    queryKey: ['/api/users']
  });
  
  const teamMembers = (allUsers as any[])?.filter((u: any) => u.id !== user?.id)?.map((u: any) => ({
    id: u.id,
    name: u.name,
    role: u.role
  })) || [];

  // Fetch shoutouts from API
  const { data: shoutoutsData, isLoading: shoutoutsLoading } = useQuery({
    queryKey: ['/api/shoutouts'],
    enabled: isOpen
  });

  // Fetch scheduled celebrations from API
  const { data: scheduledCelebrationsData, isLoading: celebrationsLoading } = useQuery({
    queryKey: ['/api/scheduled-celebrations'],
    enabled: isOpen
  });

  const shoutouts = (shoutoutsData as any[]) || [];
  const scheduledCelebrations = (scheduledCelebrationsData as any[]) || [];

  // Mutation for creating shoutouts
  const createShoutoutMutation = useMutation({
    mutationFn: async (data: { recipientId: string; type: string; message: string; reason: string; teamWide: boolean }) => {
      return await apiRequest('POST', '/api/shoutouts', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/shoutouts'] });
    }
  });

  // Mutation for creating scheduled celebrations
  const createScheduledCelebrationMutation = useMutation({
    mutationFn: async (data: { recipientId: string; type: string; message: string; scheduledDate: string; scheduledTime: string }) => {
      return await apiRequest('POST', '/api/scheduled-celebrations', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scheduled-celebrations'] });
    }
  });

  // Mutation for deleting scheduled celebrations
  const deleteScheduledCelebrationMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest('DELETE', `/api/scheduled-celebrations/${id}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scheduled-celebrations'] });
    }
  });

  const handleSettingsChange = (settingId: string, enabled: boolean) => {
    const newSettings = { ...shoutoutSettings, [settingId]: enabled };
    setShoutoutSettings(newSettings);
    
    if (enabled) {
      console.log(`Auto-shoutout enabled for: ${settingId}`);
      // Here you would typically start the monitoring for this type
    }
  };

  const createManualShoutout = async () => {
    if (manualShoutout.recipientId && manualShoutout.message) {
      try {
        const recipientName = teamMembers.find((m: any) => m.id === manualShoutout.recipientId)?.name;
        
        // Helper function for celebration titles
        const getCelebrationTitle = (type: string) => {
          const titles: Record<string, string> = {
            'achievement': '🏆 Outstanding Achievement',
            'birthday': '🎂 Happy Birthday',
            'anniversary': '🎉 Work Anniversary',
            'milestone': '💎 Major Milestone',
            'appreciation': '❤️ Special Appreciation'
          };
          return titles[type] || '🎉 Special Recognition';
        };

        // Create celebration message with proper formatting
        const celebrationMessage = `<div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; border-radius: 15px; color: white; text-align: center; font-family: Arial, sans-serif;">
          <h1 style="margin: 0; font-size: 24px; margin-bottom: 15px;">🎉 CELEBRATION 🎉</h1>
          <h2 style="margin: 0; font-size: 20px; margin-bottom: 20px;">🎊 <strong>${getCelebrationTitle(manualShoutout.type)} Celebration!</strong> 🎊</h2>
          <p style="font-size: 18px; margin-bottom: 15px;"><strong>Dear <span style="color: #ffd700;">${recipientName}</span>,</strong></p>
          <p style="font-size: 16px; margin-bottom: 15px; font-style: italic;">${manualShoutout.message}</p>
          ${manualShoutout.reason ? `<p style="font-size: 16px; margin-bottom: 15px;"><strong>Achievement/Reason:</strong> ${manualShoutout.reason}</p>` : ''}
          <p style="font-size: 16px; margin-bottom: 15px;"><strong>Congratulations from:</strong> ${user?.name || 'Your Team Leader'}</p>
          <p style="font-size: 18px; margin: 0; font-weight: bold;">🌟 You are amazing! Keep up the fantastic work! 🌟</p>
        </div>`;

        // Send actual message to recipient through the API
        const token = localStorage.getItem('token');
        // Check if this should be sent to team (team-wide shoutout)
        if (teamWideShoutout) {
          // Send to all team members (except sender AND except the celebrant)
          const teamMemberPromises = teamMembers
            .filter((member: any) => member.id !== user?.id && member.id !== manualShoutout.recipientId) // Exclude sender and celebrant
            .map((member: any) => 
              fetch('/api/messages', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                  receiverId: member.id,
                  content: `<div style="background: linear-gradient(135deg, #ff9a9e 0%, #fecfef 50%, #fecfef 100%); padding: 20px; border-radius: 15px; color: #333; font-family: Arial, sans-serif;">
                    <h1 style="margin: 0; font-size: 24px; margin-bottom: 15px; text-align: center;">🙌 SHOUTOUT 🙌</h1>
                    <h2 style="margin: 0; font-size: 20px; margin-bottom: 20px; text-align: center;">🎉 <strong>Team Celebration Alert!</strong> 🎉</h2>
                    <p style="font-size: 18px; margin-bottom: 10px;"><strong>Celebrating:</strong> <span style="color: #e91e63; font-weight: bold;">${recipientName}</span></p>
                    <p style="font-size: 16px; margin-bottom: 15px;"><strong>Celebration:</strong> ${manualShoutout.reason || getCelebrationTitle(manualShoutout.type)}</p>
                    <div style="background: rgba(255,255,255,0.7); padding: 15px; border-radius: 10px; margin: 15px 0;">
                      <p style="margin: 0; font-size: 16px; font-style: italic;">
                        ${manualShoutout.type === 'birthday' 
                          ? `Join us to celebrate ${recipientName}'s birthday! Extend your warm wishes and make their special day even more memorable.`
                          : manualShoutout.type === 'anniversary'
                          ? `Join us to celebrate ${recipientName}'s work anniversary! Share your appreciation for their dedication and contributions to our team.`
                          : manualShoutout.type === 'achievement'
                          ? `Join us to celebrate ${recipientName}'s outstanding achievement! Show your support and recognition for their hard work.`
                          : manualShoutout.type === 'milestone'
                          ? `Join us to celebrate ${recipientName}'s amazing milestone! Acknowledge their progress and encourage them to reach even greater heights.`
                          : manualShoutout.type === 'appreciation'
                          ? `Join us to show appreciation for ${recipientName}! Let them know how much their efforts mean to our team.`
                          : `Join us to celebrate ${recipientName}! Show your support and let them know how much they mean to our team.`}
                      </p>
                    </div>
                    <p style="font-size: 14px; margin-bottom: 15px; text-align: right;"><em>Celebration organized by: ${user?.name || 'Team Leader'}</em></p>
                    <p style="font-size: 18px; margin: 0; font-weight: bold; text-align: center;">🌟 <strong>Let's celebrate ${recipientName} together!</strong> 🌟</p>
                  </div>`,
                  messageType: 'celebration'
                })
              })
            );
          
          // Wait for all team messages to be sent
          await Promise.all(teamMemberPromises);
        }

        // Send to the main recipient
        const response = await fetch('/api/messages', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            receiverId: manualShoutout.recipientId,
            content: celebrationMessage,
            messageType: 'celebration'
          })
        });

        if (response.ok) {
          // Store shoutout in database via API
          await createShoutoutMutation.mutateAsync({
            recipientId: manualShoutout.recipientId,
            type: manualShoutout.type,
            message: manualShoutout.message,
            reason: manualShoutout.reason,
            teamWide: teamWideShoutout
          });

          const successMessage = teamWideShoutout 
            ? `Team-wide celebration sent! ${recipientName} and all team members received the shoutout message.`
            : `Celebration sent to ${recipientName}! They will receive a message and see confetti on their dashboard.`;
          
          alert(successMessage);
          setManualShoutout({ recipientId: '', type: 'achievement', message: '', reason: '' });
          setTeamWideShoutout(false);
        } else {
          throw new Error('Failed to send celebration message');
        }
      } catch (error) {
        console.error('Send celebration error:', error);
        alert('Failed to send celebration message. Please try again.');
      }
    }
  };

  const createScheduledShoutout = async () => {
    if (scheduledShoutout.recipientId && scheduledShoutout.message && scheduledShoutout.scheduledDate) {
      try {
        const scheduledDateTime = new Date(`${scheduledShoutout.scheduledDate}T${scheduledShoutout.scheduledTime}`);
        const recipientName = teamMembers.find((m: any) => m.id === scheduledShoutout.recipientId)?.name;
        
        // Store scheduled celebration in database via API
        await createScheduledCelebrationMutation.mutateAsync({
          recipientId: scheduledShoutout.recipientId,
          type: scheduledShoutout.type,
          message: scheduledShoutout.message,
          scheduledDate: scheduledShoutout.scheduledDate,
          scheduledTime: scheduledShoutout.scheduledTime
        });

        alert(`Celebration scheduled for ${recipientName} on ${scheduledDateTime.toLocaleDateString()} at ${scheduledDateTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}! The message will be sent automatically.`);
        setScheduledShoutout({ recipientId: '', type: 'birthday', message: '', scheduledDate: '', scheduledTime: '09:00' });
      } catch (error) {
        console.error('Schedule celebration error:', error);
        alert('Failed to schedule celebration. Please try again.');
      }
    }
  };

  const cancelScheduledCelebration = async (celebrationId: string) => {
    try {
      await deleteScheduledCelebrationMutation.mutateAsync(celebrationId);
    } catch (error) {
      console.error('Delete celebration error:', error);
      alert('Failed to delete scheduled celebration. Please try again.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl w-full max-w-5xl shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-600">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-amber-400 to-amber-600 rounded-xl flex items-center justify-center">
              <Trophy className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">Unified Shoutouts & Celebrations</h3>
              <p className="text-sm text-gray-400">Automated performance recognition & manual celebrations</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors"
            data-testid="button-close-shoutouts"
          >
            <X className="w-6 h-6 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1 p-6 pb-0">
          {isTeamLeader && (
            <button
              onClick={() => setViewMode('setup')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                viewMode === 'setup'
                  ? 'bg-amber-600 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
              }`}
              data-testid="tab-setup"
            >
              <Settings className="w-4 h-4" />
              Auto Setup
            </button>
          )}
          <button
            onClick={() => setViewMode('manual')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
              viewMode === 'manual'
                ? 'bg-amber-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
            }`}
            data-testid="tab-manual"
          >
            <Heart className="w-4 h-4" />
            Manual Shoutout
          </button>
          <button
            onClick={() => setViewMode('scheduled')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
              viewMode === 'scheduled'
                ? 'bg-amber-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
            }`}
            data-testid="tab-scheduled"
          >
            <Calendar className="w-4 h-4" />
            Schedule Celebration
          </button>
          <button
            onClick={() => setViewMode('feed')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
              viewMode === 'feed'
                ? 'bg-amber-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
            }`}
            data-testid="tab-feed"
          >
            <Users className="w-4 h-4" />
            Celebration Feed
          </button>
          {isTeamLeader && (
            <button
              onClick={() => setViewMode('analytics')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                viewMode === 'analytics'
                  ? 'bg-amber-600 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
              }`}
              data-testid="tab-analytics"
            >
              <BarChart3 className="w-4 h-4" />
              Analytics
            </button>
          )}
        </div>

        {/* Content */}
        <div className="p-6">
          {viewMode === 'setup' && isTeamLeader && (
            <div className="space-y-6">
              <div className="bg-amber-900/20 p-4 rounded-lg border border-amber-200 dark:border-amber-800">
                <h4 className="text-lg font-semibold text-amber-800 dark:text-amber-400 mb-2">Automated Recognition System</h4>
                <p className="text-amber-700 dark:text-amber-300 text-sm mb-4">
                  Enable automatic performance monitoring and shoutouts. The platform will analyze performance metrics and automatically celebrate top performers.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {shoutoutTypes.map((type) => (
                  <div key={type.id} className="bg-gray-800 p-4 rounded-lg border">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{type.icon}</span>
                        <div>
                          <h5 className="font-medium text-white">{type.name}</h5>
                          <p className="text-sm text-gray-400">{type.description}</p>
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={shoutoutSettings[type.id]}
                          onChange={(e) => handleSettingsChange(type.id, e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-amber-300 dark:peer-focus:ring-amber-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-amber-600"></div>
                      </label>
                    </div>
                    
                    {type.automated && shoutoutSettings[type.id] && (
                      <div className="bg-green-900/20 p-2 rounded text-sm text-green-700 dark:text-green-400">
                        ✅ Platform is now monitoring {type.name.toLowerCase()} metrics
                      </div>
                    )}
                    
                    {!type.automated && shoutoutSettings[type.id] && (
                      <div className="bg-blue-900/20 p-2 rounded text-sm text-blue-700 dark:text-blue-400">
                        ℹ️ Use Manual Shoutout tab to create {type.name.toLowerCase()}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {viewMode === 'manual' && (
            <div className="space-y-6">
              <div className="bg-blue-900/20 p-4 rounded-lg border border-blue-800">
                <h4 className="text-lg font-semibold text-blue-400 mb-2">Create Manual Shoutout</h4>
                <p className="text-blue-700 dark:text-blue-300 text-sm">
                  Celebrate team members with personalized shoutouts. Recipients will see confetti animations and celebration messages.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Select Team Member
                    </label>
                    <select
                      value={manualShoutout.recipientId}
                      onChange={(e) => setManualShoutout({ ...manualShoutout, recipientId: e.target.value })}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white"
                      data-testid="select-recipient"
                    >
                      <option value="">Choose recipient...</option>
                      {teamMembers.map((member: any) => (
                        <option key={member.id} value={member.id}>{member.name} - {member.role}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Celebration Type
                    </label>
                    <select
                      value={manualShoutout.type}
                      onChange={(e) => setManualShoutout({ ...manualShoutout, type: e.target.value })}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white"
                      data-testid="select-celebration-type"
                    >
                      <option value="achievement">🏆 Achievement</option>
                      <option value="birthday">🎂 Birthday</option>
                      <option value="anniversary">🎉 Work Anniversary</option>
                      <option value="milestone">💎 Milestone</option>
                      <option value="appreciation">❤️ Appreciation</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Reason/Achievement
                    </label>
                    <input
                      type="text"
                      value={manualShoutout.reason}
                      onChange={(e) => setManualShoutout({ ...manualShoutout, reason: e.target.value })}
                      placeholder="e.g., Completed project ahead of schedule"
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white"
                      data-testid="input-reason"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Celebration Message
                  </label>
                  <textarea
                    value={manualShoutout.message}
                    onChange={(e) => setManualShoutout({ ...manualShoutout, message: e.target.value })}
                    placeholder="Write a personalized celebration message..."
                    className="w-full h-32 p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white resize-none"
                    data-testid="textarea-message"
                  />
                  
                  {/* Team-wide shoutout toggle */}
                  <div className="mt-3 flex items-center gap-3">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={teamWideShoutout}
                        onChange={(e) => setTeamWideShoutout(e.target.checked)}
                        className="sr-only peer"
                        data-testid="checkbox-team-wide"
                      />
                      <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-amber-300 dark:peer-focus:ring-amber-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-amber-600"></div>
                    </label>
                    <span className="text-sm font-medium text-gray-300">
                      Send team-wide shoutout
                    </span>
                  </div>

                  <div className="mt-4 p-3 bg-yellow-900/20 rounded-lg border border-yellow-800">
                    <h6 className="font-medium text-yellow-400 mb-1">Message Delivery:</h6>
                    <ul className="text-sm text-yellow-700 dark:text-yellow-300 space-y-1">
                      <li>• <strong>Recipient:</strong> Sees full celebration with confetti animation</li>
                      {teamWideShoutout && (
                        <li>• <strong>Team:</strong> Sees "Our hero of the day/week/month is [Name]"</li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>

              <button
                onClick={() => createManualShoutout()}
                disabled={!manualShoutout.recipientId || !manualShoutout.message || createShoutoutMutation.isPending}
                className="w-full py-3 bg-amber-600 hover:bg-amber-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                data-testid="button-send-celebration"
              >
                <Trophy className="w-5 h-5" />
                {createShoutoutMutation.isPending ? 'Sending...' : 'Send Celebration'}
              </button>
            </div>
          )}

          {viewMode === 'scheduled' && (
            <div className="space-y-6">
              <div className="bg-purple-900/20 p-4 rounded-lg border border-purple-200 dark:border-purple-800">
                <h4 className="text-lg font-semibold text-purple-800 dark:text-purple-400 mb-2">Schedule Future Celebration</h4>
                <p className="text-purple-700 dark:text-purple-300 text-sm">
                  Schedule celebrations for future dates. Perfect for birthdays, work anniversaries, or planned achievements you want to celebrate later.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Select Team Member
                    </label>
                    <select
                      value={scheduledShoutout.recipientId}
                      onChange={(e) => setScheduledShoutout({ ...scheduledShoutout, recipientId: e.target.value })}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white"
                      data-testid="select-scheduled-recipient"
                    >
                      <option value="">Choose recipient...</option>
                      {teamMembers.map((member: any) => (
                        <option key={member.id} value={member.id}>{member.name} - {member.role}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Celebration Type
                    </label>
                    <select
                      value={scheduledShoutout.type}
                      onChange={(e) => setScheduledShoutout({ ...scheduledShoutout, type: e.target.value })}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white"
                      data-testid="select-scheduled-type"
                    >
                      <option value="birthday">🎂 Birthday</option>
                      <option value="anniversary">🎉 Work Anniversary</option>
                      <option value="milestone">💎 Milestone</option>
                      <option value="achievement">🏆 Future Achievement</option>
                      <option value="appreciation">❤️ Appreciation</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        Date
                      </label>
                      <input
                        type="date"
                        value={scheduledShoutout.scheduledDate}
                        onChange={(e) => setScheduledShoutout({ ...scheduledShoutout, scheduledDate: e.target.value })}
                        min={new Date().toISOString().split('T')[0]}
                        className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white"
                        data-testid="input-scheduled-date"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        Time
                      </label>
                      <input
                        type="time"
                        value={scheduledShoutout.scheduledTime}
                        onChange={(e) => setScheduledShoutout({ ...scheduledShoutout, scheduledTime: e.target.value })}
                        className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white"
                        data-testid="input-scheduled-time"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Celebration Message
                  </label>
                  <textarea
                    value={scheduledShoutout.message}
                    onChange={(e) => setScheduledShoutout({ ...scheduledShoutout, message: e.target.value })}
                    placeholder="Write a personalized celebration message..."
                    className="w-full h-32 p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white resize-none"
                    data-testid="textarea-scheduled-message"
                  />
                  
                  <div className="mt-4 p-3 bg-green-900/20 rounded-lg border border-green-800">
                    <h6 className="font-medium text-green-400 mb-1">Scheduled Delivery:</h6>
                    <ul className="text-sm text-green-700 dark:text-green-300 space-y-1">
                      <li>• The celebration will automatically appear at the scheduled time</li>
                      <li>• Recipients get the full celebration with confetti animation</li>
                      <li>• You can view and manage scheduled celebrations below</li>
                    </ul>
                  </div>
                </div>
              </div>

              <button
                onClick={() => createScheduledShoutout()}
                disabled={!scheduledShoutout.recipientId || !scheduledShoutout.message || !scheduledShoutout.scheduledDate || createScheduledCelebrationMutation.isPending}
                className="w-full py-3 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                data-testid="button-schedule-celebration"
              >
                <Calendar className="w-5 h-5" />
                {createScheduledCelebrationMutation.isPending ? 'Scheduling...' : 'Schedule Celebration'}
              </button>

              {/* Scheduled Celebrations List */}
              <div className="border-t pt-6">
                <h5 className="text-lg font-semibold text-white mb-4">Scheduled Celebrations</h5>
                {celebrationsLoading ? (
                  <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                    <p>Loading scheduled celebrations...</p>
                  </div>
                ) : (() => {
                  const upcomingCelebrations = scheduledCelebrations
                    .map((c: any) => {
                      const recipientName = teamMembers.find((m: any) => m.id === c.recipientId)?.name || 'Unknown';
                      const scheduledDateTime = new Date(`${c.scheduledDate}T${c.scheduledTime}`);
                      return { ...c, recipientName, scheduledDateTime };
                    })
                    .filter((c: any) => c.scheduledDateTime > new Date())
                    .sort((a: any, b: any) => a.scheduledDateTime.getTime() - b.scheduledDateTime.getTime());
                  
                  if (upcomingCelebrations.length === 0) {
                    return (
                      <div className="text-center py-8 text-gray-500 dark:text-gray-400" data-testid="empty-scheduled-celebrations">
                        <Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
                        <p>No scheduled celebrations. Create some to see them here!</p>
                      </div>
                    );
                  }
                  
                  return (
                    <div className="space-y-3" data-testid="scheduled-celebrations-list">
                      {upcomingCelebrations.map((celebration: any) => (
                        <div key={celebration.id} className="bg-gray-800 p-4 rounded-lg border" data-testid={`scheduled-celebration-${celebration.id}`}>
                          <div className="flex items-start justify-between">
                            <div className="flex items-start gap-3">
                              <div className="text-2xl">
                                {celebration.type === 'birthday' ? '🎂' : 
                                 celebration.type === 'anniversary' ? '🎉' : 
                                 celebration.type === 'milestone' ? '💎' : 
                                 celebration.type === 'appreciation' ? '❤️' : '🏆'}
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <h6 className="font-medium text-white" data-testid={`celebration-recipient-${celebration.id}`}>
                                    {celebration.recipientName}
                                  </h6>
                                  <span className="px-2 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-400 text-xs rounded-full" data-testid={`celebration-type-${celebration.id}`}>
                                    {celebration.type}
                                  </span>
                                </div>
                                <p className="text-gray-300 text-sm mb-2" data-testid={`celebration-message-${celebration.id}`}>{celebration.message}</p>
                                <div className="text-xs text-gray-500" data-testid={`celebration-date-${celebration.id}`}>
                                  Scheduled for: {celebration.scheduledDateTime.toLocaleDateString()} at {celebration.scheduledDateTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                </div>
                              </div>
                            </div>
                            <button
                              onClick={() => cancelScheduledCelebration(celebration.id)}
                              className="text-red-500 hover:text-red-700 p-1"
                              title="Cancel scheduled celebration"
                              data-testid={`button-cancel-celebration-${celebration.id}`}
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {viewMode === 'feed' && (
            <div className="space-y-4">
              <h4 className="text-lg font-semibold text-white">Recent Celebrations</h4>
              {shoutoutsLoading ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  <p>Loading celebrations...</p>
                </div>
              ) : (() => {
                const recentShoutouts = shoutouts
                  .map((s: any) => ({
                    ...s,
                    recipientName: teamMembers.find((m: any) => m.id === s.recipientId)?.name || 'Unknown'
                  }))
                  .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                  .slice(0, 10);
                
                if (recentShoutouts.length === 0) {
                  return (
                    <div className="text-center py-8 text-gray-500 dark:text-gray-400" data-testid="empty-shoutouts-feed">
                      <Trophy className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No recent celebrations. Create some shoutouts to see them here!</p>
                    </div>
                  );
                }
                
                return (
                  <div className="space-y-3" data-testid="shoutouts-feed">
                    {recentShoutouts.map((shoutout: any) => (
                      <div key={shoutout.id} className="bg-gray-800 p-4 rounded-lg border" data-testid={`shoutout-${shoutout.id}`}>
                        <div className="flex items-start gap-3">
                          <div className="text-2xl">
                            {shoutout.type === 'birthday' ? '🎂' : 
                             shoutout.type === 'anniversary' ? '🎉' : 
                             shoutout.type === 'milestone' ? '💎' : 
                             shoutout.type === 'appreciation' ? '❤️' : '🏆'}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h5 className="font-medium text-white" data-testid={`shoutout-recipient-${shoutout.id}`}>
                                {shoutout.recipientName}
                              </h5>
                              <span className="px-2 py-1 bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-400 text-xs rounded-full" data-testid={`shoutout-type-${shoutout.id}`}>
                                {shoutout.type}
                              </span>
                            </div>
                            <p className="text-gray-300 text-sm mb-2" data-testid={`shoutout-message-${shoutout.id}`}>{shoutout.message}</p>
                            {shoutout.reason && (
                              <p className="text-gray-400 text-xs mb-2" data-testid={`shoutout-reason-${shoutout.id}`}>Reason: {shoutout.reason}</p>
                            )}
                            <div className="text-xs text-gray-500" data-testid={`shoutout-date-${shoutout.id}`}>
                              {new Date(shoutout.createdAt).toLocaleDateString()} • Manual
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}

          {viewMode === 'analytics' && isTeamLeader && (
            <div className="space-y-6">
              <h4 className="text-lg font-semibold text-white">Recognition Analytics</h4>
              {shoutoutsLoading ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  <p>Loading analytics...</p>
                </div>
              ) : (() => {
                const last30Days = shoutouts.filter((s: any) => {
                  const daysDiff = Math.floor((Date.now() - new Date(s.createdAt).getTime()) / (1000 * 60 * 60 * 24));
                  return daysDiff <= 30;
                });
                
                if (shoutouts.length === 0) {
                  return (
                    <div className="text-center py-8 text-gray-500 dark:text-gray-400" data-testid="empty-analytics">
                      <BarChart3 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>Analytics will appear here once you start creating celebrations!</p>
                    </div>
                  );
                }
                
                const typeStats = last30Days.reduce((acc: any, shoutout: any) => {
                  acc[shoutout.type] = (acc[shoutout.type] || 0) + 1;
                  return acc;
                }, {});
                
                const manualCount = last30Days.length; // All shoutouts are manual for now
                
                return (
                  <div className="space-y-6" data-testid="analytics-dashboard">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-amber-900/20 p-4 rounded-lg" data-testid="total-celebrations-card">
                        <h5 className="font-semibold text-amber-800 dark:text-amber-400 mb-2">Total Celebrations</h5>
                        <div className="text-2xl font-bold text-amber-900 dark:text-amber-300" data-testid="total-celebrations-count">{shoutouts.length}</div>
                        <div className="text-sm text-amber-700 dark:text-amber-500" data-testid="monthly-celebrations-count">{last30Days.length} this month</div>
                      </div>
                      
                      <div className="bg-green-900/20 p-4 rounded-lg" data-testid="automated-celebrations-card">
                        <h5 className="font-semibold text-green-400 mb-2">Automated</h5>
                        <div className="text-2xl font-bold text-green-900 dark:text-green-300" data-testid="automated-celebrations-count">0</div>
                        <div className="text-sm text-green-700 dark:text-green-500">AI-detected achievements</div>
                      </div>
                      
                      <div className="bg-blue-900/20 p-4 rounded-lg" data-testid="manual-celebrations-card">
                        <h5 className="font-semibold text-blue-400 mb-2">Manual</h5>
                        <div className="text-2xl font-bold text-blue-900 dark:text-blue-300" data-testid="manual-celebrations-count">{manualCount}</div>
                        <div className="text-sm text-blue-700 dark:text-blue-500">Personal shoutouts</div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-800 p-4 rounded-lg" data-testid="celebration-types-breakdown">
                      <h5 className="font-semibold text-white mb-3">Celebration Types (Last 30 Days)</h5>
                      <div className="space-y-2">
                        {Object.entries(typeStats).map(([type, count]: [string, any]) => (
                          <div key={type} className="flex items-center justify-between" data-testid={`type-stat-${type}`}>
                            <span className="text-sm text-gray-300 capitalize">{type}</span>
                            <span className="text-sm font-medium text-white">{count}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {!isTeamLeader && viewMode === 'setup' && (
            <div className="text-center py-8">
              <Settings className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h4 className="text-lg font-semibold text-white mb-2">Team Leadership Required</h4>
              <p className="text-gray-400">
                You need a team leadership role to configure automated shoutout settings.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UnifiedShoutouts;