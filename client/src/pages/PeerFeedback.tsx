import React, { useState, useEffect } from 'react';
import { useApi, apiCall } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { 
  ThumbsUp, 
  Users, 
  Award, 
  Star, 
  Calendar, 
  Filter, 
  Search, 
  ChevronDown, 
  ChevronUp, 
  X, 
  Check,
  Heart,
  Trophy,
  Lightbulb,
  Smile,
  HelpingHand
} from 'lucide-react';

interface PeerFeedback {
  id: string;
  voterId: string;
  recipientId: string;
  category: string;
  comment: string;
  createdAt: string;
  period: string; // 'weekly' or 'monthly'
}

interface VotingPeriod {
  id: string;
  startDate: string;
  endDate: string;
  type: 'weekly' | 'monthly';
  status: 'active' | 'completed';
  categories: string[];
  organizationId: string;
  createdAt: string;
}

const PeerFeedback: React.FC = () => {
  const { user, token } = useAuth();
  const [activeTab, setActiveTab] = useState<'vote' | 'results'>('vote');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedRecipient, setSelectedRecipient] = useState<string>('');
  const [comment, setComment] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);
  const [filterPeriod, setFilterPeriod] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const { data: users, loading: usersLoading } = useApi('/api/users');
  const { data: votingPeriods, loading: periodsLoading, refetch: refetchPeriods } = useApi('/api/voting-periods');
  const { data: myVotes, loading: votesLoading, refetch: refetchVotes } = useApi('/api/peer-feedback/my-votes');
  const { data: receivedVotes, loading: receivedLoading, refetch: refetchReceived } = useApi('/api/peer-feedback/received');
  const { data: results, loading: resultsLoading, refetch: refetchResults } = useApi('/api/peer-feedback/results');

  // Sample data for demonstration
  const sampleVotingPeriods = [
    {
      id: 'period1',
      startDate: '2025-06-01T00:00:00Z',
      endDate: '2025-06-07T23:59:59Z',
      type: 'weekly' as 'weekly',
      status: 'active' as 'active',
      categories: ['Most Supportive', 'Most Productive', 'Best Team Player', 'Most Innovative', 'Best Communicator'],
      organizationId: user?.organizationId || '',
      createdAt: '2025-05-31T12:00:00Z'
    },
    {
      id: 'period2',
      startDate: '2025-05-01T00:00:00Z',
      endDate: '2025-05-31T23:59:59Z',
      type: 'monthly' as 'monthly',
      status: 'completed' as 'completed',
      categories: ['Most Supportive', 'Most Productive', 'Best Team Player', 'Most Innovative', 'Best Communicator'],
      organizationId: user?.organizationId || '',
      createdAt: '2025-04-30T12:00:00Z'
    }
  ];

  // Use sample data if no real data is available
  const displayVotingPeriods = votingPeriods && votingPeriods.length > 0 ? votingPeriods : sampleVotingPeriods;

  // Load saved votes from localStorage
  const loadSavedVotes = () => {
    try {
      const savedVotes = localStorage.getItem('peerFeedbackVotes');
      if (savedVotes) {
        return JSON.parse(savedVotes);
      }
    } catch (err) {
      console.error('Error loading saved votes:', err);
    }
    return [];
  };

  // Get all votes (API + localStorage)
  const getAllVotes = () => {
    const apiVotes = myVotes || [];
    const localVotes = loadSavedVotes();
    
    // Combine and deduplicate by ID
    const allVotes = [...apiVotes];
    
    // Add local votes that aren't already in the API votes
    localVotes.forEach((localVote: any) => {
      if (!allVotes.some(v => v.id === localVote.id)) {
        allVotes.push(localVote);
      }
    });
    
    return allVotes;
  };

  // Find current active voting period
  useEffect(() => {
    if (displayVotingPeriods && displayVotingPeriods.length > 0) {
      const activePeriod = displayVotingPeriods.find((p: VotingPeriod) => p.status === 'active');
      if (activePeriod) {
        setSelectedPeriod(activePeriod.id);
        if (activePeriod.categories.length > 0) {
          setSelectedCategory(activePeriod.categories[0]);
        }
      }
    }
  }, [displayVotingPeriods]);

  const handleSubmitVote = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedPeriod || !selectedCategory || !selectedRecipient) {
      toast.error('Please select all required fields');
      return;
    }
    
    // Check if user has already voted for this category in the current period
    // Voting is limited to once per category per week
    const allVotes = getAllVotes();
    const hasVotedForCategory = allVotes.some((vote: PeerFeedback) => 
      vote.voterId === user?.id && 
      vote.period === selectedPeriod && 
      vote.category === selectedCategory
    );
    
    if (hasVotedForCategory) {
      toast.error(`You have already voted for ${selectedCategory} in this period`);
      return;
    }
    
    if (isSubmitting) return;
    setIsSubmitting(true);
    
    try {
      // First try the API call
      try {
        await apiCall('/api/peer-feedback', {
          method: 'POST',
          body: {
            periodId: selectedPeriod,
            category: selectedCategory,
            recipientId: selectedRecipient,
            comment
          },
          token: token!
        });
      } catch (error) {
        console.error('API call failed, saving locally:', error);
        
        // If API fails, save to localStorage
        const newVote = {
          id: Math.random().toString(36).substring(2, 15),
          voterId: user?.id || '',
          recipientId: selectedRecipient,
          category: selectedCategory,
          comment: comment,
          createdAt: new Date().toISOString(),
          period: selectedPeriod
        };
        
        // Add to localStorage
        const existingVotes = loadSavedVotes();
        localStorage.setItem('peerFeedbackVotes', JSON.stringify([newVote, ...existingVotes]));
      }
      
      toast.success('Vote submitted successfully!');
      setSelectedRecipient('');
      setComment('');
      refetchVotes();
      refetchResults();
    } catch (error: any) {
      toast.error(error.message || 'Failed to submit vote');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getCurrentPeriod = () => {
    if (!displayVotingPeriods) return null;
    return displayVotingPeriods.find((p: VotingPeriod) => p.status === 'active');
  };

  const getAvailableRecipients = () => {
    if (!users || !user) return [];
    
    // Filter out current user and users already voted for in this period and category
    return users.filter((u: any) => 
      u.id !== user.id && 
      !hasVotedFor(u.id, selectedPeriod, selectedCategory)
    );
  };

  const hasVotedFor = (recipientId: string, periodId: string, category: string) => {
    const allVotes = getAllVotes();
    
    return allVotes.some((vote: PeerFeedback) => 
      vote.voterId === user?.id && 
      vote.recipientId === recipientId && 
      vote.period === periodId && 
      vote.category === category
    );
  };

  const getVotingPeriodName = (periodId: string) => {
    if (!displayVotingPeriods) return 'Unknown Period';
    
    const period = displayVotingPeriods.find((p: VotingPeriod) => p.id === periodId);
    if (!period) return 'Unknown Period';
    
    const startDate = new Date(period.startDate).toLocaleDateString();
    const endDate = new Date(period.endDate).toLocaleDateString();
    
    return `${period.type === 'weekly' ? 'Weekly' : 'Monthly'} (${startDate} - ${endDate})`;
  };

  const getCategoryIcon = (category: string) => {
    switch (category.toLowerCase()) {
      case 'most supportive':
        return <HelpingHand className="h-5 w-5 text-blue-600 dark:text-blue-400" />;
      case 'most productive':
        return <Lightbulb className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />;
      case 'best team player':
        return <Users className="h-5 w-5 text-green-600 dark:text-green-400" />;
      case 'most innovative':
        return <Lightbulb className="h-5 w-5 text-purple-400" />;
      case 'best communicator':
        return <Smile className="h-5 w-5 text-orange-600 dark:text-orange-400" />;
      default:
        return <Star className="h-5 w-5 text-blue-600 dark:text-blue-400" />;
    }
  };

  const getFilteredResults = () => {
    if (!results) return [];
    
    return results.filter((result: any) => {
      const matchesPeriod = filterPeriod === 'all' || result.periodId === filterPeriod;
      const matchesCategory = filterCategory === 'all' || result.category === filterCategory;
      
      return matchesPeriod && matchesCategory;
    });
  };

  const currentPeriod = getCurrentPeriod();
  const availableRecipients = getAvailableRecipients();
  const filteredResults = getFilteredResults();
  const isLoading = usersLoading || periodsLoading || votesLoading || receivedLoading || resultsLoading;
  const allVotes = getAllVotes();

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
        <div>
          <h1 className="text-3xl font-bold text-white">Peer Feedback & Recognition</h1>
          <p className="text-gray-400 mt-2">Recognize and celebrate your colleagues' contributions</p>
        </div>
        <div className="flex space-x-3">
          <div className="flex bg-gray-700 rounded-xl p-1">
            <button
              onClick={() => setActiveTab('vote')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                activeTab === 'vote'
                  ? 'bg-gray-600 text-white shadow-sm'
                  : 'text-gray-300'
              }`}
            >
              Vote
            </button>
            <button
              onClick={() => setActiveTab('results')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                activeTab === 'results'
                  ? 'bg-gray-600 text-white shadow-sm'
                  : 'text-gray-300'
              }`}
            >
              Results
            </button>
          </div>
          
          {activeTab === 'results' && (
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="monday-btn-secondary"
            >
              <Filter className="h-5 w-5 mr-2" />
              Filters
              {showFilters ? <ChevronUp className="h-4 w-4 ml-2" /> : <ChevronDown className="h-4 w-4 ml-2" />}
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="loading-spinner h-12 w-12"></div>
        </div>
      ) : (
        <>
          {activeTab === 'vote' && (
            <div className="space-y-8">
              {/* Current Voting Period */}
              <div className="meta-card p-6">
                <h2 className="text-xl font-bold text-white mb-6">Current Voting Period</h2>
                
                {currentPeriod ? (
                  <div className="bg-blue-900/20 p-4 rounded-xl">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center space-x-3">
                        <div className="p-3 bg-blue-900/30 rounded-xl">
                          <Calendar className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-white">
                            {currentPeriod.type === 'weekly' ? 'Weekly' : 'Monthly'} Recognition
                          </h3>
                          <p className="text-sm text-blue-600 dark:text-blue-400">
                            {new Date(currentPeriod.startDate).toLocaleDateString()} - {new Date(currentPeriod.endDate).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="monday-modal-content">
                        Active
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {currentPeriod.categories.map((category: string) => (
                        <div key={category} className="monday-modal-content">
                          {getCategoryIcon(category)}
                          <span className="text-white font-medium">{category}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Calendar className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-white mb-2">No Active Voting Period</h3>
                    <p className="text-gray-400">
                      There is no active voting period at the moment. Please check back later.
                    </p>
                  </div>
                )}
              </div>

              {/* Submit Vote Form */}
              {currentPeriod && (
                <div className="meta-card p-6">
                  <h2 className="text-xl font-bold text-white mb-6">Submit Your Vote</h2>
                  
                  <form onSubmit={handleSubmitVote} className="space-y-6">
                    <div>
                      <label className="monday-form-label">
                        Category
                      </label>
                      <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="monday-form-select"
                        required
                        disabled={isSubmitting}
                      >
                        <option value="">Select a category</option>
                        {currentPeriod.categories.map((category: string) => (
                          <option key={category} value={category}>{category}</option>
                        ))}
                      </select>
                    </div>
                    
                    <div>
                      <label className="monday-form-label">
                        Team Member
                      </label>
                      <select
                        value={selectedRecipient}
                        onChange={(e) => setSelectedRecipient(e.target.value)}
                        className="monday-form-select"
                        required
                        disabled={isSubmitting}
                      >
                        <option value="">Select a team member</option>
                        {availableRecipients.map((recipient: any) => (
                          <option key={recipient.id} value={recipient.id}>{recipient.name}</option>
                        ))}
                      </select>
                      {availableRecipients.length === 0 && selectedCategory && (
                        <p className="text-sm text-yellow-600 dark:text-yellow-400 mt-2">
                          You've already voted for all team members in this category.
                        </p>
                      )}
                    </div>
                    
                    <div>
                      <label className="monday-form-label">
                        Comment (Optional)
                      </label>
                      <textarea
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        className="monday-input"
                        rows={3}
                        placeholder="Why are you voting for this person?"
                        disabled={isSubmitting}
                      />
                    </div>
                    
                    <button
                      type="submit"
                      className="monday-btn-primary"
                      disabled={!selectedCategory || !selectedRecipient || isSubmitting}
                    >
                      {isSubmitting ? (
                        <div className="flex items-center justify-center">
                          <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                          Submitting...
                        </div>
                      ) : (
                        <>
                          <ThumbsUp className="h-5 w-5 mr-2" />
                          Submit Vote
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}

              {/* My Votes */}
              <div className="meta-card p-6">
                <h2 className="text-xl font-bold text-white mb-6">My Votes</h2>
                
                {allVotes && allVotes.length > 0 ? (
                  <div className="space-y-4">
                    {allVotes.map((vote: PeerFeedback) => {
                      const recipient = users?.find((u: any) => u.id === vote.recipientId);
                      
                      return (
                        <div key={vote.id} className="bg-gray-800/50 p-4 rounded-xl">
                          <div className="flex items-start space-x-4">
                            <div className="h-10 w-10 rounded-full overflow-hidden bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-lg">
                              <span className="text-white font-bold text-sm">
                                {recipient?.name?.charAt(0).toUpperCase() || '?'}
                              </span>
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center justify-between">
                                <h3 className="text-lg font-semibold text-white">{recipient?.name || 'Unknown User'}</h3>
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300">
                                  {vote.category}
                                </span>
                              </div>
                              <p className="text-sm text-gray-400 mt-1">
                                {vote.comment || 'No comment provided'}
                              </p>
                              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                                Voted on {new Date(vote.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <ThumbsUp className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-white mb-2">No Votes Submitted</h3>
                    <p className="text-gray-400">
                      You haven't submitted any votes yet. Recognize your colleagues by voting above!
                    </p>
                  </div>
                )}
              </div>

              {/* Received Votes */}
              <div className="meta-card p-6">
                <h2 className="text-xl font-bold text-white mb-6">Votes I've Received</h2>
                
                {receivedVotes && receivedVotes.length > 0 ? (
                  <div className="space-y-4">
                    {receivedVotes.map((vote: PeerFeedback) => (
                      <div key={vote.id} className="bg-purple-900/20 p-4 rounded-xl">
                        <div className="flex items-start space-x-4">
                          <div className="p-3 bg-purple-100 dark:bg-purple-900/30 rounded-xl">
                            <Award className="h-6 w-6 text-purple-400" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <h3 className="text-lg font-semibold text-white">Recognized as {vote.category}</h3>
                              <span className="text-sm text-purple-400">
                                {getVotingPeriodName(vote.period)}
                              </span>
                            </div>
                            {vote.comment && (
                              <div className="mt-2 p-3 bg-gray-800 rounded-lg">
                                <p className="text-sm text-gray-400 italic">
                                  "{vote.comment}"
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Award className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-white mb-2">No Votes Received</h3>
                    <p className="text-gray-400">
                      You haven't received any votes yet. Keep up the good work!
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'results' && (
            <div className="space-y-8">
              {/* Filters */}
              {showFilters && (
                <div className="meta-card p-6 animate-scale-in">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="monday-form-label">
                        Voting Period
                      </label>
                      <select
                        value={filterPeriod}
                        onChange={(e) => setFilterPeriod(e.target.value)}
                        className="monday-form-select"
                      >
                        <option value="all">All Periods</option>
                        {displayVotingPeriods?.map((period: VotingPeriod) => (
                          <option key={period.id} value={period.id}>
                            {period.type === 'weekly' ? 'Weekly' : 'Monthly'} ({new Date(period.startDate).toLocaleDateString()} - {new Date(period.endDate).toLocaleDateString()})
                          </option>
                        ))}
                      </select>
                    </div>
                    
                    <div>
                      <label className="monday-form-label">
                        Category
                      </label>
                      <select
                        value={filterCategory}
                        onChange={(e) => setFilterCategory(e.target.value)}
                        className="monday-form-select"
                      >
                        <option value="all">All Categories</option>
                        {displayVotingPeriods && displayVotingPeriods.length > 0 && 
                          Array.from(new Set(displayVotingPeriods.flatMap((p: VotingPeriod) => p.categories))).map((category: string) => (
                            <option key={category} value={category}>{category}</option>
                          ))
                        }
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Results */}
              <div className="meta-card p-6">
                <h2 className="text-xl font-bold text-white mb-6">Recognition Results</h2>
                
                {filteredResults && filteredResults.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredResults.map((result: any) => {
                      const winner = users?.find((u: any) => u.id === result.winnerId);
                      
                      return (
                        <div key={`${result.periodId}-${result.category}`} className="meta-card p-6 hover-lift bg-gradient-to-br from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 border-yellow-700/50">
                          <div className="flex items-center justify-between mb-4">
                            <div className="p-3 bg-yellow-900/30 rounded-xl">
                              <Trophy className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
                            </div>
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300">
                              {result.category}
                            </span>
                          </div>
                          
                          <div className="flex items-center space-x-4 mb-4">
                            <div className="h-16 w-16 rounded-full overflow-hidden bg-gradient-to-br from-yellow-500 to-orange-500 flex items-center justify-center shadow-lg">
                              <span className="text-white font-bold text-xl">
                                {winner?.name?.charAt(0).toUpperCase() || '?'}
                              </span>
                            </div>
                            <div>
                              <h3 className="text-lg font-bold text-white">{winner?.name || 'Unknown User'}</h3>
                              <p className="text-sm text-yellow-600 dark:text-yellow-400">
                                {result.voteCount} {result.voteCount === 1 ? 'vote' : 'votes'}
                              </p>
                            </div>
                          </div>
                          
                          <div className="text-sm text-gray-400">
                            <p className="mb-2">Period: {getVotingPeriodName(result.periodId)}</p>
                            {result.comments && result.comments.length > 0 && (
                              <div className="mt-3 p-3 bg-gray-800 rounded-lg max-h-24 overflow-y-auto">
                                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Comments:</p>
                                {result.comments.map((comment: string, index: number) => (
                                  <p key={index} className="text-sm text-gray-400 italic mb-2">
                                    "{comment}"
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Trophy className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-white mb-2">No Results Available</h3>
                    <p className="text-gray-400">
                      {filterPeriod !== 'all' || filterCategory !== 'all'
                        ? 'No results match your current filters. Try adjusting your filters.'
                        : 'No voting periods have been completed yet. Results will be available once a voting period ends.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Recognition Wall */}
              <div className="meta-card p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-bold text-white">Recognition Wall</h2>
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    Celebrating our team's achievements
                  </span>
                </div>
                
                {filteredResults && filteredResults.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {filteredResults.slice(0, 4).map((result: any) => {
                      const winner = users?.find((u: any) => u.id === result.winnerId);
                      
                      return (
                        <div key={`wall-${result.periodId}-${result.category}`} className="monday-modal-content">
                          <div className="flex items-center space-x-4 mb-4">
                            <div className="h-12 w-12 rounded-full overflow-hidden bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-lg">
                              <span className="text-white font-bold text-lg">
                                {winner?.name?.charAt(0).toUpperCase() || '?'}
                              </span>
                            </div>
                            <div>
                              <h3 className="text-lg font-bold text-white">{winner?.name || 'Unknown User'}</h3>
                              <div className="flex items-center space-x-2">
                                <span className="text-sm text-gray-500 dark:text-gray-400">{winner?.role || 'Team Member'}</span>
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300">
                                  {result.category}
                                </span>
                              </div>
                            </div>
                          </div>
                          
                          <div className="flex items-center space-x-2 mb-3">
                            <Heart className="h-5 w-5 text-red-500" />
                            <span className="text-sm font-medium text-white">
                              Recognized by {result.voteCount} {result.voteCount === 1 ? 'teammate' : 'teammates'}
                            </span>
                          </div>
                          
                          {result.comments && result.comments.length > 0 && (
                            <div className="p-3 bg-gray-700/50 rounded-lg max-h-24 overflow-y-auto">
                              <p className="text-sm text-gray-400 italic">
                                "{result.comments[0]}"
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8 bg-gray-800/50 rounded-xl">
                    <Award className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-white mb-2">Recognition Wall Coming Soon</h3>
                    <p className="text-gray-400">
                      The recognition wall will display once voting periods are completed.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default PeerFeedback;