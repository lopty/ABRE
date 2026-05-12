import React, { useState } from 'react';
import { X, ExternalLink, Search } from 'lucide-react';

interface SocialMediaPlatform {
  id: string;
  name: string;
  description: string;
  embedUrl: string;
  color: string;
  icon: string;
  category: 'productivity' | 'social' | 'entertainment' | 'professional' | 'creative';
}

interface SocialMediaHubProps {
  isOpen: boolean;
  onClose: () => void;
}

const SocialMediaHub: React.FC<SocialMediaHubProps> = ({ isOpen, onClose }) => {
  const [selectedPlatform, setSelectedPlatform] = useState<SocialMediaPlatform | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const platforms: SocialMediaPlatform[] = [
    // Entertainment & Media
    {
      id: 'youtube',
      name: 'YouTube',
      description: 'Watch videos, tutorials, and entertainment',
      embedUrl: 'https://www.youtube.com/embed/',
      color: '#FF0000',
      icon: '📺',
      category: 'entertainment'
    },
    {
      id: 'spotify',
      name: 'Spotify',
      description: 'Listen to music and podcasts',
      embedUrl: 'https://open.spotify.com/embed/',
      color: '#1DB954',
      icon: '🎵',
      category: 'entertainment'
    },
    {
      id: 'twitch',
      name: 'Twitch',
      description: 'Live streaming and gaming content',
      embedUrl: 'https://player.twitch.tv/',
      color: '#9146FF',
      icon: '🎮',
      category: 'entertainment'
    },
    {
      id: 'vimeo',
      name: 'Vimeo',
      description: 'High-quality video content',
      embedUrl: 'https://player.vimeo.com/video/',
      color: '#1AB7EA',
      icon: '🎬',
      category: 'entertainment'
    },
    
    // Professional & Productivity
    {
      id: 'github',
      name: 'GitHub',
      description: 'Code repositories and collaboration',
      embedUrl: 'https://github.com/',
      color: '#181717',
      icon: '💻',
      category: 'professional'
    },
    {
      id: 'linkedin',
      name: 'LinkedIn',
      description: 'Professional networking',
      embedUrl: 'https://www.linkedin.com/embed/',
      color: '#0077B5',
      icon: '💼',
      category: 'professional'
    },
    {
      id: 'notion',
      name: 'Notion',
      description: 'All-in-one workspace',
      embedUrl: 'https://www.notion.so/',
      color: '#000000',
      icon: '📝',
      category: 'productivity'
    },
    {
      id: 'figma',
      name: 'Figma',
      description: 'Design and prototyping',
      embedUrl: 'https://www.figma.com/embed?embed_host=share&url=',
      color: '#F24E1E',
      icon: '🎨',
      category: 'creative'
    },
    {
      id: 'miro',
      name: 'Miro',
      description: 'Online whiteboard collaboration',
      embedUrl: 'https://miro.com/app/embed/',
      color: '#050038',
      icon: '🧠',
      category: 'productivity'
    },
    
    // Social Media
    {
      id: 'twitter',
      name: 'X (Twitter)',
      description: 'Social media and news',
      embedUrl: 'https://platform.twitter.com/embed/',
      color: '#1DA1F2',
      icon: '🐦',
      category: 'social'
    },
    {
      id: 'instagram',
      name: 'Instagram',
      description: 'Photo and video sharing',
      embedUrl: 'https://www.instagram.com/p/',
      color: '#E4405F',
      icon: '📸',
      category: 'social'
    },
    {
      id: 'reddit',
      name: 'Reddit',
      description: 'Community discussions',
      embedUrl: 'https://www.reddit.com/r/',
      color: '#FF4500',
      icon: '💬',
      category: 'social'
    },
    
    // Creative & Learning
    {
      id: 'codepen',
      name: 'CodePen',
      description: 'Code playground and sharing',
      embedUrl: 'https://codepen.io/embed/',
      color: '#000000',
      icon: '⚡',
      category: 'creative'
    },
    {
      id: 'dribbble',
      name: 'Dribbble',
      description: 'Design inspiration and showcase',
      embedUrl: 'https://dribbble.com/shots/',
      color: '#EA4C89',
      icon: '🏀',
      category: 'creative'
    },
    {
      id: 'behance',
      name: 'Behance',
      description: 'Creative portfolio platform',
      embedUrl: 'https://www.behance.net/embed/',
      color: '#1769FF',
      icon: '🎭',
      category: 'creative'
    },
    {
      id: 'medium',
      name: 'Medium',
      description: 'Articles and blog posts',
      embedUrl: 'https://medium.com/media/',
      color: '#00AB6C',
      icon: '📚',
      category: 'professional'
    },
    {
      id: 'canva',
      name: 'Canva',
      description: 'Graphic design tool',
      embedUrl: 'https://www.canva.com/design/',
      color: '#00C4CC',
      icon: '🖌️',
      category: 'creative'
    },
    {
      id: 'airtable',
      name: 'Airtable',
      description: 'Database and project management',
      embedUrl: 'https://airtable.com/embed/',
      color: '#18BFFF',
      icon: '📊',
      category: 'productivity'
    }
  ];

  const categories = [
    { id: 'all', name: 'All Platforms', count: platforms.length },
    { id: 'productivity', name: 'Productivity', count: platforms.filter(p => p.category === 'productivity').length },
    { id: 'professional', name: 'Professional', count: platforms.filter(p => p.category === 'professional').length },
    { id: 'entertainment', name: 'Entertainment', count: platforms.filter(p => p.category === 'entertainment').length },
    { id: 'social', name: 'Social', count: platforms.filter(p => p.category === 'social').length },
    { id: 'creative', name: 'Creative', count: platforms.filter(p => p.category === 'creative').length }
  ];

  const filteredPlatforms = platforms.filter(platform => {
    const matchesCategory = selectedCategory === 'all' || platform.category === selectedCategory;
    const matchesSearch = platform.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         platform.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const openPlatform = (platform: SocialMediaPlatform) => {
    window.open(platform.embedUrl, '_blank', 'width=1200,height=800');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl w-full max-w-6xl h-[90vh] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-600">
          <div>
            <h2 className="text-2xl font-semibold text-white">Social Media Hub</h2>
            <p className="text-sm text-gray-400 mt-1">
              Access your favorite platforms in one place
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* Search and Filters */}
        <div className="p-6 border-b border-gray-600">
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search for apps, platforms, and tools..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-gray-700 border border-gray-600 rounded-xl text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Category Filter */}
            <div className="flex gap-2 overflow-x-auto">
              {categories.map((category) => (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                    selectedCategory === category.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
                  }`}
                >
                  {category.name} ({category.count})
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Platform Grid */}
        <div className="flex-1 p-6 overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {filteredPlatforms.map((platform) => (
              <button
                key={platform.id}
                onClick={() => openPlatform(platform)}
                className="group p-4 bg-gray-700/30 hover:bg-gray-700/50 rounded-xl transition-all duration-200 hover:scale-105 hover:shadow-lg flex flex-col items-center text-center"
              >
                <div 
                  className="w-12 h-12 rounded-lg flex items-center justify-center mb-3 text-2xl shadow-md"
                  style={{ backgroundColor: `${platform.color}20`, border: `2px solid ${platform.color}30` }}
                >
                  {platform.icon}
                </div>
                <h3 className="font-medium text-white text-sm mb-1 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                  {platform.name}
                </h3>
                <p className="text-xs text-gray-400 line-clamp-2">
                  {platform.description}
                </p>
                <ExternalLink className="w-3 h-3 text-gray-400 mt-2 opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            ))}
          </div>

          {filteredPlatforms.length === 0 && (
            <div className="text-center py-12">
              <div className="text-4xl mb-4">🔍</div>
              <h3 className="text-lg font-medium text-white mb-2">No platforms found</h3>
              <p className="text-gray-400">
                Try adjusting your search or filter criteria
              </p>
            </div>
          )}
        </div>

        {/* Footer Stats */}
        <div className="px-6 py-4 border-t border-gray-600 bg-gray-800/30">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-400">
              Showing {filteredPlatforms.length} of {platforms.length} platforms
            </span>
            <span className="text-gray-400">
              {categories.find(c => c.id === selectedCategory)?.name || 'All'} category
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SocialMediaHub;