import React, { useState, useEffect } from 'react';
import { Sparkles, RefreshCw, Heart, Copy, X, Star } from 'lucide-react';

interface InspirationHubProps {
  isOpen: boolean;
  onClose: () => void;
}

interface Quote {
  text: string;
  author: string;
  category: string;
}

interface Tip {
  title: string;
  content: string;
  category: string;
  icon: string;
}

const InspirationHub: React.FC<InspirationHubProps> = ({ isOpen, onClose }) => {
  const [currentQuote, setCurrentQuote] = useState<Quote | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [favoriteQuotes, setFavoriteQuotes] = useState<Quote[]>([]);
  const [showTips, setShowTips] = useState(false);

  const quotes: Quote[] = [
    { text: "The way to get started is to quit talking and begin doing.", author: "Walt Disney", category: "motivation" },
    { text: "Innovation distinguishes between a leader and a follower.", author: "Steve Jobs", category: "leadership" },
    { text: "The future belongs to those who believe in the beauty of their dreams.", author: "Eleanor Roosevelt", category: "dreams" },
    { text: "Success is not final, failure is not fatal: it is the courage to continue that counts.", author: "Winston Churchill", category: "perseverance" },
    { text: "The only way to do great work is to love what you do.", author: "Steve Jobs", category: "passion" },
    { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt", category: "confidence" },
    { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson", category: "persistence" },
    { text: "The best time to plant a tree was 20 years ago. The second best time is now.", author: "Chinese Proverb", category: "action" },
    { text: "Your limitation—it's only your imagination.", author: "Unknown", category: "potential" },
    { text: "Great things never come from comfort zones.", author: "Unknown", category: "growth" },
  ];

  const tips: Tip[] = [
    {
      title: "Start with small wins",
      content: "Break down large tasks into smaller, manageable pieces. Celebrating small victories builds momentum and confidence.",
      category: "productivity",
      icon: "🎯"
    },
    {
      title: "Practice gratitude daily",
      content: "Write down three things you're grateful for each day. This simple practice can significantly improve your mood and outlook.",
      category: "wellness",
      icon: "🙏"
    },
    {
      title: "Learn something new",
      content: "Dedicate 15 minutes daily to learning a new skill or topic. Continuous learning keeps your mind sharp and engaged.",
      category: "growth",
      icon: "📚"
    },
    {
      title: "Take regular breaks",
      content: "Use the 50/10 rule: work for 50 minutes, then take a 10-minute break. Your brain needs rest to maintain peak performance.",
      category: "productivity",
      icon: "⏰"
    },
    {
      title: "Connect with others",
      content: "Reach out to a colleague or friend today. Strong relationships are key to both personal and professional success.",
      category: "relationships",
      icon: "🤝"
    },
    {
      title: "Set clear priorities",
      content: "Identify your top 3 priorities for the day and focus on completing them before anything else.",
      category: "focus",
      icon: "📝"
    }
  ];

  const categories = [
    { id: 'all', name: 'All Categories' },
    { id: 'motivation', name: 'Motivation' },
    { id: 'leadership', name: 'Leadership' },
    { id: 'productivity', name: 'Productivity' },
    { id: 'wellness', name: 'Wellness' },
    { id: 'growth', name: 'Growth' }
  ];

  useEffect(() => {
    const saved = localStorage.getItem('favorite-quotes');
    if (saved) {
      setFavoriteQuotes(JSON.parse(saved));
    }
    generateRandomQuote();
  }, []);

  const generateRandomQuote = () => {
    const filteredQuotes = selectedCategory === 'all' 
      ? quotes 
      : quotes.filter(q => q.category === selectedCategory);
    
    if (filteredQuotes.length > 0) {
      const randomIndex = Math.floor(Math.random() * filteredQuotes.length);
      setCurrentQuote(filteredQuotes[randomIndex]);
    }
  };

  const copyQuote = () => {
    if (currentQuote) {
      navigator.clipboard.writeText(`"${currentQuote.text}" - ${currentQuote.author}`);
    }
  };

  const toggleFavorite = (quote: Quote) => {
    const isFavorite = favoriteQuotes.some(fq => fq.text === quote.text);
    let newFavorites;
    
    if (isFavorite) {
      newFavorites = favoriteQuotes.filter(fq => fq.text !== quote.text);
    } else {
      newFavorites = [...favoriteQuotes, quote];
    }
    
    setFavoriteQuotes(newFavorites);
    localStorage.setItem('favorite-quotes', JSON.stringify(newFavorites));
  };

  const getRandomTip = () => {
    const randomIndex = Math.floor(Math.random() * tips.length);
    return tips[randomIndex];
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl p-6 w-full max-w-2xl shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-white">Daily Inspiration</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* Toggle between quotes and tips */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setShowTips(false)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              !showTips
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-300'
            }`}
          >
            💫 Quotes
          </button>
          <button
            onClick={() => setShowTips(true)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              showTips
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-300'
            }`}
          >
            💡 Daily Tips
          </button>
        </div>

        {!showTips ? (
          /* Quote Section */
          <>
            {/* Category Filter */}
            <div className="flex gap-2 mb-6 overflow-x-auto">
              {categories.map((category) => (
                <button
                  key={category.id}
                  onClick={() => {
                    setSelectedCategory(category.id);
                    setTimeout(generateRandomQuote, 100);
                  }}
                  className={`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                    selectedCategory === category.id
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-700 text-gray-300'
                  }`}
                >
                  {category.name}
                </button>
              ))}
            </div>

            {/* Quote Display */}
            {currentQuote && (
              <div className="bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 p-6 rounded-xl mb-6">
                <div className="text-center">
                  <Sparkles className="w-8 h-8 text-purple-600 mx-auto mb-4" />
                  <blockquote className="text-lg font-medium text-white mb-4 italic">
                    "{currentQuote.text}"
                  </blockquote>
                  <cite className="text-purple-400 font-semibold">
                    — {currentQuote.author}
                  </cite>
                </div>
              </div>
            )}

            {/* Quote Actions */}
            <div className="flex items-center justify-center gap-4 mb-6">
              <button
                onClick={generateRandomQuote}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                New Quote
              </button>
              
              <button
                onClick={copyQuote}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-700 dark:hover:bg-gray-600 text-gray-300 rounded-lg transition-colors flex items-center gap-2"
              >
                <Copy className="w-4 h-4" />
                Copy
              </button>

              {currentQuote && (
                <button
                  onClick={() => toggleFavorite(currentQuote)}
                  className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 ${
                    favoriteQuotes.some(fq => fq.text === currentQuote.text)
                      ? 'bg-red-900/30 text-red-600 dark:text-red-400'
                      : 'bg-gray-700 text-gray-300'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${
                    favoriteQuotes.some(fq => fq.text === currentQuote.text) ? 'fill-current' : ''
                  }`} />
                  {favoriteQuotes.some(fq => fq.text === currentQuote.text) ? 'Saved' : 'Save'}
                </button>
              )}
            </div>

            {/* Favorite Quotes */}
            {favoriteQuotes.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-gray-300 mb-3 flex items-center gap-2">
                  <Star className="w-4 h-4" />
                  Your Favorite Quotes ({favoriteQuotes.length})
                </h3>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {favoriteQuotes.map((quote, index) => (
                    <div key={index} className="p-3 bg-gray-700/30 rounded-lg">
                      <p className="text-sm text-gray-300 italic">
                        "{quote.text}"
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        — {quote.author}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          /* Tips Section */
          <div>
            <div className="text-center mb-6">
              <div className="text-4xl mb-3">💡</div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Daily Success Tip
              </h3>
            </div>

            {(() => {
              const tip = getRandomTip();
              return (
                <div className="bg-gradient-to-r from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 p-6 rounded-xl">
                  <div className="text-center mb-4">
                    <div className="text-3xl mb-2">{tip.icon}</div>
                    <h4 className="text-xl font-semibold text-white">
                      {tip.title}
                    </h4>
                  </div>
                  <p className="text-gray-300">
                    {tip.content}
                  </p>
                  <div className="mt-4 text-center">
                    <span className="px-3 py-1 bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 rounded-full text-sm font-medium">
                      {tip.category}
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
};

export default InspirationHub;