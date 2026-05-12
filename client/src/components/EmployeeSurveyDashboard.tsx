import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { Badge } from "./ui/badge";
import { Progress } from "./ui/progress";
import { Clock, CheckCircle, AlertCircle, MessageSquare, Send } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { apiCall } from '../hooks/useApi';

interface CheckboxOption {
  id: string;
  text: string;
  color?: string;
}

interface Survey {
  id: string;
  title: string;
  description: string;
  question: string;
  surveyType: string;
  checkboxOptions: CheckboxOption[];
  expiryDate: string;
  has_responded: boolean;
  createdAt: string;
  isAnonymous: boolean;
}

interface SurveyResponseModalProps {
  survey: Survey;
  onClose: () => void;
  onSubmit: (surveyId: string, selectedOption: string, textReason?: string) => void;
}

const SurveyResponseModal: React.FC<SurveyResponseModalProps> = ({ survey, onClose, onSubmit }) => {
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [textReason, setTextReason] = useState<string>('');
  const [timeSpent, setTimeSpent] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const startTime = Date.now();
    const interval = setInterval(() => {
      setTimeSpent(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    
    return () => clearInterval(interval);
  }, []);

  const handleSubmit = async () => {
    if (!selectedOption) {
      toast.error('Please select an option before submitting');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(survey.id, selectedOption, textReason);
      toast.success('Survey response submitted successfully!');
      onClose();
    } catch (error) {
      console.error('Error submitting survey:', error);
      toast.error('Failed to submit survey response');
    } finally {
      setIsSubmitting(false);
    }
  };

  const surveyTypeColors = {
    engagement: 'bg-blue-900/30 text-blue-300 border-blue-200',
    wellbeing: 'bg-green-900/30 text-green-300 border-green-200',
    feedback: 'bg-yellow-900/30 text-yellow-300 border-yellow-200',
    satisfaction: 'bg-purple-900/30 text-purple-300 border-purple-200',
    burnout: 'bg-red-900/30 text-red-300 border-red-200'
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
      <div className="bg-gray-800 rounded-lg p-6 max-w-2xl w-full h-fit">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-white">{survey.title}</h2>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>

        <div className="mb-4">
          <Badge className={surveyTypeColors[survey.surveyType as keyof typeof surveyTypeColors] || 'bg-gray-800 text-gray-300'}>
            {survey.surveyType}
          </Badge>
          {survey.isAnonymous && (
            <Badge variant="outline" className="ml-2">
              Anonymous
            </Badge>
          )}
        </div>

        {survey.description && (
          <p className="text-gray-400 mb-4">{survey.description}</p>
        )}

        <div className="mb-6">
          <h3 className="text-lg font-semibold mb-4 text-white">
            {survey.question}
          </h3>
          
          <div className="space-y-3">
            {survey.checkboxOptions.map((option, index) => (
              <label 
                key={index} 
                className="flex items-center space-x-3 p-3 rounded-lg border cursor-pointer hover:bg-gray-700 transition-colors"
              >
                <input
                  type="radio"
                  name="surveyOption"
                  value={option.text}
                  checked={selectedOption === option.text}
                  onChange={(e) => setSelectedOption(e.target.value)}
                  className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-white">{option.text}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Additional Comments (Optional)
          </label>
          <Textarea
            value={textReason}
            onChange={(e) => setTextReason(e.target.value)}
            placeholder="Please provide any additional details or reasoning..."
            className="w-full"
            rows={4}
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-sm text-gray-500">
            <Clock className="w-4 h-4" />
            <span>Time spent: {Math.floor(timeSpent / 60)}:{(timeSpent % 60).toString().padStart(2, '0')}</span>
          </div>
          <Button 
            onClick={handleSubmit} 
            disabled={!selectedOption || isSubmitting}
            className="flex items-center space-x-2"
          >
            <Send className="w-4 h-4" />
            <span>{isSubmitting ? 'Submitting...' : 'Submit Response'}</span>
          </Button>
        </div>
      </div>
    </div>
  );
};

const EmployeeSurveyDashboard: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedSurvey, setSelectedSurvey] = useState<Survey | null>(null);

  // Fetch available surveys for the employee
  const { data: surveys, isLoading } = useQuery({
    queryKey: ['/api/pulse-surveys/available'],
    enabled: !!user,
  });

  // Submit survey response mutation
  const submitResponseMutation = useMutation({
    mutationFn: async ({ surveyId, selectedOption, textReason }: { surveyId: string; selectedOption: string; textReason?: string }) => {
      return apiCall(`/api/pulse-surveys/${surveyId}/respond`, {
        method: 'POST',
        body: { selectedOption, textReason, timeSpent: 0 }
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pulse-surveys/available'] });
      toast.success('Survey response submitted successfully!');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to submit survey response');
    }
  });

  const handleSubmitResponse = async (surveyId: string, selectedOption: string, textReason?: string) => {
    await submitResponseMutation.mutateAsync({ surveyId, selectedOption, textReason });
  };

  const surveyList = surveys || [];
  const pendingSurveys = surveyList.filter((survey: Survey) => !survey.has_responded);
  const completedSurveys = surveyList.filter((survey: Survey) => survey.has_responded);

  const getSurveyTypeColor = (type: string) => {
    const colors = {
      engagement: 'text-blue-600 dark:text-blue-400',
      wellbeing: 'text-green-600 dark:text-green-400',
      feedback: 'text-yellow-600 dark:text-yellow-400',
      satisfaction: 'text-purple-400',
      burnout: 'text-red-600 dark:text-red-400'
    };
    return colors[type as keyof typeof colors] || 'text-gray-400';
  };

  const isExpired = (expiryDate: string) => {
    return new Date(expiryDate) < new Date();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-400">Loading surveys...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Survey Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">
              Total Surveys
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">
              {surveyList.length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">
              Pending Responses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
              {pendingSurveys.length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-400">
              Completed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              {completedSurveys.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pending Surveys */}
      {pendingSurveys.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <AlertCircle className="w-5 h-5 text-orange-500" />
              <span>Pending Surveys</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {pendingSurveys.map((survey: Survey) => (
                <div
                  key={survey.id}
                  className="p-4 border rounded-lg hover:bg-gray-800 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-white mb-1">
                        {survey.title}
                      </h3>
                      <p className="text-sm text-gray-400 mb-2">
                        {survey.description}
                      </p>
                      <div className="flex items-center space-x-3 text-sm">
                        <span className={`font-medium ${getSurveyTypeColor(survey.surveyType)}`}>
                          {survey.surveyType}
                        </span>
                        {survey.expiryDate && (
                          <span className={`${isExpired(survey.expiryDate) ? 'text-red-500' : 'text-gray-500'}`}>
                            Expires: {new Date(survey.expiryDate).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                    <Button
                      onClick={() => setSelectedSurvey(survey)}
                      disabled={isExpired(survey.expiryDate)}
                      className="ml-4"
                    >
                      {isExpired(survey.expiryDate) ? 'Expired' : 'Respond'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Completed Surveys */}
      {completedSurveys.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <CheckCircle className="w-5 h-5 text-green-500" />
              <span>Completed Surveys</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {completedSurveys.map((survey: Survey) => (
                <div
                  key={survey.id}
                  className="p-4 border rounded-lg bg-green-900/20 border-green-800"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-white mb-1">
                        {survey.title}
                      </h3>
                      <p className="text-sm text-gray-400 mb-2">
                        {survey.description}
                      </p>
                      <div className="flex items-center space-x-3 text-sm">
                        <span className={`font-medium ${getSurveyTypeColor(survey.surveyType)}`}>
                          {survey.surveyType}
                        </span>
                        <span className="text-green-600 dark:text-green-400">
                          Completed
                        </span>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-green-600 border-green-600">
                      <CheckCircle className="w-3 h-3 mr-1" />
                      Done
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {surveyList.length === 0 && (
        <Card>
          <CardContent className="text-center py-12">
            <MessageSquare className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-white mb-2">
              No surveys available
            </h3>
            <p className="text-gray-500 dark:text-gray-400">
              Check back later for new surveys from your team leaders.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Survey Response Modal */}
      {selectedSurvey && (
        <SurveyResponseModal
          survey={selectedSurvey}
          onClose={() => setSelectedSurvey(null)}
          onSubmit={handleSubmitResponse}
        />
      )}
    </div>
  );
};

export default EmployeeSurveyDashboard;