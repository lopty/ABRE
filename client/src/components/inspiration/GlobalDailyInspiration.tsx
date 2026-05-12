import React, { useState, useEffect } from 'react';
import { X, Volume2, VolumeX } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

interface InspirationQuote {
  text: string;
  author: string;
  category: 'motivation' | 'success' | 'perseverance' | 'growth' | 'leadership';
  source?: string;
}

interface ReligiousVerse {
  text: string;
  reference: string;
  book: string;
  religion: 'christianity' | 'islam' | 'judaism' | 'hinduism' | 'buddhism';
}

interface PrayerTime {
  name: string;
  time: string;
}

type ContentType = 'quotes' | 'religious';
type ReligionType = 'christianity' | 'islam' | 'judaism' | 'hinduism' | 'buddhism' | 'none';

const GlobalDailyInspiration: React.FC = () => {
  const location = useLocation();
  const { user } = useAuth();
  
  // Don't render in admin panels, authentication pages, landing page, or when user is not logged in
  if (!user ||
      location.pathname === '/' ||
      location.pathname === '/landing' ||
      location.pathname.includes('/19041999') || 
      location.pathname.includes('/admin') || 
      location.pathname.includes('/login') || 
      location.pathname.includes('/register')) {
    return null;
  }

  const [showOverlay, setShowOverlay] = useState(false);
  const [currentQuote, setCurrentQuote] = useState<InspirationQuote | null>(null);
  const [currentVerse, setCurrentVerse] = useState<ReligiousVerse | null>(null);
  const [lastActivity, setLastActivity] = useState(Date.now());
  const [currentGradient, setCurrentGradient] = useState<string>('');
  const [showPrayerReminder, setShowPrayerReminder] = useState(false);
  const [currentPrayerTime, setCurrentPrayerTime] = useState<string>('');
  const [prayerRemindersEnabled, setPrayerRemindersEnabled] = useState(() => {
    try {
      return localStorage.getItem('dailyInspiration_prayerReminders') === 'true';
    } catch {
      return false;
    }
  });

  // Get settings from localStorage
  const [isActive, setIsActive] = useState(() => {
    try {
      return localStorage.getItem('dailyInspiration_active') === 'true';
    } catch {
      return false;
    }
  });

  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      return localStorage.getItem('dailyInspiration_sound') !== 'false';
    } catch {
      return true;
    }
  });

  const [contentType, setContentType] = useState<ContentType>(() => {
    try {
      return (localStorage.getItem('dailyInspiration_contentType') as ContentType) || 'quotes';
    } catch {
      return 'quotes';
    }
  });

  const [selectedReligion, setSelectedReligion] = useState<ReligionType>(() => {
    try {
      return (localStorage.getItem('dailyInspiration_religion') as ReligionType) || 'none';
    } catch {
      return 'none';
    }
  });

  const [useQuoteAPI, setUseQuoteAPI] = useState(() => {
    try {
      return localStorage.getItem('dailyInspiration_useAPI') !== 'false';
    } catch {
      return true;
    }
  });

  // Fallback quotes if API fails
  const inspirationalQuotes: InspirationQuote[] = [
    {
      text: "The only way to do great work is to love what you do.",
      author: "Steve Jobs",
      category: "motivation"
    },
    {
      text: "Success is not final, failure is not fatal: it is the courage to continue that counts.",
      author: "Winston Churchill",
      category: "perseverance"
    },
    {
      text: "The future belongs to those who believe in the beauty of their dreams.",
      author: "Eleanor Roosevelt",
      category: "growth"
    },
    {
      text: "Innovation distinguishes between a leader and a follower.",
      author: "Steve Jobs",
      category: "leadership"
    },
    {
      text: "The way to get started is to quit talking and begin doing.",
      author: "Walt Disney",
      category: "motivation"
    },
    {
      text: "Success is walking from failure to failure with no loss of enthusiasm.",
      author: "Winston Churchill",
      category: "success"
    },
    {
      text: "Don't be pushed around by the fears in your mind. Be led by the dreams in your heart.",
      author: "Roy T. Bennett",
      category: "growth"
    },
    {
      text: "A leader is one who knows the way, goes the way, and shows the way.",
      author: "John C. Maxwell",
      category: "leadership"
    },
    {
      text: "It does not matter how slowly you go as long as you do not stop.",
      author: "Confucius",
      category: "perseverance"
    },
    {
      text: "Your limitation—it's only your imagination.",
      author: "Unknown",
      category: "success"
    }
  ];

  // Religious verses by faith
  const religiousVerses = {
    christianity: [
      {
        text: "For I know the plans I have for you, declares the Lord, plans to prosper you and not to harm you, to give you hope and a future.",
        reference: "Jeremiah 29:11",
        book: "Bible",
        religion: 'christianity' as const
      },
      {
        text: "I can do all things through Christ who strengthens me.",
        reference: "Philippians 4:13",
        book: "Bible",
        religion: 'christianity' as const
      },
      {
        text: "Be strong and courageous. Do not be afraid; do not be discouraged, for the Lord your God will be with you wherever you go.",
        reference: "Joshua 1:9",
        book: "Bible",
        religion: 'christianity' as const
      }
    ],
    islam: [
      {
        text: "And Allah is the best of planners.",
        reference: "Surah Al-Anfal 8:30",
        book: "Quran",
        religion: 'islam' as const
      },
      {
        text: "So remember Me; I will remember you. And be grateful to Me and do not deny Me.",
        reference: "Surah Al-Baqarah 2:152",
        book: "Quran",
        religion: 'islam' as const
      },
      {
        text: "And whoever fears Allah - He will make for him a way out.",
        reference: "Surah At-Talaq 65:2",
        book: "Quran",
        religion: 'islam' as const
      }
    ],
    judaism: [
      {
        text: "The Lord your God is with you, the Mighty Warrior who saves.",
        reference: "Zephaniah 3:17",
        book: "Tanakh",
        religion: 'judaism' as const
      },
      {
        text: "Be strong and courageous! Do not be afraid or discouraged, for the Lord your God is with you wherever you go.",
        reference: "Joshua 1:9",
        book: "Tanakh",
        religion: 'judaism' as const
      }
    ],
    hinduism: [
      {
        text: "You have the right to work, but never to the fruit of work. You should never engage in action for the sake of reward, nor should you long for inaction.",
        reference: "Bhagavad Gita 2.47",
        book: "Bhagavad Gita",
        religion: 'hinduism' as const
      },
      {
        text: "The mind is restless and difficult to restrain, but it is subdued by practice.",
        reference: "Bhagavad Gita 6.35",
        book: "Bhagavad Gita",
        religion: 'hinduism' as const
      }
    ],
    buddhism: [
      {
        text: "Hatred does not cease by hatred, but only by love; this is the eternal rule.",
        reference: "Dhammapada 1.5",
        book: "Dhammapada",
        religion: 'buddhism' as const
      },
      {
        text: "Better than a thousand hollow words, is one word that brings peace.",
        reference: "Dhammapada 8.100",
        book: "Dhammapada",
        religion: 'buddhism' as const
      }
    ]
  };

  // Track user activity
  useEffect(() => {
    const handleActivity = () => {
      setLastActivity(Date.now());
    };

    // Track mouse, keyboard, and scroll activity
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    events.forEach(event => {
      document.addEventListener(event, handleActivity, true);
    });

    return () => {
      events.forEach(event => {
        document.removeEventListener(event, handleActivity, true);
      });
    };
  }, []);

  // Check for inactivity and show inspiration
  useEffect(() => {
    if (!isActive) return;

    const checkInactivity = () => {
      const inactiveTime = Date.now() - lastActivity;
      const inactivityThreshold = 30 * 1000; // 30 seconds for testing (normally 2 minutes)

      if (inactiveTime > inactivityThreshold && !showOverlay) {
        console.log('🌟 User inactive for 30 seconds, showing inspiration...');
        showInspiration();
      }
    };

    const interval = setInterval(checkInactivity, 5000); // Check every 5 seconds
    return () => clearInterval(interval);
  }, [isActive, lastActivity, showOverlay, contentType, selectedReligion, useQuoteAPI]);

  const fetchQuoteFromAPI = async (): Promise<InspirationQuote | null> => {
    // Randomize the category for variety in backgrounds
    const categories: ('motivation' | 'success' | 'perseverance' | 'growth' | 'leadership')[] = 
      ['motivation', 'success', 'perseverance', 'growth', 'leadership'];
    const randomCategory = categories[Math.floor(Math.random() * categories.length)];
    
    try {
      const response = await fetch('https://api.quotable.io/random?tags=motivational,inspirational,success,wisdom');
      if (response.ok) {
        const data = await response.json();
        return {
          text: data.content,
          author: data.author,
          category: randomCategory,
          source: 'Quotable API'
        };
      }
    } catch (error) {
      console.log('Primary API failed, trying secondary...');
      try {
        const response = await fetch('https://type.fit/api/quotes');
        if (response.ok) {
          const quotes = await response.json();
          const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
          return {
            text: randomQuote.text,
            author: randomQuote.author?.replace(', type.fit', '') || 'Unknown',
            category: randomCategory,
            source: 'Type.fit API'
          };
        }
      } catch (secondError) {
        console.log('Both APIs failed, using fallback quotes');
      }
    }
    return null;
  };

  const showInspiration = async () => {
    if (contentType === 'quotes') {
      let quote: InspirationQuote | null = null;
      
      if (useQuoteAPI) {
        quote = await fetchQuoteFromAPI();
      }
      
      if (!quote) {
        quote = inspirationalQuotes[Math.floor(Math.random() * inspirationalQuotes.length)];
      }
      
      const gradient = getRandomGradient();
      setCurrentGradient(gradient);
      console.log('🌟 Showing quote with gradient:', gradient);
      setCurrentQuote(quote);
      setCurrentVerse(null);
    } else {
      // Religious verses
      if (selectedReligion !== 'none' && religiousVerses[selectedReligion]) {
        const verses = religiousVerses[selectedReligion];
        const verse = verses[Math.floor(Math.random() * verses.length)];
        const gradient = getRandomGradient();
        setCurrentGradient(gradient);
        console.log('🙏 Showing religious verse with gradient:', gradient);
        setCurrentVerse(verse);
        setCurrentQuote(null);
      }
    }
    
    setShowOverlay(true);
    
    if (soundEnabled) {
      playBackgroundMusic();
    }
    
    // Don't auto-hide - let user close manually
  };

  const playBackgroundMusic = () => {
    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      // Play gentle background music with sparkle effects
      const now = audioContext.currentTime;
      
      // Create sparkle sound effects
      const createSparkle = (startTime: number) => {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.setValueAtTime(1200, startTime);
        oscillator.frequency.exponentialRampToValueAtTime(800, startTime + 0.2);
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0, startTime);
        gainNode.gain.linearRampToValueAtTime(0.02, startTime + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + 0.3);
        
        oscillator.start(startTime);
        oscillator.stop(startTime + 0.3);
      };
      
      // Add sparkle sounds at key moments
      createSparkle(now + 1);
      createSparkle(now + 3);
      createSparkle(now + 5);
      createSparkle(now + 7);
      
    } catch (error) {
      console.log('Audio not supported or blocked');
    }
  };

  const closeOverlay = () => {
    setShowOverlay(false);
    setLastActivity(Date.now()); // Reset activity timer
  };

  const getRandomGradient = () => {
    // Fixed set of beautiful gradients - pick once and stick to avoid flickering
    const allGradients = [
      'from-blue-500 to-purple-600',
      'from-green-500 to-emerald-600',
      'from-orange-500 to-red-600',
      'from-purple-500 to-pink-600',
      'from-indigo-500 to-blue-600',
      'from-teal-500 to-cyan-600',
      'from-rose-500 to-pink-600',
      'from-amber-500 to-yellow-600',
      'from-lime-500 to-green-600',
      'from-violet-500 to-purple-600',
      'from-cyan-600 to-blue-700',
      'from-pink-600 to-rose-700'
    ];
    return allGradients[Math.floor(Math.random() * allGradients.length)];
  };

  const getReligionSymbol = (religion: string) => {
    const symbols = {
      christianity: '✝',
      islam: '☪',
      judaism: '✡',
      hinduism: '🕉',
      buddhism: '☸'
    };
    return symbols[religion as keyof typeof symbols] || '📿';
  };

  // Prayer time calculations based on religion
  const getPrayerTimes = (religion: ReligionType): PrayerTime[] => {
    const now = new Date();
    const currentHour = now.getHours();
    
    switch (religion) {
      case 'islam':
        return [
          { name: 'Fajr (Dawn Prayer)', time: '05:30' },
          { name: 'Dhuhr (Noon Prayer)', time: '12:30' },
          { name: 'Asr (Afternoon Prayer)', time: '15:30' },
          { name: 'Maghrib (Sunset Prayer)', time: '18:00' },
          { name: 'Isha (Night Prayer)', time: '19:30' }
        ];
      case 'judaism':
        return [
          { name: 'Shacharit (Morning Prayer)', time: '07:00' },
          { name: 'Mincha (Afternoon Prayer)', time: '15:00' },
          { name: 'Maariv (Evening Prayer)', time: '19:00' }
        ];
      case 'hinduism':
        return [
          { name: 'Pratah Sandhya (Morning Prayer)', time: '06:00' },
          { name: 'Madhyahna (Noon Prayer)', time: '12:00' },
          { name: 'Sayam Sandhya (Evening Prayer)', time: '18:00' }
        ];
      case 'buddhism':
        return [
          { name: 'Morning Meditation', time: '06:30' },
          { name: 'Midday Reflection', time: '12:00' },
          { name: 'Evening Meditation', time: '18:30' }
        ];
      case 'christianity':
        return [
          { name: 'Morning Prayer', time: '07:00' },
          { name: 'Midday Prayer', time: '12:00' },
          { name: 'Evening Prayer', time: '18:00' }
        ];
      default:
        return [];
    }
  };

  const showPrayerTimeReminder = (prayerName: string) => {
    setCurrentPrayerTime(prayerName);
    setShowPrayerReminder(true);
    setCurrentGradient(getRandomGradient());
    
    if (soundEnabled) {
      playBackgroundMusic();
    }
  };

  // Prayer time monitoring
  useEffect(() => {
    if (!prayerRemindersEnabled || selectedReligion === 'none') return;

    const checkPrayerTime = () => {
      const now = new Date();
      const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      const prayerTimes = getPrayerTimes(selectedReligion);
      
      prayerTimes.forEach(prayer => {
        if (prayer.time === currentTime && !showOverlay && !showPrayerReminder) {
          console.log('🙏 Prayer time:', prayer.name);
          showPrayerTimeReminder(prayer.name);
        }
      });

      // For Christians, show general prayer reminder every 4 hours
      if (selectedReligion === 'christianity') {
        const hours = now.getHours();
        if ([8, 12, 16, 20].includes(hours) && now.getMinutes() === 0 && !showOverlay && !showPrayerReminder) {
          showPrayerTimeReminder('Have you prayed today?');
        }
      }
    };

    const interval = setInterval(checkPrayerTime, 60000); // Check every minute
    return () => clearInterval(interval);
  }, [prayerRemindersEnabled, selectedReligion, showOverlay, showPrayerReminder]);

  // Listen for settings updates from Tools Marketplace
  useEffect(() => {
    const handleStorageChange = () => {
      try {
        setIsActive(localStorage.getItem('dailyInspiration_active') === 'true');
        setSoundEnabled(localStorage.getItem('dailyInspiration_sound') !== 'false');
        setContentType((localStorage.getItem('dailyInspiration_contentType') as ContentType) || 'quotes');
        setSelectedReligion((localStorage.getItem('dailyInspiration_religion') as ReligionType) || 'none');
        setUseQuoteAPI(localStorage.getItem('dailyInspiration_useAPI') !== 'false');
        setPrayerRemindersEnabled(localStorage.getItem('dailyInspiration_prayerReminders') === 'true');
      } catch {
        // Ignore localStorage errors
      }
    };

    window.addEventListener('storage', handleStorageChange);
    
    // Also listen for custom events from Tools Marketplace
    window.addEventListener('dailyInspirationSettingsChanged', handleStorageChange);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('dailyInspirationSettingsChanged', handleStorageChange);
    };
  }, []);

  if (!showOverlay && !showPrayerReminder) return null;

  return (
    <div className={`fixed inset-0 z-[99999] flex items-center justify-center p-4 md:p-8 animate-in fade-in duration-700 bg-gradient-to-br ${
      currentGradient || 'from-blue-500 to-purple-600'
    }`}>
      
      {/* Sparkle/Star effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(15)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 md:w-2 md:h-2 bg-white/40 rounded-full animate-pulse"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 3}s`,
              animationDuration: `${2 + Math.random() * 2}s`
            }}
          />
        ))}
      </div>

      {/* Prayer Time Reminder */}
      {showPrayerReminder && (
        <div className="relative z-10 text-center text-white max-w-5xl mx-auto px-4 md:px-8 animate-in zoom-in duration-1000">
          <div className="space-y-6 md:space-y-8 lg:space-y-12">
            <div className="text-5xl md:text-6xl lg:text-7xl mb-4 md:mb-6 opacity-90 animate-bounce">
              {selectedReligion !== 'none' ? getReligionSymbol(selectedReligion) : '🙏'}
            </div>
            <div className="text-2xl md:text-4xl lg:text-5xl xl:text-6xl font-medium leading-tight tracking-wide text-center">
              🕐 {currentPrayerTime}
            </div>
            <div className="text-lg md:text-xl lg:text-2xl opacity-80 font-light">
              {selectedReligion === 'christianity' ? 
                'Take a moment for prayer and reflection' : 
                'It\'s time for your spiritual practice'
              }
            </div>
          </div>
        </div>
      )}

      {/* Quote Display */}
      {showOverlay && currentQuote && (
        <div className="relative z-10 text-center text-white max-w-5xl mx-auto px-4 md:px-8 animate-in zoom-in duration-1000">
          <div className="space-y-6 md:space-y-8 lg:space-y-12">
            <div className="text-2xl md:text-4xl lg:text-5xl xl:text-6xl font-light leading-tight md:leading-relaxed tracking-wide break-words">
              "{currentQuote.text}"
            </div>
            <div className="text-xl md:text-2xl lg:text-3xl xl:text-4xl opacity-90 font-medium">
              — {currentQuote.author}
            </div>
            {currentQuote.source && (
              <div className="text-base md:text-lg lg:text-xl xl:text-2xl opacity-75 font-light">
                Source: {currentQuote.source}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Religious Verse Display */}
      {showOverlay && currentVerse && (
        <div className="relative z-10 text-center text-white max-w-5xl mx-auto px-4 md:px-8 animate-in zoom-in duration-1000">
          <div className="space-y-6 md:space-y-8 lg:space-y-12">
            <div className="text-5xl md:text-6xl lg:text-7xl xl:text-8xl mb-4 md:mb-6 opacity-80 animate-pulse">
              {getReligionSymbol(currentVerse.religion)}
            </div>
            <div className="text-2xl md:text-4xl lg:text-5xl xl:text-6xl font-light leading-tight md:leading-relaxed tracking-wide break-words">
              "{currentVerse.text}"
            </div>
            <div className="text-xl md:text-2xl lg:text-3xl xl:text-4xl opacity-90 font-medium">
              {currentVerse.reference}
            </div>
            <div className="text-base md:text-lg lg:text-xl xl:text-2xl opacity-75 capitalize font-light">
              {currentVerse.book} • {currentVerse.religion}
            </div>
          </div>
        </div>
      )}

      {/* Close Button */}
      <button
        onClick={() => {
          setShowOverlay(false);
          setShowPrayerReminder(false);
          setLastActivity(Date.now());
        }}
        className="absolute top-4 right-4 md:top-8 md:right-8 w-12 h-12 md:w-16 md:h-16 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center transition-all duration-200 backdrop-blur-sm hover:scale-110 z-20 shadow-lg"
      >
        <X className="w-6 h-6 md:w-8 md:h-8 text-white" />
      </button>

      {/* Sound Toggle */}
      <button
        onClick={() => {
          setSoundEnabled(!soundEnabled);
          try {
            localStorage.setItem('dailyInspiration_sound', (!soundEnabled).toString());
          } catch {}
        }}
        className="absolute bottom-4 right-4 md:bottom-8 md:right-8 w-10 h-10 md:w-12 md:h-12 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center transition-all duration-200 backdrop-blur-sm z-20 shadow-lg"
      >
        {soundEnabled ? <Volume2 className="w-4 h-4 md:w-5 md:h-5 text-white" /> : <VolumeX className="w-4 h-4 md:w-5 md:h-5 text-white" />}
      </button>
    </div>
  );
};

export default GlobalDailyInspiration;