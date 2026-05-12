import React, { useState, useEffect } from 'react';
import { X, Send, Clock, AlertTriangle } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface ActiveFeedbackRequest {
  id: string;
  title: string;
  description: string;
  questions: Array<{
    id: string;
    type: 'text' | 'textarea' | 'emoji' | 'rating';
    label: string;
    required: boolean;
    options?: any[];
  }>;
  expiresAt: string;
  createdBy: string;
  createdAt: string;
}

const GlobalFeedbackPopup: React.FC = () => {
  const [responses, setResponses] = useState<Record<string, any>>({});
  const [currentRequestId, setCurrentRequestId] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const queryClient = useQueryClient();

  // Get current user - using API endpoint instead of localStorage
  const { data: user } = useQuery({
    queryKey: ['/api/auth/user'],
    enabled: true
  });

  // Fetch active feedback requests for the current user
  const { data: activeRequests = [] } = useQuery({
    queryKey: ['/api/feedback-requests/pending', user?.id],
    enabled: !!user?.id,
    refetchInterval: 30000 // Check every 30 seconds for new requests
  });

  // Get the first pending request
  const currentRequest = activeRequests.length > 0 ? activeRequests[0] : null;

  // Submit feedback mutation
  const submitFeedbackMutation = useMutation({
    mutationFn: async (data: { requestId: string; responses: Record<string, any> }) => {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/feedback-submissions', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          requestId: data.requestId,
          responses: data.responses
        })
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to submit feedback');
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/feedback-requests/pending', user?.id] });
      setResponses({});
      setIsVisible(false);
      setIsDismissed(false);
    }
  });

  // Initialize responses when request changes
  useEffect(() => {
    if (currentRequest && currentRequest.id !== currentRequestId) {
      setCurrentRequestId(currentRequest.id);
      const initialResponses: Record<string, any> = {};
      currentRequest.questions.forEach(question => {
        if (question.type === 'emoji' && question.options) {
          initialResponses[question.id] = question.options[0].value;
        } else {
          initialResponses[question.id] = '';
        }
      });
      setResponses(initialResponses);
    }
  }, [currentRequest, currentRequestId]);

  // Show popup when there are active requests and not dismissed
  useEffect(() => {
    if (activeRequests.length > 0 && !isDismissed) {
      setIsVisible(true);
    } else {
      setIsVisible(false);
    }
  }, [activeRequests, isDismissed]);

  // Auto-hide popup if request expires
  useEffect(() => {
    if (currentRequest) {
      const expiryTime = new Date(currentRequest.expiresAt).getTime();
      const now = new Date().getTime();
      
      if (now > expiryTime) {
        // Request has expired, hide popup
        queryClient.invalidateQueries({ queryKey: ['/api/feedback-requests/pending', user.id] });
      }
    }
  }, [currentRequest, queryClient]);

  const handleSubmit = () => {
    if (!currentRequest) return;

    // Validate required fields
    const missingRequired = currentRequest.questions
      .filter(q => q.required && (!responses[q.id] || responses[q.id].toString().trim() === ''))
      .map(q => q.label);

    if (missingRequired.length > 0) {
      alert(`Please fill in required fields: ${missingRequired.join(', ')}`);
      return;
    }

    submitFeedbackMutation.mutate({
      requestId: currentRequest.id,
      responses
    });
  };

  const updateResponse = (questionId: string, value: any) => {
    setResponses(prev => ({
      ...prev,
      [questionId]: value
    }));
  };

  const getTimeRemaining = () => {
    if (!currentRequest) return '';
    
    const expiryTime = new Date(currentRequest.expiresAt).getTime();
    const now = new Date().getTime();
    const diff = expiryTime - now;
    
    if (diff <= 0) return 'Expired';
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) {
      return `${hours}h ${minutes}m remaining`;
    }
    return `${minutes}m remaining`;
  };

  const handleClose = () => {
    setIsVisible(false);
    setIsDismissed(true);
  };

  // Don't show popup if no active requests or not visible
  if (!isVisible || !currentRequest) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl w-full max-w-2xl max-h-[90vh] shadow-2xl flex flex-col">
        
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-600">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
              <Send className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">{currentRequest.title}</h2>
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <Clock className="w-4 h-4" />
                <span>{getTimeRemaining()}</span>
              </div>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors"
            title="Remind me later (popup will reappear)"
          >
            <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* Description */}
        {currentRequest.description && (
          <div className="p-6 pt-4 border-b border-gray-600">
            <p className="text-sm text-gray-400">{currentRequest.description}</p>
          </div>
        )}

        {/* Questions */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {currentRequest.questions.map((question, index) => (
            <div key={question.id} className="space-y-2">
              <label className="block text-sm font-medium text-white">
                {question.label}
                {question.required && <span className="text-red-500 ml-1">*</span>}
              </label>

              {question.type === 'text' && (
                <input
                  type="text"
                  value={responses[question.id] || ''}
                  onChange={(e) => updateResponse(question.id, e.target.value)}
                  placeholder="Type your response..."
                  className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              )}

              {question.type === 'textarea' && (
                <textarea
                  value={responses[question.id] || ''}
                  onChange={(e) => updateResponse(question.id, e.target.value)}
                  placeholder="Type your response..."
                  rows={4}
                  className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-vertical"
                />
              )}

              {question.type === 'emoji' && question.options && (
                <div className="flex flex-wrap gap-3">
                  {question.options.map((option: any) => (
                    <button
                      key={option.value}
                      onClick={() => updateResponse(question.id, option.value)}
                      className={`px-4 py-3 rounded-lg border-2 transition-all flex items-center gap-2 ${
                        responses[question.id] === option.value
                          ? 'border-blue-600 bg-blue-900/30 text-blue-600 dark:text-blue-400'
                          : 'border-gray-600 hover:border-gray-300 dark:hover:border-gray-500 text-gray-300'
                      }`}
                    >
                      <span className="text-lg">{option.emoji}</span>
                      <span className="text-sm font-medium">{option.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {question.type === 'rating' && (
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <button
                      key={rating}
                      onClick={() => updateResponse(question.id, rating)}
                      className={`w-10 h-10 rounded-full border-2 transition-all ${
                        responses[question.id] === rating
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-gray-600 text-gray-400 hover:border-blue-600'
                      }`}
                    >
                      {rating}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-600">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-4 h-4" />
              <span>This popup will keep appearing until submitted or expired</span>
            </div>
            <div className="flex gap-3">
              <button
                onClick={onClose}
                className="px-4 py-2 text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
              >
                Remind Later
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitFeedbackMutation.isPending}
                className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg font-medium transition-colors flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                {submitFeedbackMutation.isPending ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GlobalFeedbackPopup;