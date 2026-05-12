import React, { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';

import StatCard from '../components/StatCard';
import { TypingTest, PuzzleGame, QuizGame, WordScramble } from '../components/games';
import { 
  Trophy, 
  Target, 
  Gift, 
  Gamepad2, 
  Timer, 
  Star, 
  Award,
  Users,
  TrendingUp,
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  Filter,
  Crown,
  Zap,
  Sparkles,
  Brain,
  Keyboard,
  Puzzle,
  BookOpen,
  Shuffle
} from 'lucide-react';
import PremiumIcon from '../components/PremiumIcon';

const Gamification: React.FC = () => {
  const { user } = useAuth();
  const { limits, hasFeature, getUpgradeMessage, subscription } = useSubscription();
  const [activeTab, setActiveTab] = useState('games');
  const [rewardsSubTab, setRewardsSubTab] = useState('general'); // 'general' or 'myteam'
  const [rewardsViewMode, setRewardsViewMode] = useState('available'); // 'available', 'pending', 'history'

  const [filterCategory, setFilterCategory] = useState('all');
  const [filterLevel, setFilterLevel] = useState('all');
  const [currentGame, setCurrentGame] = useState('');
  const [showAddRewardModal, setShowAddRewardModal] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [selectedClaim, setSelectedClaim] = useState(null);
  // Initialize form with proper scope based on user role
  const getDefaultScope = () => {
    if (user?.role === 'Admin') return 'organization';
    if (user?.role === 'Branch Manager') return 'branch';
    if (user?.role === 'Coordinator') return 'department';
    return 'organization';
  };

  const [rewardForm, setRewardForm] = useState({
    title: '',
    description: '',
    type: 'monetary',
    value: '',
    pointsRequired: '',
    isActive: true,
    scope: getDefaultScope(),
    branchId: user?.role === 'Branch Manager' ? user?.branchId || '' : '',
    departmentId: user?.role === 'Coordinator' ? user?.departmentId || '' : ''
  });

  // Fetch data using the existing useApi hook - moved before early return
  const { data: challenges = [] } = useApi('/api/challenges');
  const { data: userChallenges = [] } = useApi('/api/user-challenges');
  const { data: rewards = [] } = useApi('/api/rewards');
  const { data: rewardClaims = [] } = useApi('/api/reward-claims');
  const { data: pendingClaims = [] } = useApi('/api/pending-reward-claims');
  const { data: leaderboard = [] } = useApi('/api/leaderboard');
  const { data: branches = [] } = useApi('/api/branches');
  const { data: departments = [] } = useApi('/api/departments');
  const { data: userPointsData, refetch: refetchUserPoints } = useApi('/api/user-points');
  const totalPoints = userPointsData?.totalPoints || 0;

  // Check if gamification is available
  const canAccessGamification = hasFeature('gamification');

  // Show appropriate message if feature is not available
  if (!canAccessGamification) {
    const isAdmin = user?.role === 'Admin';
    
    return (
      <div className="min-h-screen bg-[hsl(var(--background))] flex items-center justify-center">
        <div className="max-w-md mx-auto text-center p-8">
          <div className="bg-[hsl(var(--warning-subtle))] p-4 rounded-full w-16 h-16 mx-auto mb-6 flex items-center justify-center">
            <Trophy className="h-8 w-8 text-[hsl(var(--warning))]" />
          </div>
          <h2 className="text-2xl font-bold text-[hsl(var(--text-primary))] mb-4">
            Gamification Features
          </h2>
          <p className="text-[hsl(var(--text-secondary))] mb-6">
            {isAdmin 
              ? "Gamification features including challenges, games, and point rewards are available with UNLOCK plan or higher. Upgrade to access all features!"
              : "Your company is on a free plan. You can't access this feature."
            }
          </p>
          {isAdmin && (
            <button
              onClick={() => window.location.href = '/subscription'}
              className="bg-[hsl(var(--primary))] hover:bg-[hsl(var(--primary-hover))] text-white px-6 py-3 rounded-lg font-medium transition-colors"
            >
              Upgrade to Unlock
            </button>
          )}
        </div>
      </div>
    );
  }
  
  // Function to start a challenge
  const handleStartChallenge = async (challengeId: string) => {
    try {
      const response = await fetch(`/api/challenges/${challengeId}/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        // Refresh user challenges data
        window.location.reload(); // Simple refresh for now
      } else {
        const error = await response.json();
        alert(error.message || 'Failed to start challenge');
      }
    } catch (error) {
      console.error('Error starting challenge:', error);
      alert('Failed to start challenge');
    }
  };

  // Function to create a reward
  const handleCreateReward = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/rewards', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          ...rewardForm,
          pointsRequired: parseInt(rewardForm.pointsRequired),
          value: rewardForm.value,
          createdByRole: user?.role,
          // Send null for empty IDs to avoid UUID validation errors
          branchId: rewardForm.branchId || null,
          departmentId: rewardForm.departmentId || null
        })
      });
      
      if (response.ok) {
        setShowAddRewardModal(false);
        // Reset form with proper defaults based on user role
        setRewardForm({
          title: '',
          description: '',
          type: 'monetary',
          value: '',
          pointsRequired: '',
          isActive: true,
          scope: getDefaultScope(),
          branchId: user?.role === 'Branch Manager' ? user?.branchId || '' : '',
          departmentId: user?.role === 'Coordinator' ? user?.departmentId || '' : ''
        });
        window.location.reload(); // Simple refresh for now
      } else {
        const error = await response.json();
        alert(error.message || 'Failed to create reward');
      }
    } catch (error) {
      console.error('Error creating reward:', error);
      alert('Failed to create reward');
    }
  };

  // Function to claim a reward
  const handleClaimReward = async (rewardId: string, pointsRequired: number) => {
    // Check if user has enough points
    if (totalPoints < pointsRequired) {
      alert(`Insufficient points! You need ${pointsRequired} points but only have ${totalPoints}. Complete more challenges to earn more points.`);
      return;
    }

    try {
      const response = await fetch(`/api/rewards/${rewardId}/claim`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const result = await response.json();
        alert(result.message);
        refetchUserPoints();
        window.location.reload();
      } else {
        const error = await response.json();
        alert(error.message || 'Failed to claim reward');
      }
    } catch (error) {
      console.error('Error claiming reward:', error);
      alert('Failed to claim reward');
    }
  };

  // Function to approve/reject reward claims
  const handleApproveClaim = async (claimId: string, action: 'approve' | 'reject', notes?: string) => {
    try {
      const response = await fetch(`/api/reward-claims/${claimId}/${action}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(action === 'approve' ? { notes } : { reason: notes })
      });
      
      if (response.ok) {
        const result = await response.json();
        alert(result.message);
        setShowApprovalModal(false);
        window.location.reload();
      } else {
        const error = await response.json();
        alert(error.message || `Failed to ${action} claim`);
      }
    } catch (error) {
      console.error(`Error ${action}ing claim:`, error);
      alert(`Failed to ${action} claim`);
    }
  };

  // Function to delete a reward
  const handleDeleteReward = async (rewardId: string, rewardTitle: string) => {
    if (!confirm(`Are you sure you want to delete the reward "${rewardTitle}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const response = await fetch(`/api/rewards/${rewardId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const result = await response.json();
        alert(result.message);
        window.location.reload();
      } else {
        const error = await response.json();
        alert(error.message || 'Failed to delete reward');
      }
    } catch (error) {
      console.error('Error deleting reward:', error);
      alert('Failed to delete reward');
    }
  };

  // Handle challenge reset
  const handleResetChallenge = async (challengeId: string) => {
    try {
      const response = await fetch(`/api/user-challenges/reset`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ challengeId })
      });
      
      if (response.ok) {
        // Refresh data without affecting points
        queryClient.invalidateQueries({ queryKey: ['/api/user-challenges'] });
        queryClient.invalidateQueries({ queryKey: ['/api/challenges'] });
      } else {
        const error = await response.json();
        alert(error.message || 'Failed to reset challenge');
      }
    } catch (error) {
      console.error('Error resetting challenge:', error);
      alert('Failed to reset challenge');
    }
  };

  // Filter challenges
  const filteredChallenges = challenges ? challenges.filter((challenge: any) => {
    const categoryMatch = filterCategory === 'all' || challenge.category === filterCategory;
    const levelMatch = filterLevel === 'all' || challenge.difficulty === filterLevel;
    return categoryMatch && levelMatch;
  }) : [];

  const categories = ['all', 'operational', 'sales', 'performance', 'collaboration', 'timeliness'];
  const levels = ['all', 'easy', 'medium', 'hard'];

  // Challenge Card Component
  const ChallengeCard = ({ challenge, userChallenge, onStartChallenge }: any) => {
    const isCompleted = userChallenge?.status === 'completed';
    const isActive = userChallenge?.status === 'active';
    const isFailed = userChallenge?.status === 'failed';
    const progress = userChallenge?.progress || 0;
    
    // Calculate time remaining if active
    const getTimeRemaining = () => {
      if (!isActive || !userChallenge?.deadline) return null;
      const now = new Date();
      const deadline = new Date(userChallenge.deadline);
      const diff = deadline.getTime() - now.getTime();
      
      if (diff <= 0) return 'Expired';
      
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      
      if (days > 0) return `${days}d ${hours}h left`;
      return `${hours}h left`;
    };

    const getDifficultyColor = (difficulty: string) => {
      switch (difficulty) {
        case 'easy': return 'bg-green-900/30 text-green-300 border-green-200';
        case 'medium': return 'bg-yellow-900/30 text-yellow-300 border-yellow-200';
        case 'hard': return 'bg-red-900/30 text-red-300 border-red-200';
        default: return 'bg-gray-800 text-gray-300 border-gray-200';
      }
    };

    const getCategoryIcon = (category: string) => {
      switch (category) {
        case 'operational': return <Target className="h-4 w-4" />;
        case 'sales': return <TrendingUp className="h-4 w-4" />;
        case 'performance': return <Trophy className="h-4 w-4" />;
        case 'collaboration': return <Users className="h-4 w-4" />;
        case 'timeliness': return <Clock className="h-4 w-4" />;
        default: return <Star className="h-4 w-4" />;
      }
    };

    return (
      <div className="bg-[hsl(var(--surface))] rounded-lg shadow-sm border border-[hsl(var(--border))] overflow-hidden hover:shadow-md transition-shadow">
        <div className="p-6">
          {/* Header */}
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded bg-[hsl(var(--surface-hover))] flex items-center justify-center">
                {getCategoryIcon(challenge.category)}
              </div>
              <div>
                <h3 className="font-semibold text-[hsl(var(--text-primary))]">
                  {challenge.title}
                </h3>
                <p className="text-sm text-[hsl(var(--text-secondary))]">
                  {challenge.category.charAt(0).toUpperCase() + challenge.category.slice(1)}
                </p>
              </div>
            </div>
            
            {/* Status and Level */}
            <div className="flex items-center space-x-2 text-sm">
              <span className="px-2 py-1 bg-[hsl(var(--surface-hover))] text-[hsl(var(--text-secondary))] rounded text-xs">
                {challenge.points} pts
              </span>
              {isCompleted && <CheckCircle className="h-4 w-4 text-green-500" />}
              {isActive && <Clock className="h-4 w-4 text-blue-500" />}
              {isFailed && <XCircle className="h-4 w-4 text-red-500" />}
            </div>
          </div>

          {/* Description */}
          <p className="text-[hsl(var(--text-secondary))] text-sm mb-4">
            {challenge.description}
          </p>

          {/* Progress Bar for Active Challenges */}
          {isActive && (
            <div className="mb-4">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="text-[hsl(var(--text-secondary))]">Progress</span>
                <span className="text-[hsl(var(--text-primary))]">{progress}%</span>
              </div>
              <div className="w-full bg-[hsl(var(--border))] h-1.5 rounded-full">
                <div 
                  className="bg-blue-500 h-1.5 rounded-full transition-all duration-300" 
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-2">
            <button
              onClick={() => !isActive && onStartChallenge(challenge.id)}
              disabled={isActive}
              className={`flex-1 py-2.5 px-4 rounded text-sm font-medium transition-colors ${
                isActive 
                  ? 'bg-blue-900/20 text-blue-600 dark:text-blue-400 cursor-not-allowed'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {isCompleted ? 'Play Again' : isActive ? 'In Progress' : 'Play Now'}
            </button>
            
            {isCompleted && (
              <button
                onClick={() => handleResetChallenge(challenge.id)}
                className="px-3 py-2.5 rounded text-sm font-medium bg-[hsl(var(--surface-hover))] text-[hsl(var(--text-secondary))] hover:bg-[hsl(var(--surface-hover))] transition-colors"
                title="Reset progress (keeps points)"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Game Card Component
  const GameCard = ({ game, onPlay }: any) => {
    const getGameIcon = (gameType: string) => {
      switch (gameType) {
        case 'memory': return <Brain className="h-6 w-6" />;
        case 'typing': return <Keyboard className="h-6 w-6" />;
        case 'puzzle': return <Puzzle className="h-6 w-6" />;
        case 'quiz': return <BookOpen className="h-6 w-6" />;
        case 'wordscramble': return <Shuffle className="h-6 w-6" />;
        default: return <Gamepad2 className="h-6 w-6" />;
      }
    };

    const getGameGradient = (gameType: string) => {
      switch (gameType) {
        case 'memory': return 'from-purple-500 to-pink-500';
        case 'typing': return 'from-blue-500 to-cyan-500';
        case 'puzzle': return 'from-green-500 to-emerald-500';
        case 'quiz': return 'from-orange-500 to-red-500';
        case 'wordscramble': return 'from-indigo-500 to-purple-500';
        default: return 'from-gray-500 to-gray-600';
      }
    };

    // Arcade-style visual design for games
    const getGameBackground = (gameType: string) => {
      switch (gameType) {
        case 'memory': return 'bg-gradient-to-br from-purple-600 via-pink-600 to-purple-800';
        case 'typing': return 'bg-gradient-to-br from-blue-600 via-cyan-500 to-blue-800';
        case 'puzzle': return 'bg-gradient-to-br from-green-600 via-emerald-500 to-green-800';
        case 'quiz': return 'bg-gradient-to-br from-orange-600 via-red-500 to-orange-800';
        case 'wordscramble': return 'bg-gradient-to-br from-indigo-600 via-purple-500 to-indigo-800';
        default: return 'bg-gradient-to-br from-gray-600 via-gray-500 to-gray-800';
      }
    };

    const getGameImage = (gameType: string) => {
      switch (gameType) {
        case 'memory': return '🧠';
        case 'typing': return '⌨️';
        case 'puzzle': return '🧩';
        case 'quiz': return '📚';
        case 'wordscramble': return '🔤';
        default: return '🎮';
      }
    };

    return (
      <div 
        style={{ 
          padding: '24px', 
          backgroundColor: 'rgba(255,255,255,0.02)', 
          borderRadius: '16px', 
          border: '1px solid rgba(255,255,255,0.03)', 
          display: 'flex', 
          alignItems: 'flex-start', 
          gap: '24px',
          cursor: 'pointer',
          transition: 'all 0.2s'
        }}
        onClick={() => onPlay(game.type)}
      >
        {/* Icon */}
        <div style={{ 
          width: '48px', 
          height: '48px', 
          borderRadius: '12px', 
          backgroundColor: 'rgba(255,255,255,0.03)', 
          border: '1px solid rgba(255,255,255,0.05)', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          flexShrink: 0,
          boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
        }}>
          <span style={{ fontSize: '24px' }}>{getGameImage(game.type)}</span>
        </div>
        
        {/* Content */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <div>
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#a1a1aa', margin: 0, marginBottom: '4px' }}>{game.title}</h3>
              <p style={{ fontSize: '7px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.15em', margin: 0 }}>Level 01 conditioning</p>
            </div>
            <div style={{ padding: '2px 6px', borderRadius: '4px', backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)' }}>
              <span style={{ fontSize: '7px', fontWeight: 700, color: '#818cf8', textTransform: 'uppercase', letterSpacing: '0.15em' }}>{game.maxPoints} Units</span>
            </div>
          </div>
          
          <p style={{ fontSize: '11px', color: '#52525b', lineHeight: 1.5, margin: '12px 0' }}>{game.description}</p>
          
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Clock style={{ width: '12px', height: '12px', color: '#3f3f46' }} />
              <span style={{ fontSize: '8px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.15em' }}>{game.duration}</span>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); onPlay(game.type); }}
              style={{ fontSize: '8px', fontWeight: 700, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '0.3em', background: 'none', border: 'none', cursor: 'pointer', padding: '4px 8px' }}
            >
              Initialize →
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Games data
  const games = [
    {
      type: 'memory',
      title: 'Memory Master',
      description: 'Test your memory with card matching challenges',
      duration: '2-5 min',
      maxPoints: 100
    },
    {
      type: 'typing',
      title: 'Speed Typer',
      description: 'Improve your typing speed and accuracy',
      duration: '1-3 min',
      maxPoints: 80
    },
    {
      type: 'puzzle',
      title: 'Logic Puzzle',
      description: 'Solve challenging logic problems',
      duration: '5-10 min',
      maxPoints: 150
    },
    {
      type: 'quiz',
      title: 'Knowledge Quiz',
      description: 'Test your general knowledge',
      duration: '3-5 min',
      maxPoints: 120
    },
    {
      type: 'wordscramble',
      title: 'Word Scramble',
      description: 'Unscramble words as fast as you can',
      duration: '2-4 min',
      maxPoints: 90
    }
  ];

  // Memory Game Component
  const MemoryGame = () => {
    const [cards, setCards] = useState<any[]>([]);
    const [flipped, setFlipped] = useState<number[]>([]);
    const [matched, setMatched] = useState<number[]>([]);
    const [score, setScore] = useState(0);
    const [level, setLevel] = useState(1);
    const [gameStarted, setGameStarted] = useState(false);
    const [timeLeft, setTimeLeft] = useState(0);
    const [gameStatus, setGameStatus] = useState<'playing' | 'won' | 'lost' | 'idle'>('idle');

    const getLevelConfig = (level: number) => {
      const configs = [
        { pairs: 4, time: 60, symbols: ['🎯', '🏆', '⭐', '🎪'] },
        { pairs: 6, time: 90, symbols: ['🎯', '🏆', '⭐', '🎪', '🎨', '🎭'] },
        { pairs: 8, time: 120, symbols: ['🎯', '🏆', '⭐', '🎪', '🎨', '🎭', '🎮', '🎲'] },
        { pairs: 10, time: 150, symbols: ['🎯', '🏆', '⭐', '🎪', '🎨', '🎭', '🎮', '🎲', '🎸', '🎺'] },
        { pairs: 12, time: 180, symbols: ['🎯', '🏆', '⭐', '🎪', '🎨', '🎭', '🎮', '🎲', '🎸', '🎺', '🎹', '🎤'] },
        { pairs: 14, time: 210, symbols: ['🎯', '🏆', '⭐', '🎪', '🎨', '🎭', '🎮', '🎲', '🎸', '🎺', '🎹', '🎤', '🎧', '🎬'] },
        { pairs: 16, time: 240, symbols: ['🎯', '🏆', '⭐', '🎪', '🎨', '🎭', '🎮', '🎲', '🎸', '🎺', '🎹', '🎤', '🎧', '🎬', '📱', '💻'] },
        { pairs: 18, time: 270, symbols: ['🎯', '🏆', '⭐', '🎪', '🎨', '🎭', '🎮', '🎲', '🎸', '🎺', '🎹', '🎤', '🎧', '🎬', '📱', '💻', '⌚', '📷'] },
        { pairs: 20, time: 300, symbols: ['🎯', '🏆', '⭐', '🎪', '🎨', '🎭', '🎮', '🎲', '🎸', '🎺', '🎹', '🎤', '🎧', '🎬', '📱', '💻', '⌚', '📷', '🔮', '💎'] },
        { pairs: 24, time: 360, symbols: ['🎯', '🏆', '⭐', '🎪', '🎨', '🎭', '🎮', '🎲', '🎸', '🎺', '🎹', '🎤', '🎧', '🎬', '📱', '💻', '⌚', '📷', '🔮', '💎', '🚀', '⚡', '🌟', '🔥'] }
      ];
      return configs[Math.min(level - 1, configs.length - 1)];
    };

    const initializeGame = () => {
      const config = getLevelConfig(level);
      const shuffled = [...config.symbols, ...config.symbols]
        .sort(() => Math.random() - 0.5)
        .map((symbol, index) => ({ id: index, symbol, flipped: false }));
      
      setCards(shuffled);
      setFlipped([]);
      setMatched([]);
      setTimeLeft(config.time);
      setGameStarted(true);
      setGameStatus('playing');
    };

    useEffect(() => {
      let timer: NodeJS.Timeout;
      if (gameStatus === 'playing' && timeLeft > 0) {
        timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      } else if (timeLeft === 0 && gameStatus === 'playing') {
        setGameStatus('lost');
      }
      return () => clearTimeout(timer);
    }, [timeLeft, gameStatus]);

    useEffect(() => {
      if (matched.length === cards.length && cards.length > 0 && gameStatus === 'playing') {
        setGameStatus('won');
        setScore(score + level * 100 + timeLeft * 10);
      }
    }, [matched.length, cards.length, gameStatus, level, score, timeLeft]);

    const handleCardClick = (index: number) => {
      if (flipped.length === 2 || flipped.includes(index) || matched.includes(index) || gameStatus !== 'playing') return;

      const newFlipped = [...flipped, index];
      setFlipped(newFlipped);

      if (newFlipped.length === 2) {
        const [first, second] = newFlipped;
        if (cards[first].symbol === cards[second].symbol) {
          setMatched([...matched, first, second]);
        }
        setTimeout(() => setFlipped([]), 1000);
      }
    };

    const nextLevel = () => {
      if (level < 10) {
        setLevel(level + 1);
        setGameStarted(false);
        setGameStatus('idle');
      }
    };

    const resetGame = () => {
      setLevel(1);
      setScore(0);
      setGameStarted(false);
      setGameStatus('idle');
    };

    const config = getLevelConfig(level);
    const gridCols = config.pairs <= 6 ? 'grid-cols-4' : config.pairs <= 12 ? 'grid-cols-6' : 'grid-cols-8';

    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-indigo-900 text-white p-8">
        {/* Cinema-style header */}
        <div className="text-center mb-8">
          <div className="inline-block bg-black/50 backdrop-blur-sm rounded-2xl p-8 border border-purple-500/30">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent mb-2">
              🧠 MEMORY MASTER
            </h1>
            <div className="text-purple-300 text-lg font-medium">LEVEL {level} OF 10</div>
            <div className="text-purple-200/80 mt-2">Match {config.pairs} pairs before time runs out!</div>
          </div>
        </div>

        {/* HUD Display */}
        <div className="flex items-center justify-center space-x-8 mb-8">
          <div className="bg-black/60 backdrop-blur-sm rounded-xl px-6 py-3 border border-green-500/30">
            <div className="text-green-400 text-sm font-medium">SCORE</div>
            <div className="text-2xl font-bold text-white">{score.toLocaleString()}</div>
          </div>
          
          <div className="bg-black/60 backdrop-blur-sm rounded-xl px-6 py-3 border border-blue-500/30">
            <div className="text-blue-400 text-sm font-medium">LEVEL</div>
            <div className="text-2xl font-bold text-white">{level}/10</div>
          </div>
          
          {gameStatus === 'playing' && (
            <div className={`bg-black/60 backdrop-blur-sm rounded-xl px-6 py-3 border ${timeLeft <= 10 ? 'border-red-500/50' : 'border-yellow-500/30'}`}>
              <div className={`text-sm font-medium ${timeLeft <= 10 ? 'text-red-400' : 'text-yellow-400'}`}>TIME</div>
              <div className={`text-2xl font-bold ${timeLeft <= 10 ? 'text-red-300' : 'text-white'}`}>
                {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
              </div>
            </div>
          )}
        </div>

        {/* Game Status Modals */}
        {gameStatus === 'won' && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex justify-center z-50 py-8 px-4 overflow-y-auto">
            <div className="bg-gradient-to-br from-green-600 to-emerald-700 p-8 rounded-2xl border border-green-400/50 text-center max-w-md h-fit">
              <div className="text-6xl mb-4">🏆</div>
              <h2 className="text-3xl font-bold text-white mb-4">LEVEL {level} COMPLETE!</h2>
              <div className="text-green-100 mb-6">
                <div className="text-xl">Bonus Points: +{level * 100 + timeLeft * 10}</div>
                <div className="text-sm mt-2">Time bonus: {timeLeft * 10} pts</div>
              </div>
              {level < 10 ? (
                <button 
                  onClick={nextLevel} 
                  className="bg-green-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-green-700 transition-all transform hover:scale-105"
                >
                  NEXT LEVEL
                </button>
              ) : (
                <div>
                  <div className="text-2xl font-bold text-yellow-300 mb-4">🎉 ALL LEVELS COMPLETE! 🎉</div>
                  <button 
                    onClick={resetGame} 
                    className="bg-green-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-green-700 transition-all transform hover:scale-105"
                  >
                    PLAY AGAIN
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {gameStatus === 'lost' && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex justify-center z-50 py-8 px-4 overflow-y-auto">
            <div className="bg-gradient-to-br from-red-600 to-orange-700 p-8 rounded-2xl border border-red-400/50 text-center max-w-md h-fit">
              <div className="text-6xl mb-4">💥</div>
              <h2 className="text-3xl font-bold text-white mb-4">TIME'S UP!</h2>
              <div className="text-red-100 mb-6">
                <div className="text-lg">Don't give up! Try level {level} again.</div>
              </div>
              <button 
                onClick={() => { setGameStarted(false); setGameStatus('idle'); }} 
                className="bg-red-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-red-700 transition-all transform hover:scale-105"
              >
                TRY AGAIN
              </button>
            </div>
          </div>
        )}

        {/* Start Game */}
        {!gameStarted && gameStatus === 'idle' && (
          <div className="text-center">
            <button 
              onClick={initializeGame} 
              className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 px-12 py-4 rounded-2xl font-bold text-xl transition-all transform hover:scale-105 shadow-2xl"
            >
              START LEVEL {level}
            </button>
          </div>
        )}

        {/* Game Board */}
        {gameStarted && (
          <div className={`grid ${gridCols} gap-4 max-w-4xl mx-auto`}>
            {cards.map((card, index) => (
              <button
                key={card.id}
                onClick={() => handleCardClick(index)}
                className={`
                  aspect-square rounded-xl text-3xl font-bold transition-all duration-300 border-2
                  ${flipped.includes(index) || matched.includes(index)
                    ? 'bg-white/90 backdrop-blur-sm border-purple-400 text-purple-600 shadow-xl'
                    : 'bg-gradient-to-br from-purple-600 to-indigo-700 border-purple-500/50 text-white hover:from-purple-500 hover:to-indigo-600 shadow-lg'
                  }
                  ${matched.includes(index) ? 'opacity-60 scale-95' : ''}
                  ${gameStatus !== 'playing' ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:scale-105'}
                `}
              >
                {flipped.includes(index) || matched.includes(index) ? card.symbol : '❓'}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Typing Game Component  
  const TypingGame = () => {
    const [level, setLevel] = useState(1);
    const [userInput, setUserInput] = useState("");
    const [startTime, setStartTime] = useState<number | null>(null);
    const [wpm, setWpm] = useState(0);
    const [accuracy, setAccuracy] = useState(100);
    const [gameStatus, setGameStatus] = useState<'playing' | 'completed' | 'failed' | 'idle'>('idle');
    const [score, setScore] = useState(0);
    const [timeLeft, setTimeLeft] = useState(0);
    const [currentText, setCurrentText] = useState("");
    const [errors, setErrors] = useState(0);

    const getLevelConfig = (level: number) => {
      const texts = [
        "The quarterly report shows significant growth in our market share. We expect this trend to continue in the coming months.",
        "Effective communication is the cornerstone of successful business operations and team collaboration.",
        "Innovation drives progress, while consistency builds trust among customers and stakeholders.",
        "Strategic planning requires careful analysis of market trends and competitive positioning.",
        "Leadership means inspiring others to achieve their full potential while maintaining team cohesion.",
        "Digital transformation has revolutionized how businesses operate and interact with customers.",
        "Sustainable business practices create long-term value for all stakeholders involved.",
        "Data-driven decisions lead to better outcomes and measurable improvements in performance.",
        "Customer satisfaction remains the ultimate measure of business success and growth.",
        "Continuous learning and adaptation are essential for staying competitive in today's market."
      ];
      
      const timeLimit = Math.max(90 - (level - 1) * 5, 45); // 90s to 45s
      const minWPM = 25 + (level - 1) * 5; // 25 WPM to 70 WPM
      const minAccuracy = Math.max(95 - (level - 1) * 2, 85); // 95% to 85%
      
      return {
        text: texts[level - 1],
        timeLimit,
        minWPM,
        minAccuracy
      };
    };

    const config = getLevelConfig(level);

    useEffect(() => {
      if (userInput.length === 1 && startTime === null) {
        setStartTime(Date.now());
        setTimeLeft(config.timeLimit);
      }

      if (userInput.length > 0 && startTime) {
        const timeElapsed = (Date.now() - startTime) / 1000 / 60;
        const wordsTyped = userInput.trim().split(' ').length;
        setWpm(Math.round(wordsTyped / timeElapsed));

        const correctChars = userInput.split('').filter((char, index) => char === config.text[index]).length;
        setAccuracy(Math.round((correctChars / userInput.length) * 100));

        // Check if completed
        if (userInput === config.text) {
          const finalWPM = Math.round(wordsTyped / timeElapsed);
          if (finalWPM >= config.minWPM && accuracy >= config.minAccuracy) {
            setGameStatus('completed');
            setScore(score + level * 50 + timeLeft * 2);
          } else {
            setGameStatus('failed');
          }
        }
      }
    }, [userInput, startTime, config, accuracy, level, score, timeLeft]);

    useEffect(() => {
      let timer: NodeJS.Timeout;
      if (gameStatus === 'playing' && timeLeft > 0 && startTime) {
        timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      } else if (timeLeft === 0 && gameStatus === 'playing') {
        setGameStatus('failed');
      }
      return () => clearTimeout(timer);
    }, [timeLeft, gameStatus, startTime]);

    const getCharColor = (index: number) => {
      if (index >= userInput.length) return 'text-[hsl(var(--text-muted))]';
      return userInput[index] === config.text[index] ? 'text-green-600' : 'text-red-600';
    };

    const startGame = () => {
      setUserInput("");
      setStartTime(null);
      setWpm(0);
      setAccuracy(100);
      setGameStatus('playing');
      setTimeLeft(config.timeLimit);
    };

    const nextLevel = () => {
      if (level < 10) {
        setLevel(level + 1);
        setGameStatus('idle');
      }
    };

    const resetGame = () => {
      setLevel(1);
      setScore(0);
      setUserInput("");
      setStartTime(null);
      setGameStatus('idle');
    };

    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-900 via-cyan-800 to-teal-900 text-white p-8">
        {/* Cinema-style header */}
        <div className="text-center mb-8">
          <div className="inline-block bg-black/50 backdrop-blur-sm rounded-2xl p-8 border border-cyan-500/30">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent mb-2">
              ⚡ SPEED TYPING
            </h1>
            <div className="text-cyan-300 text-lg font-medium">LEVEL {level} OF 10</div>
            <div className="text-cyan-200/80 mt-2">Type at {config.minWPM}+ WPM with {config.minAccuracy}%+ accuracy</div>
          </div>
        </div>

        {/* Professional HUD Display */}
        <div className="flex items-center justify-center space-x-4 mb-8 flex-wrap gap-4">
          <div className="bg-black/60 backdrop-blur-sm rounded-xl px-6 py-3 border border-cyan-500/30">
            <div className="text-cyan-400 text-xs font-medium">TIME</div>
            <div className={`text-2xl font-bold ${timeLeft <= 10 ? 'text-red-300' : 'text-white'}`}>
              {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
            </div>
          </div>
          
          <div className="bg-black/60 backdrop-blur-sm rounded-xl px-6 py-3 border border-blue-500/30">
            <div className="text-blue-400 text-xs font-medium">WPM</div>
            <div className="text-2xl font-bold text-white">{wpm}</div>
          </div>
          
          <div className="bg-black/60 backdrop-blur-sm rounded-xl px-6 py-3 border border-green-500/30">
            <div className="text-green-400 text-xs font-medium">ACCURACY</div>
            <div className="text-2xl font-bold text-white">{accuracy}%</div>
          </div>

          <div className="bg-black/60 backdrop-blur-sm rounded-xl px-6 py-3 border border-purple-500/30">
            <div className="text-purple-400 text-xs font-medium">SCORE</div>
            <div className="text-2xl font-bold text-white">{score.toLocaleString()}</div>
          </div>
        </div>

        {/* Victory Modal */}
        {gameStatus === 'completed' && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex justify-center z-50 py-8 px-4 overflow-y-auto">
            <div className="bg-gradient-to-br from-cyan-600 to-blue-700 p-8 rounded-2xl border border-cyan-400/50 text-center max-w-md h-fit">
              <div className="text-6xl mb-4">🚀</div>
              <h2 className="text-3xl font-bold text-white mb-4">LEVEL {level} COMPLETE!</h2>
              <div className="text-cyan-100 mb-6">
                <div className="text-xl">Final Stats:</div>
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <div>
                    <div className="text-cyan-300 text-sm">WPM</div>
                    <div className="text-2xl font-bold">{wpm}</div>
                  </div>
                  <div>
                    <div className="text-cyan-300 text-sm">Accuracy</div>
                    <div className="text-2xl font-bold">{accuracy}%</div>
                  </div>
                </div>
                <div className="mt-4 text-yellow-300">Bonus: +{level * 50 + timeLeft * 2} pts</div>
              </div>
              {level < 10 ? (
                <button 
                  onClick={nextLevel} 
                  className="bg-cyan-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-cyan-700 transition-all transform hover:scale-105"
                >
                  NEXT LEVEL
                </button>
              ) : (
                <div>
                  <div className="text-2xl font-bold text-yellow-300 mb-4">🏆 TYPING MASTER! 🏆</div>
                  <button 
                    onClick={resetGame} 
                    className="bg-cyan-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-cyan-700 transition-all transform hover:scale-105"
                  >
                    PLAY AGAIN
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Failure Modal */}
        {gameStatus === 'failed' && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex justify-center z-50 py-8 px-4 overflow-y-auto">
            <div className="bg-gradient-to-br from-red-600 to-orange-700 p-8 rounded-2xl border border-red-400/50 text-center max-w-md h-fit">
              <div className="text-6xl mb-4">⏰</div>
              <h2 className="text-3xl font-bold text-white mb-4">LEVEL {level} FAILED!</h2>
              <div className="text-red-100 mb-6">
                <div className="text-lg mb-4">Target: {config.minWPM}+ WPM, {config.minAccuracy}%+ accuracy</div>
                <div className="text-lg">Your: {wpm} WPM, {accuracy}% accuracy</div>
              </div>
              <button 
                onClick={startGame} 
                className="bg-red-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-red-700 transition-all transform hover:scale-105"
              >
                TRY AGAIN
              </button>
            </div>
          </div>
        )}

        {/* Start Game */}
        {gameStatus === 'idle' && (
          <div className="text-center">
            <button 
              onClick={startGame} 
              className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 px-12 py-4 rounded-2xl font-bold text-xl transition-all transform hover:scale-105 shadow-2xl"
            >
              START LEVEL {level}
            </button>
          </div>
        )}

        {/* Game Area */}
        {gameStatus === 'playing' && (
          <div className="max-w-4xl mx-auto space-y-6">
            {/* Text Display */}
            <div className="bg-black/60 backdrop-blur-sm rounded-2xl p-6 border border-cyan-500/30">
              <div className="text-cyan-300 text-sm font-medium mb-4">TARGET TEXT:</div>
              <div className="font-mono text-xl leading-relaxed">
                {config.text.split('').map((char, index) => (
                  <span 
                    key={index} 
                    className={`
                      ${index >= userInput.length 
                        ? 'text-[hsl(var(--text-muted))]' 
                        : userInput[index] === char 
                          ? 'text-green-400 bg-green-400/20' 
                          : 'text-red-400 bg-red-400/20'
                      }
                    `}
                  >
                    {char}
                  </span>
                ))}
              </div>
            </div>

            {/* Input Area */}
            <div className="bg-black/60 backdrop-blur-sm rounded-2xl p-6 border border-blue-500/30">
              <div className="text-blue-300 text-sm font-medium mb-4">YOUR TYPING:</div>
              <textarea
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                className="w-full h-32 bg-gray-900/80 text-white font-mono text-xl p-4 rounded-xl border border-gray-600 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/50 transition-all"
                placeholder="Start typing here..."
                autoFocus
              />
              
              {/* Progress Bar */}
              <div className="mt-4">
                <div className="flex justify-between text-sm text-[hsl(var(--text-muted))] mb-2">
                  <span>Progress</span>
                  <span>{Math.round((userInput.length / config.text.length) * 100)}%</span>
                </div>
                <div className="w-full bg-gray-700 h-3 rounded-full overflow-hidden">
                  <div 
                    className="bg-gradient-to-r from-cyan-500 to-blue-500 h-full transition-all duration-300 rounded-full"
                    style={{ width: `${(userInput.length / config.text.length) * 100}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // Wrapper components for the new games
  const PuzzleGameComponent = () => {
    const handleComplete = (score: number, timeSpent: number) => {
      // Handle game completion (could add API call to save score)
      console.log('Puzzle game completed:', { score, timeSpent });
    };

    return <PuzzleGame level={1} onComplete={handleComplete} />;
  };

  const QuizGameComponent = () => {
    const handleComplete = (score: number, timeSpent: number) => {
      // Handle game completion (could add API call to save score)
      console.log('Quiz game completed:', { score, timeSpent });
    };

    return <QuizGame level={1} onComplete={handleComplete} />;
  };

  const WordScrambleComponent = () => {
    const handleComplete = (score: number, timeSpent: number) => {
      // Handle game completion (could add API call to save score)
      console.log('Word scramble completed:', { score, timeSpent });
    };

    return <WordScramble level={1} onComplete={handleComplete} />;
  };

  const TypingGameComponent = () => {
    const handleComplete = (score: number, timeSpent: number) => {
      // Handle game completion (could add API call to save score)
      console.log('Typing game completed:', { score, timeSpent });
    };

    return <TypingTest level={1} onComplete={handleComplete} />;
  };

  return (
    <div style={{ backgroundColor: '#000000', minHeight: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' }}>
      
      {/* Header */}
      <header style={{ padding: '24px 32px 16px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <h1 style={{ fontSize: '20px', fontWeight: 700, letterSpacing: '-0.01em', color: '#ffffff', margin: 0, lineHeight: 1 }}>Neural Arena</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '2px 6px', borderRadius: '6px', backgroundColor: 'rgba(249,115,22,0.1)', border: '1px solid rgba(249,115,22,0.2)' }}>
            <Zap style={{ width: '10px', height: '10px', color: '#f97316' }} />
            <span style={{ fontSize: '7px', fontWeight: 700, color: '#f97316', textTransform: 'uppercase', letterSpacing: '0.15em' }}>{totalPoints.toLocaleString()} UNITS</span>
          </div>
          <p style={{ fontSize: '10px', color: '#52525b', fontWeight: 500, letterSpacing: '-0.01em', marginLeft: '8px' }}>Cognitive conditioning and skill verification.</p>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', borderRight: '1px solid rgba(255,255,255,0.05)', paddingRight: '24px' }}>
            <div style={{ textAlign: 'right' }}>
              <p style={{ fontSize: '7px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.15em', margin: 0 }}>Global Yield</p>
              <p style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff', letterSpacing: '-0.01em', margin: 0 }}>{totalPoints.toLocaleString()} <span style={{ fontSize: '8px', color: '#71717a' }}>UNITS</span></p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <p style={{ fontSize: '7px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.15em', margin: 0 }}>Standpoint</p>
              <p style={{ fontSize: '13px', fontWeight: 700, color: '#818cf8', letterSpacing: '-0.01em', margin: 0 }}>ACTIVE</p>
            </div>
          </div>
          <button style={{ padding: '8px 16px', backgroundColor: '#ffffff', color: '#000000', borderRadius: '8px', fontSize: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.15em', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(255,255,255,0.1)' }}>
            <Trophy style={{ width: '12px', height: '12px' }} /> View Awards
          </button>
        </div>
      </header>

      {/* Control Row / Navigation Tabs */}
      <div style={{ padding: '6px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.02)', backgroundColor: 'rgba(255,255,255,0.005)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '32px' }}>
          {[
            { id: 'games', label: 'Protocols', icon: Gamepad2 },
            { id: 'challenges', label: 'Objectives', icon: Target },
            { id: 'rewards', label: 'Assets', icon: Gift },
            { id: 'leaderboard', label: 'Rankings', icon: Trophy }
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              style={{
                fontSize: '8px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.3em',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '8px 0',
                transition: 'all 0.2s',
                color: activeTab === id ? '#818cf8' : '#52525b'
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Sparkles style={{ width: '12px', height: '12px', color: '#3f3f46' }} />
          <span style={{ fontSize: '7px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.15em' }}>Verified Performance Only</span>
        </div>
      </div>
      
      {/* Main Content Area */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '32px' }}>

        {/* Tab Content */}
        <div className="space-y-6">
          {/* Challenges Tab */}
          {activeTab === 'challenges' && (
            <div className="space-y-6">
              {filteredChallenges.length === 0 ? (
                <div className="text-center py-12">
                  <Target className="h-16 w-16 text-[hsl(var(--text-muted))] mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-2">
                    {!challenges || challenges.length === 0 ? 'Loading Challenges...' : 'No Challenges Match Filter'}
                  </h3>
                  <p className="text-[hsl(var(--text-secondary))]">
                    {!challenges || challenges.length === 0 
                      ? 'Please wait while we load your challenges.'
                      : 'Try adjusting your filters to see more challenges.'
                    }
                  </p>
                </div>
              ) : (
                <>
                  {/* Filters */}
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-2">
                      <Filter className="h-5 w-5 text-[hsl(var(--text-secondary))]" />
                      <span className="text-sm font-medium text-[hsl(var(--text-secondary))]">Filters:</span>
                    </div>
                    <select
                      value={filterCategory}
                      onChange={(e) => setFilterCategory(e.target.value)}
                      className="px-3 py-2 border border-[hsl(var(--border))] bg-[hsl(var(--surface))] text-[hsl(var(--text-primary))] text-sm"
                    >
                      {categories.map(category => (
                        <option key={category} value={category}>
                          {category === 'all' ? 'All Categories' : category.charAt(0).toUpperCase() + category.slice(1)}
                        </option>
                      ))}
                    </select>
                    <select
                      value={filterLevel}
                      onChange={(e) => setFilterLevel(e.target.value)}
                      className="px-3 py-2 border border-[hsl(var(--border))] bg-[hsl(var(--surface))] text-[hsl(var(--text-primary))] text-sm"
                    >
                      {levels.map(level => (
                        <option key={level} value={level}>
                          {level === 'all' ? 'All Levels' : level.charAt(0).toUpperCase() + level.slice(1)}
                        </option>
                      ))}
                    </select>
                    <div className="text-sm text-[hsl(var(--text-secondary))]">
                      Showing {filteredChallenges.length} of {challenges?.length || 0} challenges
                    </div>
                  </div>

                  {/* Challenges Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                    {filteredChallenges.map((challenge: any) => {
                      const userChallenge = userChallenges?.find((uc: any) => uc.challengeId === challenge.id);
                      return (
                        <ChallengeCard
                          key={challenge.id}
                          challenge={challenge}
                          userChallenge={userChallenge}
                          onStartChallenge={handleStartChallenge}
                        />
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Rewards Tab */}
          {activeTab === 'rewards' && (
            <div className="space-y-6">
              {/* Admin View - Organization-wide reward management */}
              {user?.role === 'Admin' ? (
                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold text-[hsl(var(--text-primary))]">Organization Reward Management</h3>
                    <button
                      onClick={() => setShowAddRewardModal(true)}
                      className="px-4 py-2 bg-green-500 text-white hover:bg-green-600 transition-colors text-sm rounded-lg"
                    >
                      Create Organization Reward
                    </button>
                  </div>

                  {/* Admin sub-navigation */}
                  <div className="flex space-x-1 bg-[hsl(var(--surface))] p-1 rounded-lg">
                    <button
                      onClick={() => setRewardsViewMode('available')}
                      className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${
                        rewardsViewMode === 'available'
                          ? 'bg-[hsl(var(--surface-raised))] text-[hsl(var(--text-primary))] shadow-sm'
                          : 'text-[hsl(var(--text-secondary))] hover:text-[hsl(var(--text-primary))]'
                      }`}
                    >
                      My Rewards ({rewards?.filter((r: any) => r.createdBy === user?.id).length || 0})
                    </button>
                    <button
                      onClick={() => setRewardsViewMode('pending')}
                      className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${
                        rewardsViewMode === 'pending'
                          ? 'bg-[hsl(var(--surface-raised))] text-[hsl(var(--text-primary))] shadow-sm'
                          : 'text-[hsl(var(--text-secondary))] hover:text-[hsl(var(--text-primary))]'
                      }`}
                    >
                      Redemption Stats
                    </button>
                  </div>
                </div>
              ) : (
                /* Non-Admin View - Standard reward dashboard */
                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold text-[hsl(var(--text-primary))]">Reward System</h3>
                    {(user?.role === 'Branch Manager' || user?.role === 'Coordinator') && (
                      <button
                        onClick={() => setShowAddRewardModal(true)}
                        className="px-4 py-2 bg-green-500 text-white hover:bg-green-600 transition-colors text-sm rounded-lg"
                      >
                        Create Reward
                      </button>
                    )}
                  </div>

                  {/* Sub-navigation for General/My Team */}
                  <div className="flex space-x-1 bg-[hsl(var(--surface))] p-1 rounded-lg">
                    <button
                      onClick={() => setRewardsSubTab('general')}
                      className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                        rewardsSubTab === 'general'
                          ? 'bg-[hsl(var(--surface-raised))] text-[hsl(var(--text-primary))] shadow-sm'
                          : 'text-[hsl(var(--text-secondary))] hover:text-[hsl(var(--text-primary))]'
                      }`}
                    >
                      Company Rewards
                    </button>
                    <button
                      onClick={() => setRewardsSubTab('myteam')}
                      className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                        rewardsSubTab === 'myteam'
                          ? 'bg-[hsl(var(--surface-raised))] text-[hsl(var(--text-primary))] shadow-sm'
                          : 'text-[hsl(var(--text-secondary))] hover:text-[hsl(var(--text-primary))]'
                      }`}
                    >
                      My Created Rewards
                    </button>
                  </div>

                  {/* View Mode Navigation */}
                  <div className="flex space-x-1 bg-[hsl(var(--surface))] p-1 rounded-lg">
                    <button
                      onClick={() => setRewardsViewMode('available')}
                      className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${
                        rewardsViewMode === 'available'
                          ? 'bg-[hsl(var(--surface-raised))] text-[hsl(var(--text-primary))] shadow-sm'
                          : 'text-[hsl(var(--text-secondary))] hover:text-[hsl(var(--text-primary))]'
                      }`}
                    >
                      Available ({rewards?.length || 0})
                    </button>
                    {pendingClaims?.length > 0 && (user?.role === 'Branch Manager' || user?.role === 'Coordinator') && (
                      <button
                        onClick={() => setRewardsViewMode('pending')}
                        className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${
                          rewardsViewMode === 'pending'
                            ? 'bg-[hsl(var(--surface-raised))] text-[hsl(var(--text-primary))] shadow-sm'
                            : 'text-[hsl(var(--text-secondary))] hover:text-[hsl(var(--text-primary))]'
                        }`}
                      >
                        Pending Approval ({pendingClaims?.length || 0})
                      </button>
                    )}
                    <button
                      onClick={() => setRewardsViewMode('history')}
                      className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${
                        rewardsViewMode === 'history'
                          ? 'bg-[hsl(var(--surface-raised))] text-[hsl(var(--text-primary))] shadow-sm'
                          : 'text-[hsl(var(--text-secondary))] hover:text-[hsl(var(--text-primary))]'
                      }`}
                    >
                      My Claims ({rewardClaims?.length || 0})
                    </button>
                  </div>
                </div>
              )}

              {/* Admin Available Rewards View */}
              {user?.role === 'Admin' && rewardsViewMode === 'available' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                  {!rewards || rewards.filter((r: any) => r.createdBy === user?.id).length === 0 ? (
                    <div className="col-span-full text-center py-12">
                      <Gift className="h-16 w-16 text-[hsl(var(--text-muted))] mx-auto mb-4" />
                      <h3 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-2">No Organization Rewards Created</h3>
                      <p className="text-[hsl(var(--text-secondary))]">
                        Create organization-wide rewards to motivate your entire team.
                      </p>
                    </div>
                  ) : (
                    rewards
                      .filter((reward: any) => reward.createdBy === user?.id)
                      .map((reward: any) => (
                        <div key={reward.id} className="bg-gray-900 border border-blue-700 shadow-sm p-6 rounded-lg hover:shadow-md transition-shadow">
                          <div className="flex items-center justify-between mb-4">
                            <div className="p-2 bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-lg">
                              <Gift className="h-5 w-5" />
                            </div>
                            <div className="flex items-center space-x-2">
                              <span className="px-2 py-1 text-xs bg-blue-900/30 text-blue-300 rounded-full">
                                Organization-wide
                              </span>
                              <span className="px-2 py-1 text-xs bg-gray-800 text-gray-300 rounded-full">
                                {reward.type}
                              </span>
                            </div>
                          </div>
                          <h3 className="font-semibold text-[hsl(var(--text-primary))] mb-2">{reward.title}</h3>
                          <p className="text-sm text-[hsl(var(--text-secondary))] mb-4">{reward.description}</p>
                          <div className="space-y-3">
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-[hsl(var(--text-secondary))]">Value:</span>
                              <span className="font-medium text-[hsl(var(--text-primary))]">{reward.value}</span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-[hsl(var(--text-secondary))]">Points Required:</span>
                              <span className="font-medium text-[hsl(var(--text-primary))]">{reward.pointsRequired}</span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-[hsl(var(--text-secondary))]">Status:</span>
                              <span className={`font-medium ${reward.isActive ? 'text-green-600' : 'text-red-600'}`}>
                                {reward.isActive ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                            <div className="pt-2 border-t border-[hsl(var(--border))] flex items-center justify-between">
                              <span className="text-xs text-[hsl(var(--text-secondary))]">
                                Available to all employees organization-wide
                              </span>
                              <button
                                onClick={() => handleDeleteReward(reward.id, reward.title)}
                                className="text-xs px-2 py-1 bg-red-500 text-white hover:bg-red-600 rounded-md transition-colors"
                                title="Delete this reward"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                  )}
                </div>
              )}

              {/* Non-Admin Available Rewards View */}
              {user?.role !== 'Admin' && rewardsViewMode === 'available' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                  {!rewards || rewards.length === 0 ? (
                    <div className="col-span-full text-center py-12">
                      <Gift className="h-16 w-16 text-[hsl(var(--text-muted))] mx-auto mb-4" />
                      <h3 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-2">No Rewards Available</h3>
                      <p className="text-[hsl(var(--text-secondary))]">
                        {rewardsSubTab === 'general' ? 'No company rewards available.' : 'No rewards created by you.'}
                      </p>
                    </div>
                  ) : (
                    rewards
                      .filter((reward: any) => {
                        if (rewardsSubTab === 'general') {
                          // Show company-wide rewards: organization scope OR rewards from higher roles (Admin/managers)
                          return reward.scope === 'organization' || 
                                 (reward.createdByRole === 'Admin') ||
                                 (reward.createdByRole === 'Branch Manager' && user?.role !== 'Branch Manager') ||
                                 (reward.createdByRole === 'Coordinator' && !['Branch Manager', 'Coordinator'].includes(user?.role));
                        } else {
                          // Show rewards created by current user
                          return reward.createdBy === user?.id;
                        }
                      })
                      .map((reward: any) => (
                        <div key={reward.id} className="bg-gray-900 border border-[hsl(var(--border))] shadow-sm p-6 rounded-lg hover:shadow-md transition-shadow">
                          <div className="flex items-center justify-between mb-4">
                            <div className="p-2 bg-green-900/20 text-green-600 dark:text-green-400 rounded-lg">
                              <Gift className="h-5 w-5" />
                            </div>
                            <div className="flex items-center space-x-2">
                              <span className={`px-2 py-1 text-xs rounded-full ${
                                reward.scope === 'organization' ? 'bg-blue-900/30 text-blue-300' : 
                                reward.createdBy === user?.id ? 'bg-purple-900/30 text-purple-300' : 'bg-green-900/30 text-green-300'
                              }`}>
                                {reward.scope === 'organization' ? 'Company' : reward.createdBy === user?.id ? 'My Reward' : 'Team'}
                              </span>
                              <span className="px-2 py-1 text-xs bg-gray-800 text-gray-300 rounded-full">
                                {reward.type}
                              </span>
                            </div>
                          </div>
                          <h3 className="font-semibold text-[hsl(var(--text-primary))] mb-2">{reward.title}</h3>
                          <p className="text-sm text-[hsl(var(--text-secondary))] mb-4">{reward.description}</p>
                          <div className="space-y-3">
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-[hsl(var(--text-secondary))]">Value:</span>
                              <span className="font-medium text-[hsl(var(--text-primary))]">{reward.value}</span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-[hsl(var(--text-secondary))]">Points Required:</span>
                              <span className="font-medium text-[hsl(var(--text-primary))]">{reward.pointsRequired}</span>
                            </div>
                            {rewardsSubTab === 'general' && (
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-[hsl(var(--text-secondary))]">Your Points:</span>
                                <span className="font-medium text-blue-600 dark:text-blue-400">{totalPoints}</span>
                              </div>
                            )}
                            {rewardsSubTab === 'general' ? (
                              <button 
                                onClick={() => handleClaimReward(reward.id, reward.pointsRequired)}
                                disabled={totalPoints < reward.pointsRequired}
                                className={`w-full text-sm px-4 py-2 rounded-lg font-medium transition-colors ${
                                  totalPoints >= reward.pointsRequired
                                    ? 'bg-green-500 text-white hover:bg-green-600' 
                                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                }`}
                              >
                                {totalPoints >= reward.pointsRequired ? 'Submit Claim' : 'Insufficient Points'}
                              </button>
                            ) : (
                              <div className="pt-2 border-t border-[hsl(var(--border))] flex items-center justify-between">
                                <span className={`text-xs ${reward.isActive ? 'text-green-600' : 'text-red-600'}`}>
                                  {reward.isActive ? 'Active - Available to team' : 'Inactive'}
                                </span>
                                <button
                                  onClick={() => handleDeleteReward(reward.id, reward.title)}
                                  className="text-xs px-2 py-1 bg-red-500 text-white hover:bg-red-600 rounded-md transition-colors"
                                  title="Delete this reward"
                                >
                                  Delete
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))
                  )}
                </div>
              )}

              {/* Admin Redemption Stats */}
              {user?.role === 'Admin' && rewardsViewMode === 'pending' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-gray-900 border border-[hsl(var(--border))] shadow-sm p-6 rounded-lg">
                      <div className="flex items-center">
                        <div className="p-2 bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-lg mr-3">
                          <Gift className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm text-[hsl(var(--text-secondary))]">Total Claims</p>
                          <p className="text-2xl font-bold text-[hsl(var(--text-primary))]">{rewardClaims?.length || 0}</p>
                        </div>
                      </div>
                    </div>
                    <div className="bg-gray-900 border border-[hsl(var(--border))] shadow-sm p-6 rounded-lg">
                      <div className="flex items-center">
                        <div className="p-2 bg-green-900/20 text-green-600 dark:text-green-400 rounded-lg mr-3">
                          <CheckCircle className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm text-[hsl(var(--text-secondary))]">Pending</p>
                          <p className="text-2xl font-bold text-[hsl(var(--text-primary))]">{pendingClaims?.length || 0}</p>
                        </div>
                      </div>
                    </div>
                    <div className="bg-gray-900 border border-[hsl(var(--border))] shadow-sm p-6 rounded-lg">
                      <div className="flex items-center">
                        <div className="p-2 bg-purple-900/20 text-purple-400 rounded-lg mr-3">
                          <Trophy className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm text-[hsl(var(--text-secondary))]">Points Claimed</p>
                          <p className="text-2xl font-bold text-[hsl(var(--text-primary))]">
                            {rewardClaims?.reduce((total: number, claim: any) => total + (claim.pointsUsed || 0), 0) || 0}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-900 border border-[hsl(var(--border))] shadow-sm rounded-lg">
                    <div className="p-6 border-b border-[hsl(var(--border))]">
                      <h4 className="text-lg font-semibold text-[hsl(var(--text-primary))]">Recent Redemption Activity</h4>
                    </div>
                    <div className="divide-y divide-gray-200 dark:divide-gray-700">
                      {!rewardClaims || rewardClaims.length === 0 ? (
                        <div className="text-center py-12">
                          <Gift className="h-16 w-16 text-[hsl(var(--text-muted))] mx-auto mb-4" />
                          <h3 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-2">No Redemptions Yet</h3>
                          <p className="text-[hsl(var(--text-secondary))]">Reward redemptions will appear here once employees start claiming rewards.</p>
                        </div>
                      ) : (
                        rewardClaims.slice(0, 10).map((claim: any) => (
                          <div key={claim.id} className="p-4 hover:bg-gray-700/30">
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center space-x-2 mb-1">
                                  <span className={`px-2 py-1 text-xs rounded-full ${
                                    claim.status === 'approved' ? 'bg-green-900/30 text-green-300' :
                                    claim.status === 'rejected' ? 'bg-red-900/30 text-red-300' :
                                    'bg-orange-900/30 text-orange-300'
                                  }`}>
                                    {claim.status.charAt(0).toUpperCase() + claim.status.slice(1)}
                                  </span>
                                  <span className="text-sm text-gray-500">
                                    {new Date(claim.claimedAt).toLocaleDateString()}
                                  </span>
                                </div>
                                <p className="text-sm text-[hsl(var(--text-primary))]">
                                  {claim.pointsUsed} points claimed by {claim.claimedByRole}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-sm text-gray-500">
                                  {claim.reviewedAt ? `Reviewed: ${new Date(claim.reviewedAt).toLocaleDateString()}` : 'Pending review'}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Non-Admin Pending Approval Queue */}
              {user?.role !== 'Admin' && rewardsViewMode === 'pending' && (user?.role === 'Branch Manager' || user?.role === 'Coordinator') && (
                <div className="space-y-4">
                  {!pendingClaims || pendingClaims.length === 0 ? (
                    <div className="text-center py-12">
                      <CheckCircle className="h-16 w-16 text-[hsl(var(--text-muted))] mx-auto mb-4" />
                      <h3 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-2">No Pending Claims</h3>
                      <p className="text-[hsl(var(--text-secondary))]">All reward claims have been processed.</p>
                    </div>
                  ) : (
                    pendingClaims.map((claim: any) => (
                      <div key={claim.id} className="bg-gray-900 border border-orange-700 shadow-sm p-6 rounded-lg">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-2">
                              <span className="px-2 py-1 text-xs bg-orange-900/30 text-orange-300 rounded-full">Pending</span>
                              <span className="text-sm text-gray-500">Claimed by {claim.claimedByRole}</span>
                            </div>
                            <h4 className="font-medium text-[hsl(var(--text-primary))] mb-1">Reward Claim</h4>
                            <p className="text-sm text-[hsl(var(--text-secondary))] mb-2">
                              Points Used: {claim.pointsUsed} • Claimed: {new Date(claim.claimedAt).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex space-x-2">
                            <button
                              onClick={() => {
                                setSelectedClaim(claim);
                                setShowApprovalModal(true);
                              }}
                              className="px-3 py-1 text-xs bg-green-500 text-white hover:bg-green-600 rounded-md transition-colors"
                            >
                              Review
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* User's Claim History - Only for non-Admin users */}
              {user?.role !== 'Admin' && rewardsViewMode === 'history' && (
                <div className="space-y-4">
                  {!rewardClaims || rewardClaims.length === 0 ? (
                    <div className="text-center py-12">
                      <Gift className="h-16 w-16 text-[hsl(var(--text-muted))] mx-auto mb-4" />
                      <h3 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-2">No Claims Yet</h3>
                      <p className="text-[hsl(var(--text-secondary))]">You haven't claimed any rewards yet.</p>
                    </div>
                  ) : (
                    rewardClaims.map((claim: any) => (
                      <div key={claim.id} className="bg-gray-900 border border-[hsl(var(--border))] shadow-sm p-6 rounded-lg">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-2">
                              <span className={`px-2 py-1 text-xs rounded-full ${
                                claim.status === 'approved' ? 'bg-green-900/30 text-green-300' :
                                claim.status === 'rejected' ? 'bg-red-900/30 text-red-300' :
                                'bg-orange-900/30 text-orange-300'
                              }`}>
                                {claim.status.charAt(0).toUpperCase() + claim.status.slice(1)}
                              </span>
                              <span className="text-sm text-gray-500">
                                {new Date(claim.claimedAt).toLocaleDateString()}
                              </span>
                            </div>
                            <h4 className="font-medium text-[hsl(var(--text-primary))] mb-1">
                              Points Used: {claim.pointsUsed}
                            </h4>
                            {claim.approvalNotes && (
                              <p className="text-sm text-green-600 dark:text-green-400">
                                Note: {claim.approvalNotes}
                              </p>
                            )}
                            {claim.rejectionReason && (
                              <p className="text-sm text-red-600 dark:text-red-400">
                                Reason: {claim.rejectionReason}
                              </p>
                            )}
                          </div>
                          <div className="text-right">
                            <div className="text-sm text-gray-500">
                              {claim.reviewedAt ? `Reviewed: ${new Date(claim.reviewedAt).toLocaleDateString()}` : 'Awaiting review'}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* Leaderboard Tab */}
          {activeTab === 'leaderboard' && (
            <div className="space-y-6">
              <div className="bg-gray-900 border border-[hsl(var(--border))] shadow-sm">
                <div className="p-6 border-b border-[hsl(var(--border))]">
                  <h3 className="text-lg font-semibold text-[hsl(var(--text-primary))]">Top Performers</h3>
                  <p className="text-sm text-[hsl(var(--text-secondary))] mt-1">
                    See who's leading the pack in challenges and points
                  </p>
                </div>
                <div className="divide-y divide-gray-200 dark:divide-gray-700">
                  {!leaderboard || leaderboard.length === 0 ? (
                    <div className="text-center py-12">
                      <Trophy className="h-16 w-16 text-[hsl(var(--text-muted))] mx-auto mb-4" />
                      <h3 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-2">No Rankings Yet</h3>
                      <p className="text-[hsl(var(--text-secondary))]">
                        Complete challenges to appear on the leaderboard!
                      </p>
                    </div>
                  ) : (
                    leaderboard.map((entry: any, index: number) => (
                      <div key={entry.userId} className="flex items-center justify-between p-4 even:bg-gray-50/50 dark:even:bg-gray-700/20 hover:bg-gray-700/30 transition-colors duration-200">
                        <div className="flex items-center space-x-4">
                          <div className={`w-8 h-8 flex items-center justify-center text-sm font-bold ${
                            index === 0 ? 'bg-yellow-900/30 text-yellow-300' :
                            index === 1 ? 'bg-gray-800 text-gray-300' :
                            index === 2 ? 'bg-orange-900/30 text-orange-300' :
                            'bg-blue-900/30 text-blue-300'
                          }`}>
                            {index + 1}
                          </div>
                          <div>
                            <div className="font-medium text-[hsl(var(--text-primary))]">
                              {entry.name}
                            </div>
                            <div className="text-sm text-[hsl(var(--text-secondary))]">
                              {entry.totalPoints} points
                            </div>
                          </div>
                        </div>
                        {index < 3 && (
                          <div className="text-yellow-500">
                            <Crown className="h-5 w-5" />
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Games Tab */}
          {activeTab === 'games' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {currentGame === '' ? (
                <>
                  {/* Section Header */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 8px', marginBottom: '8px' }}>
                    <h3 style={{ fontSize: '8px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.4em', margin: 0 }}>Available Protocols</h3>
                    <span style={{ fontSize: '8px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.15em' }}>{games.length} Active</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px', maxWidth: '1200px' }}>
                    {games.map((game) => (
                      <GameCard
                        key={game.type}
                        game={game}
                        onPlay={(gameType: string) => setCurrentGame(gameType)}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '16px', padding: '24px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
                    <h2 style={{ fontSize: '14px', fontWeight: 700, color: '#ffffff', margin: 0 }}>Active Protocol</h2>
                    <button
                      onClick={() => setCurrentGame('')}
                      style={{ fontSize: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.15em', padding: '8px 16px', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', backgroundColor: 'transparent', color: '#71717a', cursor: 'pointer' }}
                    >
                      Exit Protocol
                    </button>
                  </div>
                  
                  {currentGame === 'memory' && <MemoryGame />}
                  {currentGame === 'typing' && <TypingGameComponent />}
                  {currentGame === 'puzzle' && <PuzzleGameComponent />}
                  {currentGame === 'quiz' && <QuizGameComponent />}
                  {currentGame === 'wordscramble' && <WordScrambleComponent />}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add Reward Modal - Redesigned with explicit dark mode */}
      {showAddRewardModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto bg-black/60 backdrop-blur-sm pt-8 pb-8">
          <div className="bg-[#111013] rounded-xl border border-[#2a2a2a] p-6 max-w-md w-full h-fit shadow-2xl">
            <h3 className="text-lg font-semibold text-white mb-4">Add New Reward</h3>
            
            <form onSubmit={handleCreateReward} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Title
                </label>
                <input
                  type="text"
                  value={rewardForm.title}
                  onChange={(e) => setRewardForm({ ...rewardForm, title: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white text-sm focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Description
                </label>
                <textarea
                  value={rewardForm.description}
                  onChange={(e) => setRewardForm({ ...rewardForm, description: e.target.value })}
                  required
                  rows={3}
                  className="w-full px-3 py-2 rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white text-sm focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Type
                </label>
                <select
                  value={rewardForm.type}
                  onChange={(e) => setRewardForm({ ...rewardForm, type: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white text-sm focus:ring-2 focus:ring-purple-500"
                >
                  <option value="monetary">Monetary</option>
                  <option value="time_off">Time Off</option>
                  <option value="recognition">Recognition</option>
                  <option value="gift">Gift</option>
                  <option value="custom">Custom</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Value
                </label>
                <input
                  type="text"
                  value={rewardForm.value}
                  onChange={(e) => setRewardForm({ ...rewardForm, value: e.target.value })}
                  placeholder="e.g., $100, 1 day off, Gift card"
                  required
                  className="w-full px-3 py-2 rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white placeholder-gray-500 dark:placeholder-gray-400 text-sm focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Points Required
                </label>
                <input
                  type="number"
                  value={rewardForm.pointsRequired}
                  onChange={(e) => setRewardForm({ ...rewardForm, pointsRequired: e.target.value })}
                  required
                  min="1"
                  className="w-full px-3 py-2 rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white text-sm focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Scope
                </label>
                <select
                  value={rewardForm.scope}
                  onChange={(e) => setRewardForm({ ...rewardForm, scope: e.target.value, branchId: '', departmentId: '' })}
                  className="w-full px-3 py-2 rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white text-sm focus:ring-2 focus:ring-purple-500"
                >
                  {user?.role === 'Admin' && <option value="organization">Organization-wide</option>}
                  {(user?.role === 'Admin' || user?.role === 'Branch Manager') && <option value="branch">Branch-specific</option>}
                  {(user?.role === 'Admin' || user?.role === 'Branch Manager' || user?.role === 'Coordinator') && <option value="department">Department-specific</option>}
                </select>
              </div>

              {/* Branch Selection - for branch-specific rewards */}
              {(rewardForm.scope === 'branch' || rewardForm.scope === 'department') && (
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Branch {user?.role === 'Branch Manager' ? '(Your Branch)' : ''}
                  </label>
                  <select
                    value={rewardForm.branchId}
                    onChange={(e) => setRewardForm({ ...rewardForm, branchId: e.target.value, departmentId: '' })}
                    required={rewardForm.scope !== 'organization'}
                    className="w-full px-3 py-2 rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white text-sm focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="">Select Branch</option>
                    {branches
                      .filter((branch: any) => 
                        user?.role === 'Branch Manager' ? branch.id === user.branchId : true
                      )
                      .map((branch: any) => (
                      <option key={branch.id} value={branch.id}>{branch.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Department Selection - for department-specific rewards */}
              {rewardForm.scope === 'department' && (
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Department {user?.role === 'Coordinator' ? '(Your Department)' : ''}
                  </label>
                  <select
                    value={rewardForm.departmentId}
                    onChange={(e) => setRewardForm({ ...rewardForm, departmentId: e.target.value })}
                    required={rewardForm.scope === 'department'}
                    className="w-full px-3 py-2 rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white text-sm focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="">Select Department</option>
                    {departments
                      .filter((dept: any) => {
                        if (user?.role === 'Coordinator') {
                          return dept.id === user.departmentId;
                        }
                        if (user?.role === 'Branch Manager') {
                          return dept.branchId === user.branchId;
                        }
                        if (rewardForm.branchId) {
                          return dept.branchId === rewardForm.branchId;
                        }
                        return true;
                      })
                      .map((dept: any) => (
                      <option key={dept.id} value={dept.id}>{dept.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={rewardForm.isActive}
                  onChange={(e) => setRewardForm({ ...rewardForm, isActive: e.target.checked })}
                  className="h-4 w-4 rounded"
                />
                <label htmlFor="isActive" className="text-sm text-gray-400">
                  Active
                </label>
              </div>

              <div className="flex gap-3 pt-4 border-t border-[#2a2a2a]">
                <button
                  type="button"
                  onClick={() => setShowAddRewardModal(false)}
                  className="flex-1 px-4 py-2 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] text-gray-300 hover:bg-gray-800 font-medium text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium text-sm transition-colors"
                >
                  Create Reward
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Approval Modal - Redesigned with explicit dark mode */}
      {showApprovalModal && selectedClaim && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#111013] rounded-xl border border-[#2a2a2a] p-6 max-w-lg w-full h-fit shadow-2xl">
            <h3 className="text-lg font-semibold text-white mb-4">Review Reward Claim</h3>
            
            <div className="space-y-4 mb-6">
              <div className="bg-[#1a1a1a] p-4 rounded-lg border border-[#2a2a2a]">
                <h4 className="font-medium text-white mb-2">Claim Details</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Claimed by:</span>
                    <span className="text-white">{selectedClaim.claimedByRole}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Points Used:</span>
                    <span className="text-white">{selectedClaim.pointsUsed}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Date Claimed:</span>
                    <span className="text-white">
                      {new Date(selectedClaim.claimedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Status:</span>
                    <span className="px-2 py-1 text-xs bg-orange-100 dark:bg-orange-900/30 text-orange-300 rounded-full">
                      {selectedClaim.status}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Notes (optional)
                </label>
                <textarea
                  placeholder="Add approval notes or rejection reason..."
                  className="w-full px-3 py-2 rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white placeholder-gray-500 dark:placeholder-gray-400 text-sm focus:ring-2 focus:ring-purple-500"
                  rows={3}
                  id="approval-notes"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowApprovalModal(false)}
                className="flex-1 px-4 py-2 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] text-gray-300 hover:bg-gray-800 font-medium text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const notes = (document.getElementById('approval-notes') as HTMLTextAreaElement)?.value;
                  handleApproveClaim(selectedClaim.id, 'reject', notes);
                }}
                className="flex-1 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium text-sm transition-colors"
              >
                Reject
              </button>
              <button
                onClick={() => {
                  const notes = (document.getElementById('approval-notes') as HTMLTextAreaElement)?.value;
                  handleApproveClaim(selectedClaim.id, 'approve', notes);
                }}
                className="flex-1 px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white font-medium text-sm transition-colors"
              >
                Approve
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Gamification;