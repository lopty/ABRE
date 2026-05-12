import React, { useState } from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { useMutation } from '@tanstack/react-query';
import { apiCall } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Users, Clock, CheckCircle, Play, Pause } from 'lucide-react';

interface ParticipationTrackerProps {
  sessionId?: string;
  standupTitle?: string;
}

export default function ParticipationTracker({ sessionId, standupTitle }: ParticipationTrackerProps) {
  const { token } = useAuth();
  const [isInMeeting, setIsInMeeting] = useState(false);
  const [joinTime, setJoinTime] = useState<Date | null>(null);

  // Generate a proper UUID for testing if none provided
  const generateUUID = () => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  };
  
  const testSessionId = sessionId || generateUUID();

  const trackJoinMutation = useMutation({
    mutationFn: async () => {
      return await apiCall(`/api/standup-sessions/${testSessionId}/join`, {
        method: 'POST',
        token: token!
      });
    },
    onSuccess: (data) => {
      setIsInMeeting(true);
      setJoinTime(new Date(data.joinTime));
      toast.success('✅ Meeting participation tracked!');
    },
    onError: (error) => {
      console.error('Join tracking error:', error);
      toast.error('Failed to track meeting join');
    }
  });

  const trackLeaveMutation = useMutation({
    mutationFn: async () => {
      return await apiCall(`/api/standup-sessions/${testSessionId}/leave`, {
        method: 'POST',
        token: token!
      });
    },
    onSuccess: (data) => {
      setIsInMeeting(false);
      setJoinTime(null);
      toast.success(`✅ Meeting completed! Duration: ${Math.round(data.duration)} minutes`);
    },
    onError: (error) => {
      console.error('Leave tracking error:', error);
      toast.error('Failed to track meeting leave');
    }
  });

  const handleJoinMeeting = () => {
    trackJoinMutation.mutate();
  };

  const handleLeaveMeeting = () => {
    trackLeaveMutation.mutate();
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Meeting Participation Tracker
        </CardTitle>
        <CardDescription>
          {standupTitle ? `Tracking: ${standupTitle}` : 'Test participation tracking system'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Meeting Status */}
        <div className="flex items-center gap-2 p-3 rounded-lg bg-gray-800">
          {isInMeeting ? (
            <>
              <CheckCircle className="h-5 w-5 text-green-500" />
              <span className="text-green-700 dark:text-green-300 font-medium">
                Currently in meeting
              </span>
              {joinTime && (
                <span className="text-sm text-gray-500 ml-2">
                  Started: {joinTime.toLocaleTimeString()}
                </span>
              )}
            </>
          ) : (
            <>
              <Clock className="h-5 w-5 text-gray-500" />
              <span className="text-gray-400">
                Not in meeting
              </span>
            </>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          {!isInMeeting ? (
            <Button 
              onClick={handleJoinMeeting}
              disabled={trackJoinMutation.isPending}
              className="flex items-center gap-2"
            >
              <Play className="h-4 w-4" />
              {trackJoinMutation.isPending ? 'Joining...' : 'Join Meeting'}
            </Button>
          ) : (
            <Button 
              onClick={handleLeaveMeeting}
              disabled={trackLeaveMutation.isPending}
              variant="outline"
              className="flex items-center gap-2"
            >
              <Pause className="h-4 w-4" />
              {trackLeaveMutation.isPending ? 'Leaving...' : 'Leave Meeting'}
            </Button>
          )}
        </div>

        {/* How It Works */}
        <div className="text-sm text-gray-400 space-y-2">
          <p className="font-medium">How Participation Tracking Works:</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>Click "Join Meeting" to simulate joining a standup session</li>
            <li>System tracks your join time, IP address, and user agent</li>
            <li>Click "Leave Meeting" to track duration and completion</li>
            <li>All data is stored in the database for analytics</li>
            <li>Managers can view participation reports and insights</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}