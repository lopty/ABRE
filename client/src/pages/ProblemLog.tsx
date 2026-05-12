import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Bot, Send, X, Settings, Brain, Users, Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useLocation } from 'wouter';

interface Message {
  id: string;
  content: string;
  sender: 'user' | 'ai';
  timestamp: string;
}

interface ProblemDetails {
  category: string;
  shareWith: string;
  anonymousMode: boolean;
  urgency: 'low' | 'medium' | 'high' | 'critical';
  description: string;
}

interface PersonalInfo {
  personalityType: string;
  workStyle: string;
  preferences: string;
  goals: string;
  challenges: string;
}

export default function ProblemLog() {
  const { user } = useAuth();
  const [location, setLocation] = useLocation();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      content: "Hello! I'm ARIA, your complaint resolution specialist. I analyze workplace concerns and provide prioritized solutions to help you address them effectively.\n\nWhen you open a complaint from the list, I'll provide:\n• Risk assessment and urgency classification\n• Root cause analysis\n• Prioritized action steps (from most urgent to preventive measures)\n• Implementation guidance\n\nSelect a complaint from the All Complaints page to get started.",
      sender: 'ai',
      timestamp: new Date().toISOString()
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [showReportForm, setShowReportForm] = useState(false);
  const [showSelfLoggingForm, setShowSelfLoggingForm] = useState(false);
  const [showExecuteTaskMenu, setShowExecuteTaskMenu] = useState(false);
  const [ariaContext, setAriaContext] = useState<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [problemDetails, setProblemDetails] = useState<ProblemDetails>({
    category: '',
    shareWith: '',
    anonymousMode: true,
    urgency: 'medium',
    description: ''
  });

  const [personalInfo, setPersonalInfo] = useState<PersonalInfo>({
    personalityType: '',
    workStyle: '',
    preferences: '',
    goals: '',
    challenges: ''
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Fetch role-based context for Aria
  useEffect(() => {
    const fetchAriaContext = async () => {
      try {
        const context = await apiRequest('/api/aria/context', {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        });
        setAriaContext(context);
      } catch (error) {
        console.error('Failed to fetch aria context:', error);
      }
    };
    
    fetchAriaContext();
  }, []);

  // Load complaint context when coming from AllComplaints page
  useEffect(() => {
    // Parse query string from current location
    const queryString = window.location.search;
    const urlParams = new URLSearchParams(queryString);
    const complaintId = urlParams.get('complaint');
    const complaintContext = sessionStorage.getItem('ariaComplaintContext');
    
    if (complaintId && complaintContext) {
      // Generate smart suggestions for the complaint
      generateSmartSuggestions(complaintId, complaintContext);
      
      // Clear the sessionStorage after loading
      sessionStorage.removeItem('ariaComplaintContext');
      sessionStorage.removeItem('complaintReportId');
      
      // Update the URL to remove the complaint parameter
      setLocation('/problem-log');
    }
  }, [location]);

  const generateSmartSuggestions = async (complaintId: string, complaintContext: string) => {
    try {
      setIsLoading(true);
      
      // Add initial complaint context message
      const contextMessage: Message = {
        id: `complaint-${complaintId}`,
        content: `📋 **COMPLAINT SUBMITTED BY AN EMPLOYEE**\n\nI have details of a workplace concern that was submitted by one of your employees. Let me analyze this and provide you with smart suggestions for resolution.\n\n${complaintContext}`,
        sender: 'ai',
        timestamp: new Date().toISOString()
      };
      
      setMessages(prev => [...prev, contextMessage]);
      
      // Fetch smart suggestions from the API
      const suggestions = await apiRequest(`/api/anonymous-reports/${complaintId}/suggestions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      // Format suggestions as a message
      const suggestionsContent = formatSuggestionsMessage(suggestions);
      
      const suggestionsMessage: Message = {
        id: `suggestions-${complaintId}`,
        content: suggestionsContent,
        sender: 'ai',
        timestamp: new Date().toISOString()
      };
      
      setMessages(prev => [...prev, suggestionsMessage]);
      
      // Add Aria's follow-up message
      const followUpMessage: Message = {
        id: `followup-${complaintId}`,
        content: `Now that you have these actionable suggestions, I'm here to help you implement them or discuss any questions you might have. You can:\n\n• Ask me to elaborate on any specific suggestion\n• Discuss how to adapt these actions to your specific situation\n• Get help creating communication templates or scripts\n• Plan a timeline for implementing these solutions\n\nWhat would you like to focus on first?`,
        sender: 'ai',
        timestamp: new Date().toISOString()
      };
      
      setMessages(prev => [...prev, followUpMessage]);
      
    } catch (error) {
      console.error('Error generating suggestions:', error);
      
      // Fallback to basic context message if suggestions fail
      const fallbackMessage: Message = {
        id: `complaint-fallback-${complaintId}`,
        content: `📋 **COMPLAINT SUBMITTED BY AN EMPLOYEE**\n\nI have details of a workplace concern that was submitted by one of your employees. Let me help you understand the situation and develop an action plan to address it effectively.\n\n${complaintContext}\n\n**Next Steps I Can Help With:**\n• Analyze the severity and impact of this complaint\n• Suggest immediate actions to address the concern\n• Develop a follow-up plan to prevent similar issues\n• Create a communication strategy for affected team members\n• Recommend policy or process improvements\n\nWhat would you like to focus on first?`,
        sender: 'ai',
        timestamp: new Date().toISOString()
      };
      
      setMessages(prev => [...prev, fallbackMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const formatSuggestionsMessage = (suggestions: any[]) => {
    if (!suggestions || suggestions.length === 0) {
      return '🤔 I was unable to generate specific suggestions for this complaint, but I can help you develop a custom action plan.';
    }
    
    const urgentSuggestions = suggestions.filter(s => s.priority === 'urgent');
    const highSuggestions = suggestions.filter(s => s.priority === 'high');
    const mediumSuggestions = suggestions.filter(s => s.priority === 'medium');
    const lowSuggestions = suggestions.filter(s => s.priority === 'low');
    
    let content = '🎯 **SMART RESOLUTION SUGGESTIONS**\n\nBased on my analysis of this complaint, here are prioritized action items:\n\n';
    
    if (urgentSuggestions.length > 0) {
      content += '🚨 **URGENT ACTIONS** (Immediate - Within 24 hours)\n';
      urgentSuggestions.forEach((suggestion, index) => {
        content += `**${index + 1}. ${suggestion.title}**\n${suggestion.description}\n*⏰ ${suggestion.timeframe}*\n\n`;
      });
    }
    
    if (highSuggestions.length > 0) {
      content += '🔥 **HIGH PRIORITY** (Within 3-5 days)\n';
      highSuggestions.forEach((suggestion, index) => {
        content += `**${index + 1}. ${suggestion.title}**\n${suggestion.description}\n*⏰ ${suggestion.timeframe}*\n\n`;
      });
    }
    
    if (mediumSuggestions.length > 0) {
      content += '📋 **SCHEDULED ACTIONS** (Within 1-2 weeks)\n';
      mediumSuggestions.forEach((suggestion, index) => {
        content += `**${index + 1}. ${suggestion.title}**\n${suggestion.description}\n*⏰ ${suggestion.timeframe}*\n\n`;
      });
    }
    
    if (lowSuggestions.length > 0) {
      content += '🌱 **PREVENTIVE MEASURES** (Within 1 month)\n';
      lowSuggestions.forEach((suggestion, index) => {
        content += `**${index + 1}. ${suggestion.title}**\n${suggestion.description}\n*⏰ ${suggestion.timeframe}*\n\n`;
      });
    }
    
    return content;
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      content: inputMessage.trim(),
      sender: 'user',
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);

    try {
      // Build context string for Aria
      let contextString = '';
      if (ariaContext) {
        if (ariaContext.role === 'admin') {
          contextString = `\n\n[COMPANY CONTEXT - Admin View]\n${JSON.stringify(ariaContext.organizationStats, null, 2)}\n[TEAM PERFORMANCE]\n${JSON.stringify(ariaContext.teamPerformance, null, 2)}\n[RECENT ACTIVITY]\n${JSON.stringify(ariaContext.recentActivity, null, 2)}\n[ACTION ITEMS]\n${JSON.stringify(ariaContext.actionItems, null, 2)}`;
        } else {
          contextString = `\n\n[YOUR WORK CONTEXT]\n${JSON.stringify(ariaContext.personalStats, null, 2)}\n[RECENT ACTIVITY]\n${JSON.stringify(ariaContext.recentActivity, null, 2)}\n[HIGH PRIORITY TASKS]\n${JSON.stringify(ariaContext.highPriorityTasks, null, 2)}`;
        }
      }

      const response = await apiRequest('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: inputMessage.trim() + contextString,
          conversationHistory: messages.map(msg => ({
            role: msg.sender === 'user' ? 'user' : 'assistant',
            content: msg.content
          }))
        })
      });

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: response.response,
        sender: 'ai',
        timestamp: new Date().toISOString()
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (error: any) {
      toast.error(error.message || 'Failed to get AI response');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle creating multiple users via action button
  const handleCreateUsers = async (userData: any[]) => {
    if (!userData || userData.length === 0) {
      toast.error('No user data provided');
      return;
    }

    setIsCreating(true);
    
    try {
      const response = await apiRequest('/api/aria-admin-actions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action: 'CREATE_USER',
          data: userData
        })
      });
      
      toast.success(`Successfully created ${userData.length} user${userData.length > 1 ? 's' : ''}!`);
      
      // Add success message to chat
      const successMessage = {
        id: Date.now().toString(),
        content: `✅ Success! Created ${userData.length} user${userData.length > 1 ? 's' : ''}:\n\n${userData.map((user: any, index: number) => `${index + 1}. ${user.name} (${user.email})\n   • Job Title: ${user.jobTitle}\n   • Login credentials sent to email`).join('\n\n')}`,
        sender: 'ai' as const,
        timestamp: new Date().toISOString()
      };
      
      setMessages(prev => [...prev, successMessage]);
      
    } catch (error: any) {
      console.error('User creation error:', error);
      toast.error(error.message || 'Failed to create users');
      
      // Add error message to chat
      const errorMessage = {
        id: Date.now().toString(),
        content: `❌ **Error creating users:** ${error.message || 'Unknown error occurred'}`,
        sender: 'ai' as const,
        timestamp: new Date().toISOString()
      };
      
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsCreating(false);
    }
  };

  const handleExecuteTask = async (taskType: string) => {
    setShowExecuteTaskMenu(false);
    
    const taskMessage: Message = {
      id: Date.now().toString(),
      content: `Execute ${taskType} task`,
      sender: 'user',
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, taskMessage]);
    setIsLoading(true);

    try {
      const response = await apiRequest('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Execute ${taskType} task`,
          conversationHistory: messages.map(msg => ({
            role: msg.sender === 'user' ? 'user' : 'assistant',
            content: msg.content
          })),
          executeTaskType: taskType
        })
      });

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: response.response,
        sender: 'ai',
        timestamp: new Date().toISOString()
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (error: any) {
      toast.error(error.message || 'Failed to execute task');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelfLogging = async () => {
    if (!personalInfo.personalityType && !personalInfo.workStyle && !personalInfo.preferences) {
      toast.error('Please fill in at least one field');
      return;
    }

    const personalDataMessage = `Store this information about me permanently: Personality Type: ${personalInfo.personalityType}, Work Style: ${personalInfo.workStyle}, Preferences: ${personalInfo.preferences}, Goals: ${personalInfo.goals}, Challenges: ${personalInfo.challenges}`;

    const userMessage: Message = {
      id: Date.now().toString(),
      content: "I'd like to share some personal information for you to remember.",
      sender: 'user',
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const response = await apiRequest('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: personalDataMessage,
          conversationHistory: messages.map(msg => ({
            role: msg.sender === 'user' ? 'user' : 'assistant',
            content: msg.content
          }))
        })
      });

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: response.response,
        sender: 'ai',
        timestamp: new Date().toISOString()
      };

      setMessages(prev => [...prev, aiMessage]);
      setShowSelfLoggingForm(false);
      setPersonalInfo({ personalityType: '', workStyle: '', preferences: '', goals: '', challenges: '' });
      toast.success('Personal information stored successfully!');
    } catch (error: any) {
      toast.error(error.message || 'Failed to store personal information');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReportSubmit = async () => {
    if (!problemDetails.category || !problemDetails.description) {
      toast.error('Please fill in all required fields');
      return;
    }

    try {
      console.log('Submitting report with data:', {
        category: problemDetails.category,
        shareWith: problemDetails.shareWith,
        description: problemDetails.description
      });

      const response = await apiRequest('/api/anonymous-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: problemDetails.category,
          shareWith: problemDetails.shareWith,
          description: problemDetails.description
        })
      });

      const confirmationMessage: Message = {
        id: Date.now().toString(),
        content: `✅ **Report submitted successfully!** Your report has been logged with ID: **${response.reportId}**\n\nThank you for bringing this to our attention. The appropriate team has been notified and will review your concern. If you marked this as non-anonymous, someone may reach out to you directly.`,
        sender: 'ai',
        timestamp: new Date().toISOString()
      };

      setMessages(prev => [...prev, confirmationMessage]);
      setShowReportForm(false);
      setProblemDetails({
        category: '',
        shareWith: '',
        anonymousMode: true,
        urgency: 'medium',
        description: ''
      });
      
      toast.success('Report submitted successfully!');
    } catch (error: any) {
      toast.error(error.message || 'Failed to submit report');
    }
  };

  const startNewConversation = () => {
    setMessages([
      {
        id: '1',
        content: "Hello! I'm ARIA, your complaint resolution specialist. I analyze workplace concerns and provide prioritized solutions to help you address them effectively.\n\nWhen you open a complaint from the list, I'll provide:\n• Risk assessment and urgency classification\n• Root cause analysis\n• Prioritized action steps (from most urgent to preventive measures)\n• Implementation guidance\n\nSelect a complaint from the All Complaints page to get started.",
        sender: 'ai',
        timestamp: new Date().toISOString()
      }
    ]);
    setShowReportForm(false);
    setProblemDetails({
      category: '',
      shareWith: '',
      anonymousMode: true,
      urgency: 'medium',
      description: ''
    });
  };

  // Function to render AI messages with professional complaint cards
  const renderAIMessage = (content: string) => {
    // Check if this is a complaint report message
    if (content.includes('COMPLAINT SUBMITTED BY AN EMPLOYEE') || content.includes('New complaint from an employee') || content.includes('I have details of a workplace concern')) {
      return renderComplaintCard(content);
    }
    
    // Clean content and render as markdown
    const cleanContent = content.replace(/🔄 \*\*EXECUTE_ACTION_BUTTON:\*\*.*$/gm, '').replace(/\*\*EXECUTE_ACTION_BUTTON:\*\*.*$/gm, '').replace(/ACTION_DATA:.*$/gm, '').trim();
    return <MarkdownRenderer content={cleanContent} className="text-sm" />;
  };

  // Function to render professional complaint cards like deployed version
  const renderComplaintCard = (content: string) => {
    // Extract complaint details from the content
    const lines = content.split('\n');
    let category = 'General';
    let submittedBy = 'Anonymous';
    let branch = 'Unknown';
    let status = 'unread';
    let description = '';
    let reportDate = new Date().toLocaleDateString();
    
    // Extract the actual complaint text from AI response
    lines.forEach(line => {
      if (line.includes('Category:')) {
        category = line.split(':')[1]?.trim() || category;
      }
      if (line.includes('Submitted:') || line.includes('Submitted by:')) {
        submittedBy = line.split(':')[1]?.trim() || submittedBy;
      }
      if (line.includes('Branch:')) {
        branch = line.split(':')[1]?.trim() || branch;
      }
      if (line.includes('Status:')) {
        status = line.split(':')[1]?.trim() || status;
      }
    });
    
    // Extract the description - look for the actual complaint text
    // The pattern: "Description: [actual complaint text]"
    const descMatch = content.match(/Description:\s*(.+?)(?:\n\nHow can I help|$)/s);
    if (descMatch) {
      description = descMatch[1].trim();
    } else {
      // Alternative pattern: look for text after "provide you with smart suggestions for resolution."
      const altMatch = content.match(/provide you with smart suggestions for resolution\.\s*(.+?)(?:\n\nHow can I help|$)/s);
      if (altMatch) {
        description = altMatch[1].trim();
      } else {
        // Look for meaningful content that's not metadata
        const contentLines = lines.filter(line => {
          const trimmed = line.trim();
          return trimmed && 
                 !trimmed.includes('COMPLAINT SUBMITTED') &&
                 !trimmed.includes('Category:') &&
                 !trimmed.includes('Branch:') &&
                 !trimmed.includes('Status:') &&
                 !trimmed.includes('I have details') &&
                 !trimmed.includes('How can I help') &&
                 !trimmed.includes('smart suggestions') &&
                 trimmed.length > 15;
        });
        description = contentLines.join(' ').trim();
      }
    }

    // Get category icon and color
    const getCategoryConfig = (cat: string) => {
      const configs = {
        'bullying': { icon: '🚫', color: 'red', title: 'Bullying & Harassment Issue' },
        'skills': { icon: '🧠', color: 'blue', title: 'Skills & Training Issue' },
        'workload': { icon: '📋', color: 'orange', title: 'Work & Tasks Issue' },
        'culture': { icon: '👥', color: 'purple', title: 'Work Culture Issue' },
        'salary': { icon: '💰', color: 'green', title: 'Salary & Benefits Issue' },
        'time': { icon: '⏰', color: 'yellow', title: 'Time Management Issue' },
        'leadership': { icon: '👔', color: 'indigo', title: 'Leadership Issue' },
        'other': { icon: '📝', color: 'gray', title: 'General Concern' }
      };
      return configs[cat.toLowerCase()] || configs.other;
    };

    const config = getCategoryConfig(category);
    
    return (
      <div className="space-y-4">
        {/* Header */}
        <div className="text-center text-sm text-gray-400 bg-gray-800 px-3 py-1 rounded-full inline-block">
          {reportDate} • Anonymous Report
        </div>
        
        {/* Main Complaint Card */}
        <div className="border border-gray-600 rounded-lg overflow-hidden bg-gray-800">
          {/* Card Header */}
          <div className="bg-gray-700 dark:bg-gray-900 text-white p-4">
            <div className="flex items-center gap-3">
              <div className={`text-2xl`}>{config.icon}</div>
              <div>
                <h3 className="font-semibold text-lg">{config.title}</h3>
                <p className="text-sm text-gray-300">New complaint from an employee</p>
              </div>
            </div>
          </div>
          
          {/* Description */}
          <div className="p-4 text-gray-800 dark:text-gray-200">
            <p className="leading-relaxed">
              {description || 'No description provided'}
            </p>
          </div>
        </div>

        {/* Management Guidance Card */}
        <div className="border border-blue-800 rounded-lg overflow-hidden bg-blue-900/20">
          {/* Card Header */}
          <div className="bg-blue-600 dark:bg-blue-700 text-white p-4">
            <div className="flex items-center gap-3">
              <div className="text-2xl">🛠️</div>
              <h3 className="font-semibold text-lg">Management Guidance</h3>
            </div>
          </div>
          
          {/* Report Details */}
          <div className="p-4 space-y-4">
            <div className="bg-gray-800 p-3 rounded-lg">
              <h4 className="font-semibold text-white mb-2">Report Details</h4>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-gray-400">Category: </span>
                  <span className="text-white">{config.title.replace(' Issue', '')}</span>
                </div>
                <div>
                  <span className="text-gray-400">Level: </span>
                  <span className="text-white">Company</span>
                </div>
                <div>
                  <span className="text-gray-400">Status: </span>
                  <span className="text-red-600 dark:text-red-400">unread</span>
                </div>
              </div>
            </div>

            {/* Immediate Actions */}
            <div>
              <h4 className="font-semibold text-green-600 dark:text-green-400 mb-2">Immediate Actions</h4>
              <p className="text-sm text-green-700 dark:text-green-300">
                URGENT: Initiate formal investigation process. Document all interactions, separate involved parties if necessary, and ensure employee safety.
              </p>
            </div>

            {/* Long-term Strategy */}
            <div>
              <h4 className="font-semibold text-blue-600 dark:text-blue-400 mb-2">Long-term Strategy</h4>
              <p className="text-sm text-blue-700 dark:text-blue-300">
                Strengthen anti-harassment policies. Implement regular workplace culture surveys and establish anonymous reporting systems.
              </p>
            </div>

            {/* Risk Assessment */}
            <div>
              <h4 className="font-semibold text-red-600 dark:text-red-400 mb-2">Risk Assessment</h4>
              <p className="text-sm text-red-700 dark:text-red-300">
                🔴 HIGH RISK: Potential legal liability and employee retention issues. organization-wide impact requiring immediate intervention.
              </p>
            </div>

            {/* Separator */}
            <hr className="border-gray-600 my-4" />
            
            {/* Footer */}
            <p className="text-xs text-gray-500 dark:text-gray-400 italic">
              Ask questions below for more specific guidance on this situation.
            </p>
          </div>
        </div>
      </div>
    );
  };

  // Function to render action button outside message
  const renderActionButton = (message: Message) => {
    if (message.sender !== 'ai' || (!message.content.includes('**EXECUTE_ACTION_BUTTON:**') && !message.content.includes('ACTION_DATA:'))) {
      return null;
    }

    const actionDataMatch = message.content.match(/(?:\*\*EXECUTE_ACTION_BUTTON:\*\*|ACTION_DATA:)\s*(\[.*?\])/s);
    if (!actionDataMatch) return null;

    try {
      const userData = JSON.parse(actionDataMatch[1]);
      const userCount = userData.length;
      
      return (
        <div className="flex justify-start mt-2">
          <div className="max-w-[80%] w-full">
            <button
              onClick={() => handleCreateUsers(userData)}
              disabled={isCreating}
              className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 disabled:from-gray-400 disabled:to-gray-500 text-white font-semibold py-3 px-6 rounded-lg transition-all duration-200 shadow-lg hover:shadow-xl disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isCreating ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                  Creating Users...
                </>
              ) : (
                <>
                  🚀 Create {userCount} User{userCount > 1 ? 's' : ''}
                </>
              )}
            </button>
          </div>
        </div>
      );
    } catch (error) {
      console.error('Error parsing action data:', error);
      return null;
    }
  };

  return (
    <div className="h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--background)' }}>
      {/* Complaint Diagnostics Container */}
      <div className="w-full max-w-6xl shadow-2xl rounded-lg overflow-hidden flex flex-col h-[85vh]" style={{ backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-color)' }}>
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-700 to-purple-600 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <Bot className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-lg">ARIA Complaint Diagnostics</h1>
              </div>
              <p className="text-purple-200 text-sm">Targeted resolution insights for workplace concerns</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setLocation('/all-complaints')}
              className="px-3 py-1.5 bg-white/20 rounded-lg hover:bg-white/30 transition-colors text-sm font-medium"
            >
              All Complaints
            </button>
            <button
              onClick={() => window.history.back()}
              className="p-2 bg-white/20 rounded-lg hover:bg-white/30 transition-colors"
              title="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3" style={{ backgroundColor: 'var(--background)' }}>
          {messages.map((message) => (
            <div key={message.id} className="space-y-2">
              {/* Message Balloon */}
              <div className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] p-4 rounded-lg text-sm ${
                    message.sender === 'user'
                      ? 'bg-purple-600 text-white'
                      : ''
                  }`}
                  style={message.sender === 'ai' ? { 
                    backgroundColor: 'var(--surface-raised)', 
                    color: 'var(--primary-text-color)',
                    border: '1px solid var(--border-color)'
                  } : undefined}
                >
                  {message.sender === 'ai' && (
                    <div className="flex items-center space-x-2 mb-2">
                      <Bot className="h-4 w-4 text-purple-600" />
                      <span className="text-xs font-medium text-purple-600">ARIA</span>
                    </div>
                  )}
                  {message.sender === 'ai' ? (
                    renderAIMessage(message.content)
                  ) : (
                    <div className="whitespace-pre-wrap text-sm">{message.content}</div>
                  )}
                  <div className={`text-xs mt-1 ${message.sender === 'user' ? 'text-purple-200' : ''}`} style={message.sender === 'ai' ? { color: 'var(--secondary-text-color)' } : undefined}>
                    {new Date(message.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              </div>
              
              {/* Action Button - OUTSIDE the message balloon */}
              {renderActionButton(message)}
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="p-3 rounded-lg" style={{ backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-color)' }}>
                <div className="flex items-center space-x-2">
                  <Loader2 className="h-4 w-4 animate-spin text-purple-600" />
                  <span className="text-xs" style={{ color: 'var(--secondary-text-color)' }}>ARIA is analyzing...</span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Action Buttons - Only Report Problem for complaint context */}
        {messages.length > 1 && !showReportForm && user?.role !== 'Admin' && (
          <div className="px-4 pb-2">
            <button
              onClick={() => setShowReportForm(true)}
              className="w-full py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center justify-center space-x-2 font-medium"
            >
              <Settings className="h-5 w-5" />
              <span>Submit New Report</span>
            </button>
          </div>
        )}

        {/* Input Area */}
        <div className="p-4" style={{ backgroundColor: 'var(--surface-raised)', borderTop: '1px solid var(--border-color)' }}>
          <div className="flex space-x-3">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder="Ask about this complaint or request guidance..."
              className="flex-1 px-4 py-2 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              style={{ 
                backgroundColor: 'var(--background)', 
                color: 'var(--primary-text-color)',
                border: '1px solid var(--border-color)'
              }}
              disabled={isLoading}
            />
            <button
              onClick={handleSendMessage}
              disabled={!inputMessage.trim() || isLoading}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Report Form Modal */}
      {showReportForm && (
        <div className="fixed inset-0 bg-black/50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
          <div className="bg-gray-800 rounded-2xl p-6 w-full max-w-md h-fit">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-white">Submit Anonymous Report</h3>
              <button
                onClick={() => setShowReportForm(false)}
                className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
              >
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>

            <div className="space-y-6">
              {/* Category Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Issue Category *
                </label>
                <select
                  value={problemDetails.category}
                  onChange={(e) => setProblemDetails(prev => ({ ...prev, category: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                >
                  <option value="">Choose a category...</option>
                  <option value="skills">🧠 Skills & Training - Learning, development, skill gaps</option>
                  <option value="workload">📋 Work & Tasks - Workload, deadlines, task management</option>
                  <option value="bullying">🚫 Bullying & Harassment - Harassment, discrimination, bullying</option>
                  <option value="salary">💰 Salary & Benefits - Compensation, benefits, financial concerns</option>
                  <option value="culture">👥 Work Culture - Team dynamics, company culture</option>
                  <option value="time">⏰ Time Management - Scheduling, work-life balance</option>
                  <option value="leadership">👔 Leadership Issues - Management, leadership concerns</option>
                  <option value="other">📝 Other Concerns - Any other workplace matter</option>
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Detailed Description *
                </label>
                <textarea
                  value={problemDetails.description}
                  onChange={(e) => setProblemDetails(prev => ({ ...prev, description: e.target.value }))}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                  placeholder="Please provide a detailed description of the issue..."
                />
              </div>

              {/* Urgency Level */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Urgency Level
                </label>
                <select
                  value={problemDetails.urgency}
                  onChange={(e) => setProblemDetails(prev => ({ ...prev, urgency: e.target.value as any }))}
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                >
                  <option value="low">Low - Can be addressed in coming weeks</option>
                  <option value="medium">Medium - Should be addressed soon</option>
                  <option value="high">High - Needs attention within days</option>
                  <option value="critical">Critical - Immediate attention required</option>
                </select>
              </div>

              {/* Share With */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Share Report With
                </label>
                <select
                  value={problemDetails.shareWith}
                  onChange={(e) => setProblemDetails(prev => ({ ...prev, shareWith: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                >
                  <option value="">Choose who to share with...</option>
                  <option value="admin">🏢 Company Admins - Report to company leadership</option>
                  <option value="branch_manager">🏛️ Branch Manager - Report to your branch leadership</option>
                </select>
              </div>

              {/* Anonymous Mode Toggle */}
              <div className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  id="anonymousMode"
                  checked={problemDetails.anonymousMode}
                  onChange={(e) => setProblemDetails(prev => ({ ...prev, anonymousMode: e.target.checked }))}
                  className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                />
                <label htmlFor="anonymousMode" className="text-sm text-gray-300">
                  Submit anonymously (recommended for sensitive issues)
                </label>
              </div>

              {/* Action Buttons */}
              <div className="flex space-x-3 pt-4">
                <button
                  onClick={() => setShowReportForm(false)}
                  className="flex-1 px-4 py-2 bg-gray-700 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleReportSubmit}
                  className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                >
                  Submit Report
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Self-Logging Form Modal */}
      {showSelfLoggingForm && (
        <div className="fixed inset-0 bg-black/50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
          <div className="bg-gray-800 rounded-2xl p-6 w-full max-w-md h-fit">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-white">Tell Me About Yourself</h3>
              <button
                onClick={() => setShowSelfLoggingForm(false)}
                className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
              >
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Leadership Questions for Admin/Manager */}
              {['Admin', 'Branch Manager', 'Coordinator'].includes(user?.role || '') ? (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Leadership Vision & Mission
                    </label>
                    <textarea
                      value={personalInfo.personalityType}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, personalityType: e.target.value }))}
                      rows={3}
                      placeholder="What is your vision for your team/organization? What mission drives your leadership?"
                      className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Leadership Style & Management Approach
                    </label>
                    <textarea
                      value={personalInfo.workStyle}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, workStyle: e.target.value }))}
                      rows={3}
                      placeholder="How do you prefer to lead and manage? What's your approach to team development?"
                      className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Personal Interests & Values
                    </label>
                    <textarea
                      value={personalInfo.preferences}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, preferences: e.target.value }))}
                      rows={3}
                      placeholder="What are your personal interests, hobbies, and core values? What do you enjoy outside of work?"
                      className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Likes & Dislikes (Professional & Personal)
                    </label>
                    <textarea
                      value={personalInfo.goals}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, goals: e.target.value }))}
                      rows={3}
                      placeholder="What do you love about leadership? What frustrates you? Share your professional and personal preferences."
                      className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Leadership Aspirations & Future Goals
                    </label>
                    <textarea
                      value={personalInfo.challenges}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, challenges: e.target.value }))}
                      rows={3}
                      placeholder="Where do you see your leadership journey going? What impact do you want to make?"
                      className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </>
              ) : (
                <>
                  {/* Regular Employee Questions */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Personality Type
                    </label>
                    <input
                      type="text"
                      value={personalInfo.personalityType}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, personalityType: e.target.value }))}
                      placeholder="e.g., ENFP, Analytical, Creative..."
                      className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Work Style
                    </label>
                    <input
                      type="text"
                      value={personalInfo.workStyle}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, workStyle: e.target.value }))}
                      placeholder="e.g., Collaborative, Independent, Detail-oriented..."
                      className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Preferences & Interests
                    </label>
                    <textarea
                      value={personalInfo.preferences}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, preferences: e.target.value }))}
                      rows={3}
                      placeholder="What motivates you? What are your interests?"
                      className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Professional Goals
                    </label>
                    <textarea
                      value={personalInfo.goals}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, goals: e.target.value }))}
                      rows={2}
                      placeholder="What are your career aspirations?"
                      className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Current Challenges
                    </label>
                    <textarea
                      value={personalInfo.challenges}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, challenges: e.target.value }))}
                      rows={2}
                      placeholder="What challenges are you currently facing?"
                      className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </>
              )}

              <div className="flex space-x-3 pt-4">
                <button
                  onClick={() => setShowSelfLoggingForm(false)}
                  className="flex-1 px-4 py-2 bg-gray-700 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSelfLogging}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  Save Info
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Execute Task Menu */}
      {showExecuteTaskMenu && (
        <div className="fixed inset-0 bg-black/50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
          <div className="bg-gray-800 rounded-2xl p-6 w-full max-w-sm h-fit">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-white">Execute Administrative Task</h3>
              <button
                onClick={() => setShowExecuteTaskMenu(false)}
                className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
              >
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => handleExecuteTask('CREATE_USER')}
                className="w-full py-3 px-4 bg-blue-900/20 text-blue-700 dark:text-blue-300 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors text-left"
              >
                <div className="font-medium">Create User</div>
                <div className="text-sm opacity-75">Add new team members to the system</div>
              </button>
              
              <button
                onClick={() => handleExecuteTask('ASSIGN_TASK')}
                className="w-full py-3 px-4 bg-green-900/20 text-green-700 dark:text-green-300 rounded-lg hover:bg-green-100 dark:hover:bg-green-900/30 transition-colors text-left"
              >
                <div className="font-medium">Assign Task</div>
                <div className="text-sm opacity-75">Delegate tasks to team members</div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}