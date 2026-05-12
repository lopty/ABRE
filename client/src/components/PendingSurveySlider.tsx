import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Clock, Users, FileText, X, Shield, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
// RadioGroup component implementation
const RadioGroup = ({ value, onValueChange, children }: { value: string, onValueChange: (value: string) => void, children: React.ReactNode }) => (
  <div role="radiogroup" onChange={(e: any) => onValueChange(e.target.value)}>
    {children}
  </div>
);

const RadioGroupItem = ({ value, id }: { value: string, id: string }) => (
  <input type="radio" name={id.split('-')[0]} value={value} id={id} className="mr-2" />
);
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

interface Survey {
  id: string;
  title: string;
  description: string;
  surveyType: string;
  status: string;
  isAnonymous: boolean;
  expiryDate?: string;
  questions: SurveyQuestion[];
}

interface SurveyQuestion {
  id: string;
  questionText: string;
  questionType: string;
  options?: string[];
  isRequired: boolean;
}

interface PendingSurveySliderProps {
  userId: string;
  userRole: string;
  organizationId: string;
  branchId?: string;
  departmentId?: string;
}

export function PendingSurveySlider({ 
  userId, 
  userRole, 
  organizationId, 
  branchId, 
  departmentId 
}: PendingSurveySliderProps) {
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [selectedSurvey, setSelectedSurvey] = useState<Survey | null>(null);
  const [responses, setResponses] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  // Fetch pending surveys for the employee
  useEffect(() => {
    fetchPendingSurveys();
  }, [userId]);

  const fetchPendingSurveys = async () => {
    try {
      setLoading(true);
      
      // Fetch pulse surveys available for this user to respond to
      const response = await fetch('/api/pulse-surveys/available', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const assignedSurveys = await response.json();
        // Filter out surveys the user has already responded to
        const pendingSurveys = assignedSurveys.filter((survey: Survey) => !survey.hasResponded);
        setSurveys(pendingSurveys || []);
      } else {
        setSurveys([]);
      }
    } catch (error) {
      console.error('Error fetching pending surveys:', error);
      setSurveys([]);
    } finally {
      setLoading(false);
    }
  };

  const hasUserResponded = (surveyId: string): boolean => {
    // Check if user has already responded to this survey
    // This would typically check against survey responses table
    return false; // For now, assume user hasn't responded
  };

  const handleSurveyClick = async (survey: Survey) => {
    try {
      // Fetch survey details including questions
      const response = await fetch(`/api/pulse-surveys/${survey.id}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const surveyWithQuestions = await response.json();
        setSelectedSurvey(surveyWithQuestions);
        setResponses({});
      } else {
        console.error('Failed to fetch survey questions');
        toast({
          title: "Error",
          description: "Failed to load survey questions. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error fetching survey questions:', error);
      toast({
        title: "Error",
        description: "Failed to load survey questions. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleResponseChange = (questionId: string, value: any) => {
    setResponses(prev => ({
      ...prev,
      [questionId]: value
    }));
  };

  const handleSubmitSurvey = async () => {
    if (!selectedSurvey) return;

    // Validate required questions
    const requiredQuestions = selectedSurvey.questions?.filter(q => q.isRequired) || [];
    const missingResponses = requiredQuestions.filter(q => !responses[q.id]);
    
    if (missingResponses.length > 0) {
      toast({
        title: "Missing Required Responses",
        description: "Please answer all required questions before submitting.",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsSubmitting(true);
      
      // Format responses for API submission
      const firstQuestion = selectedSurvey.questions?.[0];
      const firstResponse = firstQuestion ? responses[firstQuestion.id] : '';
      
      const surveyResponse = {
        surveyId: selectedSurvey.id,
        selectedOption: typeof firstResponse === 'string' ? firstResponse : JSON.stringify(firstResponse),
        textReason: '', // Could be extracted from text responses if needed
        isAnonymous: selectedSurvey.isAnonymous || false,
        timeSpent: 0 // Could track actual time spent
      };

      const response = await fetch('/api/survey-responses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(surveyResponse),
      });

      if (response.ok) {
        toast({
          title: "Survey Submitted",
          description: `Thank you for completing "${selectedSurvey.title}". Your feedback has been recorded.`,
        });

        // Remove completed survey from pending list
        setSurveys(prev => prev.filter(s => s.id !== selectedSurvey.id));
        setSelectedSurvey(null);
        setCurrentSlide(0);
        
        // Refresh surveys to get updated list
        fetchPendingSurveys();
      } else {
        throw new Error('Failed to submit survey');
      }
      
    } catch (error) {
      console.error('Error submitting survey:', error);
      toast({
        title: "Submission Failed",
        description: "Failed to submit survey. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % surveys.length);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + surveys.length) % surveys.length);
  };

  // Don't render if no surveys or loading
  if (loading) {
    return (
      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 border-blue-800">
        <CardContent className="p-4">
          <div className="flex items-center justify-center">
            <div className="animate-pulse text-blue-600 dark:text-blue-400">Loading surveys...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (surveys.length === 0) {
    return null; // Collapse section when no pending surveys
  }

  const currentSurvey = surveys[currentSlide];

  return (
    <>
      {/* Survey Slider */}
      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 border-blue-800 shadow-lg">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold text-blue-900 dark:text-blue-100 flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Pending Surveys
              <Badge variant="secondary" className="bg-blue-900/30 text-blue-300 dark:bg-blue-900 dark:text-blue-200">
                {surveys.length}
              </Badge>
            </CardTitle>
            {surveys.length > 1 && (
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={prevSlide}
                  className="h-8 w-8 p-0 text-blue-600 hover:text-blue-800 hover:bg-blue-100 dark:text-blue-400 dark:hover:text-blue-200 dark:hover:bg-blue-900/50"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm text-blue-600 dark:text-blue-400 px-2">
                  {currentSlide + 1} of {surveys.length}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={nextSlide}
                  className="h-8 w-8 p-0 text-blue-600 hover:text-blue-800 hover:bg-blue-100 dark:text-blue-400 dark:hover:text-blue-200 dark:hover:bg-blue-900/50"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex-1 mr-6">
                <div className="flex items-center mb-3">
                  <div className="w-2 h-2 bg-gradient-to-r from-green-400 to-green-500 rounded-full mr-2 animate-pulse"></div>
                  <span className="text-xs font-semibold text-green-600 dark:text-green-400 uppercase tracking-wider">Active Survey</span>
                </div>
                
                <h3 className="text-xl font-bold text-gray-100 mb-2 leading-tight">
                  {currentSurvey.title}
                </h3>
                
                <p className="text-sm text-gray-300 mb-4 leading-relaxed">
                  {currentSurvey.description}
                </p>
                
                <div className="flex items-center gap-4">
                  <div className="flex items-center bg-gray-700 px-3 py-1.5 rounded-full shadow-sm border border-gray-600">
                    <Clock className="h-3 w-3 mr-1.5 text-blue-500" />
                    <span className="text-xs font-medium text-gray-300">
                      {currentSurvey.questions?.length || 0} questions
                    </span>
                  </div>
                  
                  <div className="flex items-center bg-gray-700 px-3 py-1.5 rounded-full shadow-sm border border-gray-600">
                    <Users className="h-3 w-3 mr-1.5 text-purple-500" />
                    <span className="text-xs font-medium text-gray-300 capitalize">
                      {currentSurvey.surveyType?.replace('_', ' ')}
                    </span>
                  </div>
                  
                  {currentSurvey.isAnonymous && (
                    <div className="flex items-center bg-gradient-to-r from-green-100 to-emerald-100 dark:from-green-900/30 dark:to-emerald-900/30 px-3 py-1.5 rounded-full border border-green-700">
                      <Shield className="h-3 w-3 mr-1.5 text-green-600 dark:text-green-400" />
                      <span className="text-xs font-semibold text-green-700 dark:text-green-300">Anonymous</span>
                    </div>
                  )}
                </div>
              </div>
              
              <div className="flex flex-col items-center">
                <Button
                  onClick={() => handleSurveyClick(currentSurvey)}
                  className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-6 py-3 rounded-xl font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 group"
                >
                  <span className="mr-2">Take Survey</span>
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                </Button>
                
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">
                  Est. {Math.max(1, Math.ceil((currentSurvey.questions?.length || 1) * 0.5))} min
                </p>
              </div>
            </div>
            
            {/* Progress indicators for multiple surveys */}
            {surveys.length > 1 && (
              <div className="flex justify-center space-x-2 pt-2">
                {surveys.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentSlide(index)}
                    className={`transition-all duration-300 ${
                      index === currentSlide
                        ? 'w-6 h-2 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full shadow-md'
                        : 'w-2 h-2 bg-gray-300 dark:bg-gray-600 hover:bg-gray-400 dark:hover:bg-gray-500 rounded-full shadow-sm hover:shadow-md'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Survey Modal */}
      <Dialog open={!!selectedSurvey} onOpenChange={() => setSelectedSurvey(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>{selectedSurvey?.title}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedSurvey(null)}
                className="h-8 w-8 p-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </DialogTitle>
          </DialogHeader>
          
          {selectedSurvey && (
            <div className="space-y-6">
              <p className="text-gray-300">
                {selectedSurvey.description}
              </p>
              
              {selectedSurvey.isAnonymous && (
                <div className="bg-blue-950/20 p-3 rounded-lg border border-blue-800">
                  <p className="text-sm text-blue-200">
                    🔒 This survey is anonymous. Your responses will not be linked to your identity.
                  </p>
                </div>
              )}

              <div className="space-y-4">
                {selectedSurvey.questions && selectedSurvey.questions.length > 0 ? selectedSurvey.questions.map((question, index) => (
                  <div key={question.id} className="space-y-3">
                    <div className="flex items-start gap-2">
                      <span className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">
                        {index + 1}.
                      </span>
                      <div className="flex-1">
                        <Label className="text-base font-medium">
                          {question.questionText}
                          {question.isRequired && <span className="text-red-500 ml-1">*</span>}
                        </Label>
                        
                        <div className="mt-2">
                          {question.questionType === 'text' && (
                            <Textarea
                              placeholder="Enter your response..."
                              value={responses[question.id] || ''}
                              onChange={(e) => handleResponseChange(question.id, e.target.value)}
                              className="min-h-[80px]"
                            />
                          )}
                          
                          {question.questionType === 'radio' && question.options && (
                            <RadioGroup
                              value={responses[question.id]}
                              onValueChange={(value) => handleResponseChange(question.id, value)}
                            >
                              {question.options.map((option, optionIndex) => (
                                <div key={optionIndex} className="flex items-center space-x-2">
                                  <RadioGroupItem value={option} id={`${question.id}-${optionIndex}`} />
                                  <Label htmlFor={`${question.id}-${optionIndex}`}>{option}</Label>
                                </div>
                              ))}
                            </RadioGroup>
                          )}
                          
                          {question.questionType === 'checkbox' && question.options && (
                            <div className="space-y-2">
                              {question.options.map((option, optionIndex) => (
                                <div key={optionIndex} className="flex items-center space-x-2">
                                  <Checkbox
                                    id={`${question.id}-${optionIndex}`}
                                    checked={(responses[question.id] || []).includes(option)}
                                    onCheckedChange={(checked) => {
                                      const currentResponses = responses[question.id] || [];
                                      if (checked) {
                                        handleResponseChange(question.id, [...currentResponses, option]);
                                      } else {
                                        handleResponseChange(question.id, currentResponses.filter((r: string) => r !== option));
                                      }
                                    }}
                                  />
                                  <Label htmlFor={`${question.id}-${optionIndex}`}>{option}</Label>
                                </div>
                              ))}
                            </div>
                          )}
                          
                          {question.questionType === 'number' && (
                            <Input
                              type="number"
                              placeholder="Enter a number..."
                              value={responses[question.id] || ''}
                              onChange={(e) => handleResponseChange(question.id, e.target.value)}
                            />
                          )}
                          
                          {question.questionType === 'rating' && (
                            <div className="flex items-center gap-2">
                              {[1, 2, 3, 4, 5].map((rating) => (
                                <button
                                  key={rating}
                                  type="button"
                                  onClick={() => handleResponseChange(question.id, rating)}
                                  className={`w-8 h-8 rounded-full border-2 text-sm font-medium transition-colors ${
                                    responses[question.id] === rating
                                      ? 'bg-blue-600 border-blue-600 text-white'
                                      : 'border-gray-300 text-gray-600 hover:border-blue-400'
                                  }`}
                                >
                                  {rating}
                                </button>
                              ))}
                              <span className="text-sm text-gray-500 ml-2">
                                (1 = Poor, 5 = Excellent)
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )) : (
                  <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                    <p>No questions available for this survey.</p>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button
                  variant="outline"
                  onClick={() => setSelectedSurvey(null)}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmitSurvey}
                  disabled={isSubmitting}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Survey'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}