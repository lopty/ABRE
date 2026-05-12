import { useState } from 'react';
import { X, Heart, TrendingUp, MessageCircle, Users, Calendar, BarChart3, Settings, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface PulseTrackerProps {
  isOpen: boolean;
  onClose: () => void;
}

const PulseTracker: React.FC<PulseTrackerProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedMood, setSelectedMood] = useState<number | null>(null);
  const [suggestion, setSuggestion] = useState('');
  const [viewMode, setViewMode] = useState<'checkin' | 'dashboard' | 'analytics' | 'setup'>('checkin');
  const [newSurveyQuestion, setNewSurveyQuestion] = useState('');
  const [selectedTargetUsers, setSelectedTargetUsers] = useState<string[]>([]);
  
  // Check if user has team leadership role
  const isTeamLeader = ['Admin', 'Branch Manager', 'Coordinator'].includes(user?.role || '');

  // Fetch surveys - admins see all surveys, employees see only available surveys
  const surveysEndpoint = isTeamLeader ? '/api/pulse-surveys' : '/api/pulse-surveys/available';
  const { data: surveys = [], isLoading: surveysLoading } = useQuery<any[]>({
    queryKey: [surveysEndpoint],
    enabled: isOpen
  });

  // Get the default daily survey (first active survey or create one)
  const defaultSurvey = surveys.find(s => s.active) || surveys[0];

  // Fetch responses for the default survey (for dashboard/analytics)
  const { data: responses = [] } = useQuery<any[]>({
    queryKey: ['/api/pulse-surveys', defaultSurvey?.id, 'responses'],
    enabled: isOpen && !!defaultSurvey?.id && isTeamLeader,
    queryFn: async () => {
      if (!defaultSurvey?.id) return [];
      return apiRequest('GET', `/api/pulse-surveys/${defaultSurvey.id}/responses`);
    }
  });

  const moodOptions = [
    { value: 1, emoji: '😢', label: 'Very Low', color: 'text-red-500' },
    { value: 2, emoji: '😔', label: 'Low', color: 'text-orange-500' },
    { value: 3, emoji: '😐', label: 'Neutral', color: 'text-yellow-500' },
    { value: 4, emoji: '😊', label: 'Good', color: 'text-green-500' },
    { value: 5, emoji: '😄', label: 'Excellent', color: 'text-emerald-500' }
  ];

  // Create survey mutation
  const createSurveyMutation = useMutation({
    mutationFn: async (data: { question: string; targetUserIds: string[] }) => {
      return apiRequest('POST', '/api/pulse-surveys', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pulse-surveys'] });
      setNewSurveyQuestion('');
      setSelectedTargetUsers([]);
      toast({
        title: 'Survey created',
        description: 'Survey created successfully! Target users will see it on their dashboard.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to create survey',
        variant: 'destructive',
      });
    }
  });

  // Submit mood response mutation
  const submitMoodMutation = useMutation({
    mutationFn: async (data: { surveyId: string; mood: number; suggestion: string }) => {
      return apiRequest('POST', `/api/pulse-surveys/${data.surveyId}/respond`, {
        mood: data.mood,
        suggestion: data.suggestion
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pulse-surveys'] });
      if (defaultSurvey?.id) {
        queryClient.invalidateQueries({ queryKey: ['/api/pulse-surveys', defaultSurvey.id, 'responses'] });
      }
      toast({
        title: 'Check-in submitted',
        description: 'Thank you for your check-in! Your mood has been recorded.',
      });
      setSelectedMood(null);
      setSuggestion('');
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to submit check-in',
        variant: 'destructive',
      });
    }
  });

  // Delete survey mutation
  const deleteSurveyMutation = useMutation({
    mutationFn: async (surveyId: string) => {
      return apiRequest('DELETE', `/api/pulse-surveys/${surveyId}`);
    },
    onSuccess: () => {
      // Invalidate both endpoints to ensure UI updates for all roles
      queryClient.invalidateQueries({ queryKey: ['/api/pulse-surveys'] });
      queryClient.invalidateQueries({ queryKey: ['/api/pulse-surveys/available'] });
      // Also refetch both survey lists to ensure fresh data
      queryClient.refetchQueries({ queryKey: ['/api/pulse-surveys'] });
      queryClient.refetchQueries({ queryKey: ['/api/pulse-surveys/available'] });
      toast({
        title: 'Survey deleted',
        description: 'Survey has been deleted successfully.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete survey',
        variant: 'destructive',
      });
    }
  });

  // Helper function to safely parse targetUserIds
  const getTargetUserCount = (survey: any): number => {
    if (!survey.targetUserIds) return 0;
    
    // If it's already an array, return length
    if (Array.isArray(survey.targetUserIds)) return survey.targetUserIds.length;
    
    // If it's a string (JSON), parse it
    if (typeof survey.targetUserIds === 'string') {
      try {
        const parsed = JSON.parse(survey.targetUserIds);
        return Array.isArray(parsed) ? parsed.length : 0;
      } catch (e) {
        return 0;
      }
    }
    
    return 0;
  };

  const handleMoodSubmit = () => {
    if (selectedMood) {
      // If no default survey exists, create one first
      if (!defaultSurvey) {
        createSurveyMutation.mutate(
          { question: 'How are you feeling today?', targetUserIds: [user?.id || ''] },
          {
            onSuccess: (newSurvey) => {
              // After creating the survey, submit the mood
              submitMoodMutation.mutate({
                surveyId: newSurvey.id,
                mood: selectedMood,
                suggestion
              });
            }
          }
        );
      } else {
        submitMoodMutation.mutate({
          surveyId: defaultSurvey.id,
          mood: selectedMood,
          suggestion
        });
      }
    }
  };

  const handleCreateSurvey = () => {
    if (newSurveyQuestion && selectedTargetUsers.length > 0) {
      createSurveyMutation.mutate({
        question: newSurveyQuestion,
        targetUserIds: selectedTargetUsers
      });
    }
  };

  // Get real team members from API context
  const { data: allUsers } = useQuery<any[]>({
    queryKey: ['/api/users']
  });
  
  const teamMembers = (allUsers || []).filter((u: any) => u.id !== user?.id).map((u: any) => ({
    id: u.id,
    name: u.name,
    role: u.role
  }));

  if (!isOpen) return null;

  // Calculate analytics from responses
  const recentResponses = responses.filter((r: any) => {
    const responseDate = new Date(r.timestamp);
    const daysDiff = Math.floor((Date.now() - responseDate.getTime()) / (1000 * 60 * 60 * 24));
    return daysDiff <= 7;
  });

  const totalMood = recentResponses.reduce((sum: number, r: any) => sum + (r.mood || 3), 0);
  const avgMood = recentResponses.length > 0 ? (totalMood / recentResponses.length).toFixed(1) : '0.0';
  const suggestionsCount = recentResponses.filter((r: any) => r.suggestion && r.suggestion.trim()).length;
  const participationRate = teamMembers.length > 0 ? Math.round((recentResponses.length / teamMembers.length) * 100) : 0;

  // Generate 7-day mood data from responses
  const teamMoodData = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dateStr = date.toDateString();
    
    const dayResponses = responses.filter((r: any) => 
      new Date(r.timestamp).toDateString() === dateStr
    );
    
    const dayTotalMood = dayResponses.reduce((sum: number, r: any) => sum + (r.mood || 3), 0);
    
    teamMoodData.push({
      date: dateStr,
      average: dayResponses.length > 0 ? dayTotalMood / dayResponses.length : 0,
      submissions: dayResponses.length
    });
  }

  // Get suggestions
  const suggestionsWithContent = responses
    .filter((r: any) => r.suggestion && r.suggestion.trim())
    .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 5);

  // Generate insights
  const insights = [];
  if (recentResponses.length === 0) {
    insights.push('• No mood data available for the past week');
    insights.push('• Encourage team members to participate in daily check-ins');
  } else {
    const numericAvgMood = parseFloat(avgMood);
    
    if (numericAvgMood >= 4) {
      insights.push('• Team mood is excellent this week');
    } else if (numericAvgMood >= 3) {
      insights.push('• Team mood is stable this week');
    } else {
      insights.push('• Team mood needs attention - consider team wellness initiatives');
    }
    
    if (participationRate >= 80) {
      insights.push('• High participation rate indicates good engagement');
    } else if (participationRate >= 50) {
      insights.push('• Moderate participation - encourage more team members to check in');
    } else {
      insights.push('• Low participation - consider reminding team about daily check-ins');
    }
    
    if (suggestionsCount > 0) {
      insights.push(`• ${suggestionsCount} team suggestions received - review and address when possible`);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl w-full max-w-4xl shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-600">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-green-400 to-green-600 rounded-xl flex items-center justify-center">
              <Heart className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">Pulse: Team Mood & Wellness</h3>
              <p className="text-sm text-gray-400">Daily emotional health monitoring</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors"
            data-testid="button-close-pulse-tracker"
          >
            <X className="w-6 h-6 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1 p-6 pb-0">
          <button
            onClick={() => setViewMode('checkin')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              viewMode === 'checkin'
                ? 'bg-green-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
            }`}
            data-testid="button-tab-checkin"
          >
            Daily Check-in
          </button>
          {isTeamLeader && (
            <>
              <button
                onClick={() => setViewMode('setup')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  viewMode === 'setup'
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
                }`}
                data-testid="button-tab-setup"
              >
                <Settings className="w-4 h-4 mr-1 inline" />
                Setup Survey
              </button>
              <button
                onClick={() => setViewMode('dashboard')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  viewMode === 'dashboard'
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
                }`}
                data-testid="button-tab-dashboard"
              >
                Team Dashboard
              </button>
              <button
                onClick={() => setViewMode('analytics')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  viewMode === 'analytics'
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
                }`}
                data-testid="button-tab-analytics"
              >
                Analytics
              </button>
            </>
          )}
        </div>

        {/* Content */}
        <div className="p-6">
          {viewMode === 'checkin' && (
            <div className="space-y-6">
              <div>
                <h4 className="text-lg font-semibold text-white mb-4">
                  How are you feeling today?
                </h4>
                <div className="grid grid-cols-5 gap-3">
                  {moodOptions.map((mood) => (
                    <button
                      key={mood.value}
                      onClick={() => setSelectedMood(mood.value)}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        selectedMood === mood.value
                          ? 'border-green-500 bg-green-900/20'
                          : 'border-gray-600 hover:border-green-300'
                      }`}
                      data-testid={`button-mood-${mood.value}`}
                    >
                      <div className="text-3xl mb-2">{mood.emoji}</div>
                      <div className={`text-sm font-medium ${mood.color}`}>{mood.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-lg font-semibold text-white mb-4">
                  Anonymous Suggestion (Optional)
                </h4>
                <textarea
                  value={suggestion}
                  onChange={(e) => setSuggestion(e.target.value)}
                  placeholder="Share any suggestions to improve team wellness or address concerns..."
                  className="w-full p-4 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white resize-none"
                  rows={4}
                  data-testid="input-suggestion"
                />
              </div>

              <button
                onClick={handleMoodSubmit}
                disabled={!selectedMood || submitMoodMutation.isPending || createSurveyMutation.isPending}
                className="w-full py-3 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-colors"
                data-testid="button-submit-checkin"
              >
                {submitMoodMutation.isPending || createSurveyMutation.isPending ? 'Submitting...' : 'Submit Check-in'}
              </button>
            </div>
          )}

          {viewMode === 'setup' && isTeamLeader && (
            <div className="space-y-6">
              <div className="bg-blue-900/20 p-4 rounded-lg border border-blue-800">
                <h4 className="text-lg font-semibold text-blue-400 mb-2">Create Mood Survey</h4>
                <p className="text-blue-700 dark:text-blue-300 text-sm mb-4">
                  Create targeted mood surveys that will appear as persistent popups on selected team members' dashboards until completed.
                </p>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Survey Question
                    </label>
                    <input
                      type="text"
                      value={newSurveyQuestion}
                      onChange={(e) => setNewSurveyQuestion(e.target.value)}
                      placeholder="e.g., How are you feeling about the current project workload?"
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white"
                      data-testid="input-survey-question"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Target Team Members
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {teamMembers.map((member: any) => (
                        <label key={member.id} className="flex items-center p-2 bg-gray-700 rounded">
                          <input
                            type="checkbox"
                            checked={selectedTargetUsers.includes(member.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedTargetUsers([...selectedTargetUsers, member.id]);
                              } else {
                                setSelectedTargetUsers(selectedTargetUsers.filter(id => id !== member.id));
                              }
                            }}
                            className="mr-2"
                            data-testid={`checkbox-user-${member.id}`}
                          />
                          <span className="text-sm text-gray-300">
                            {member.name} ({member.role})
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                  
                  <button
                    onClick={handleCreateSurvey}
                    disabled={!newSurveyQuestion || selectedTargetUsers.length === 0 || createSurveyMutation.isPending}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                    data-testid="button-create-survey"
                  >
                    <Plus className="w-5 h-5" />
                    {createSurveyMutation.isPending ? 'Creating...' : 'Create Survey'}
                  </button>
                </div>
              </div>

              {/* Active Surveys */}
              {surveysLoading ? (
                <div className="text-center py-8">
                  <p className="text-gray-500 dark:text-gray-400">Loading surveys...</p>
                </div>
              ) : surveys.length > 0 ? (
                <div>
                  <h4 className="text-lg font-semibold text-white mb-4">Active Surveys</h4>
                  <div className="space-y-3">
                    {surveys.map((survey) => (
                      <div key={survey.id} className="bg-gray-800 p-4 rounded-lg" data-testid={`survey-${survey.id}`}>
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h5 className="font-medium text-white">{survey.question}</h5>
                            <p className="text-sm text-gray-400 mt-1">
                              Targeting: {getTargetUserCount(survey)} team members
                            </p>
                            <p className="text-xs text-gray-500 mt-1">
                              Created: {new Date(survey.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-1 bg-green-900/30 text-green-400 text-xs rounded-full">
                              {survey.active ? 'Active' : 'Inactive'}
                            </span>
                            <button
                              onClick={() => deleteSurveyMutation.mutate(survey.id)}
                              disabled={deleteSurveyMutation.isPending}
                              className="p-2 hover:bg-red-100 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                              data-testid={`button-delete-survey-${survey.id}`}
                            >
                              <Trash2 className="w-4 h-4 text-red-600 dark:text-red-400" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {viewMode === 'dashboard' && isTeamLeader && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-green-900/20 p-4 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingUp className="w-5 h-5 text-green-600" />
                    <span className="font-semibold text-green-400">Team Average</span>
                  </div>
                  <div className="text-2xl font-bold text-green-900 dark:text-green-300" data-testid="text-avg-mood">{avgMood}</div>
                  <div className="text-sm text-green-700 dark:text-green-500">Last 7 days</div>
                </div>
                
                <div className="bg-blue-900/20 p-4 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Users className="w-5 h-5 text-blue-600" />
                    <span className="font-semibold text-blue-400">Participation</span>
                  </div>
                  <div className="text-2xl font-bold text-blue-900 dark:text-blue-300" data-testid="text-participation">{recentResponses.length}/{teamMembers.length}</div>
                  <div className="text-sm text-blue-700 dark:text-blue-500">{participationRate}% team engagement</div>
                </div>
                
                <div className="bg-purple-900/20 p-4 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <MessageCircle className="w-5 h-5 text-purple-600" />
                    <span className="font-semibold text-purple-800 dark:text-purple-400">Suggestions</span>
                  </div>
                  <div className="text-2xl font-bold text-purple-900 dark:text-purple-300" data-testid="text-suggestions-count">{suggestionsCount}</div>
                  <div className="text-sm text-purple-700 dark:text-purple-500">This week</div>
                </div>
              </div>

              <div>
                <h4 className="text-lg font-semibold text-white mb-4">Recent Team Suggestions</h4>
                {suggestionsWithContent.length === 0 ? (
                  <div className="text-center py-8">
                    <MessageCircle className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                    <p className="text-gray-500 dark:text-gray-400">No suggestions yet</p>
                    <p className="text-sm text-gray-400 mt-1">Team members can share anonymous suggestions during check-ins</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {suggestionsWithContent.map((response: any, index: number) => (
                      <div key={index} className="bg-gray-800 p-4 rounded-lg" data-testid={`suggestion-${index}`}>
                        <p className="text-gray-300">"{response.suggestion}"</p>
                        <div className="text-sm text-gray-500 mt-2">
                          {Math.floor((Date.now() - new Date(response.timestamp).getTime()) / (1000 * 60 * 60 * 24))} days ago • Anonymous
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {viewMode === 'analytics' && isTeamLeader && (
            <div className="space-y-6">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="w-6 h-6 text-gray-600" />
                <h4 className="text-lg font-semibold text-white">7-Day Mood Trends</h4>
              </div>
              
              <div className="bg-gray-800 p-6 rounded-lg">
                <div className="space-y-3">
                  {teamMoodData.map((day, index) => (
                    <div key={day.date} className="flex items-center gap-4" data-testid={`mood-trend-${index}`}>
                      <div className="w-20 text-sm text-gray-400">
                        {new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <div 
                            className="h-2 bg-green-500 rounded-full"
                            style={{ width: `${day.average > 0 ? (day.average / 5) * 100 : 0}%` }}
                          ></div>
                          <span className="text-sm font-medium text-gray-300">
                            {day.average > 0 ? day.average.toFixed(1) : '0.0'}
                          </span>
                        </div>
                        <div className="text-xs text-gray-500">{day.submissions} responses</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-amber-900/20 p-4 rounded-lg border border-amber-200 dark:border-amber-800">
                <h5 className="font-semibold text-amber-800 dark:text-amber-400 mb-2">Wellness Insights</h5>
                <ul className="text-sm text-amber-700 dark:text-amber-300 space-y-1">
                  {insights.map((insight, index) => (
                    <li key={index} data-testid={`insight-${index}`}>{insight}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {!isTeamLeader && (viewMode === 'dashboard' || viewMode === 'analytics') && (
            <div className="text-center py-8">
              <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h4 className="text-lg font-semibold text-white mb-2">Team Leadership Required</h4>
              <p className="text-gray-400">
                You need a team leadership role (Admin, Branch Manager, or Coordinator) to access team analytics and management features.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PulseTracker;
