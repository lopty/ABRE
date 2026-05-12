import { useState, useEffect, useRef } from 'react';
import { useApiOptimized as useApi, apiCallOptimized as apiCall } from '../hooks/useApiOptimized';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { 
  MessageCircle, 
  Send, 
  X, 
  Bot, 
  User,
  CheckCircle,
  Clock,
  AlertTriangle,
  ChevronDown,
  Sparkles
} from 'lucide-react';

interface Message {
  id: string;
  senderType: 'aria' | 'employee';
  content: string;
  messageType: string;
  actionOptions?: { label: string; value: string }[];
  selectedAction?: string;
  createdAt: string;
}

interface Engagement {
  id: string;
  subject: string;
  engagementType: string;
  status: string;
  outcome?: string;
  createdAt: string;
}

interface AriaEngagementChatProps {
  engagementId?: string;
  onClose?: () => void;
  embedded?: boolean;
}

export const AriaEngagementChat = ({ engagementId, onClose, embedded = false }: AriaEngagementChatProps) => {
  const { user, token } = useAuth();
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedEngagement, setSelectedEngagement] = useState<string | null>(engagementId || null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const { data: engagements, refetch: refetchEngagements } = useApi<Engagement[]>('/api/aria/engagements/my');
  const { data: messages, refetch: refetchMessages } = useApi<Message[]>(
    selectedEngagement ? `/api/aria/engagements/${selectedEngagement}/messages` : null
  );
  const { data: currentEngagement } = useApi<Engagement>(
    selectedEngagement ? `/api/aria/engagements/${selectedEngagement}` : null
  );

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (engagementId) {
      setSelectedEngagement(engagementId);
    }
  }, [engagementId]);

  const sendMessage = async (message?: string, selectedAction?: string) => {
    const content = message || inputMessage;
    if (!content.trim() && !selectedAction) return;
    if (!selectedEngagement) return;
    
    setIsLoading(true);
    setInputMessage('');
    
    try {
      await apiCall(`/api/aria/engagements/${selectedEngagement}/respond`, {
        method: 'POST',
        body: { 
          message: content,
          selectedAction 
        },
        token: token!
      });
      
      refetchMessages();
      refetchEngagements();
    } catch (error: any) {
      toast.error(error.message || 'Failed to send message');
    } finally {
      setIsLoading(false);
    }
  };

  const handleActionClick = (action: string) => {
    sendMessage(undefined, action);
  };

  const getEngagementTypeIcon = (type: string) => {
    switch (type) {
      case 'workload_check': return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      case 'task_help': return <Clock className="w-4 h-4 text-blue-500" />;
      case 'collaboration_request': return <User className="w-4 h-4 text-purple-500" />;
      case 'burnout_check': return <AlertTriangle className="w-4 h-4 text-red-500" />;
      default: return <MessageCircle className="w-4 h-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'text-green-500 bg-green-500/10';
      case 'resolved': return 'text-blue-500 bg-blue-500/10';
      case 'escalated': return 'text-orange-500 bg-orange-500/10';
      default: return 'text-gray-500 bg-gray-500/10';
    }
  };

  const activeEngagements = engagements?.filter(e => e.status === 'active') || [];
  const resolvedEngagements = engagements?.filter(e => e.status !== 'active') || [];

  return (
    <div className={`flex flex-col ${embedded ? 'h-full' : 'fixed inset-0 z-50 bg-black/50'}`}>
      <div className={`flex flex-col ${embedded ? 'h-full' : 'max-w-2xl mx-auto mt-8 mb-8 h-[calc(100%-4rem)]'} bg-gray-900 rounded-lg border border-gray-700 overflow-hidden`}>
        <div className="flex items-center justify-between p-4 border-b border-gray-700 bg-gradient-to-r from-purple-600 to-indigo-600">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-white">ARIA Assistant</h3>
              <p className="text-xs text-white/80">
                {currentEngagement ? currentEngagement.subject : 'Your virtual manager is here to help'}
              </p>
            </div>
          </div>
          {onClose && (
            <button 
              onClick={onClose}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-white" />
            </button>
          )}
        </div>

        <div className="flex flex-1 overflow-hidden">
          <div className="w-64 border-r border-gray-700 flex flex-col overflow-hidden">
            <div className="p-3 border-b border-gray-700">
              <div className="text-sm font-medium text-gray-300">Conversations</div>
            </div>
            
            <div className="flex-1 overflow-y-auto">
              {activeEngagements.length > 0 && (
                <div className="p-2">
                  <div className="text-xs font-medium text-gray-500 dark:text-gray-400 px-2 mb-2">
                    Active ({activeEngagements.length})
                  </div>
                  {activeEngagements.map(eng => (
                    <button
                      key={eng.id}
                      onClick={() => setSelectedEngagement(eng.id)}
                      className={`w-full p-2 rounded-lg text-left mb-1 transition-colors ${
                        selectedEngagement === eng.id
                          ? 'bg-purple-500/10 border border-purple-500/30'
                          : 'hover:bg-gray-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {getEngagementTypeIcon(eng.engagementType)}
                        <span className="text-sm font-medium text-white truncate">
                          {eng.subject}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`px-1.5 py-0.5 rounded text-xs ${getStatusColor(eng.status)}`}>
                          {eng.status}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              
              {resolvedEngagements.length > 0 && (
                <div className="p-2 border-t border-gray-700">
                  <div className="text-xs font-medium text-gray-500 dark:text-gray-400 px-2 mb-2">
                    Previous ({resolvedEngagements.length})
                  </div>
                  {resolvedEngagements.slice(0, 5).map(eng => (
                    <button
                      key={eng.id}
                      onClick={() => setSelectedEngagement(eng.id)}
                      className={`w-full p-2 rounded-lg text-left mb-1 transition-colors opacity-70 ${
                        selectedEngagement === eng.id
                          ? 'bg-purple-500/10 border border-purple-500/30'
                          : 'hover:bg-gray-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-gray-400" />
                        <span className="text-sm text-gray-400 truncate">
                          {eng.subject}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {(!engagements || engagements.length === 0) && (
                <div className="p-4 text-center text-gray-500 dark:text-gray-400">
                  <Sparkles className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No conversations yet</p>
                  <p className="text-xs">ARIA will reach out when needed</p>
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 flex flex-col">
            {selectedEngagement && messages ? (
              <>
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {messages.map((msg) => (
                    <div 
                      key={msg.id}
                      className={`flex ${msg.senderType === 'employee' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`max-w-[80%] ${
                        msg.senderType === 'employee' 
                          ? 'bg-purple-600 text-white rounded-lg rounded-br-sm' 
                          : 'bg-gray-800 text-white rounded-lg rounded-bl-sm'
                      } p-3`}>
                        {msg.senderType === 'aria' && (
                          <div className="flex items-center gap-2 mb-2">
                            <Bot className="w-4 h-4 text-purple-500" />
                            <span className="text-xs font-medium text-purple-500">ARIA</span>
                          </div>
                        )}
                        
                        <div className="text-sm whitespace-pre-wrap">
                          {msg.content}
                        </div>
                        
                        {msg.messageType === 'action_prompt' && msg.actionOptions && !msg.selectedAction && (
                          <div className="mt-3 space-y-2">
                            {msg.actionOptions.map((option) => (
                              <button
                                key={option.value}
                                onClick={() => handleActionClick(option.value)}
                                disabled={isLoading || currentEngagement?.status !== 'active'}
                                className="w-full px-3 py-2 bg-gray-700 text-white rounded-lg text-sm font-medium hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed border border-gray-600"
                              >
                                {option.label}
                              </button>
                            ))}
                          </div>
                        )}
                        
                        {msg.selectedAction && (
                          <div className="mt-2 text-xs opacity-70 flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" />
                            You selected: {msg.actionOptions?.find(o => o.value === msg.selectedAction)?.label || msg.selectedAction}
                          </div>
                        )}
                        
                        <div className={`text-xs mt-2 ${
                          msg.senderType === 'employee' ? 'text-white/70' : 'text-gray-500 dark:text-gray-400'
                        }`}>
                          {new Date(msg.createdAt).toLocaleTimeString()}
                        </div>
                      </div>
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>

                {currentEngagement?.status === 'active' ? (
                  <div className="p-4 border-t border-gray-700">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={inputMessage}
                        onChange={(e) => setInputMessage(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                        placeholder="Type your message..."
                        className="flex-1 px-4 py-2 bg-gray-800 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        disabled={isLoading}
                      />
                      <button
                        onClick={() => sendMessage()}
                        disabled={isLoading || !inputMessage.trim()}
                        className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 border-t border-gray-700 bg-gray-800">
                    <div className="flex items-center justify-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      This conversation has been {currentEngagement?.status || 'resolved'}
                      {currentEngagement?.outcome && (
                        <span className="text-xs">({currentEngagement.outcome.replace(/_/g, ' ')})</span>
                      )}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center text-gray-500 dark:text-gray-400">
                  <MessageCircle className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Select a conversation to view</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AriaEngagementChat;
