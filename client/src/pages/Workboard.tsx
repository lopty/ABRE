import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Loader, Lock, ArrowLeft } from 'lucide-react';

interface WorkboardData {
  id: string;
  taskId?: string;
  plan: any[];
  researchData: any[];
  relevantData: any;
  progressNotes: string;
  progressEntries: any[];
  managerSuggestions: any[];
  lastAnalysisAt?: string;
}

export default function Workboard() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isSubscribed, isLoading: subscriptionLoading } = useSubscription();
  const [workboard, setWorkboard] = useState<WorkboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [progressNote, setProgressNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState('analyze');
  const [refinementContext, setRefinementContext] = useState('');

  useEffect(() => {
    const fetchWorkboard = async () => {
      if (!isSubscribed && !subscriptionLoading) return;
      
      try {
        const data = await apiRequest(`/api/workboard/${taskId}`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        });
        setWorkboard(data);
      } catch (error) {
        console.error('Failed to load workboard:', error);
      } finally {
        setLoading(false);
      }
    };

    if (taskId) fetchWorkboard();
  }, [taskId, isSubscribed, subscriptionLoading]);

  if (!subscriptionLoading && !isSubscribed) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-6">
          <div className="mx-auto w-16 h-16 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
            <Lock className="w-8 h-8 text-purple-400" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-white mb-2">
              Pro Feature
            </h2>
            <p className="text-gray-400">
              The AI Workboard analyzer is available exclusively for Pro, Business, and Enterprise plan subscribers.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <Button
              onClick={() => navigate('/subscription')}
              className="bg-purple-600 hover:bg-purple-700 text-white"
            >
              Upgrade to Pro
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate(-1)}
              className="flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Go Back
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const handleAnalyze = async () => {
    if (!workboard) return;
    
    setAnalyzing(true);
    try {
      const updated = await apiRequest(`/api/workboard/${workboard.id}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refinementContext: refinementContext.trim() || undefined })
      });
      setWorkboard(updated);
      setRefinementContext('');
    } catch (error) {
      console.error('Failed to analyze:', error);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleTogglePlan = async (planId: string) => {
    if (!workboard) return;
    
    setIsSubmitting(true);
    try {
      const updated = await apiRequest(`/api/workboard/${workboard.id}/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: 'Checkpoint toggled', planId })
      });
      setWorkboard(updated);
    } catch (error) {
      console.error('Failed to update progress:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddProgress = async () => {
    if (!workboard || !progressNote.trim()) return;
    
    setIsSubmitting(true);
    try {
      const updated = await apiRequest(`/api/workboard/${workboard.id}/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: progressNote })
      });
      setWorkboard(updated);
      setProgressNote('');
    } catch (error) {
      console.error('Failed to add progress:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[var(--theme-bg-primary)]">
        <Loader className="w-8 h-8 animate-spin text-purple-600" />
      </div>
    );
  }

  if (!workboard) {
    return (
      <div className="p-6 text-center bg-[var(--theme-bg-primary)] min-h-screen">
        <p className="text-gray-400">Workboard not found</p>
      </div>
    );
  }

  const plan = Array.isArray(workboard.plan) ? workboard.plan : [];
  const consoleInsights = Array.isArray(workboard.managerSuggestions) ? workboard.managerSuggestions : [];
  const entries = Array.isArray(workboard.progressEntries) ? workboard.progressEntries : [];
  const completed = plan.filter((p: any) => p.completed).length;
  const relevantData = workboard.relevantData || {};
  const researchData = Array.isArray(workboard.researchData) ? workboard.researchData : [];

  const tabs = [
    { id: 'analyze', label: 'Research', emoji: '🔍' },
    { id: 'plan', label: 'Action Plan', emoji: '📋' },
    { id: 'console', label: 'Insights', emoji: '💡' },
    { id: 'note', label: 'Progress', emoji: '📝' },
  ];

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--theme-bg-primary)' }}>
      {/* Header */}
      <div className="px-6 py-6" style={{ borderBottom: '1px solid var(--theme-border-strong)', backgroundColor: 'var(--theme-bg-primary)' }}>
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-2">
            <span className="text-2xl">📊</span>
            <h1 className="text-xl font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Workboard</h1>
          </div>
          <p className="text-sm" style={{ color: 'var(--theme-text-muted)' }}>
            Research, plan, and track your task progress
          </p>
        </div>
      </div>

      {/* Tab Navigation - Pill Style */}
      <div className="px-6 py-4" style={{ borderBottom: '1px solid var(--theme-border-strong)', backgroundColor: 'var(--theme-bg-primary)' }}>
        <div className="max-w-5xl mx-auto">
          <div className="flex gap-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="px-4 py-2 text-sm font-medium transition-colors"
                style={{
                  backgroundColor: activeTab === tab.id ? '#818cf8' : 'transparent',
                  color: activeTab === tab.id ? 'var(--theme-text-primary)' : 'var(--theme-text-muted)',
                  border: activeTab === tab.id ? 'none' : '1px solid var(--theme-border-strong)',
                  borderRadius: '9999px'
                }}
                data-testid={`tab-${tab.id}`}
              >
                <span className="mr-2">{tab.emoji}</span>
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content Area */}
      <div className="px-6 py-6">
        <div className="max-w-5xl mx-auto">
          
          {/* Research Tab */}
          {activeTab === 'analyze' && (
            <div className="space-y-6">
              {/* Action Card */}
              <div className="bg-[var(--theme-bg-secondary)] rounded-lg border border-gray-800 p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">🔍</span>
                    <h2 className="font-semibold text-white">Run Research</h2>
                  </div>
                  <Button 
                    onClick={handleAnalyze}
                    disabled={analyzing}
                    className="bg-purple-600 hover:bg-purple-700 text-white"
                    data-testid="button-analyze"
                  >
                    {analyzing ? (
                      <>
                        <Loader className="w-4 h-4 animate-spin mr-2" />
                        Analyzing...
                      </>
                    ) : (
                      researchData.length > 0 ? 'Re-Analyze' : 'Start Research'
                    )}
                  </Button>
                </div>
                <Input
                  placeholder="Add context: e.g., Focus on WordPress, use React, include security best practices..."
                  value={refinementContext}
                  onChange={(e) => setRefinementContext(e.target.value)}
                  className="bg-[var(--theme-bg-tertiary)] border-gray-700 text-white"
                  data-testid="input-refinement"
                />
              </div>

              {/* Results */}
              {researchData.length === 0 ? (
                <div className="bg-[var(--theme-bg-secondary)] rounded-lg border border-gray-800 p-8 text-center">
                  <span className="text-4xl mb-4 block">🔎</span>
                  <p className="text-gray-500 dark:text-gray-400">
                    Click "Start Research" to get AI-powered insights
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {researchData.map((item: any, idx: number) => (
                    <div key={idx} className="bg-[var(--theme-bg-secondary)] rounded-lg border border-gray-800 p-5" data-testid={`research-item-${idx}`}>
                      <div className="flex items-start gap-3">
                        <span className="text-xl">📄</span>
                        <div className="flex-1">
                          <h3 className="font-medium text-white mb-2">{item.title}</h3>
                          <p className="text-sm text-gray-400 whitespace-pre-wrap">{item.content}</p>
                          {item.url && (
                            <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-sm text-purple-400 mt-2 inline-block hover:underline">
                              View Source →
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Key Insights */}
                  {relevantData && Object.keys(relevantData).length > 0 && (
                    <div className="bg-green-900/20 rounded-lg border border-green-800 p-5">
                      <div className="flex items-center gap-2 mb-4">
                        <span className="text-xl">✨</span>
                        <h3 className="font-semibold text-green-300">Key Insights</h3>
                      </div>
                      {relevantData.keyTakeaways?.length > 0 && (
                        <div className="mb-4">
                          <p className="text-sm font-medium text-green-700 dark:text-green-400 mb-2">💎 Takeaways</p>
                          {relevantData.keyTakeaways.map((item: string, i: number) => (
                            <p key={i} className="text-sm text-gray-300 ml-6 mb-1">• {item}</p>
                          ))}
                        </div>
                      )}
                      {relevantData.successFactors?.length > 0 && (
                        <div className="mb-4">
                          <p className="text-sm font-medium text-green-700 dark:text-green-400 mb-2">🎯 Success Factors</p>
                          {relevantData.successFactors.map((item: string, i: number) => (
                            <p key={i} className="text-sm text-gray-300 ml-6 mb-1">• {item}</p>
                          ))}
                        </div>
                      )}
                      {relevantData.potentialChallenges?.length > 0 && (
                        <div>
                          <p className="text-sm font-medium text-amber-700 dark:text-amber-400 mb-2">⚠️ Challenges</p>
                          {relevantData.potentialChallenges.map((item: string, i: number) => (
                            <p key={i} className="text-sm text-gray-300 ml-6 mb-1">• {item}</p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Action Plan Tab */}
          {activeTab === 'plan' && (
            <div className="space-y-6">
              {/* Progress Header */}
              {plan.length > 0 && (
                <div className="bg-[var(--theme-bg-secondary)] rounded-lg border border-gray-800 p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">📋</span>
                      <div>
                        <h2 className="font-semibold text-white">Action Items</h2>
                        <p className="text-sm text-gray-500 dark:text-gray-400">{plan.length} items total</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-32 h-2 bg-gray-700 dark:bg-gray-700 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-green-500 transition-all"
                          style={{ width: `${(completed / plan.length) * 100}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium text-gray-400">
                        {completed}/{plan.length}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {plan.length === 0 ? (
                <div className="bg-[var(--theme-bg-secondary)] rounded-lg border border-gray-800 p-8 text-center">
                  <span className="text-4xl mb-4 block">📋</span>
                  <p className="text-gray-500 dark:text-gray-400">
                    Run research first to generate an action plan
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {plan.map((item: any, idx: number) => (
                    <div 
                      key={item.id || idx} 
                      className={`bg-[var(--theme-bg-secondary)] rounded-lg border border-gray-800 p-4 transition-all ${
                        item.completed ? 'opacity-60' : ''
                      }`}
                      data-testid={`plan-item-${idx}`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          onClick={() => handleTogglePlan(item.id)}
                          disabled={isSubmitting}
                          className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center transition-colors ${
                            item.completed 
                              ? 'bg-green-500 text-white' 
                              : 'border-2 border-gray-600 hover:border-purple-500'
                          }`}
                          data-testid={`checkbox-plan-${idx}`}
                        >
                          {item.completed && <span className="text-xs">✓</span>}
                        </button>
                        <div className="flex-1">
                          <p className={`font-medium text-white ${item.completed ? 'line-through' : ''}`}>
                            {item.title}
                          </p>
                          {item.description && (
                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{item.description}</p>
                          )}
                          <div className="flex items-center gap-3 mt-2">
                            {item.estimatedTime && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400">
                                ⏱️ {item.estimatedTime}
                              </span>
                            )}
                            {item.deadline && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400">
                                📅 {item.deadline}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Insights Tab */}
          {activeTab === 'console' && (
            <div className="space-y-6">
              <div className="bg-[var(--theme-bg-secondary)] rounded-lg border border-gray-800 p-5">
                <div className="flex items-center gap-2">
                  <span className="text-xl">💡</span>
                  <h2 className="font-semibold text-white">Manager Insights</h2>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Recommendations based on progress notes
                </p>
              </div>

              {consoleInsights.length === 0 ? (
                <div className="bg-[var(--theme-bg-secondary)] rounded-lg border border-gray-800 p-8 text-center">
                  <span className="text-4xl mb-4 block">💭</span>
                  <p className="text-gray-500 dark:text-gray-400">
                    Add progress notes to generate insights
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {consoleInsights.map((insight: any, idx: number) => {
                    const priorityStyles = {
                      high: { bg: 'bg-red-900/20', border: 'border-red-800', badge: 'bg-red-500', emoji: '🚨' },
                      medium: { bg: 'bg-yellow-900/20', border: 'border-yellow-800', badge: 'bg-yellow-500', emoji: '⚠️' },
                      low: { bg: 'bg-blue-900/20', border: 'border-blue-800', badge: 'bg-blue-500', emoji: '💡' },
                    };
                    const style = priorityStyles[insight.priority as keyof typeof priorityStyles] || priorityStyles.low;
                    
                    return (
                      <div 
                        key={insight.id || idx} 
                        className={`${style.bg} rounded-lg border ${style.border} p-4`}
                        data-testid={`console-insight-${idx}`}
                      >
                        <div className="flex items-start gap-3">
                          <span className="text-xl">{style.emoji}</span>
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <h3 className="font-medium text-white">{insight.title}</h3>
                              {insight.priority && (
                                <span className={`${style.badge} text-white text-xs px-2 py-0.5 rounded-full uppercase`}>
                                  {insight.priority}
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-gray-400 mt-1">{insight.description}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Progress Tab */}
          {activeTab === 'note' && (
            <div className="space-y-6">
              {/* Add Progress Card */}
              <div style={{ backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border-strong)', borderRadius: '8px', padding: '20px' }}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">📝</span>
                    <h2 className="font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Today's Progress</h2>
                  </div>
                  <span className="text-sm" style={{ color: 'var(--theme-text-muted)' }}>
                    {new Date().toLocaleDateString()}
                  </span>
                </div>
                <Textarea
                  placeholder="What did you accomplish today?&#10;Any challenges or roadblocks?&#10;Next steps..."
                  value={progressNote}
                  onChange={(e) => setProgressNote(e.target.value)}
                  className="min-h-32 mb-3"
                  style={{
                    backgroundColor: 'var(--theme-bg-secondary)',
                    border: '1px solid var(--theme-border-strong)',
                    color: 'var(--theme-text-primary)'
                  }}
                  data-testid="textarea-progress"
                />
                <Button
                  onClick={handleAddProgress}
                  disabled={!progressNote.trim() || isSubmitting}
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                  data-testid="button-add-progress"
                >
                  {isSubmitting ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin mr-2" />
                      Saving...
                    </>
                  ) : (
                    'Save Progress'
                  )}
                </Button>
              </div>

              {/* Progress History */}
              {entries.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-3 uppercase tracking-wide">
                    Previous Entries
                  </h3>
                  <div className="space-y-3">
                    {entries.map((entry: any, idx: number) => (
                      <div 
                        key={entry.id || idx} 
                        className="bg-[var(--theme-bg-secondary)] rounded-lg border border-gray-800 border-l-4 border-l-green-500 p-4"
                        data-testid={`progress-entry-${idx}`}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <span>✅</span>
                          <span className="text-sm font-medium text-green-600 dark:text-green-400">
                            {new Date(entry.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-sm text-gray-300">{entry.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
