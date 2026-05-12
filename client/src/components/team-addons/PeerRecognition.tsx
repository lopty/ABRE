import React, { useState } from 'react';
import { X, Star, Award, Trophy, Heart, Send, Download } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface PeerRecognitionProps {
  isOpen: boolean;
  onClose: () => void;
}

const PeerRecognition: React.FC<PeerRecognitionProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const [viewMode, setViewMode] = useState<'give' | 'feed' | 'badges' | 'analytics'>('give');
  const [selectedUser, setSelectedUser] = useState('');
  const [category, setCategory] = useState('');
  const [message, setMessage] = useState('');
  
  const isTeamLeader = ['Admin', 'Branch Manager', 'Coordinator'].includes(user?.role || '');

  const recognitionCategories = [
    { id: 'collaboration', name: 'Team Collaboration', icon: '🤝', color: 'bg-blue-900/30 text-blue-300' },
    { id: 'innovation', name: 'Innovation', icon: '💡', color: 'bg-purple-900/30 text-purple-300' },
    { id: 'leadership', name: 'Leadership', icon: '⭐', color: 'bg-yellow-900/30 text-yellow-300' },
    { id: 'support', name: 'Helpful Support', icon: '🤗', color: 'bg-green-900/30 text-green-300' },
    { id: 'quality', name: 'Quality Work', icon: '🎯', color: 'bg-red-900/30 text-red-300' },
    { id: 'dedication', name: 'Dedication', icon: '🔥', color: 'bg-orange-900/30 text-orange-300' }
  ];

  const teamMembers = [
    { id: '1', name: 'Sarah Johnson', role: 'Developer' },
    { id: '2', name: 'Mike Chen', role: 'Designer' },
    { id: '3', name: 'Emily Rodriguez', role: 'Project Manager' },
    { id: '4', name: 'David Kim', role: 'QA Engineer' }
  ];

  const recentRecognitions = [
    {
      id: '1',
      from: 'Sarah Johnson',
      to: 'Mike Chen',
      category: 'Innovation',
      message: 'Amazing work on the new UI designs! Your creativity really improved the user experience.',
      date: '2 hours ago',
      likes: 5
    },
    {
      id: '2',
      from: 'Emily Rodriguez',
      to: 'David Kim',
      category: 'Quality Work',
      message: 'Your thorough testing caught several critical bugs before release. Great attention to detail!',
      date: '1 day ago',
      likes: 8
    },
    {
      id: '3',
      from: 'Mike Chen',
      to: 'Sarah Johnson',
      category: 'Team Collaboration',
      message: 'Thanks for helping me understand the backend architecture. Your explanations were super clear!',
      date: '2 days ago',
      likes: 6
    }
  ];

  const badges = [
    { name: 'Team Player', description: 'Given 5+ collaboration recognitions', earned: true, icon: '🤝' },
    { name: 'Innovation Champion', description: 'Recognized for creative solutions', earned: true, icon: '💡' },
    { name: 'Quality Guardian', description: 'Consistently delivers high-quality work', earned: false, icon: '🛡️' },
    { name: 'Mentor', description: 'Helps team members grow', earned: true, icon: '🎓' },
    { name: 'Problem Solver', description: 'Resolves complex challenges', earned: false, icon: '🔧' }
  ];

  const handleSendRecognition = () => {
    if (selectedUser && category && message) {
      console.log('Sending recognition:', { to: selectedUser, category, message });
      alert('Recognition sent successfully!');
      setSelectedUser('');
      setCategory('');
      setMessage('');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl w-full max-w-4xl shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-600">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-amber-400 to-amber-600 rounded-xl flex items-center justify-center">
              <Star className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">Shoutouts / Peer Recognition</h3>
              <p className="text-sm text-gray-400">Celebrate team achievements</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1 p-6 pb-0">
          <button
            onClick={() => setViewMode('give')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              viewMode === 'give'
                ? 'bg-amber-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
            }`}
          >
            Give Recognition
          </button>
          <button
            onClick={() => setViewMode('feed')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              viewMode === 'feed'
                ? 'bg-amber-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
            }`}
          >
            Team Feed
          </button>
          <button
            onClick={() => setViewMode('badges')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              viewMode === 'badges'
                ? 'bg-amber-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
            }`}
          >
            My Badges
          </button>
          {isTeamLeader && (
            <button
              onClick={() => setViewMode('analytics')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                viewMode === 'analytics'
                  ? 'bg-amber-600 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
              }`}
            >
              Analytics
            </button>
          )}
        </div>

        {/* Content */}
        <div className="p-6">
          {viewMode === 'give' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Recognize Team Member
                </label>
                <select
                  value={selectedUser}
                  onChange={(e) => setSelectedUser(e.target.value)}
                  className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white"
                >
                  <option value="">Select a team member...</option>
                  {teamMembers.map((member) => (
                    <option key={member.id} value={member.id}>{member.name} - {member.role}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-3">
                  Recognition Category
                </label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {recognitionCategories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setCategory(cat.id)}
                      className={`p-3 rounded-lg border-2 transition-all text-left ${
                        category === cat.id
                          ? 'border-amber-500 bg-amber-900/20'
                          : 'border-gray-600 hover:border-amber-300'
                      }`}
                    >
                      <div className="text-2xl mb-1">{cat.icon}</div>
                      <div className="text-sm font-medium text-white">{cat.name}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Recognition Message
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share why you're recognizing this team member..."
                  className="w-full p-4 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white resize-none"
                  rows={4}
                />
              </div>

              <button
                onClick={handleSendRecognition}
                disabled={!selectedUser || !category || !message}
                className="w-full py-3 bg-amber-600 hover:bg-amber-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
              >
                <Send className="w-5 h-5" />
                Send Recognition
              </button>
            </div>
          )}

          {viewMode === 'feed' && (
            <div className="space-y-4">
              <h4 className="text-lg font-semibold text-white">Recent Team Recognitions</h4>
              {recentRecognitions.map((recognition) => (
                <div key={recognition.id} className="bg-gray-800 p-4 rounded-lg">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <Star className="w-5 h-5 text-amber-500" />
                      <span className="font-medium text-white">
                        {recognition.from} → {recognition.to}
                      </span>
                      <span className="text-xs px-2 py-1 bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-400 rounded-full">
                        {recognition.category}
                      </span>
                    </div>
                    <span className="text-sm text-gray-500">{recognition.date}</span>
                  </div>
                  <p className="text-gray-300 mb-3">{recognition.message}</p>
                  <div className="flex items-center gap-2">
                    <button className="flex items-center gap-1 text-sm text-gray-500 hover:text-red-500 transition-colors">
                      <Heart className="w-4 h-4" />
                      {recognition.likes}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {viewMode === 'badges' && (
            <div className="space-y-6">
              <h4 className="text-lg font-semibold text-white">Achievement Badges</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {badges.map((badge) => (
                  <div
                    key={badge.name}
                    className={`p-4 rounded-lg border-2 ${
                      badge.earned
                        ? 'border-amber-300 bg-amber-900/20'
                        : 'border-gray-600 bg-gray-800 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <div className="text-2xl">{badge.icon}</div>
                      <div>
                        <h5 className="font-medium text-white">{badge.name}</h5>
                        {badge.earned && <Award className="w-4 h-4 text-amber-500 inline ml-2" />}
                      </div>
                    </div>
                    <p className="text-sm text-gray-400">{badge.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {viewMode === 'analytics' && isTeamLeader && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h4 className="text-lg font-semibold text-white">Recognition Analytics</h4>
                <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm transition-colors">
                  <Download className="w-4 h-4" />
                  Export Report
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-green-900/20 p-4 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Trophy className="w-5 h-5 text-green-600" />
                    <span className="font-semibold text-green-400">Total Recognitions</span>
                  </div>
                  <div className="text-2xl font-bold text-green-900 dark:text-green-300">47</div>
                  <div className="text-sm text-green-700 dark:text-green-500">This month</div>
                </div>
                
                <div className="bg-blue-900/20 p-4 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Star className="w-5 h-5 text-blue-600" />
                    <span className="font-semibold text-blue-400">Top Category</span>
                  </div>
                  <div className="text-2xl font-bold text-blue-900 dark:text-blue-300">Collaboration</div>
                  <div className="text-sm text-blue-700 dark:text-blue-500">18 recognitions</div>
                </div>
                
                <div className="bg-purple-900/20 p-4 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Heart className="w-5 h-5 text-purple-600" />
                    <span className="font-semibold text-purple-800 dark:text-purple-400">Participation</span>
                  </div>
                  <div className="text-2xl font-bold text-purple-900 dark:text-purple-300">89%</div>
                  <div className="text-sm text-purple-700 dark:text-purple-500">Team engagement</div>
                </div>
              </div>

              <div className="bg-amber-900/20 p-4 rounded-lg border border-amber-200 dark:border-amber-800">
                <h5 className="font-semibold text-amber-800 dark:text-amber-400 mb-2">Recognition Insights</h5>
                <ul className="text-sm text-amber-700 dark:text-amber-300 space-y-1">
                  <li>• Team collaboration is the most recognized behavior</li>
                  <li>• Recognition activity has increased 25% this month</li>
                  <li>• Consider highlighting quality work achievements more</li>
                </ul>
              </div>
            </div>
          )}

          {!isTeamLeader && viewMode === 'analytics' && (
            <div className="text-center py-8">
              <Trophy className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h4 className="text-lg font-semibold text-white mb-2">Team Leadership Required</h4>
              <p className="text-gray-400">
                You need a team leadership role to access recognition analytics and export reports.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PeerRecognition;