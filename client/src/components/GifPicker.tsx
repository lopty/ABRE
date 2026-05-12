import React, { useState, useEffect } from 'react';
import { Search, X, Loader } from 'lucide-react';

interface GifItem {
  id: string;
  title: string;
  media_formats: {
    gif: {
      url: string;
      dims: number[];
      size: number;
    };
    tinygif: {
      url: string;
      dims: number[];
      size: number;
    };
  };
}

interface GifPickerProps {
  onGifSelect: (gifUrl: string, title: string) => void;
  onClose: () => void;
}

const GifPicker: React.FC<GifPickerProps> = ({ onGifSelect, onClose }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [gifs, setGifs] = useState<GifItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Use a public proxy service to bypass CORS restrictions
  const searchGifs = async (query: string) => {
    if (!query.trim()) {
      setGifs([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Use a CORS proxy service to access Tenor API
      const proxyUrl = 'https://cors-anywhere.herokuapp.com/';
      const tenorUrl = `https://tenor.googleapis.com/v2/search?q=${encodeURIComponent(query)}&key=AIzaSyAyimkuYQYF_FXVALexPuGQctUWRURdCRY&limit=20&media_filter=gif`;
      
      const response = await fetch(`${proxyUrl}${tenorUrl}`, {
        headers: {
          'X-Requested-With': 'XMLHttpRequest'
        }
      });

      if (!response.ok) {
        // If CORS proxy fails, try alternative approach with local sample GIFs
        throw new Error('CORS proxy failed');
      }

      const data = await response.json();
      setGifs(data.results || []);
    } catch (err) {
      console.error('Error fetching GIFs:', err);
      
      // Fallback to a curated list of popular GIFs
      const sampleGifs = [
        {
          id: '1',
          title: 'Happy',
          media_formats: {
            gif: { url: 'https://media.giphy.com/media/l0MYrLAFex1R71l0A/giphy.gif', dims: [480, 270], size: 500000 },
            tinygif: { url: 'https://media.giphy.com/media/l0MYrLAFex1R71l0A/200w.gif', dims: [200, 112], size: 100000 }
          }
        },
        {
          id: '2',
          title: 'Thumbs Up',
          media_formats: {
            gif: { url: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif', dims: [480, 360], size: 600000 },
            tinygif: { url: 'https://media.giphy.com/media/111ebonMs90YLu/200w.gif', dims: [200, 150], size: 120000 }
          }
        },
        {
          id: '3',
          title: 'Celebration',
          media_formats: {
            gif: { url: 'https://media.giphy.com/media/26u4cqiYI30juCOGY/giphy.gif', dims: [480, 270], size: 750000 },
            tinygif: { url: 'https://media.giphy.com/media/26u4cqiYI30juCOGY/200w.gif', dims: [200, 112], size: 150000 }
          }
        },
        {
          id: '4',
          title: 'Thank You',
          media_formats: {
            gif: { url: 'https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif', dims: [480, 270], size: 550000 },
            tinygif: { url: 'https://media.giphy.com/media/3o7abKhOpu0NwenH3O/200w.gif', dims: [200, 112], size: 110000 }
          }
        },
        {
          id: '5',
          title: 'Laughing',
          media_formats: {
            gif: { url: 'https://media.giphy.com/media/13hxeOYjoTWtK8/giphy.gif', dims: [480, 270], size: 650000 },
            tinygif: { url: 'https://media.giphy.com/media/13hxeOYjoTWtK8/200w.gif', dims: [200, 112], size: 130000 }
          }
        },
        {
          id: '6',
          title: 'Love',
          media_formats: {
            gif: { url: 'https://media.giphy.com/media/26FLdmIp6wJr91JAI/giphy.gif', dims: [480, 270], size: 700000 },
            tinygif: { url: 'https://media.giphy.com/media/26FLdmIp6wJr91JAI/200w.gif', dims: [200, 112], size: 140000 }
          }
        }
      ];
      
      const filteredGifs = query.toLowerCase() === 'trending' ? sampleGifs : 
        sampleGifs.filter(gif => gif.title.toLowerCase().includes(query.toLowerCase()));
      
      setGifs(filteredGifs);
    } finally {
      setLoading(false);
    }
  };

  // Load trending GIFs on mount
  useEffect(() => {
    searchGifs('trending');
  }, []);

  // Search GIFs when query changes
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (searchQuery) {
        searchGifs(searchQuery);
      } else {
        searchGifs('trending');
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  const handleGifClick = (gif: GifItem) => {
    const gifUrl = gif.media_formats.gif.url;
    const title = gif.title || 'GIF';
    onGifSelect(gifUrl, title);
  };

  return (
    <div className="bg-gray-800 rounded-lg shadow-xl w-full max-w-2xl max-h-96 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-700">
        <h3 className="text-lg font-semibold text-white">Choose a GIF</h3>
        <button
          onClick={onClose}
          className="p-1 hover:bg-gray-700 rounded-full transition-colors"
        >
          <X className="h-5 w-5 text-gray-500 dark:text-gray-400" />
        </button>
      </div>

      {/* Search */}
      <div className="p-4 border-b border-gray-700">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search for GIFs..."
            className="w-full pl-10 pr-4 py-2 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-700 text-white"
          />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader className="h-6 w-6 animate-spin text-blue-500" />
            <span className="ml-2 text-gray-400">Loading GIFs...</span>
          </div>
        ) : error ? (
          <div className="text-center py-8">
            <p className="text-red-500 dark:text-red-400">{error}</p>
            <button
              onClick={() => searchGifs(searchQuery || 'trending')}
              className="mt-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
            >
              Try Again
            </button>
          </div>
        ) : gifs.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-500 dark:text-gray-400">No GIFs found</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {gifs.map((gif) => (
              <button
                key={gif.id}
                onClick={() => handleGifClick(gif)}
                className="relative aspect-square overflow-hidden rounded-lg border border-gray-700 hover:border-blue-500 dark:hover:border-blue-400 transition-colors group"
              >
                <img
                  src={gif.media_formats.tinygif?.url || gif.media_formats.gif.url}
                  alt={gif.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default GifPicker;