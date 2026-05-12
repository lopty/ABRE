import React, { useState, useEffect } from 'react';
import { X, Calendar, Users, FileText, Download, Send, Clock, CheckCircle } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface TeamJournalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface JournalEntry {
  id: string;
  userId: string;
  userName?: string;
  date: string;
  yesterday: string;
  today: string;
  blockers: string;
  mood: 'great' | 'good' | 'okay' | 'challenging';
  managerFeedback?: string;
  feedbackBy?: string;
  installationId: string;
  createdAt: string;
}

interface TeamAddonInstallation {
  id: string;
  addonId: string;
  installedBy: string;
  organizationId: string;
  scope: string;
  isActive: boolean;
  createdAt: string;
}

const TeamJournal: React.FC<TeamJournalProps> = ({ isOpen, onClose }) => {
  const [viewMode, setViewMode] = useState<'submit' | 'team-entries' | 'my-entries'>('submit');
  const [currentEntry, setCurrentEntry] = useState({
    yesterday: '',
    today: '',
    blockers: '',
    mood: 'good' as const
  });
  const [installationId, setInstallationId] = useState<string | null>(null);

  const queryClient = useQueryClient();

  // Get current user info
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const isTeamLeader = ['Admin', 'Branch Manager', 'Coordinator'].includes(user?.role);

  // Fetch team add-on installations to find Team Journal installation
  const { data: installations } = useQuery({
    queryKey: ['/api/team-addons/installations'],
    enabled: isOpen
  });

  useEffect(() => {
    if (installations) {
      const teamJournalInstallation = installations.find((inst: TeamAddonInstallation) => 
        inst.addonId === 'team-journal' && inst.isActive
      );
      if (teamJournalInstallation) {
        setInstallationId(teamJournalInstallation.id);
      }
    }
  }, [installations]);

  // Fetch user's own journal entries
  const { data: myEntries = [] } = useQuery({
    queryKey: ['/api/team-journal/my-entries', installationId],
    enabled: !!installationId
  });

  // Fetch team journal entries (for leaders)
  const { data: teamEntries = [] } = useQuery({
    queryKey: ['/api/team-journal/entries', installationId],
    enabled: !!installationId && isTeamLeader
  });

  // Submit journal entry mutation
  const submitEntryMutation = useMutation({
    mutationFn: async (entryData: any) => {
      const response = await fetch('/api/team-journal/entries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...entryData,
          installationId
        }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to submit journal entry');
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/team-journal/my-entries', installationId] });
      queryClient.invalidateQueries({ queryKey: ['/api/team-journal/entries', installationId] });
      setCurrentEntry({ yesterday: '', today: '', blockers: '', mood: 'good' });
      alert('Daily standup submitted successfully!');
    },
    onError: (error: any) => {
      alert(error.message || 'Failed to submit journal entry');
    }
  });

  // Add feedback mutation
  const addFeedbackMutation = useMutation({
    mutationFn: async ({ entryId, feedback }: { entryId: string; feedback: string }) => {
      const response = await fetch(`/api/team-journal/entries/${entryId}/feedback`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ feedback }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to add feedback');
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/team-journal/entries', installationId] });
    }
  });

  const submitDailyEntry = () => {
    if (!currentEntry.yesterday || !currentEntry.today) {
      alert('Please fill in both yesterday and today fields.');
      return;
    }

    if (!installationId) {
      alert('Team Journal installation not found. Please contact your administrator.');
      return;
    }

    submitEntryMutation.mutate(currentEntry);
  };

  const addManagerFeedback = (entryId: string, feedback: string) => {
    if (feedback.trim()) {
      addFeedbackMutation.mutate({ entryId, feedback });
    }
  };

  const exportEntries = () => {
    const entries = isTeamLeader ? teamEntries : myEntries;
    const csvContent = "data:text/csv;charset=utf-8," + 
      "Date,User ID,Yesterday,Today,Blockers,Mood,Manager Feedback\n" +
      entries.map((e: JournalEntry) => 
        `${e.date},"${e.userId}","${e.yesterday}","${e.today}","${e.blockers || ''}",${e.mood},"${e.managerFeedback || ''}"`
      ).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `team_journal_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!isOpen) return null;

  // Check if user already submitted today
  const today = new Date().toISOString().split('T')[0];
  const todayEntry = myEntries.find((e: JournalEntry) => e.userId === user.id && e.date === today);

  // If no installation found, show error
  if (!installationId) {
    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl w-full max-w-md shadow-2xl p-6 text-center">
          <div className="text-red-500 mb-4">
            <X className="w-12 h-12 mx-auto" />
          </div>
          <h3 className="text-lg font-semibold text-white mb-2">
            Team Journal Not Available
          </h3>
          <p className="text-gray-400 mb-4">
            Team Journal add-on is not installed for your team. Contact your team leader to install it.
          </p>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl w-full max-w-5xl shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-600">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-blue-600 rounded-xl flex items-center justify-center">
              <FileText className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">Team Journal / Daily Standup</h3>
              <p className="text-sm text-gray-400">Async team check-ins and alignment</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* Navigation */}
        <div className="flex gap-2 p-6 pb-0">
          <button
            onClick={() => setViewMode('submit')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
              viewMode === 'submit'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
            }`}
          >
            <Send className="w-4 h-4" />
            Daily Check-in
          </button>
          <button
            onClick={() => setViewMode('my-entries')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
              viewMode === 'my-entries'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
            }`}
          >
            <Clock className="w-4 h-4" />
            My Entries ({myEntries.length})
          </button>
          {isTeamLeader && (
            <>
              <button
                onClick={() => setViewMode('team-entries')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                  viewMode === 'team-entries'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
                }`}
              >
                <Users className="w-4 h-4" />
                Team Entries ({teamEntries.length})
              </button>
              <button
                onClick={exportEntries}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-green-900/30 text-green-700 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/50 transition-colors flex items-center gap-2 ml-auto"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            </>
          )}
        </div>

        {/* Content */}
        <div className="p-6">
          {viewMode === 'submit' && (
            <div className="space-y-6">
              {todayEntry && (
                <div className="bg-green-900/20 p-4 rounded-lg border border-green-800">
                  <div className="flex items-center gap-2 text-green-400 mb-2">
                    <CheckCircle className="w-5 h-5" />
                    <span className="font-medium">Already submitted today</span>
                  </div>
                  <p className="text-green-700 dark:text-green-300 text-sm">
                    You can update your entry below if needed.
                  </p>
                </div>
              )}

              <div className="bg-blue-900/20 p-4 rounded-lg border border-blue-800">
                <h4 className="text-lg font-semibold text-blue-400 mb-2">Daily Standup Check-in</h4>
                <p className="text-blue-700 dark:text-blue-300 text-sm">
                  Quick async update to keep your team aligned. Fill out your progress and focus for transparent collaboration.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      What did you accomplish yesterday?
                    </label>
                    <textarea
                      value={currentEntry.yesterday}
                      onChange={(e) => setCurrentEntry({ ...currentEntry, yesterday: e.target.value })}
                      placeholder="Yesterday's key achievements..."
                      className="w-full h-24 p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      What's your focus today?
                    </label>
                    <textarea
                      value={currentEntry.today}
                      onChange={(e) => setCurrentEntry({ ...currentEntry, today: e.target.value })}
                      placeholder="Today's priorities and goals..."
                      className="w-full h-24 p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white resize-none"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Any blockers or challenges?
                    </label>
                    <textarea
                      value={currentEntry.blockers}
                      onChange={(e) => setCurrentEntry({ ...currentEntry, blockers: e.target.value })}
                      placeholder="Obstacles or support needed (optional)..."
                      className="w-full h-24 p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      How are you feeling today?
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { value: 'great', emoji: '😄', label: 'Great' },
                        { value: 'good', emoji: '😊', label: 'Good' },
                        { value: 'okay', emoji: '😐', label: 'Okay' },
                        { value: 'challenging', emoji: '😰', label: 'Challenging' }
                      ].map((mood) => (
                        <button
                          key={mood.value}
                          onClick={() => setCurrentEntry({ ...currentEntry, mood: mood.value as any })}
                          className={`p-3 rounded-lg border text-sm font-medium transition-colors flex items-center gap-2 ${
                            currentEntry.mood === mood.value
                              ? 'bg-blue-900/30 border-blue-300 dark:border-blue-700 text-blue-400'
                              : 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700'
                          }`}
                        >
                          <span className="text-lg">{mood.emoji}</span>
                          {mood.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <button
                onClick={submitDailyEntry}
                disabled={!currentEntry.yesterday || !currentEntry.today}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
              >
                <Send className="w-5 h-5" />
                {todayEntry ? 'Update Today\'s Entry' : 'Submit Daily Check-in'}
              </button>
            </div>
          )}

          {viewMode === 'my-entries' && (
            <div className="space-y-4">
              <h4 className="text-lg font-semibold text-white">My Journal Entries</h4>
              
              {myEntries.length === 0 ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No entries yet. Submit your first daily check-in!</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {myEntries
                    .sort((a: JournalEntry, b: JournalEntry) => new Date(b.date).getTime() - new Date(a.date).getTime())
                    .map((entry: JournalEntry) => (
                      <div key={entry.id} className="bg-gray-800 p-4 rounded-lg border">
                        <div className="flex items-center justify-between mb-3">
                          <h5 className="font-medium text-white">
                            {new Date(entry.date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                          </h5>
                          <div className="flex items-center gap-2 text-sm">
                            <span className="text-lg">
                              {entry.mood === 'great' ? '😄' : 
                               entry.mood === 'good' ? '😊' : 
                               entry.mood === 'okay' ? '😐' : '😰'}
                            </span>
                            <span className="capitalize text-gray-400">{entry.mood}</span>
                          </div>
                        </div>
                        
                        <div className="space-y-3">
                          <div>
                            <h6 className="text-sm font-medium text-gray-300 mb-1">Yesterday's Accomplishments</h6>
                            <p className="text-white text-sm">{entry.yesterday}</p>
                          </div>
                          
                          <div>
                            <h6 className="text-sm font-medium text-gray-300 mb-1">Today's Focus</h6>
                            <p className="text-white text-sm">{entry.today}</p>
                          </div>
                          
                          {entry.blockers && (
                            <div>
                              <h6 className="text-sm font-medium text-gray-300 mb-1">Blockers/Challenges</h6>
                              <p className="text-white text-sm">{entry.blockers}</p>
                            </div>
                          )}
                          
                          {entry.managerFeedback && (
                            <div className="bg-blue-900/20 p-3 rounded border border-blue-800">
                              <h6 className="text-sm font-medium text-blue-400 mb-1">Manager Feedback</h6>
                              <p className="text-blue-700 dark:text-blue-300 text-sm">{entry.managerFeedback}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {viewMode === 'team-entries' && isTeamLeader && (
            <div className="space-y-4">
              <h4 className="text-lg font-semibold text-white">Team Journal Entries</h4>
              
              {teamEntries.length === 0 ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No team entries yet. Encourage your team to start daily check-ins!</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {teamEntries
                    .sort((a: JournalEntry, b: JournalEntry) => new Date(b.date).getTime() - new Date(a.date).getTime())
                    .map((entry: JournalEntry) => (
                      <div key={entry.id} className="bg-gray-800 p-4 rounded-lg border">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <h5 className="font-medium text-white">{entry.userName}</h5>
                            <span className="text-sm text-gray-400">
                              {new Date(entry.date).toLocaleDateString()}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-sm">
                            <span className="text-lg">
                              {entry.mood === 'great' ? '😄' : 
                               entry.mood === 'good' ? '😊' : 
                               entry.mood === 'okay' ? '😐' : '😰'}
                            </span>
                            <span className="capitalize text-gray-400">{entry.mood}</span>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                          <div>
                            <h6 className="text-sm font-medium text-gray-300 mb-1">Yesterday</h6>
                            <p className="text-white text-sm">{entry.yesterday}</p>
                          </div>
                          
                          <div>
                            <h6 className="text-sm font-medium text-gray-300 mb-1">Today</h6>
                            <p className="text-white text-sm">{entry.today}</p>
                          </div>
                        </div>
                        
                        {entry.blockers && (
                          <div className="mb-3">
                            <h6 className="text-sm font-medium text-gray-300 mb-1">Blockers</h6>
                            <p className="text-white text-sm">{entry.blockers}</p>
                          </div>
                        )}
                        
                        <div className="border-t pt-3">
                          <h6 className="text-sm font-medium text-gray-300 mb-2">Manager Feedback</h6>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              placeholder="Add feedback (optional)..."
                              defaultValue={entry.managerFeedback || ''}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  addManagerFeedback(entry.id, (e.target as HTMLInputElement).value);
                                  (e.target as HTMLInputElement).blur();
                                }
                              }}
                              className="flex-1 p-2 text-sm border border-gray-300 dark:border-gray-600 rounded bg-gray-700 text-white"
                            />
                          </div>
                          {entry.managerFeedback && (
                            <div className="mt-2 p-2 bg-blue-900/20 rounded text-sm text-blue-400">
                              {entry.managerFeedback}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TeamJournal;