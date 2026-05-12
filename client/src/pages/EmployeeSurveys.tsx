import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Badge } from "../components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { Progress } from "../components/ui/progress";
import { Clock, CheckCircle, AlertCircle, MessageSquare, Send, Star, FileText } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';

interface Survey {
  id: string;
  title: string;
  description: string;
  surveyType: string;
  frequency: string;
  status: string;
  isAnonymous: boolean;
  expiryDate: string;
  createdAt: string;
  questions: Question[];
}

interface Question {
  id: string;
  questionText: string;
  questionType: 'text' | 'rating' | 'multiple_choice' | 'yes_no';
  options: string[];
  isRequired: boolean;
}

interface SurveyResponseModalProps {
  survey: Survey;
  onClose: () => void;
}

const SurveyResponseModal: React.FC<SurveyResponseModalProps> = ({ survey, onClose }) => {
  const [responses, setResponses] = useState<Record<string, any>>({});
  const [timeSpent, setTimeSpent] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const queryClient = useQueryClient();

  React.useEffect(() => {
    const startTime = Date.now();
    const interval = setInterval(() => {
      setTimeSpent(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    
    return () => clearInterval(interval);
  }, []);

  const submitResponseMutation = useMutation({
    mutationFn: async (responseData: any) => {
      const response = await fetch(`/api/pulse-surveys/${survey.id}/respond`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          responseData,
          completionStatus: 'completed',
          timeSpent
        })
      });

      if (!response.ok) {
        throw new Error('Failed to submit response');
      }

      return response.json();
    },
    onSuccess: () => {
      toast.success('Survey response submitted successfully!');
      queryClient.invalidateQueries({ queryKey: ['/api/pulse-surveys/available'] });
      onClose();
    },
    onError: (error) => {
      console.error('Error submitting survey:', error);
      toast.error('Failed to submit survey response');
    }
  });

  const handleResponseChange = (questionId: string, value: any) => {
    setResponses(prev => ({
      ...prev,
      [questionId]: value
    }));
  };

  const handleSubmit = () => {
    // Validate required fields
    const requiredQuestions = survey.questions.filter(q => q.isRequired);
    const missingResponses = requiredQuestions.filter(q => !responses[q.id]);

    if (missingResponses.length > 0) {
      toast.error('Please answer all required questions');
      return;
    }

    setIsSubmitting(true);
    submitResponseMutation.mutate(responses);
  };

  const renderQuestion = (question: Question) => {
    const value = responses[question.id] || '';

    switch (question.questionType) {
      case 'text':
        return (
          <Textarea
            placeholder="Type your response here..."
            value={value}
            onChange={(e) => handleResponseChange(question.id, e.target.value)}
            className="w-full mt-2"
            rows={3}
          />
        );

      case 'rating':
        return (
          <div className="flex gap-2 mt-2">
            {[1, 2, 3, 4, 5].map((rating) => (
              <button
                key={rating}
                onClick={() => handleResponseChange(question.id, rating)}
                className={`p-2 rounded-lg transition-colors ${
                  value === rating
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-700 hover:bg-gray-600'
                }`}
              >
                <Star className={`w-4 h-4 ${value === rating ? 'fill-current' : ''}`} />
              </button>
            ))}
            {value && <span className="ml-2 text-sm text-gray-600">{value}/5</span>}
          </div>
        );

      case 'multiple_choice':
        return (
          <div className="space-y-2 mt-2">
            {question.options.map((option, index) => (
              <label key={index} className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  name={question.id}
                  value={option}
                  checked={value === option}
                  onChange={(e) => handleResponseChange(question.id, e.target.value)}
                  className="text-blue-500"
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
        );

      case 'yes_no':
        return (
          <div className="flex gap-4 mt-2">
            {['Yes', 'No'].map((option) => (
              <button
                key={option}
                onClick={() => handleResponseChange(question.id, option)}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  value === option
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-700 hover:bg-gray-600'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        );

      default:
        return null;
    }
  };

  const progress = (Object.keys(responses).length / survey.questions.length) * 100;

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5" />
            {survey.title}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Survey Info */}
          <div className="bg-blue-900/20 p-4 rounded-lg">
            <p className="text-sm text-gray-300">{survey.description}</p>
            <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
              <Badge variant="outline">{survey.surveyType}</Badge>
              <span>Anonymous: {survey.isAnonymous ? 'Yes' : 'No'}</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {Math.floor(timeSpent / 60)}:{(timeSpent % 60).toString().padStart(2, '0')}
              </span>
            </div>
          </div>

          {/* Progress */}
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span>Progress</span>
              <span>{Object.keys(responses).length}/{survey.questions.length}</span>
            </div>
            <Progress value={progress} className="w-full" />
          </div>

          {/* Questions */}
          <div className="space-y-6">
            {survey.questions.map((question, index) => (
              <div key={question.id} className="border-l-4 border-blue-500 pl-4">
                <div className="flex items-start gap-2">
                  <span className="text-sm font-medium text-blue-500">Q{index + 1}</span>
                  <div className="flex-1">
                    <h4 className="font-medium">
                      {question.questionText}
                      {question.isRequired && <span className="text-red-500 ml-1">*</span>}
                    </h4>
                    <p className="text-xs text-gray-500 capitalize">{question.questionType.replace('_', ' ')}</p>
                    {renderQuestion(question)}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Submit */}
          <div className="flex justify-between pt-4 border-t">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button 
              onClick={handleSubmit} 
              disabled={isSubmitting || submitResponseMutation.isPending}
              className="flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              {isSubmitting ? 'Submitting...' : 'Submit Response'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default function EmployeeSurveys() {
  const { user } = useAuth();
  const [selectedSurvey, setSelectedSurvey] = useState<Survey | null>(null);

  // Fetch available surveys for this employee
  const { data: surveys = [], isLoading } = useQuery({
    queryKey: ['/api/pulse-surveys/available'],
    enabled: !!user
  });

  // Fetch survey responses to track completion
  const { data: responses = [] } = useQuery({
    queryKey: ['/api/survey-responses'],
    enabled: !!user
  });

  const respondedSurveyIds = new Set(responses.map((r: any) => r.surveyId));

  const surveyTypeColors = {
    engagement: 'bg-blue-900/30 text-blue-300',
    wellbeing: 'bg-green-900/30 text-green-300',
    feedback: 'bg-yellow-900/30 text-yellow-300',
    performance: 'bg-purple-900/30 text-purple-300',
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-700 rounded w-1/3"></div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-48 bg-gray-700 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Survey Center</h1>
        <p className="text-gray-400">
          Complete surveys assigned to you and share your feedback
        </p>
      </div>

      {surveys.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <MessageSquare className="w-12 h-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium mb-2">No Surveys Available</h3>
            <p className="text-gray-400">
              There are currently no active surveys assigned to you. Check back later or contact your manager if you expected to see surveys here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {surveys.map((survey: Survey) => {
            const hasResponded = respondedSurveyIds.has(survey.id);
            const isExpired = new Date(survey.expiryDate) < new Date();
            
            return (
              <Card key={survey.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-lg">{survey.title}</CardTitle>
                    <div className="flex flex-col gap-1">
                      <Badge 
                        className={surveyTypeColors[survey.surveyType as keyof typeof surveyTypeColors] || 'bg-gray-800 text-gray-300'}
                      >
                        {survey.surveyType}
                      </Badge>
                      {hasResponded && (
                        <Badge variant="outline" className="text-green-600 border-green-600">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Completed
                        </Badge>
                      )}
                      {isExpired && !hasResponded && (
                        <Badge variant="outline" className="text-red-600 border-red-600">
                          <AlertCircle className="w-3 h-3 mr-1" />
                          Expired
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-gray-400 text-sm mb-4">
                    {survey.description}
                  </p>
                  
                  <div className="space-y-2 text-xs text-gray-500 mb-4">
                    <div className="flex justify-between">
                      <span>Questions:</span>
                      <span>{survey.questions?.length || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Frequency:</span>
                      <span className="capitalize">{survey.frequency}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Anonymous:</span>
                      <span>{survey.isAnonymous ? 'Yes' : 'No'}</span>
                    </div>
                    {survey.expiryDate && (
                      <div className="flex justify-between">
                        <span>Expires:</span>
                        <span>{new Date(survey.expiryDate).toLocaleDateString()}</span>
                      </div>
                    )}
                  </div>

                  <Button 
                    onClick={() => setSelectedSurvey(survey)}
                    disabled={hasResponded || isExpired}
                    className="w-full"
                    variant={hasResponded ? "outline" : "default"}
                  >
                    {hasResponded ? (
                      <>
                        <CheckCircle className="w-4 h-4 mr-2" />
                        View Response
                      </>
                    ) : isExpired ? (
                      <>
                        <AlertCircle className="w-4 h-4 mr-2" />
                        Expired
                      </>
                    ) : (
                      <>
                        <FileText className="w-4 h-4 mr-2" />
                        Take Survey
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {selectedSurvey && (
        <SurveyResponseModal
          survey={selectedSurvey}
          onClose={() => setSelectedSurvey(null)}
        />
      )}
    </div>
  );
}