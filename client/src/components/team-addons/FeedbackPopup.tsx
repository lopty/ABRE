import React, { useState, useEffect } from 'react';
import { X, CheckCircle, RefreshCw, AlertCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { format, formatDistanceToNow, isAfter } from 'date-fns';

interface FeedbackRequest {
  id: string;
  title: string;
  description?: string;
  requestedBy: string;
  requestedByName?: string;
  targetDate: string;
  dueDate: string;
  questions: {
    yesterday?: string;
    today?: string;
    blockers?: string;
    mood?: boolean;
    custom?: { question: string; type: 'text' | 'select' | 'rating' }[];
  };
  installationId: string;
  status: 'active' | 'completed' | 'cancelled';
  createdAt: string;
}

interface FeedbackPopupProps {
  request: FeedbackRequest | null;
  isVisible: boolean;
  onClose: () => void;
  onSubmit: (data: any) => void;
}

const FeedbackPopup: React.FC<FeedbackPopupProps> = ({ 
  request, 
  isVisible, 
  onClose, 
  onSubmit 
}) => {
  const [formData, setFormData] = useState({
    yesterday: '',
    today: '',
    blockers: '',
    mood: 'good' as const,
    customAnswers: {} as Record<string, any>
  });
  
  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [timeLeft, setTimeLeft] = useState('');

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Calculate time remaining until due date
  useEffect(() => {
    if (!request) return;

    const updateTimeLeft = () => {
      const now = new Date();
      const dueDate = new Date(request.dueDate);
      
      if (isAfter(now, dueDate)) {
        setTimeLeft('Overdue');
      } else {
        setTimeLeft(formatDistanceToNow(dueDate, { addSuffix: true }));
      }
    };

    updateTimeLeft();
    const interval = setInterval(updateTimeLeft, 60000); // Update every minute

    return () => clearInterval(interval);
  }, [request]);

  // Reset form when request changes
  useEffect(() => {
    if (request) {
      setFormData({
        yesterday: '',
        today: '',
        blockers: '',
        mood: 'good',
        customAnswers: {}
      });
      setCurrentStep(0);
    }
  }, [request]);

  // Submit feedback mutation
  const submitFeedbackMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest('/api/team-journal/entries', {
        method: 'POST',
        body: JSON.stringify({
          ...data,
          requestId: request?.id,
          installationId: request?.installationId,
          date: request?.targetDate
        })
      });
    },
    onSuccess: () => {
      toast({
        title: "Feedback submitted successfully!",
        description: "Thank you for your response"
      });
      queryClient.invalidateQueries({ queryKey: ['/api/team-journal'] });
      onSubmit(formData);
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Failed to submit feedback",
        description: error.message || "Please try again",
        variant: "destructive"
      });
    }
  });

  if (!isVisible || !request) return null;

  const totalSteps = 3 + (request.questions.custom?.length || 0);
  const progress = ((currentStep + 1) / totalSteps) * 100;

  const handleNext = () => {
    if (currentStep < totalSteps - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = () => {
    // Validate required fields
    if (!formData.yesterday.trim() || !formData.today.trim()) {
      toast({
        title: "Please complete all required fields",
        description: "Yesterday's accomplishments and today's goals are required",
        variant: "destructive"
      });
      return;
    }

    submitFeedbackMutation.mutate({
      yesterday: formData.yesterday,
      today: formData.today,
      blockers: formData.blockers || '',
      mood: formData.mood,
      customAnswers: formData.customAnswers
    });
  };

  const handleCustomAnswer = (index: number, value: any) => {
    setFormData(prev => ({
      ...prev,
      customAnswers: {
        ...prev.customAnswers,
        [index]: value
      }
    }));
  };

  const renderStep = () => {
    switch (currentStep) {
      case 0:
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                {request.questions.yesterday || "What did you accomplish yesterday?"} *
              </label>
              <Textarea
                value={formData.yesterday}
                onChange={(e) => setFormData(prev => ({ ...prev, yesterday: e.target.value }))}
                placeholder="Describe your key achievements from yesterday..."
                className="min-h-[120px]"
                maxLength={500}
              />
              <div className="text-xs text-gray-500 mt-1 text-right">
                {formData.yesterday.length}/500 characters
              </div>
            </div>
          </div>
        );

      case 1:
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                {request.questions.today || "What are your goals for today?"} *
              </label>
              <Textarea
                value={formData.today}
                onChange={(e) => setFormData(prev => ({ ...prev, today: e.target.value }))}
                placeholder="Outline your main objectives for today..."
                className="min-h-[120px]"
                maxLength={500}
              />
              <div className="text-xs text-gray-500 mt-1 text-right">
                {formData.today.length}/500 characters
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                {request.questions.blockers || "Any blockers or challenges?"}
              </label>
              <Textarea
                value={formData.blockers}
                onChange={(e) => setFormData(prev => ({ ...prev, blockers: e.target.value }))}
                placeholder="Describe any obstacles you're facing (optional)..."
                className="min-h-[100px]"
                maxLength={300}
              />
              <div className="text-xs text-gray-500 mt-1 text-right">
                {formData.blockers.length}/300 characters
              </div>
            </div>
            
            {request.questions.mood && (
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  How are you feeling today?
                </label>
                <Select value={formData.mood} onValueChange={(value) => setFormData(prev => ({ ...prev, mood: value as any }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="great">😊 Great - Feeling fantastic!</SelectItem>
                    <SelectItem value="good">🙂 Good - Positive and motivated</SelectItem>
                    <SelectItem value="okay">😐 Okay - Neutral, getting by</SelectItem>
                    <SelectItem value="challenging">😔 Challenging - Struggling today</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        );

      default:
        // Custom questions
        const customIndex = currentStep - 3;
        const customQuestion = request.questions.custom?.[customIndex];
        
        if (!customQuestion) return null;

        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                {customQuestion.question}
              </label>
              
              {customQuestion.type === 'text' && (
                <Textarea
                  value={formData.customAnswers[customIndex] || ''}
                  onChange={(e) => handleCustomAnswer(customIndex, e.target.value)}
                  placeholder="Your answer..."
                  className="min-h-[100px]"
                />
              )}
              
              {customQuestion.type === 'rating' && (
                <Select 
                  value={formData.customAnswers[customIndex]?.toString() || ''}
                  onValueChange={(value) => handleCustomAnswer(customIndex, parseInt(value))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select rating..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5">5 - Excellent</SelectItem>
                    <SelectItem value="4">4 - Good</SelectItem>
                    <SelectItem value="3">3 - Average</SelectItem>
                    <SelectItem value="2">2 - Below Average</SelectItem>
                    <SelectItem value="1">1 - Poor</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        );
    }
  };

  return (
    <div 
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-40 p-4"
      style={{ 
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 40
      }}
    >
      <div className="bg-gray-900 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-gray-700 flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/20 rounded-lg">
                <CheckCircle className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-semibold">{request.title}</h2>
                <p className="text-blue-100 text-sm">
                  From {request.requestedByName || 'Team Leader'} • For {format(new Date(request.targetDate), 'MMM d, yyyy')}
                </p>
              </div>
            </div>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={onClose}
              className="text-white hover:bg-white/20"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
          
          {/* Progress */}
          <div className="mt-4">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-blue-100">
                Step {currentStep + 1} of {totalSteps}
              </span>
              <div className="flex items-center gap-2 text-sm text-blue-100">
                <Clock className="w-4 h-4" />
                Due {timeLeft}
              </div>
            </div>
            <Progress value={progress} className="h-2 bg-blue-800/30" />
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {request.description && currentStep === 0 && (
            <div className="mb-6 p-4 bg-blue-900/20 rounded-lg border-l-4 border-l-blue-500">
              <p className="text-sm text-gray-300">
                <strong>Instructions:</strong> {request.description}
              </p>
            </div>
          )}

          <div className="min-h-[200px]">
            {renderStep()}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-gray-700 p-6 bg-gray-800/50">
          <div className="flex justify-between items-center">
            <Button
              variant="outline"
              onClick={handlePrevious}
              disabled={currentStep === 0}
            >
              Previous
            </Button>
            
            <div className="flex gap-3">
              {currentStep < totalSteps - 1 ? (
                <Button onClick={handleNext}>
                  Next
                </Button>
              ) : (
                <Button 
                  onClick={handleSubmit}
                  disabled={submitFeedbackMutation.isPending}
                  className="min-w-[120px]"
                >
                  {submitFeedbackMutation.isPending ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Submit Feedback
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Reminder Footer for Overdue */}
        {timeLeft === 'Overdue' && (
          <div className="bg-red-900/20 border-t border-red-800 p-4">
            <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
              <AlertCircle className="w-5 h-5" />
              <span className="text-sm font-medium">
                This feedback request is overdue. Please submit as soon as possible.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FeedbackPopup;