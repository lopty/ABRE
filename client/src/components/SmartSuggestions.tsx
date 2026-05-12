import React, { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { 
  Lightbulb, 
  X, 
  Clock, 
  Users, 
  AlertTriangle, 
  Target, 
  TrendingUp,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface SmartSuggestionsProps {
  isOpen: boolean;
  onClose: () => void;
}

const SmartSuggestions: React.FC<SmartSuggestionsProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  // Fetch AI-powered insights instead of client-side calculations
  const { data: aiInsights, isLoading } = useApi('/api/smart-suggestions');
  const [dismissedSuggestions, setDismissedSuggestions] = useState<string[]>([]);
  const [expandedSuggestion, setExpandedSuggestion] = useState<string | null>(null);

  // Filter active insights (non-dismissed)
  const activeInsights = (aiInsights || []).filter((insight: any) => 
    !dismissedSuggestions.includes(insight.id)
  );

  const dismissSuggestion = (suggestionId: string) => {
    setDismissedSuggestions(prev => [...prev, suggestionId]);
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-600';
      case 'high': return 'bg-red-500';
      case 'medium': return 'bg-amber-500';
      case 'low': return 'bg-blue-500';
      default: return 'bg-gray-500';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'performance_gap': return TrendingUp;
      case 'workload_crisis': return Users;
      case 'pipeline_risk': return AlertTriangle;
      case 'efficiency_bottleneck': return Clock;
      case 'resource_misallocation': return Target;
      case 'behavioral_pattern': return TrendingUp;
      case 'burnout_risk': return AlertTriangle;
      case 'team_dynamics': return Users;
      default: return Lightbulb;
    }
  };

  // Add body scroll lock when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      document.body.style.paddingRight = '15px'; // Prevent layout shift
    } else {
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
    }

    // Cleanup when component unmounts
    return () => {
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-start z-50 py-8 px-4 overflow-y-auto"
      onClick={(e) => {
        // Close modal when clicking on backdrop
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="bg-gray-800 rounded-xl shadow-2xl w-full md:max-w-2xl flex flex-col overflow-hidden h-fit mt-16">
        {/* Header */}
        <div className="border-b border-gray-700 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-md flex items-center justify-center bg-gray-700">
                <Lightbulb className="h-4 w-4 text-gray-300" strokeWidth={1.5} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">Smart Insights</h2>
                <p className="text-sm text-gray-400">
                  {user?.role === 'Admin' 
                    ? 'AI-powered organizational intelligence'
                    : ['Manager', 'Super Admin', 'Branch Manager', 'Coordinator'].includes(user?.role || '')
                    ? 'AI-powered team insights'
                    : 'Personalized productivity intelligence'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-md hover:bg-gray-700 transition-colors"
            >
              <X className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center bg-gradient-to-br from-purple-500 to-purple-600 shadow-lg animate-pulse">
                <Lightbulb className="h-8 w-8 text-white" strokeWidth={1.5} />
              </div>
              <p className="text-gray-400">Analyzing organizational data...</p>
            </div>
          ) : activeInsights.length === 0 ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center bg-gradient-to-br from-green-500 to-green-600 shadow-lg">
                <TrendingUp className="h-8 w-8 text-white" strokeWidth={1.5} />
              </div>
              <h3 className="text-lg font-semibold text-gray-100 mb-2">
                Organization Running Smoothly!
              </h3>
              <p className="text-gray-400">
                No critical issues detected. All systems performing well.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* AI-Powered Insights */}
              {activeInsights.map((insight: any) => {
                const IconComponent = getTypeIcon(insight.type);
                const isExpanded = expandedSuggestion === insight.id;

                return (
                  <div
                    key={insight.id}
                    className="border border-gray-700 rounded-lg p-4 md:p-4 hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-3 flex-1 min-w-0">
                        <div className="flex-shrink-0 mt-1">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${getSeverityColor(insight.severity)} shadow-lg`}>
                            <IconComponent className="h-4 w-4 text-white" strokeWidth={1.5} />
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <h4 className="font-semibold text-gray-100 break-words">
                              {insight.title}
                            </h4>
                            <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                              insight.severity === 'critical' 
                                ? 'bg-red-900/30 text-red-300 dark:bg-red-900 dark:text-red-200'
                                : insight.severity === 'high'
                                ? 'bg-orange-900/30 text-orange-300 dark:bg-orange-900 dark:text-orange-200'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200'
                            }`}>
                              {insight.severity}
                            </span>
                          </div>
                          <p className="text-gray-400 text-sm break-words mb-2">
                            {insight.description}
                          </p>

                          {/* Impact and Timeframe */}
                          {(insight.estimatedImpact || insight.timeframe) && (
                            <div className="flex flex-wrap gap-3 mb-2">
                              {insight.estimatedImpact && (
                                <div className="text-xs text-green-600 dark:text-green-400 font-medium">
                                  📈 {insight.estimatedImpact}
                                </div>
                              )}
                              {insight.timeframe && (
                                <div className="text-xs text-purple-400 font-medium">
                                  ⏰ {insight.timeframe}
                                </div>
                              )}
                            </div>
                          )}

                          <button
                            onClick={() => setExpandedSuggestion(
                              isExpanded ? null : insight.id
                            )}
                            className="mt-2 text-blue-600 dark:text-blue-400 text-sm font-medium hover:underline flex items-center space-x-1"
                          >
                            <span>View action plan</span>
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </button>

                          {isExpanded && (
                            <div className="mt-3 p-3 bg-gray-700 rounded-lg space-y-3">
                              {/* Affected Entities */}
                              {insight.affectedEntities && insight.affectedEntities.length > 0 && (
                                <div>
                                  <p className="font-medium text-sm mb-2 text-gray-100">Affected:</p>
                                  <div className="space-y-1">
                                    {insight.affectedEntities.map((entity: string, idx: number) => (
                                      <div key={idx} className="text-sm text-gray-400">
                                        • {entity}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Specific Actions */}
                              {insight.specificActions && insight.specificActions.length > 0 && (
                                <div>
                                  <p className="font-medium text-sm mb-2 text-gray-100">Action Plan:</p>
                                  <div className="space-y-2">
                                    {insight.specificActions.map((action: string, idx: number) => (
                                      <div key={idx} className="text-sm text-gray-300 flex items-start gap-2">
                                        <span className="text-purple-400 font-bold">{idx + 1}.</span>
                                        <span>{action}</span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => dismissSuggestion(insight.id)}
                        className="ml-2 flex-shrink-0 p-1 rounded hover:bg-gray-600 transition-colors"
                        data-testid={`dismiss-suggestion-${insight.id}`}
                      >
                        <X className="h-4 w-4 text-gray-400" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SmartSuggestions;
