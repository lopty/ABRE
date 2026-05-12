import React, { useState, useEffect } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import DeveloperAuth from '../components/DeveloperAuth';
import { 
  Code, 
  Key, 
  Database, 
  Smartphone, 
  Globe, 
  Shield, 
  Copy, 
  Check, 
  Plus,
  Eye,
  EyeOff,
  Trash2,
  RefreshCw,
  Book,
  Zap,
  Terminal,
  Download,
  ExternalLink,
  X,
  Moon,
  Sun,
  AlertCircle,
  FileText,
  Server,
  Webhook,
  ArrowRight,
  Play,
  Users,
  User,
  BarChart3,
  MessageCircle,
  Trophy,
  Heart,
  CheckCircle
} from 'lucide-react';
import { Link } from 'react-router-dom';
import logoColor from '@assets/main_logo_black_text_copy_2_1764955985872.png';
import logoWhite from '@assets/main_logo_white_text_2_copy_2_1764955985872.png';
import DeveloperRegistration from '../components/DeveloperRegistration';

interface ApiKey {
  id: string;
  name: string;
  key: string;
  permissions: string[];
  createdAt: string;
  lastUsed?: string;
}

const Developers: React.FC = () => {
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState('overview');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [developer, setDeveloper] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check if developer is already authenticated
    const token = localStorage.getItem('developerToken');
    const developerData = localStorage.getItem('developerData');
    
    if (token && developerData) {
      try {
        setDeveloper(JSON.parse(developerData));
        setIsAuthenticated(true);
      } catch (error) {
        // Invalid data, clear storage
        localStorage.removeItem('developerToken');
        localStorage.removeItem('developerData');
      }
    }
    setIsLoading(false);
  }, []);

  const handleAuthSuccess = (developerData: any, token: string) => {
    setDeveloper(developerData);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('developerToken');
    localStorage.removeItem('developerData');
    setDeveloper(null);
    setIsAuthenticated(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-white dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-white dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 flex items-center justify-center p-4">
        <DeveloperAuth onAuthSuccess={handleAuthSuccess} />
      </div>
    );
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const createApiKey = () => {
    // This is a placeholder since the API is now completely open
    // In the open API model, no keys are needed
    setShowCreateModal(false);
    setNewKeyName('');
    setSelectedPermissions([]);
  };

  const endpoints = [
    // Task Management APIs
    {
      method: 'GET',
      path: '/api/tasks',
      description: 'Retrieve all tasks with role-based filtering',
      auth: 'Bearer Token',
      status: 'Live'
    },
    {
      method: 'POST',
      path: '/api/tasks',
      description: 'Create new tasks with assignment workflow',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'PUT',
      path: '/api/tasks/:id',
      description: 'Update task details and status',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'POST',
      path: '/api/tasks/:id/rate',
      description: 'Rate completed tasks (managers only)',
      auth: 'Required',
      status: 'Live'
    },
    
    // User Management APIs
    {
      method: 'GET',
      path: '/api/users',
      description: 'Retrieve team members with hierarchy data',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'GET',
      path: '/api/users/:id',
      description: 'Get specific user profile and statistics',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'POST',
      path: '/api/users',
      description: 'Create new user accounts',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'PUT',
      path: '/api/users/:id',
      description: 'Update user profile and role',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'GET',
      path: '/api/users/messaging',
      description: 'Get users available for messaging',
      auth: 'Required',
      status: 'Live'
    },

    // Messaging APIs
    {
      method: 'GET',
      path: '/api/messages',
      description: 'Access team communication data',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'POST',
      path: '/api/messages',
      description: 'Send messages to team members',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'PUT',
      path: '/api/messages/:id/read',
      description: 'Mark messages as read',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'GET',
      path: '/api/messages/unread-counts',
      description: 'Get unread message counts for badge system',
      auth: 'Required',
      status: 'Live'
    },

    // Analytics & Performance APIs
    {
      method: 'GET',
      path: '/api/analytics',
      description: 'Get performance analytics and insights',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'GET',
      path: '/api/analytics/performance/:userId',
      description: 'Get individual performance metrics',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'GET',
      path: '/api/management-metrics/:managerId',
      description: 'Get manager evaluation metrics',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'GET',
      path: '/api/managers',
      description: 'Get all managers for evaluation',
      auth: 'Required',
      status: 'Live'
    },

    // Organization Management APIs
    {
      method: 'GET',
      path: '/api/organization',
      description: 'Get organization details and settings',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'GET',
      path: '/api/branches',
      description: 'Get organizational branches',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'POST',
      path: '/api/branches',
      description: 'Create new organizational branches',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'GET',
      path: '/api/departments',
      description: 'Get departments within branches',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'POST',
      path: '/api/departments',
      description: 'Create new departments',
      auth: 'Required',
      status: 'Live'
    },

    // Gamification APIs
    {
      method: 'GET',
      path: '/api/challenges',
      description: 'Get available challenges and rewards',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'GET',
      path: '/api/user-challenges',
      description: 'Get user challenge progress',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'POST',
      path: '/api/user-challenges/:id/claim',
      description: 'Claim completed challenge rewards',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'GET',
      path: '/api/user-points',
      description: 'Get user points and rankings',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'GET',
      path: '/api/game-scores',
      description: 'Get game scores and achievements',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'POST',
      path: '/api/game-scores',
      description: 'Submit game scores',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'GET',
      path: '/api/leaderboard',
      description: 'Get gamification leaderboard',
      auth: 'Required',
      status: 'Live'
    },

    // Calendar & Meeting APIs
    {
      method: 'GET',
      path: '/api/meetings',
      description: 'Get scheduled meetings and events',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'POST',
      path: '/api/meetings',
      description: 'Create new meetings',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'PUT',
      path: '/api/meetings/:id',
      description: 'Update meeting details',
      auth: 'Required',
      status: 'Live'
    },

    // Smart Suggestions APIs
    {
      method: 'GET',
      path: '/api/smart-suggestions',
      description: 'Get AI-powered task and workload insights',
      auth: 'Required',
      status: 'Live'
    },
    {
      method: 'POST',
      path: '/api/smart-suggestions/dismiss',
      description: 'Dismiss suggestion notifications',
      auth: 'Required',
      status: 'Live'
    },

    // Behavior Intelligence APIs
    {
      method: 'GET',
      path: '/api/behavior-patterns',
      description: 'Get user behavior analytics',
      auth: 'Required',
      status: 'Beta'
    },
    {
      method: 'GET',
      path: '/api/team-standups',
      description: 'Get team standup analytics and participation',
      auth: 'Required',
      status: 'Beta'
    },
    {
      method: 'GET',
      path: '/api/pulse-surveys',
      description: 'Access pulse survey data and insights',
      auth: 'Required',
      status: 'Beta'
    },

    // Platform Admin APIs (Restricted)
    {
      method: 'GET',
      path: '/api/platform/organizations',
      description: 'Platform-wide organization management',
      auth: 'Platform Admin',
      status: 'Live'
    },
    {
      method: 'GET',
      path: '/api/platform/analytics',
      description: 'Cross-organization platform analytics',
      auth: 'Platform Admin',
      status: 'Live'
    },

    // Webhooks
    {
      method: 'POST',
      path: '/api/webhooks',
      description: 'Create webhook endpoints for real-time updates',
      auth: 'Required',
      status: 'Beta'
    }
  ];

  const downloadSDK = (language: string) => {
    let sdkContent = '';
    let filename = '';
    
    switch (language) {
      case 'javascript':
        filename = 'team-it-sdk.js';
        sdkContent = `/**
 * Team-IT JavaScript SDK
 * Version: 1.0.0
 * Enterprise team management API client
 */

class TeamITAPI {
  constructor(apiKey, baseURL = 'https://api.team-it.com/v1') {
    this.apiKey = apiKey;
    this.baseURL = baseURL;
  }

  async request(endpoint, options = {}) {
    const url = \\\`\\\${this.baseURL}\\\${endpoint}\\\`;
    const config = {
      headers: {
        'Authorization': \\\`Bearer \\\${this.apiKey}\\\`,
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    };

    const response = await fetch(url, config);
    
    if (!response.ok) {
      throw new Error(\\\`Team-IT API Error: \\\${response.status} \\\${response.statusText}\\\`);
    }
    
    return response.json();
  }

  // Task Management
  async getTasks(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request('/tasks?' + query);
  }

  async createTask(taskData) {
    return this.request('/tasks', {
      method: 'POST',
      body: JSON.stringify(taskData)
    });
  }

  async updateTask(taskId, taskData) {
    return this.request('/tasks/' + taskId, {
      method: 'PUT',
      body: JSON.stringify(taskData)
    });
  }

  async rateTask(taskId, rating, feedback = '') {
    return this.request('/tasks/' + taskId + '/rate', {
      method: 'POST',
      body: JSON.stringify({ rating, feedback })
    });
  }

  // User Management
  async getUsers(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request('/users?' + query);
  }

  async getUserProfile(userId) {
    return this.request('/users/' + userId);
  }

  // Analytics & Performance
  async getAnalytics(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request('/analytics?' + query);
  }

  async getPerformanceMetrics(userId, period = '30d') {
    return this.request('/analytics/performance/' + userId + '?period=' + period);
  }

  // Messaging
  async getMessages(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request('/messages?' + query);
  }

  async sendMessage(recipientId, content) {
    return this.request('/messages', {
      method: 'POST',
      body: JSON.stringify({ recipientId, content })
    });
  }

  // Organization Management
  async getOrganization() {
    return this.request('/organization');
  }

  async getBranches() {
    return this.request('/branches');
  }

  async createBranch(branchData) {
    return this.request('/branches', {
      method: 'POST',
      body: JSON.stringify(branchData)
    });
  }

  async getDepartments() {
    return this.request('/departments');
  }

  async createDepartment(departmentData) {
    return this.request('/departments', {
      method: 'POST',
      body: JSON.stringify(departmentData)
    });
  }

  // Gamification
  async getChallenges() {
    return this.request('/challenges');
  }

  async getUserChallenges(userId) {
    return this.request('/user-challenges?userId=' + userId);
  }

  async claimChallenge(challengeId) {
    return this.request('/user-challenges/' + challengeId + '/claim', {
      method: 'POST'
    });
  }

  async getUserPoints(userId) {
    return this.request('/user-points?userId=' + userId);
  }

  async getGameScores(userId) {
    return this.request('/game-scores?userId=' + userId);
  }

  async submitGameScore(gameData) {
    return this.request('/game-scores', {
      method: 'POST',
      body: JSON.stringify(gameData)
    });
  }

  async getLeaderboard() {
    return this.request('/leaderboard');
  }

  // Calendar & Meetings
  async getMeetings(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request('/meetings?' + query);
  }

  async createMeeting(meetingData) {
    return this.request('/meetings', {
      method: 'POST',
      body: JSON.stringify(meetingData)
    });
  }

  async updateMeeting(meetingId, meetingData) {
    return this.request('/meetings/' + meetingId, {
      method: 'PUT',
      body: JSON.stringify(meetingData)
    });
  }

  // Smart Suggestions & AI Features
  async getSmartSuggestions() {
    return this.request('/smart-suggestions');
  }

  async dismissSuggestion(suggestionId) {
    return this.request('/smart-suggestions/dismiss', {
      method: 'POST',
      body: JSON.stringify({ suggestionId })
    });
  }

  // Behavior Intelligence
  async getBehaviorPatterns(userId) {
    return this.request('/behavior-patterns?userId=' + userId);
  }

  async getPulseSurveys() {
    return this.request('/pulse-surveys');
  }

  // Manager Evaluation
  async getManagerMetrics(managerId) {
    return this.request('/management-metrics/' + managerId);
  }

  async getAllManagers() {
    return this.request('/managers');
  }

  // Message Utilities
  async getUnreadCounts() {
    return this.request('/messages/unread-counts');
  }

  async markMessageAsRead(messageId) {
    return this.request('/messages/' + messageId + '/read', {
      method: 'PUT'
    });
  }

  // User Management Extensions
  async createUser(userData) {
    return this.request('/users', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
  }

  async updateUser(userId, userData) {
    return this.request('/users/' + userId, {
      method: 'PUT',
      body: JSON.stringify(userData)
    });
  }

  async getMessagingUsers() {
    return this.request('/users/messaging');
  }
}

// Usage Examples:

// Initialize API client (no API key required!)
// const api = new TeamITAPI();

// Task Management
// const tasks = await api.getTasks({ status: 'pending', assigneeId: 'user123' });
// const newTask = await api.createTask({
//   title: 'Review quarterly reports',
//   description: 'Analyze Q4 performance metrics',
//   assigneeId: 'user123',
//   priority: 'High',
//   dueDate: '2024-02-15'
// });

// Analytics & Performance
// const analytics = await api.getAnalytics({ period: '7d' });
// const userPerformance = await api.getPerformanceMetrics('user123', '30d');

// Gamification
// const challenges = await api.getChallenges();
// const userPoints = await api.getUserPoints('user123');
// const leaderboard = await api.getLeaderboard();

// Smart Suggestions
// const suggestions = await api.getSmartSuggestions();
// await api.dismissSuggestion('suggestion123');

// Organization Management
// const branches = await api.getBranches();
// const departments = await api.getDepartments();

module.exports = TeamITAPI;`;
        break;
      case 'python':
        filename = 'team_it_sdk.py';
        sdkContent = `"""
Team-IT Python SDK
Version: 1.0.0
Enterprise team management API client
"""

import requests
from typing import Dict, List, Optional, Any

class TeamITAPI:
    def __init__(self, api_key: str, base_url: str = "https://api.team-it.com/v1"):
        self.api_key = api_key
        self.base_url = base_url
        self.session = requests.Session()
        self.session.headers.update({
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}"
        })

    def _request(self, method: str, endpoint: str, **kwargs) -> Dict[str, Any]:
        url = f"{self.base_url}{endpoint}"
        response = self.session.request(method, url, **kwargs)
        response.raise_for_status()
        return response.json()

    # Task Management
    def get_tasks(self, **params) -> Dict[str, Any]:
        """Retrieve tasks with role-based filtering"""
        return self._request("GET", "/tasks", params=params)

    def create_task(self, task_data: Dict[str, Any]) -> Dict[str, Any]:
        """Create a new task with assignment workflow"""
        return self._request("POST", "/tasks", json=task_data)

    def update_task(self, task_id: str, task_data: Dict[str, Any]) -> Dict[str, Any]:
        """Update an existing task"""
        return self._request("PUT", f"/tasks/{task_id}", json=task_data)

    def rate_task(self, task_id: str, rating: int, feedback: str = "") -> Dict[str, Any]:
        """Rate a completed task (managers only)"""
        return self._request("POST", f"/tasks/{task_id}/rate", 
                           json={"rating": rating, "feedback": feedback})

    # User Management
    def get_users(self, **params) -> Dict[str, Any]:
        """Retrieve team members with hierarchy data"""
        return self._request("GET", "/users", params=params)

    def get_user_profile(self, user_id: str) -> Dict[str, Any]:
        """Get detailed user profile information"""
        return self._request("GET", f"/users/{user_id}")

    # Analytics & Performance
    def get_analytics(self, **params) -> Dict[str, Any]:
        """Get comprehensive performance analytics"""
        return self._request("GET", "/analytics", params=params)

    def get_performance_metrics(self, user_id: str, period: str = "30d") -> Dict[str, Any]:
        """Get user performance metrics for specified period"""
        return self._request("GET", f"/analytics/performance/{user_id}", 
                           params={"period": period})

    # Messaging
    def get_messages(self, **params) -> Dict[str, Any]:
        """Retrieve team communication data"""
        return self._request("GET", "/messages", params=params)

    def send_message(self, recipient_id: str, content: str) -> Dict[str, Any]:
        """Send a message to team member"""
        return self._request("POST", "/messages", 
                           json={"recipientId": recipient_id, "content": content})

    # Organization Management
    def get_organization(self) -> Dict[str, Any]:
        """Get organization details and settings"""
        return self._request("GET", "/organization")

    def get_branches(self) -> Dict[str, Any]:
        """Get all organizational branches"""
        return self._request("GET", "/branches")

    def create_branch(self, branch_data: Dict[str, Any]) -> Dict[str, Any]:
        """Create a new organizational branch"""
        return self._request("POST", "/branches", json=branch_data)

    def get_departments(self) -> Dict[str, Any]:
        """Get all departments within branches"""
        return self._request("GET", "/departments")

    def create_department(self, department_data: Dict[str, Any]) -> Dict[str, Any]:
        """Create a new department"""
        return self._request("POST", "/departments", json=department_data)

    # Gamification
    def get_challenges(self) -> Dict[str, Any]:
        """Get all available challenges"""
        return self._request("GET", "/challenges")

    def get_user_challenges(self, user_id: str) -> Dict[str, Any]:
        """Get user's active challenges and progress"""
        return self._request("GET", "/user-challenges", params={"userId": user_id})

    def claim_challenge(self, challenge_id: str) -> Dict[str, Any]:
        """Claim completed challenge reward"""
        return self._request("POST", f"/user-challenges/{challenge_id}/claim")

    def get_user_points(self, user_id: str) -> Dict[str, Any]:
        """Get user's gamification points and achievements"""
        return self._request("GET", "/user-points", params={"userId": user_id})

    def get_game_scores(self, user_id: str) -> Dict[str, Any]:
        """Get user's game scores"""
        return self._request("GET", "/game-scores", params={"userId": user_id})

    def submit_game_score(self, game_data: Dict[str, Any]) -> Dict[str, Any]:
        """Submit a game score"""
        return self._request("POST", "/game-scores", json=game_data)

    def get_leaderboard(self) -> Dict[str, Any]:
        """Get gamification leaderboard"""
        return self._request("GET", "/leaderboard")

    # Calendar & Meetings
    def get_meetings(self, **params) -> Dict[str, Any]:
        """Get scheduled meetings and events"""
        return self._request("GET", "/meetings", params=params)

    def create_meeting(self, meeting_data: Dict[str, Any]) -> Dict[str, Any]:
        """Create a new meeting"""
        return self._request("POST", "/meetings", json=meeting_data)

    def update_meeting(self, meeting_id: str, meeting_data: Dict[str, Any]) -> Dict[str, Any]:
        """Update meeting details"""
        return self._request("PUT", f"/meetings/{meeting_id}", json=meeting_data)

    # Smart Suggestions & AI Features
    def get_smart_suggestions(self) -> Dict[str, Any]:
        """Get AI-powered insights and suggestions"""
        return self._request("GET", "/smart-suggestions")

    def dismiss_suggestion(self, suggestion_id: str) -> Dict[str, Any]:
        """Dismiss a suggestion notification"""
        return self._request("POST", "/smart-suggestions/dismiss", 
                           json={"suggestionId": suggestion_id})

    # Behavior Intelligence
    def get_behavior_patterns(self, user_id: str) -> Dict[str, Any]:
        """Get user behavior analytics"""
        return self._request("GET", "/behavior-patterns", params={"userId": user_id})

    def get_pulse_surveys(self) -> Dict[str, Any]:
        """Get pulse survey data and insights"""
        return self._request("GET", "/pulse-surveys")

    # Manager Evaluation
    def get_manager_metrics(self, manager_id: str) -> Dict[str, Any]:
        """Get manager evaluation metrics"""
        return self._request("GET", f"/management-metrics/{manager_id}")

    def get_all_managers(self) -> Dict[str, Any]:
        """Get all managers for evaluation"""
        return self._request("GET", "/managers")

    # Message Utilities
    def get_unread_counts(self) -> Dict[str, Any]:
        """Get unread message counts"""
        return self._request("GET", "/messages/unread-counts")

    def mark_message_as_read(self, message_id: str) -> Dict[str, Any]:
        """Mark a message as read"""
        return self._request("PUT", f"/messages/{message_id}/read")

    # User Management Extensions
    def create_user(self, user_data: Dict[str, Any]) -> Dict[str, Any]:
        """Create a new user account"""
        return self._request("POST", "/users", json=user_data)

    def update_user(self, user_id: str, user_data: Dict[str, Any]) -> Dict[str, Any]:
        """Update user profile and role"""
        return self._request("PUT", f"/users/{user_id}", json=user_data)

    def get_messaging_users(self) -> Dict[str, Any]:
        """Get users available for messaging"""
        return self._request("GET", "/users/messaging")

# Usage Examples:

# Initialize API client
# api = TeamITAPI("your-api-key-here")

# Task Management
# tasks = api.get_tasks(status="pending", assignee_id="user123")
# new_task = api.create_task({
#     "title": "Review quarterly reports",
#     "description": "Analyze Q4 performance metrics",
#     "assigneeId": "user123",
#     "priority": "High",
#     "dueDate": "2024-02-15"
# })

# Analytics & Performance
# analytics = api.get_analytics(period="7d")
# user_performance = api.get_performance_metrics("user123", "30d")

# Gamification
# challenges = api.get_challenges()
# user_points = api.get_user_points("user123")
# leaderboard = api.get_leaderboard()

# Smart Suggestions
# suggestions = api.get_smart_suggestions()
# api.dismiss_suggestion("suggestion123")

# Organization Management
# branches = api.get_branches()
# departments = api.get_departments()`;
        break;
      default:
        return;
    }

    const blob = new Blob([sdkContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-gray-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      {/* Hero Header */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600 via-purple-600 to-blue-800 opacity-10"></div>
        <div className="relative">
          {/* Navigation */}
          <nav className="bg-white/90 dark:bg-gray-900/90 backdrop-blur-lg border-b border-gray-200/20 dark:border-gray-700/20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex items-center justify-between h-16">
                <div className="flex items-center space-x-4">
                  <Link to="/" className="flex items-center space-x-3">
                    <img 
                      src={isDark ? logoWhite : logoColor} 
                      alt="Team-IT" 
                      className="h-10 w-auto"
                    />
                  </Link>
                  <div className="h-6 w-px bg-gray-300 dark:bg-gray-600"></div>
                  <span className="text-lg font-semibold text-gray-300">Developer Portal</span>
                </div>
                <div className="flex items-center space-x-4">
                  <div className="flex items-center space-x-2 text-sm text-gray-300">
                    <span>Welcome, {developer?.name}</span>
                  </div>
                  <button 
                    onClick={handleLogout}
                    className="text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors text-sm font-medium"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            </div>
          </nav>

          {/* Hero Section */}
          <div className="py-16 px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto text-center">
              <h1 className="text-5xl font-bold text-white mb-6">
                Build with <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">Team-IT</span>
              </h1>
              <p className="text-xl text-gray-300 mb-8 max-w-3xl mx-auto">
                Integrate powerful enterprise team management, analytics, and collaboration features into your applications with our comprehensive REST API.
              </p>
              
              {/* Quick Actions */}
              <div className="flex flex-col sm:flex-row gap-4 justify-center mb-8">
                <button
                  onClick={() => setActiveTab('documentation')}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-lg font-semibold transition-all duration-300 transform hover:scale-105 flex items-center justify-center"
                >
                  Get Started Free <ArrowRight className="ml-2" size={20} />
                </button>
                <button
                  onClick={() => setActiveTab('documentation')}
                  className="border-2 border-gray-600 text-gray-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 px-8 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center"
                >
                  <Book className="mr-2" size={20} />
                  View Docs
                </button>
              </div>

              {/* Status Banner */}
              <div className="inline-flex items-center px-4 py-2 bg-green-900/30 text-green-300 rounded-full text-sm font-medium">
                <div className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse"></div>
                API Status: All systems operational
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Clear Explanation Banner */}
        <div className="bg-blue-900/20 border border-blue-800 rounded-2xl p-6 mb-8">
          <div className="flex items-start space-x-4">
            <div className="bg-blue-900/50 w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0">
              <Heart className="text-blue-600 dark:text-blue-400" size={20} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-blue-900 dark:text-blue-100 mb-2">
                Simple Answer: No API Keys Required!
              </h3>
              <p className="text-blue-200 text-sm leading-relaxed">
                <strong>No individual API keys.</strong> No registration. No universal keys either. 
                The entire API is completely open - developers just download our SDK and start making API calls immediately. 
                Think of it like accessing a public website - no keys needed, it just works for everyone.
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 bg-gray-800 rounded-2xl p-2 mb-8 shadow-lg">
          {[
            { id: 'overview', label: 'Overview', icon: Globe },
            { id: 'account', label: 'Account', icon: User },
            { id: 'documentation', label: 'Documentation', icon: Book },
            { id: 'sdks', label: 'SDKs & Tools', icon: Code }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center space-x-2 px-6 py-3 rounded-xl font-medium transition-all duration-300 ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white shadow-lg transform scale-105'
                  : 'text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-700'
              }`}
            >
              <tab.icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            {/* Features Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-gray-800 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
                <div className="bg-blue-900/30 w-12 h-12 rounded-xl flex items-center justify-center mb-4">
                  <Users className="text-blue-600 dark:text-blue-400" size={24} />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">Team Management</h3>
                <p className="text-gray-300 text-sm">
                  Complete user hierarchy, role-based permissions, and organizational structure APIs.
                </p>
              </div>

              <div className="bg-gray-800 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
                <div className="bg-green-900/30 w-12 h-12 rounded-xl flex items-center justify-center mb-4">
                  <BarChart3 className="text-green-600 dark:text-green-400" size={24} />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">Analytics & Insights</h3>
                <p className="text-gray-300 text-sm">
                  Real-time performance metrics, productivity analytics, and comprehensive reporting.
                </p>
              </div>

              <div className="bg-gray-800 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
                <div className="bg-purple-100 dark:bg-purple-900/30 w-12 h-12 rounded-xl flex items-center justify-center mb-4">
                  <MessageCircle className="text-purple-400" size={24} />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">Communication</h3>
                <p className="text-gray-300 text-sm">
                  Team messaging, notifications, and real-time collaboration features.
                </p>
              </div>

              <div className="bg-gray-800 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
                <div className="bg-yellow-900/30 w-12 h-12 rounded-xl flex items-center justify-center mb-4">
                  <Trophy className="text-yellow-600 dark:text-yellow-400" size={24} />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">Gamification</h3>
                <p className="text-gray-300 text-sm">
                  Points, challenges, leaderboards, and engagement tracking systems.
                </p>
              </div>
            </div>

            {/* Quick Start Guide */}
            <div className="bg-gray-800 rounded-2xl p-8 shadow-lg">
              <h2 className="text-2xl font-bold text-white mb-6">Quick Start Guide</h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div>
                  <div className="flex items-start space-x-4 mb-6">
                    <div className="bg-blue-600 text-white w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm">1</div>
                    <div>
                      <h3 className="text-lg font-semibold text-white mb-2">Start Building</h3>
                      <p className="text-gray-300 mb-4">
                        No registration required! Start making API calls immediately with our open platform.
                      </p>
                      <button
                        onClick={() => setActiveTab('documentation')}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                      >
                        View API Docs
                      </button>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-4">
                    <div className="bg-blue-600 text-white w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm">2</div>
                    <div>
                      <h3 className="text-lg font-semibold text-white mb-2">Install SDK</h3>
                      <p className="text-gray-300 mb-4">
                        Download our official SDKs for JavaScript, Python, or use direct REST calls.
                      </p>
                      <button
                        onClick={() => setActiveTab('sdks')}
                        className="border border-gray-600 text-gray-300 hover:border-blue-500 hover:text-blue-600 px-4 py-2 rounded-lg font-medium transition-colors"
                      >
                        Download SDK
                      </button>
                    </div>
                  </div>
                </div>
                
                <div>
                  <h3 className="text-lg font-semibold text-white mb-4">Make Your First Request</h3>
                  <div className="bg-gray-900 rounded-xl p-4 overflow-x-auto">
                    <pre className="text-green-400 text-sm">
{`curl -X GET "https://api.team-it.com/v1/tasks" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_API_KEY"`}
                    </pre>
                  </div>
                  <div className="mt-4 text-sm text-gray-400">
                    This will return all tasks visible to your authenticated user based on their role and permissions.
                  </div>
                </div>
              </div>
            </div>

            {/* API Endpoints Preview */}
            <div className="bg-gray-800 rounded-2xl p-8 shadow-lg">
              <h2 className="text-2xl font-bold text-white mb-6">Popular Endpoints</h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {endpoints.slice(0, 6).map((endpoint, index) => (
                  <div key={index} className="border border-gray-700 rounded-lg p-4 hover:border-blue-500 transition-colors">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-1 rounded text-xs font-bold ${
                          endpoint.method === 'GET' ? 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300' :
                          endpoint.method === 'POST' ? 'bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300' :
                          'bg-gray-800 text-gray-300 dark:bg-gray-900/30 dark:text-gray-300'
                        }`}>
                          {endpoint.method}
                        </span>
                        <code className="text-sm font-mono text-gray-300">{endpoint.path}</code>
                      </div>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        endpoint.status === 'Live' ? 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300' :
                        endpoint.status === 'Beta' ? 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300' :
                        'bg-gray-800 text-gray-300 dark:bg-gray-900/30 dark:text-gray-300'
                      }`}>
                        {endpoint.status}
                      </span>
                    </div>
                    <p className="text-sm text-gray-400">{endpoint.description}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6 text-center">
                <button
                  onClick={() => setActiveTab('documentation')}
                  className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium text-sm flex items-center justify-center mx-auto"
                >
                  View Complete API Reference <ArrowRight className="ml-1" size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'account' && (
          <div className="space-y-8">
            {/* Account Header */}
            <div className="text-center">
              <h2 className="text-3xl font-bold text-white mb-4">Developer Account</h2>
              <p className="text-gray-400 max-w-2xl mx-auto">
                Manage your Team-IT developer account and access your API credentials.
              </p>
            </div>

            {/* Account Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-gray-800 rounded-2xl p-6 shadow-lg">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                  <User className="mr-2" size={20} />
                  Profile Information
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-sm font-medium text-gray-500 dark:text-gray-400">Full Name</label>
                    <p className="text-white">{developer?.name}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500 dark:text-gray-400">Email</label>
                    <p className="text-white">{developer?.email}</p>
                  </div>
                  {developer?.company && (
                    <div>
                      <label className="text-sm font-medium text-gray-500 dark:text-gray-400">Company</label>
                      <p className="text-white">{developer.company}</p>
                    </div>
                  )}
                  {developer?.businessLocation && (
                    <div>
                      <label className="text-sm font-medium text-gray-500 dark:text-gray-400">Location</label>
                      <p className="text-white">{developer.businessLocation}</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-gray-800 rounded-2xl p-6 shadow-lg">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                  <Key className="mr-2" size={20} />
                  API Credentials
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-sm font-medium text-gray-500 dark:text-gray-400">API Key</label>
                    <div className="flex items-center space-x-2 mt-1">
                      <code className="bg-gray-700 px-3 py-1 rounded text-sm font-mono flex-1">
                        {developer?.apiKey}
                      </code>
                      <button
                        onClick={() => copyToClipboard(developer?.apiKey)}
                        className="text-gray-400 hover:text-gray-300"
                      >
                        <Copy size={16} />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500 dark:text-gray-400">Account Status</label>
                    <div className="flex items-center space-x-2 mt-1">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      <span className="text-green-600 dark:text-green-400 text-sm">Active</span>
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500 dark:text-gray-400">Member Since</label>
                    <p className="text-white text-sm">
                      {developer?.createdAt ? new Date(developer.createdAt).toLocaleDateString() : 'N/A'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* API Usage Statistics */}
            <div className="bg-gray-800 rounded-2xl p-6 shadow-lg">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                <BarChart3 className="mr-2" size={20} />
                API Usage Statistics
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">0</div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">Requests Today</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600 dark:text-green-400">0</div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">Requests This Month</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-400">∞</div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">Rate Limit</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                    {developer?.lastLogin ? new Date(developer.lastLogin).toLocaleDateString() : 'Never'}
                  </div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">Last Active</div>
                </div>
              </div>
            </div>

            {/* Account Actions */}
            <div className="bg-gray-800 rounded-2xl p-6 shadow-lg">
              <h3 className="text-lg font-semibold text-white mb-4">Account Actions</h3>
              <div className="flex flex-wrap gap-4">
                <button className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                  Download SDKs
                </button>
                <button className="border border-gray-600 text-gray-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                  View Documentation
                </button>
                <button className="border border-red-300 dark:border-red-600 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                  Regenerate API Key
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Keep the rest of the original authentication benefits below as fallback content */}
        {false && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-gray-800 rounded-2xl p-6 shadow-lg text-center">
                <div className="bg-green-900/30 w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="text-green-600 dark:text-green-400" size={24} />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">No Registration</h3>
                <p className="text-gray-300 text-sm">
                  Start making API calls immediately. No sign-up process or account creation required.
                </p>
              </div>

              <div className="bg-gray-800 rounded-2xl p-6 shadow-lg text-center">
                <div className="bg-blue-900/30 w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4">
                  <Zap className="text-blue-600 dark:text-blue-400" size={24} />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">Instant Access</h3>
                <p className="text-gray-300 text-sm">
                  All 70+ API endpoints are available instantly. No approval process or waiting periods.
                </p>
              </div>

              <div className="bg-gray-800 rounded-2xl p-6 shadow-lg text-center">
                <div className="bg-purple-100 dark:bg-purple-900/30 w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4">
                  <Heart className="text-purple-400" size={24} />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">Community Driven</h3>
                <p className="text-gray-300 text-sm">
                  Open source approach with community contributions and shared improvements.
                </p>
              </div>
            </div>

            {/* API Keys List */}
            <div className="bg-gray-800 rounded-2xl shadow-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-700">
                <h3 className="text-lg font-semibold text-white">Your API Keys</h3>
              </div>
              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                {apiKeys.map((key) => (
                  <div key={key.id} className="p-6 hover:bg-gray-700/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <h4 className="text-lg font-medium text-white">{key.name}</h4>
                          <div className="flex space-x-1">
                            {key.permissions.map((permission) => (
                              <span
                                key={permission}
                                className={`px-2 py-1 rounded text-xs font-medium ${
                                  permission === 'write'
                                    ? 'bg-orange-900/30 text-orange-300 dark:bg-orange-900/30 dark:text-orange-300'
                                    : 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300'
                                }`}
                              >
                                {permission}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center space-x-4 text-sm text-gray-500 dark:text-gray-400">
                          <span>Created: {key.createdAt}</span>
                          {key.lastUsed && <span>Last used: {key.lastUsed}</span>}
                        </div>
                        <div className="mt-3 flex items-center space-x-2">
                          <code className="bg-gray-700 px-3 py-2 rounded text-sm font-mono">
                            {visibleKeys.has(key.id) ? key.key : maskKey(key.key)}
                          </code>
                          <button
                            onClick={() => toggleKeyVisibility(key.id)}
                            className="p-2 text-gray-500 hover:text-gray-400 dark:hover:text-gray-200 transition-colors"
                          >
                            {visibleKeys.has(key.id) ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                          <button
                            onClick={() => copyToClipboard(key.key, key.id)}
                            className="p-2 text-gray-500 hover:text-gray-400 dark:hover:text-gray-200 transition-colors"
                          >
                            {copiedKey === key.id ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
                          </button>
                        </div>
                      </div>
                      <button
                        onClick={() => deleteApiKey(key.id)}
                        className="ml-4 p-2 text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Security Notice */}
            <div className="bg-yellow-900/20 border border-yellow-800 rounded-xl p-4">
              <div className="flex items-start space-x-3">
                <AlertCircle className="text-yellow-600 dark:text-yellow-400 mt-0.5" size={20} />
                <div>
                  <h4 className="text-yellow-300 font-medium">Security Best Practices</h4>
                  <ul className="text-yellow-700 dark:text-yellow-400 text-sm mt-2 space-y-1">
                    <li>• Store API keys securely and never commit them to version control</li>
                    <li>• Use different keys for development and production environments</li>
                    <li>• Regularly rotate your API keys for enhanced security</li>
                    <li>• Monitor API key usage through our analytics dashboard</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'documentation' && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Sidebar Navigation */}
            <div className="lg:col-span-1">
              <div className="bg-gray-800 rounded-2xl p-6 shadow-lg sticky top-8">
                <h3 className="text-lg font-semibold text-white mb-4">Documentation</h3>
                <nav className="space-y-2">
                  <a href="#getting-started" className="block text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 text-sm font-medium">
                    Getting Started
                  </a>
                  <a href="#authentication" className="block text-gray-400 hover:text-gray-900 dark:hover:text-white text-sm">
                    Authentication
                  </a>
                  <a href="#endpoints" className="block text-gray-400 hover:text-gray-900 dark:hover:text-white text-sm">
                    API Endpoints
                  </a>
                  <a href="#errors" className="block text-gray-400 hover:text-gray-900 dark:hover:text-white text-sm">
                    Error Handling
                  </a>
                  <a href="#rate-limits" className="block text-gray-400 hover:text-gray-900 dark:hover:text-white text-sm">
                    Rate Limits
                  </a>
                  <a href="#webhooks" className="block text-gray-400 hover:text-gray-900 dark:hover:text-white text-sm">
                    Webhooks
                  </a>
                </nav>
              </div>
            </div>

            {/* Documentation Content */}
            <div className="lg:col-span-3">
              <div className="bg-gray-800 rounded-2xl p-8 shadow-lg">
                <div id="getting-started" className="mb-12">
                  <h2 className="text-3xl font-bold text-white mb-6">Getting Started</h2>
                  
                  <div className="prose dark:prose-invert max-w-none">
                    <h3 className="text-xl font-semibold text-white mb-4">Authentication Required</h3>
                    <p className="text-gray-300 mb-4">
                      Get your API key by signing up and include it in all API requests using Bearer Token authentication:
                    </p>
                    
                    <div className="bg-gray-900 rounded-xl p-4 mb-6 overflow-x-auto">
                      <pre className="text-green-400 text-sm">
{`curl -H "Content-Type: application/json" \\
     -H "Authorization: Bearer YOUR_API_KEY" \\
     https://api.team-it.com/v1/tasks`}
                      </pre>
                    </div>

                    <h3 className="text-xl font-semibold text-white mb-4">Base URL</h3>
                    <p className="text-gray-300 mb-4">
                      All API endpoints are relative to the base URL:
                    </p>
                    <div className="bg-gray-700 rounded-lg p-3 mb-6">
                      <code className="text-sm font-mono">https://api.team-it.com/v1</code>
                    </div>

                    <h3 className="text-xl font-semibold text-white mb-4">Response Format</h3>
                    <p className="text-gray-300 mb-4">
                      All responses are returned in JSON format with consistent structure:
                    </p>
                    
                    <div className="bg-gray-900 rounded-xl p-4 mb-6 overflow-x-auto">
                      <pre className="text-green-400 text-sm">
{`{
  "data": {
    // Response data
  },
  "meta": {
    "status": "success",
    "timestamp": "2024-01-20T10:00:00Z"
  }
}`}
                      </pre>
                    </div>

                    <h3 className="text-xl font-semibold text-white mb-4">Common Endpoints</h3>
                    
                    <h4 className="text-lg font-medium text-white mb-3">Tasks API</h4>
                    <div className="space-y-4 mb-6">
                      <div className="border border-gray-700 rounded-lg p-4">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300 px-2 py-1 rounded text-xs font-bold">GET</span>
                          <code className="text-sm font-mono">/tasks</code>
                        </div>
                        <p className="text-gray-300 text-sm">Retrieve tasks with role-based filtering</p>
                      </div>

                      <div className="border border-gray-700 rounded-lg p-4">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300 px-2 py-1 rounded text-xs font-bold">POST</span>
                          <code className="text-sm font-mono">/tasks</code>
                        </div>
                        <p className="text-gray-300 text-sm">Create new tasks with assignment workflow</p>
                      </div>

                      <div className="border border-gray-700 rounded-lg p-4">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300 px-2 py-1 rounded text-xs font-bold">POST</span>
                          <code className="text-sm font-mono">/tasks/:id/rate</code>
                        </div>
                        <p className="text-gray-300 text-sm">Rate completed tasks (managers only)</p>
                      </div>
                    </div>

                    <h4 className="text-lg font-medium text-white mb-3">Analytics API</h4>
                    <div className="space-y-4 mb-6">
                      <div className="border border-gray-700 rounded-lg p-4">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300 px-2 py-1 rounded text-xs font-bold">GET</span>
                          <code className="text-sm font-mono">/analytics</code>
                        </div>
                        <p className="text-gray-300 text-sm">Get comprehensive performance analytics</p>
                      </div>

                      <div className="border border-gray-700 rounded-lg p-4">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300 px-2 py-1 rounded text-xs font-bold">GET</span>
                          <code className="text-sm font-mono">/analytics/performance/:userId</code>
                        </div>
                        <p className="text-gray-300 text-sm">Get user performance metrics</p>
                      </div>
                    </div>

                    <h3 className="text-xl font-semibold text-white mb-4">Error Handling</h3>
                    <p className="text-gray-300 mb-4">
                      The API uses conventional HTTP response codes and returns error details in JSON format:
                    </p>
                    
                    <div className="bg-gray-900 rounded-xl p-4 mb-6 overflow-x-auto">
                      <pre className="text-green-400 text-sm">
{`{
  "error": {
    "code": "invalid_request",
    "message": "The request is missing required parameters",
    "details": {
      "missing_fields": ["assigneeId", "dueDate"]
    }
  },
  "meta": {
    "status": "error",
    "timestamp": "2024-01-20T10:00:00Z"
  }
}`}
                      </pre>
                    </div>

                    <h3 className="text-xl font-semibold text-white mb-4">Rate Limiting</h3>
                    <p className="text-gray-300 mb-4">
                      API requests are rate limited to ensure fair usage:
                    </p>
                    <ul className="text-gray-300 list-disc list-inside space-y-1 mb-6">
                      <li>1000 requests per hour for read operations</li>
                      <li>500 requests per hour for write operations</li>
                      <li>Rate limit headers included in all responses</li>
                      <li>Burst capacity of 100 requests per minute</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'sdks' && (
          <div className="space-y-8">
            {/* SDKs Header */}
            <div className="text-center">
              <h2 className="text-3xl font-bold text-white mb-4">SDKs & Developer Tools</h2>
              <p className="text-gray-400 max-w-2xl mx-auto">
                Official SDKs and tools to accelerate your integration with Team-IT's enterprise features.
              </p>
            </div>

            {/* SDK Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* JavaScript SDK */}
              <div className="bg-gray-800 rounded-2xl p-8 shadow-lg hover:shadow-xl transition-all duration-300">
                <div className="flex items-center space-x-4 mb-6">
                  <div className="bg-yellow-900/30 w-12 h-12 rounded-xl flex items-center justify-center">
                    <Code className="text-yellow-600 dark:text-yellow-400" size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-white">JavaScript SDK</h3>
                    <p className="text-gray-400">Official JavaScript/Node.js client</p>
                  </div>
                </div>
                
                <div className="bg-gray-900 rounded-xl p-4 mb-6 overflow-x-auto">
                  <pre className="text-green-400 text-sm">
{`npm install team-it-sdk

import TeamITAPI from 'team-it-sdk';

const api = new TeamITAPI('your-api-key');
const tasks = await api.getTasks({
  status: 'pending',
  assigneeId: 'user123'
});`}
                  </pre>
                </div>

                <div className="flex space-x-3">
                  <button
                    onClick={() => downloadSDK('javascript')}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center justify-center"
                  >
                    <Download className="mr-2" size={16} />
                    Download SDK
                  </button>
                  <a
                    href="https://github.com/team-it/javascript-sdk"
                    className="flex-1 border border-gray-600 text-gray-300 hover:border-blue-500 hover:text-blue-600 px-4 py-2 rounded-lg font-medium transition-colors flex items-center justify-center"
                  >
                    <ExternalLink className="mr-2" size={16} />
                    GitHub
                  </a>
                </div>
              </div>

              {/* Python SDK */}
              <div className="bg-gray-800 rounded-2xl p-8 shadow-lg hover:shadow-xl transition-all duration-300">
                <div className="flex items-center space-x-4 mb-6">
                  <div className="bg-blue-900/30 w-12 h-12 rounded-xl flex items-center justify-center">
                    <Terminal className="text-blue-600 dark:text-blue-400" size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-white">Python SDK</h3>
                    <p className="text-gray-400">Official Python client library</p>
                  </div>
                </div>
                
                <div className="bg-gray-900 rounded-xl p-4 mb-6 overflow-x-auto">
                  <pre className="text-green-400 text-sm">
{`pip install team-it-sdk

from team_it import TeamITAPI

api = TeamITAPI('your-api-key')
tasks = api.get_tasks(
    status='pending',
    assignee_id='user123'
)`}
                  </pre>
                </div>

                <div className="flex space-x-3">
                  <button
                    onClick={() => downloadSDK('python')}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center justify-center"
                  >
                    <Download className="mr-2" size={16} />
                    Download SDK
                  </button>
                  <a
                    href="https://github.com/team-it/python-sdk"
                    className="flex-1 border border-gray-600 text-gray-300 hover:border-blue-500 hover:text-blue-600 px-4 py-2 rounded-lg font-medium transition-colors flex items-center justify-center"
                  >
                    <ExternalLink className="mr-2" size={16} />
                    GitHub
                  </a>
                </div>
              </div>
            </div>

            {/* Tools Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-gray-800 rounded-2xl p-6 shadow-lg text-center">
                <div className="bg-purple-100 dark:bg-purple-900/30 w-12 h-12 rounded-xl flex items-center justify-center mb-4 mx-auto">
                  <Webhook className="text-purple-400" size={24} />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">Webhooks</h3>
                <p className="text-gray-400 text-sm mb-4">
                  Real-time notifications for task updates, user activities, and system events.
                </p>
                <span className="inline-block bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300 px-2 py-1 rounded text-xs font-medium">
                  Coming Soon
                </span>
              </div>

              <div className="bg-gray-800 rounded-2xl p-6 shadow-lg text-center">
                <div className="bg-green-900/30 w-12 h-12 rounded-xl flex items-center justify-center mb-4 mx-auto">
                  <Server className="text-green-600 dark:text-green-400" size={24} />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">GraphQL API</h3>
                <p className="text-gray-400 text-sm mb-4">
                  Flexible data fetching with our GraphQL endpoint for complex queries.
                </p>
                <span className="inline-block bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300 px-2 py-1 rounded text-xs font-medium">
                  Beta
                </span>
              </div>

              <div className="bg-gray-800 rounded-2xl p-6 shadow-lg text-center">
                <div className="bg-red-900/30 w-12 h-12 rounded-xl flex items-center justify-center mb-4 mx-auto">
                  <Smartphone className="text-red-600 dark:text-red-400" size={24} />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">Mobile SDKs</h3>
                <p className="text-gray-400 text-sm mb-4">
                  Native iOS and Android SDKs for mobile app integration.
                </p>
                <span className="inline-block bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300 px-2 py-1 rounded text-xs font-medium">
                  Planned
                </span>
              </div>
            </div>

            {/* Code Examples */}
            <div className="bg-gray-800 rounded-2xl p-8 shadow-lg">
              <h3 className="text-2xl font-bold text-white mb-6">Code Examples</h3>
              
              <div className="space-y-6">
                <div>
                  <h4 className="text-lg font-semibold text-white mb-3">Task Management</h4>
                  <div className="bg-gray-900 rounded-xl p-4 overflow-x-auto">
                    <pre className="text-green-400 text-sm">
{`// Create a new task
const task = await api.createTask({
  title: 'Complete quarterly report',
  description: 'Prepare Q4 performance analysis',
  assigneeId: 'user_123',
  priority: 'high',
  dueDate: '2024-02-15T10:00:00Z',
  type: 'operational'
});

// Rate a completed task (managers only)
await api.rateTask(task.id, 5, 'Excellent work on the analysis!');`}
                    </pre>
                  </div>
                </div>

                <div>
                  <h4 className="text-lg font-semibold text-white mb-3">Analytics & Performance</h4>
                  <div className="bg-gray-900 rounded-xl p-4 overflow-x-auto">
                    <pre className="text-green-400 text-sm">
{`// Get team performance analytics
const analytics = await api.getAnalytics({
  period: '30d',
  metrics: ['completion_rate', 'avg_rating', 'on_time_delivery']
});

// Get individual user performance
const userMetrics = await api.getPerformanceMetrics('user_123', '7d');
console.log(\`Completion rate: \${userMetrics.completionRate}%\`);`}
                    </pre>
                  </div>
                </div>

                <div>
                  <h4 className="text-lg font-semibold text-white mb-3">Team Communication</h4>
                  <div className="bg-gray-900 rounded-xl p-4 overflow-x-auto">
                    <pre className="text-green-400 text-sm">
{`// Send a message to team member
await api.sendMessage('user_456', 'Great job on the project milestone!');

// Get unread message counts
const unreadCounts = await api.getMessages({ unread: true });
console.log(\`You have \${unreadCounts.totalUnread} unread messages\`);`}
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Create API Key Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
            <div className="bg-gray-800 rounded-2xl p-6 w-full max-w-md h-fit">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white">Create API Key</h3>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="text-gray-500 hover:text-gray-400 dark:hover:text-gray-200"
                >
                  <X size={20} />
                </button>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Key Name
                  </label>
                  <input
                    type="text"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="e.g., Production API Key"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Permissions
                  </label>
                  <div className="space-y-2">
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={selectedPermissions.includes('read')}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedPermissions([...selectedPermissions, 'read']);
                          } else {
                            setSelectedPermissions(selectedPermissions.filter(p => p !== 'read'));
                          }
                        }}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="ml-2 text-sm text-gray-300">Read access</span>
                    </label>
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={selectedPermissions.includes('write')}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedPermissions([...selectedPermissions, 'write']);
                          } else {
                            setSelectedPermissions(selectedPermissions.filter(p => p !== 'write'));
                          }
                        }}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="ml-2 text-sm text-gray-300">Write access</span>
                    </label>
                  </div>
                </div>
              </div>
              
              <div className="flex space-x-3 mt-6">
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 border border-gray-600 text-gray-300 px-4 py-2 rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={createApiKey}
                  disabled={!newKeyName || selectedPermissions.length === 0}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg font-medium transition-colors"
                >
                  Create Key
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Developers;