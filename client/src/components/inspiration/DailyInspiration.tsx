import React, { useState, useEffect } from 'react';
import { X, Volume2, VolumeX, Sparkles } from 'lucide-react';

interface DailyInspirationProps {
  isActive: boolean;
  onToggle: (active: boolean) => void;
}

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

type ContentType = 'quotes' | 'religious';
type ReligionType = 'christianity' | 'islam' | 'judaism' | 'hinduism' | 'buddhism' | 'none';

const DailyInspiration: React.FC<DailyInspirationProps> = ({ isActive, onToggle }) => {
  const [showOverlay, setShowOverlay] = useState(false);
  const [currentQuote, setCurrentQuote] = useState<InspirationQuote | null>(null);
  const [currentVerse, setCurrentVerse] = useState<ReligiousVerse | null>(null);
  
  // Load settings from localStorage
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      return localStorage.getItem('dailyInspiration_sound') !== 'false';
    } catch {
      return true;
    }
  });
  
  const [lastActivity, setLastActivity] = useState(Date.now());
  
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

  const [prayerRemindersEnabled, setPrayerRemindersEnabled] = useState(() => {
    try {
      return localStorage.getItem('dailyInspiration_prayerReminders') === 'true';
    } catch {
      return false;
    }
  });

  // Rotation tracking to prevent repeats
  const [usedQuoteIndices, setUsedQuoteIndices] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('dailyInspiration_usedQuotes');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [usedVerseIndices, setUsedVerseIndices] = useState<{[key: string]: number[]}>(() => {
    try {
      const saved = localStorage.getItem('dailyInspiration_usedVerses');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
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
        text: "Trust in the Lord with all your heart and lean not on your own understanding.",
        reference: "Proverbs 3:5",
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
        text: "And whoever relies upon Allah - then He is sufficient for him. Indeed, Allah will accomplish His purpose.",
        reference: "Surah At-Talaq 65:3",
        book: "Quran",
        religion: 'islam' as const
      },
      {
        text: "And it is He who created the heavens and earth in truth. And the day He says, 'Be,' and it is, His word is the truth.",
        reference: "Surah Al-An'am 6:73",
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
        text: "The Lord your God is with you, the Mighty Warrior who saves. He will take great delight in you; in his love he will no longer rebuke you, but will rejoice over you with singing.",
        reference: "Zephaniah 3:17",
        book: "Tanakh",
        religion: 'judaism' as const
      },
      {
        text: "Commit your way to the Lord; trust in him and he will do this.",
        reference: "Psalm 37:5",
        book: "Tanakh",
        religion: 'judaism' as const
      },
      {
        text: "The Lord is my light and my salvation—whom shall I fear? The Lord is the stronghold of my life—of whom shall I be afraid?",
        reference: "Psalm 27:1",
        book: "Tanakh",
        religion: 'judaism' as const
      }
    ],
    hinduism: [
      {
        text: "You have a right to perform your prescribed duty, but never to the fruits of action. Never consider yourself the cause of the results of your activities, and never be attached to not doing your duty.",
        reference: "Bhagavad Gita 2.47",
        book: "Bhagavad Gita",
        religion: 'hinduism' as const
      },
      {
        text: "When meditation is mastered, the mind is unwavering like the flame of a lamp in a windless place.",
        reference: "Bhagavad Gita 6.19",
        book: "Bhagavad Gita",
        religion: 'hinduism' as const
      },
      {
        text: "The soul is neither born, and nor does it die. It is not slain when the body is slain.",
        reference: "Bhagavad Gita 2.20",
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
        text: "All conditioned things are impermanent. Work out your salvation with diligence.",
        reference: "Buddha's Last Words",
        book: "Digha Nikaya",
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
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    events.forEach(event => {
      document.addEventListener(event, handleActivity, true);
    });

    return () => {
      events.forEach(event => {
        document.removeEventListener(event, handleActivity, true);
      });
    };
  }, []);

  // Helper functions for rotation without repeats
  const getNextQuote = (quotes: InspirationQuote[]): InspirationQuote => {
    // If we've used all quotes, reset the used list
    if (usedQuoteIndices.length >= quotes.length) {
      setUsedQuoteIndices([]);
      localStorage.setItem('dailyInspiration_usedQuotes', JSON.stringify([]));
    }

    // Find available quote indices
    const availableIndices = quotes.map((_, index) => index).filter(index => !usedQuoteIndices.includes(index));
    
    // If no available indices (edge case), use random
    if (availableIndices.length === 0) {
      return quotes[Math.floor(Math.random() * quotes.length)];
    }

    // Select random from available
    const selectedIndex = availableIndices[Math.floor(Math.random() * availableIndices.length)];
    
    // Update used indices
    const newUsedIndices = [...usedQuoteIndices, selectedIndex];
    setUsedQuoteIndices(newUsedIndices);
    localStorage.setItem('dailyInspiration_usedQuotes', JSON.stringify(newUsedIndices));

    return quotes[selectedIndex];
  };

  const getNextVerse = (verses: ReligiousVerse[], religion: string): ReligiousVerse => {
    const religionUsedIndices = usedVerseIndices[religion] || [];
    
    // If we've used all verses for this religion, reset the used list
    if (religionUsedIndices.length >= verses.length) {
      const newUsedVerses = { ...usedVerseIndices, [religion]: [] };
      setUsedVerseIndices(newUsedVerses);
      localStorage.setItem('dailyInspiration_usedVerses', JSON.stringify(newUsedVerses));
    }

    // Find available verse indices
    const availableIndices = verses.map((_, index) => index).filter(index => !religionUsedIndices.includes(index));
    
    // If no available indices (edge case), use random
    if (availableIndices.length === 0) {
      return verses[Math.floor(Math.random() * verses.length)];
    }

    // Select random from available
    const selectedIndex = availableIndices[Math.floor(Math.random() * availableIndices.length)];
    
    // Update used indices for this religion
    const newReligionUsedIndices = [...religionUsedIndices, selectedIndex];
    const newUsedVerses = { ...usedVerseIndices, [religion]: newReligionUsedIndices };
    setUsedVerseIndices(newUsedVerses);
    localStorage.setItem('dailyInspiration_usedVerses', JSON.stringify(newUsedVerses));

    return verses[selectedIndex];
  };

  // Check for inactivity and show inspiration
  useEffect(() => {
    if (!isActive) return;

    const checkInactivity = () => {
      const inactiveTime = Date.now() - lastActivity;
      const inactivityThreshold = 2 * 60 * 1000; // 2 minutes

      if (inactiveTime > inactivityThreshold && !showOverlay) {
        console.log('User inactive for 2 minutes, showing inspiration...');
        showInspiration();
      }
    };

    const interval = setInterval(checkInactivity, 5000); // Check every 5 seconds
    checkInactivity(); // Initial check
    return () => clearInterval(interval);
  }, [isActive, lastActivity, showOverlay]);

  const fetchQuoteFromAPI = async (): Promise<InspirationQuote | null> => {
    try {
      const response = await fetch('https://api.quotable.io/random?tags=motivational,inspirational,success,wisdom');
      if (response.ok) {
        const data = await response.json();
        return {
          text: data.content,
          author: data.author,
          category: 'motivation',
          source: 'Quotable API'
        };
      }
    } catch (error) {
      console.log('Primary API failed, trying secondary...');
      try {
        const response = await fetch('https://type.fit/api/quotes');
        if (response.ok) {
          const quotes = await response.json();
          const randomQuote = getNextQuote(quotes);
          return {
            text: randomQuote.text,
            author: randomQuote.author?.replace(', type.fit', '') || 'Unknown',
            category: 'motivation',
            source: 'Type.fit API'
          };
        }
      } catch (secondError) {
        console.log('Both APIs failed, using fallback quotes');
      }
    }
    return null;
  };

  const fetchReligiousVerseFromAPI = async (religion: ReligionType): Promise<ReligiousVerse | null> => {
    try {
      switch (religion) {
        case 'christianity':
          // Comprehensive Bible verses collection from various books
          const bibleVerses = [
            // Genesis
            { text: "In the beginning God created the heavens and the earth.", reference: "Genesis 1:1", book: "Bible", religion: 'christianity' as const },
            { text: "And God said, Let there be light: and there was light.", reference: "Genesis 1:3", book: "Bible", religion: 'christianity' as const },
            { text: "So God created mankind in his own image, in the image of God he created them; male and female he created them.", reference: "Genesis 1:27", book: "Bible", religion: 'christianity' as const },
            
            // Psalms
            { text: "The Lord is my shepherd, I lack nothing.", reference: "Psalm 23:1", book: "Bible", religion: 'christianity' as const },
            { text: "The Lord is my light and my salvation—whom shall I fear? The Lord is the stronghold of my life—of whom shall I be afraid?", reference: "Psalm 27:1", book: "Bible", religion: 'christianity' as const },
            { text: "Be still, and know that I am God; I will be exalted among the nations, I will be exalted in the earth.", reference: "Psalm 46:10", book: "Bible", religion: 'christianity' as const },
            { text: "Cast your cares on the Lord and he will sustain you; he will never let the righteous be shaken.", reference: "Psalm 55:22", book: "Bible", religion: 'christianity' as const },
            { text: "For you created my inmost being; you knit me together in my mother's womb.", reference: "Psalm 139:13", book: "Bible", religion: 'christianity' as const },
            
            // Proverbs
            { text: "Trust in the Lord with all your heart and lean not on your own understanding; in all your ways submit to him, and he will make your paths straight.", reference: "Proverbs 3:5-6", book: "Bible", religion: 'christianity' as const },
            { text: "The fear of the Lord is the beginning of wisdom, and knowledge of the Holy One is understanding.", reference: "Proverbs 9:10", book: "Bible", religion: 'christianity' as const },
            { text: "Many are the plans in a person's heart, but it is the Lord's purpose that prevails.", reference: "Proverbs 19:21", book: "Bible", religion: 'christianity' as const },
            
            // Isaiah
            { text: "But those who hope in the Lord will renew their strength. They will soar on wings like eagles; they will run and not grow weary, they will walk and not be faint.", reference: "Isaiah 40:31", book: "Bible", religion: 'christianity' as const },
            { text: "So do not fear, for I am with you; do not be dismayed, for I am your God. I will strengthen you and help you; I will uphold you with my righteous right hand.", reference: "Isaiah 41:10", book: "Bible", religion: 'christianity' as const },
            { text: "For my thoughts are not your thoughts, neither are your ways my ways, declares the Lord.", reference: "Isaiah 55:8", book: "Bible", religion: 'christianity' as const },
            
            // Jeremiah
            { text: "For I know the plans I have for you, declares the Lord, plans to prosper you and not to harm you, to give you hope and a future.", reference: "Jeremiah 29:11", book: "Bible", religion: 'christianity' as const },
            
            // Matthew
            { text: "Ask and it will be given to you; seek and you will find; knock and the door will be opened to you.", reference: "Matthew 7:7", book: "Bible", religion: 'christianity' as const },
            { text: "Come to me, all you who are weary and burdened, and I will give you rest.", reference: "Matthew 11:28", book: "Bible", religion: 'christianity' as const },
            { text: "And surely I am with you always, to the very end of the age.", reference: "Matthew 28:20", book: "Bible", religion: 'christianity' as const },
            
            // John
            { text: "For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life.", reference: "John 3:16", book: "Bible", religion: 'christianity' as const },
            { text: "I am the way and the truth and the life. No one comes to the Father except through me.", reference: "John 14:6", book: "Bible", religion: 'christianity' as const },
            { text: "Peace I leave with you; my peace I give you. I do not give to you as the world gives. Do not let your hearts be troubled and do not be afraid.", reference: "John 14:27", book: "Bible", religion: 'christianity' as const },
            
            // Romans
            { text: "And we know that in all things God works for the good of those who love him, who have been called according to his purpose.", reference: "Romans 8:28", book: "Bible", religion: 'christianity' as const },
            { text: "If God is for us, who can be against us?", reference: "Romans 8:31", book: "Bible", religion: 'christianity' as const },
            
            // Philippians
            { text: "I can do all this through him who gives me strength.", reference: "Philippians 4:13", book: "Bible", religion: 'christianity' as const },
            { text: "And my God will meet all your needs according to the riches of his glory in Christ Jesus.", reference: "Philippians 4:19", book: "Bible", religion: 'christianity' as const },
            
            // 1 Corinthians
            { text: "Love is patient, love is kind. It does not envy, it does not boast, it is not proud.", reference: "1 Corinthians 13:4", book: "Bible", religion: 'christianity' as const },
            { text: "No temptation has overtaken you except what is common to mankind. And God is faithful; he will not let you be tempted beyond what you can bear.", reference: "1 Corinthians 10:13", book: "Bible", religion: 'christianity' as const }
          ];
          return getNextVerse(bibleVerses, 'christianity');

        case 'islam':
          // Comprehensive Quran verses collection from various surahs
          const quranVerses = [
            // Al-Fatiha (The Opening)
            { text: "In the name of Allah, the Entirely Merciful, the Especially Merciful.", reference: "Surah Al-Fatiha (1:1)", book: "Quran", religion: 'islam' as const },
            { text: "All praise is due to Allah, Lord of the worlds.", reference: "Surah Al-Fatiha (1:2)", book: "Quran", religion: 'islam' as const },
            { text: "Guide us to the straight path.", reference: "Surah Al-Fatiha (1:6)", book: "Quran", religion: 'islam' as const },
            
            // Al-Baqarah (The Cow)
            { text: "And whoever relies upon Allah - then He is sufficient for him. Indeed, Allah will accomplish His purpose.", reference: "Surah At-Talaq (65:3)", book: "Quran", religion: 'islam' as const },
            { text: "So remember Me; I will remember you. And be grateful to Me and do not deny Me.", reference: "Surah Al-Baqarah (2:152)", book: "Quran", religion: 'islam' as const },
            { text: "And it is He who created the heavens and earth in truth.", reference: "Surah Al-An'am (6:73)", book: "Quran", religion: 'islam' as const },
            
            // Popular verses from various surahs
            { text: "And whoever fears Allah - He will make for him a way out.", reference: "Surah At-Talaq (65:2)", book: "Quran", religion: 'islam' as const },
            { text: "Indeed, with hardship comes ease.", reference: "Surah Ash-Sharh (94:6)", book: "Quran", religion: 'islam' as const },
            { text: "And Allah is the best of planners.", reference: "Surah Al-Anfal (8:30)", book: "Quran", religion: 'islam' as const },
            { text: "So be patient. Indeed, the promise of Allah is truth.", reference: "Surah Ar-Rum (30:60)", book: "Quran", religion: 'islam' as const },
            { text: "And Allah would not punish them while you are among them, and Allah would not punish them while they seek forgiveness.", reference: "Surah Al-Anfal (8:33)", book: "Quran", religion: 'islam' as const },
            { text: "Say, He is Allah, the One! Allah, the Eternal, Absolute.", reference: "Surah Al-Ikhlas (112:1-2)", book: "Quran", religion: 'islam' as const },
            { text: "And it is He who sends down rain from heaven, and We produce thereby the vegetation of every kind.", reference: "Surah Al-An'am (6:99)", book: "Quran", religion: 'islam' as const },
            { text: "But whoever relies upon Allah - then He is sufficient for him.", reference: "Surah At-Talaq (65:3)", book: "Quran", religion: 'islam' as const },
            { text: "And whoever does righteous deeds, whether male or female, while being a believer - those will enter Paradise.", reference: "Surah An-Nisa (4:124)", book: "Quran", religion: 'islam' as const },
            { text: "And We made from them leaders guiding by Our command when they were patient and were certain of Our signs.", reference: "Surah As-Sajdah (32:24)", book: "Quran", religion: 'islam' as const },
            { text: "Indeed, Allah will not change the condition of a people until they change what is in themselves.", reference: "Surah Ar-Ra'd (13:11)", book: "Quran", religion: 'islam' as const },
            { text: "And whoever puts their trust in Allah, then He will suffice him.", reference: "Surah At-Talaq (65:3)", book: "Quran", religion: 'islam' as const },
            { text: "Call upon Me; I will respond to you.", reference: "Surah Ghafir (40:60)", book: "Quran", religion: 'islam' as const },
            { text: "And give good tidings to the patient, Who, when disaster strikes them, say, 'Indeed we belong to Allah, and indeed to Him we will return.'", reference: "Surah Al-Baqarah (2:155-156)", book: "Quran", religion: 'islam' as const },
            { text: "And whoever is grateful, his gratitude is only for himself.", reference: "Surah Luqman (31:12)", book: "Quran", religion: 'islam' as const },
            { text: "So remember Me; I will remember you.", reference: "Surah Al-Baqarah (2:152)", book: "Quran", religion: 'islam' as const },
            { text: "And Allah is with the patient.", reference: "Surah Al-Baqarah (2:153)", book: "Quran", religion: 'islam' as const },
            { text: "And seek help through patience and prayer.", reference: "Surah Al-Baqarah (2:45)", book: "Quran", religion: 'islam' as const },
            { text: "So which of the favors of your Lord would you deny?", reference: "Surah Ar-Rahman (55:13)", book: "Quran", religion: 'islam' as const }
          ];
          
          // Try API first, fallback to local collection
          try {
            const randomAyahNumber = Math.floor(Math.random() * 6236) + 1; // 6236 total ayahs
            const quranResponse = await fetch(`https://api.alquran.cloud/v1/ayah/${randomAyahNumber}/en.sahih`);
            if (quranResponse.ok) {
              const quranData = await quranResponse.json();
              if (quranData.data && quranData.data.text) {
                return {
                  text: quranData.data.text.trim(),
                  reference: `Surah ${quranData.data.surah.englishName} (${quranData.data.surah.number}:${quranData.data.numberInSurah})`,
                  book: 'Quran',
                  religion: 'islam'
                };
              }
            }
          } catch (error) {
            console.log('Quran API unavailable, using curated collection');
          }
          
          return getNextVerse(quranVerses, 'islam');

        case 'judaism':
          // Comprehensive Tanakh verses collection from various books
          const jewishVerses = [
            // Torah (Five Books of Moses)
            { text: "In the beginning God created the heavens and the earth.", reference: "Genesis 1:1", book: "Tanakh", religion: 'judaism' as const },
            { text: "The Lord will fight for you; you need only to be still.", reference: "Exodus 14:14", book: "Tanakh", religion: 'judaism' as const },
            { text: "Hear, O Israel: The Lord our God, the Lord is one.", reference: "Deuteronomy 6:4", book: "Tanakh", religion: 'judaism' as const },
            { text: "Be strong and courageous! Do not be afraid or discouraged. For the Lord your God is with you wherever you go.", reference: "Joshua 1:9", book: "Tanakh", religion: 'judaism' as const },
            
            // Psalms
            { text: "The Lord is my shepherd, I lack nothing.", reference: "Psalm 23:1", book: "Tanakh", religion: 'judaism' as const },
            { text: "The Lord is my light and my salvation—whom shall I fear?", reference: "Psalm 27:1", book: "Tanakh", religion: 'judaism' as const },
            { text: "Cast your cares on the Lord and he will sustain you.", reference: "Psalm 55:22", book: "Tanakh", religion: 'judaism' as const },
            { text: "Trust in the Lord with all your heart and lean not on your own understanding.", reference: "Proverbs 3:5", book: "Tanakh", religion: 'judaism' as const },
            { text: "For I know the plans I have for you, declares the Lord, plans to prosper you and not to harm you.", reference: "Jeremiah 29:11", book: "Tanakh", religion: 'judaism' as const },
            { text: "The Lord your God is with you, the Mighty Warrior who saves.", reference: "Zephaniah 3:17", book: "Tanakh", religion: 'judaism' as const },
            
            // Wisdom Literature
            { text: "The fear of the Lord is the beginning of wisdom.", reference: "Proverbs 9:10", book: "Tanakh", religion: 'judaism' as const },
            { text: "A time to weep and a time to laugh, a time to mourn and a time to dance.", reference: "Ecclesiastes 3:4", book: "Tanakh", religion: 'judaism' as const },
            { text: "Many are the plans in a person's heart, but it is the Lord's purpose that prevails.", reference: "Proverbs 19:21", book: "Tanakh", religion: 'judaism' as const },
            { text: "The righteous cry out, and the Lord hears them; he delivers them from all their troubles.", reference: "Psalm 34:17", book: "Tanakh", religion: 'judaism' as const },
            { text: "Commit your way to the Lord; trust in him and he will do this.", reference: "Psalm 37:5", book: "Tanakh", religion: 'judaism' as const },
            
            // Prophets
            { text: "He has shown you, O mortal, what is good. And what does the Lord require of you? To act justly and to love mercy and to walk humbly with your God.", reference: "Micah 6:8", book: "Tanakh", religion: 'judaism' as const },
            { text: "But those who hope in the Lord will renew their strength.", reference: "Isaiah 40:31", book: "Tanakh", religion: 'judaism' as const },
            { text: "Do not fear, for I am with you; do not be dismayed, for I am your God.", reference: "Isaiah 41:10", book: "Tanakh", religion: 'judaism' as const }
          ];
          return getNextVerse(jewishVerses, 'judaism');

        case 'hinduism':
          // Comprehensive Hindu scriptures collection
          const hinduVerses = [
            // Bhagavad Gita - Core Teachings
            { text: "You have a right to perform your prescribed duty, but never to the fruits of action.", reference: "Bhagavad Gita 2.47", book: "Bhagavad Gita", religion: 'hinduism' as const },
            { text: "The soul is neither born, and nor does it die. It is not slain when the body is slain.", reference: "Bhagavad Gita 2.20", book: "Bhagavad Gita", religion: 'hinduism' as const },
            { text: "When meditation is mastered, the mind is unwavering like the flame of a lamp in a windless place.", reference: "Bhagavad Gita 6.19", book: "Bhagavad Gita", religion: 'hinduism' as const },
            { text: "Whatever you do, do as an offering to the Divine.", reference: "Bhagavad Gita 9.27", book: "Bhagavad Gita", religion: 'hinduism' as const },
            { text: "Those who see the Divine in all beings achieve the highest goal.", reference: "Bhagavad Gita 6.29", book: "Bhagavad Gita", religion: 'hinduism' as const },
            { text: "Better is one's own dharma, though imperfectly performed, than the dharma of another well performed.", reference: "Bhagavad Gita 3.35", book: "Bhagavad Gita", religion: 'hinduism' as const },
            { text: "One who sees inaction in action, and action in inaction, is intelligent among men.", reference: "Bhagavad Gita 4.18", book: "Bhagavad Gita", religion: 'hinduism' as const },
            { text: "The wise see that there is action in the midst of inaction and inaction in the midst of action.", reference: "Bhagavad Gita 4.18", book: "Bhagavad Gita", religion: 'hinduism' as const },
            
            // Upanishads
            { text: "That thou art (Tat tvam asi) - You are That.", reference: "Chandogya Upanishad", book: "Upanishads", religion: 'hinduism' as const },
            { text: "The Self is one. Unmoving, it moves faster than the mind.", reference: "Isha Upanishad", book: "Upanishads", religion: 'hinduism' as const },
            { text: "From joy all beings have come, by joy they all live, and unto joy they all return.", reference: "Taittiriya Upanishad", book: "Upanishads", religion: 'hinduism' as const },
            { text: "Truth alone triumphs, not falsehood.", reference: "Mundaka Upanishad", book: "Upanishads", religion: 'hinduism' as const },
            
            // Vedas
            { text: "May all beings be happy and free.", reference: "Rig Veda", book: "Vedas", religion: 'hinduism' as const },
            { text: "Let noble thoughts come from every side.", reference: "Rig Veda 1.89.1", book: "Vedas", religion: 'hinduism' as const },
            { text: "The universe is the creation of the Supreme Power meant for the benefit of all creation.", reference: "Isha Upanishad", book: "Vedas", religion: 'hinduism' as const }
          ];
          return getNextVerse(hinduVerses, 'hinduism');

        case 'buddhism':
          // Comprehensive Buddhist scriptures collection
          const buddhistVerses = [
            // Dhammapada
            { text: "Hatred does not cease by hatred, but only by love; this is the eternal rule.", reference: "Dhammapada 1.5", book: "Dhammapada", religion: 'buddhism' as const },
            { text: "Better than a thousand hollow words, is one word that brings peace.", reference: "Dhammapada 8.100", book: "Dhammapada", religion: 'buddhism' as const },
            { text: "All that we are is the result of what we have thought.", reference: "Dhammapada 1.1", book: "Dhammapada", religion: 'buddhism' as const },
            { text: "Thousands of candles can be lighted from a single candle, and the life of the candle will not be shortened. Happiness never decreases by being shared.", reference: "Dhammapada", book: "Dhammapada", religion: 'buddhism' as const },
            { text: "You yourself must strive. The Buddhas only point the way.", reference: "Dhammapada 20.4", book: "Dhammapada", religion: 'buddhism' as const },
            
            // Core Buddha Teachings
            { text: "All conditioned things are impermanent. Work out your salvation with diligence.", reference: "Buddha's Last Words", book: "Digha Nikaya", religion: 'buddhism' as const },
            { text: "Peace comes from within. Do not seek it without.", reference: "Buddha", book: "Buddhist Teachings", religion: 'buddhism' as const },
            { text: "The mind is everything. What you think you become.", reference: "Buddha", book: "Buddhist Teachings", religion: 'buddhism' as const },
            { text: "Three things cannot be long hidden: the sun, the moon, and the truth.", reference: "Buddha", book: "Buddhist Teachings", religion: 'buddhism' as const },
            { text: "No one saves us but ourselves. No one can and no one may. We ourselves must walk the path.", reference: "Buddha", book: "Buddhist Teachings", religion: 'buddhism' as const },
            
            // Suttas
            { text: "Do not believe in anything simply because you have heard it. Test it through reason and experience.", reference: "Kalama Sutta", book: "Anguttara Nikaya", religion: 'buddhism' as const },
            { text: "Just as a mother would protect her only child with her life, even so let one cultivate a boundless love towards all beings.", reference: "Metta Sutta", book: "Sutta Nipata", religion: 'buddhism' as const },
            { text: "Better it is to live one day seeing the rise and fall of things than to live a hundred years without ever seeing the rise and fall of things.", reference: "Dhammapada 8.113", book: "Dhammapada", religion: 'buddhism' as const },
            
            // Four Noble Truths & Eightfold Path
            { text: "The root of suffering is attachment.", reference: "Four Noble Truths", book: "Buddhist Teachings", religion: 'buddhism' as const },
            { text: "Right understanding is the lamp to light the way.", reference: "Eightfold Path", book: "Buddhist Teachings", religion: 'buddhism' as const },
            { text: "Meditation brings wisdom; lack of meditation leaves ignorance.", reference: "Buddha", book: "Buddhist Teachings", religion: 'buddhism' as const }
          ];
          return getNextVerse(buddhistVerses, 'buddhism');

        default:
          return null;
      }
    } catch (error) {
      console.log(`Failed to fetch ${religion} verse from API, using local fallback`);
      
      // Fallback to local verses if API fails
      if (religion !== 'none') {
        const verses = religiousVerses[religion];
        if (verses && verses.length > 0) {
          return getNextVerse(verses, religion);
        }
      }
    }
    return null;
  };

  const showInspiration = async () => {
    if (contentType === 'religious' && selectedReligion !== 'none') {
      // Show religious verse from API or expanded local collection
      const verse = await fetchReligiousVerseFromAPI(selectedReligion);
      if (verse) {
        setCurrentVerse(verse);
        setCurrentQuote(null);
      }
    } else {
      // Show motivational quote
      let quote: InspirationQuote | null = null;
      
      if (useQuoteAPI) {
        quote = await fetchQuoteFromAPI();
      }
      
      if (!quote) {
        // Fallback to local quotes
        quote = getNextQuote(inspirationalQuotes);
      }
      
      setCurrentQuote(quote);
      setCurrentVerse(null);
    }

    setShowOverlay(true);

    // Play background music if enabled
    if (soundEnabled) {
      playBackgroundMusic();
    }

    // Auto-hide after 10 seconds (increased for religious verses)
    setTimeout(() => {
      setShowOverlay(false);
    }, 10000);
  };

  const playBackgroundMusic = () => {
    try {
      // Create a longer, more substantial background music using Web Audio API
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      // Create multiple oscillators for a richer sound
      const createTone = (frequency: number, startTime: number, duration: number, volume: number = 0.1) => {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.setValueAtTime(frequency, startTime);
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0, startTime);
        gainNode.gain.linearRampToValueAtTime(volume, startTime + 0.1);
        gainNode.gain.linearRampToValueAtTime(volume * 0.7, startTime + duration - 0.5);
        gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        
        oscillator.start(startTime);
        oscillator.stop(startTime + duration);
        
        return { oscillator, gainNode };
      };

      // Create a spiritual/inspirational chord progression
      const now = audioContext.currentTime;
      const noteDuration = 1.5;
      const totalDuration = 8; // 8 seconds of music
      
      // Peaceful chord progression (C major - Am - F - G)
      // C Major chord (C-E-G)
      createTone(261.63, now, noteDuration * 2, 0.08); // C4
      createTone(329.63, now, noteDuration * 2, 0.06); // E4
      createTone(392.00, now, noteDuration * 2, 0.05); // G4
      
      // A Minor chord (A-C-E)
      createTone(220.00, now + noteDuration, noteDuration * 2, 0.08); // A3
      createTone(261.63, now + noteDuration, noteDuration * 2, 0.06); // C4
      createTone(329.63, now + noteDuration, noteDuration * 2, 0.05); // E4
      
      // F Major chord (F-A-C)
      createTone(174.61, now + noteDuration * 2, noteDuration * 2, 0.08); // F3
      createTone(220.00, now + noteDuration * 2, noteDuration * 2, 0.06); // A3
      createTone(261.63, now + noteDuration * 2, noteDuration * 2, 0.05); // C4
      
      // G Major chord (G-B-D)
      createTone(196.00, now + noteDuration * 3, noteDuration * 2, 0.08); // G3
      createTone(246.94, now + noteDuration * 3, noteDuration * 2, 0.06); // B3
      createTone(293.66, now + noteDuration * 3, noteDuration * 2, 0.05); // D4
      
      // Return to C Major for resolution
      createTone(261.63, now + noteDuration * 4, noteDuration * 2, 0.08); // C4
      createTone(329.63, now + noteDuration * 4, noteDuration * 2, 0.06); // E4
      createTone(392.00, now + noteDuration * 4, noteDuration * 2, 0.05); // G4
      
      // Add subtle percussion/rhythm
      const createPercussion = (startTime: number, intensity: number = 0.03) => {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.setValueAtTime(60, startTime);
        oscillator.type = 'triangle';
        
        gainNode.gain.setValueAtTime(0, startTime);
        gainNode.gain.linearRampToValueAtTime(intensity, startTime + 0.01);
        gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + 0.15);
        
        oscillator.start(startTime);
        oscillator.stop(startTime + 0.15);
      };
      
      // Add gentle percussion beats every half second
      for (let i = 0; i < totalDuration * 2; i++) {
        const intensity = i % 4 === 0 ? 0.04 : 0.02; // Accent every 2 seconds
        createPercussion(now + (i * 0.5), intensity);
      }
      
      // Add high frequency sparkle sounds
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

  const getCategoryColor = (category: string) => {
    const colors = {
      motivation: 'from-blue-500 to-purple-600',
      success: 'from-green-500 to-emerald-600',
      perseverance: 'from-orange-500 to-red-600',
      growth: 'from-purple-500 to-pink-600',
      leadership: 'from-indigo-500 to-blue-600'
    };
    return colors[category as keyof typeof colors] || 'from-blue-500 to-purple-600';
  };

  const getReligionColor = (religion: string) => {
    const colors = {
      christianity: 'from-blue-600 to-indigo-700',
      islam: 'from-emerald-600 to-teal-700',
      judaism: 'from-amber-600 to-orange-700',
      hinduism: 'from-orange-600 to-red-700',
      buddhism: 'from-purple-600 to-indigo-700'
    };
    return colors[religion as keyof typeof colors] || 'from-gray-600 to-slate-700';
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

  return (
    <>
      {/* Control Panel */}
      <div className="p-4 bg-[rgba(44,62,80,0.98)] rounded-xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-yellow-500" />
              Daily Inspiration
            </h3>
            <p className="text-sm text-gray-400">
              Motivational overlays during periods of inactivity
            </p>
          </div>
          <button
            onClick={() => {
              const newActive = !isActive;
              onToggle(newActive);
              // Save to localStorage for global service
              try {
                localStorage.setItem('dailyInspiration_active', newActive.toString());
                // Notify global service of settings change
                window.dispatchEvent(new CustomEvent('dailyInspirationSettingsChanged'));
              } catch {}
            }}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              isActive ? 'bg-blue-600' : 'bg-gray-700 dark:bg-gray-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-purple-400 transition-transform ${
                isActive ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {isActive && (
          <div className="space-y-4">
            {/* Content Type Selection */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setContentType('quotes');
                  try {
                    localStorage.setItem('dailyInspiration_contentType', 'quotes');
                    window.dispatchEvent(new CustomEvent('dailyInspirationSettingsChanged'));
                  } catch {}
                }}
                className={`p-3 rounded-lg text-sm font-medium transition-colors ${
                  contentType === 'quotes'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
                }`}
              >
                Motivational Quotes
              </button>
              <button
                onClick={() => {
                  setContentType('religious');
                  try {
                    localStorage.setItem('dailyInspiration_contentType', 'religious');
                    window.dispatchEvent(new CustomEvent('dailyInspirationSettingsChanged'));
                  } catch {}
                }}
                className={`p-3 rounded-lg text-sm font-medium transition-colors ${
                  contentType === 'religious'
                    ? 'bg-purple-600 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
                }`}
              >
                Religious Verses
              </button>
            </div>

            {/* Quote API Toggle */}
            {contentType === 'quotes' && (
              <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-300">
                    Use Online Quote Library (1000+ quotes)
                  </span>
                </div>
                <button
                  onClick={() => {
                    const newValue = !useQuoteAPI;
                    setUseQuoteAPI(newValue);
                    try {
                      localStorage.setItem('dailyInspiration_useAPI', newValue.toString());
                      window.dispatchEvent(new CustomEvent('dailyInspirationSettingsChanged'));
                    } catch {}
                  }}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                    useQuoteAPI ? 'bg-blue-600' : 'bg-gray-700 dark:bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-purple-400 transition-transform ${
                      useQuoteAPI ? 'translate-x-5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            )}

            {/* Religion Selection */}
            {contentType === 'religious' && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300">
                  Select Your Faith
                </label>
                <select
                  value={selectedReligion}
                  onChange={(e) => {
                    const newReligion = e.target.value as ReligionType;
                    setSelectedReligion(newReligion);
                    try {
                      localStorage.setItem('dailyInspiration_religion', newReligion);
                      window.dispatchEvent(new CustomEvent('dailyInspirationSettingsChanged'));
                    } catch {}
                  }}
                  className="w-full p-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm"
                >
                  <option value="none">Choose Religion</option>
                  <option value="christianity">✝ Christianity (Bible)</option>
                  <option value="islam">☪ Islam (Quran)</option>
                  <option value="judaism">✡ Judaism (Tanakh)</option>
                  <option value="hinduism">🕉 Hinduism (Bhagavad Gita)</option>
                  <option value="buddhism">☸ Buddhism (Dhammapada)</option>
                </select>
              </div>
            )}

            {/* Prayer Reminders Setting */}
            <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
              <div className="flex items-center gap-2">
                <div className="text-lg">🙏</div>
                <div>
                  <span className="text-sm text-gray-300 font-medium">
                    Prayer Time Reminders
                  </span>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    {selectedReligion !== 'none' ? `Get notified for ${selectedReligion} prayer times` : 'Select religion to enable'}
                  </div>
                </div>
              </div>
              <button
                disabled={selectedReligion === 'none'}
                onClick={() => {
                  const newValue = !prayerRemindersEnabled;
                  setPrayerRemindersEnabled(newValue);
                  try {
                    localStorage.setItem('dailyInspiration_prayerReminders', newValue.toString());
                    window.dispatchEvent(new CustomEvent('dailyInspirationSettingsChanged'));
                  } catch {}
                }}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  prayerRemindersEnabled && selectedReligion !== 'none' 
                    ? 'bg-purple-600' 
                    : 'bg-gray-700 dark:bg-gray-700'
                } ${selectedReligion === 'none' ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-purple-400 transition-transform ${
                    prayerRemindersEnabled ? 'translate-x-5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Sound Setting */}
            <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
              <div className="flex items-center gap-2">
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-green-500" />
                ) : (
                  <VolumeX className="w-4 h-4 text-gray-400" />
                )}
                <span className="text-sm text-gray-300">
                  Background Music
                </span>
              </div>
              <button
                onClick={() => {
                  const newValue = !soundEnabled;
                  setSoundEnabled(newValue);
                  try {
                    localStorage.setItem('dailyInspiration_sound', newValue.toString());
                    window.dispatchEvent(new CustomEvent('dailyInspirationSettingsChanged'));
                  } catch {}
                }}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  soundEnabled ? 'bg-green-600' : 'bg-gray-700 dark:bg-gray-700'
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-purple-400 transition-transform ${
                    soundEnabled ? 'translate-x-5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Test Button */}
            <button
              onClick={showInspiration}
              disabled={contentType === 'religious' && selectedReligion === 'none'}
              className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-lg transition-colors text-sm"
            >
              Test {contentType === 'religious' ? 'Religious Verse' : 'Inspiration'} Overlay
            </button>

            {/* Info Box */}
            <div className="text-xs text-gray-500 dark:text-gray-400 bg-blue-900/20 p-3 rounded border-l-2 border-blue-400">
              <strong>How it works:</strong> After 30 seconds of inactivity, 
              {contentType === 'religious' 
                ? ` a verse from the complete ${selectedReligion === 'christianity' ? 'Bible' : selectedReligion === 'islam' ? 'Quran (114 Surahs)' : selectedReligion === 'judaism' ? 'Tanakh' : selectedReligion === 'hinduism' ? 'Bhagavad Gita' : selectedReligion === 'buddhism' ? 'Buddhist Scriptures' : 'religious text'} will appear as a full-screen overlay with random gradient backgrounds and peaceful music.`
                : ` a motivational quote${useQuoteAPI ? ' from our online library of 1000+ quotes' : ''} will appear as a full-screen overlay with random gradient backgrounds and harmonious background music.`
              } {prayerRemindersEnabled && selectedReligion !== 'none' && (
                <><br/><strong>Prayer Reminders:</strong> You'll also get prayer time notifications based on your selected religion with timezone detection.</>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Full-Screen Inspiration Overlay */}
      {showOverlay && (currentQuote || currentVerse) && (
        <div className="fixed inset-0 z-40 flex items-center justify-center">
          {/* Animated Background */}
          {currentQuote && (
            <div className={`absolute inset-0 bg-gradient-to-br ${getCategoryColor(currentQuote.category)} opacity-90 animate-pulse`} />
          )}
          {currentVerse && (
            <div className={`absolute inset-0 bg-gradient-to-br ${getReligionColor(currentVerse.religion)} opacity-90 animate-pulse`} />
          )}
          
          {/* Transparent Overlay */}
          <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" />
          
          {/* Content */}
          <div className="relative z-10 text-center text-white px-8 max-w-5xl mx-auto animate-fadeIn">
            {/* Icon/Symbol */}
            <div className="mb-8">
              {currentQuote && <Sparkles className="w-16 h-16 mx-auto mb-6 animate-bounce opacity-80" />}
              {currentVerse && (
                <div className="text-6xl mb-6 animate-bounce opacity-80">
                  {getReligionSymbol(currentVerse.religion)}
                </div>
              )}
            </div>
            
            {/* Quote Content */}
            {currentQuote && (
              <>
                <blockquote className="text-2xl md:text-4xl lg:text-5xl font-light leading-relaxed mb-8 drop-shadow-lg">
                  "{currentQuote.text}"
                </blockquote>
                
                <cite className="text-lg md:text-xl font-medium opacity-90 drop-shadow">
                  — {currentQuote.author}
                </cite>
                
                <div className="mt-8 flex items-center justify-center gap-4">
                  <div className="inline-block px-4 py-2 bg-white/20 rounded-full backdrop-blur-sm">
                    <span className="text-sm font-medium capitalize">{currentQuote.category}</span>
                  </div>
                  {currentQuote.source && (
                    <div className="inline-block px-4 py-2 bg-white/10 rounded-full backdrop-blur-sm">
                      <span className="text-xs opacity-75">{currentQuote.source}</span>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Religious Verse Content */}
            {currentVerse && (
              <>
                <blockquote className="text-xl md:text-3xl lg:text-4xl font-light leading-relaxed mb-8 drop-shadow-lg">
                  "{currentVerse.text}"
                </blockquote>
                
                <cite className="text-lg md:text-xl font-medium opacity-90 drop-shadow">
                  {currentVerse.reference}
                </cite>
                
                <div className="mt-8 inline-block px-4 py-2 bg-white/20 rounded-full backdrop-blur-sm">
                  <span className="text-sm font-medium">{currentVerse.book}</span>
                </div>
              </>
            )}
          </div>

          {/* Close Button */}
          <button
            onClick={closeOverlay}
            className="absolute top-6 right-6 p-2 bg-white/20 hover:bg-white/30 rounded-full backdrop-blur-sm transition-colors z-20"
          >
            <X className="w-6 h-6 text-white" />
          </button>

          {/* Floating Particles Animation */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {Array.from({ length: 20 }).map((_, i) => (
              <div
                key={i}
                className="absolute w-2 h-2 bg-white/30 rounded-full animate-float"
                style={{
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 100}%`,
                  animationDelay: `${Math.random() * 5}s`,
                  animationDuration: `${3 + Math.random() * 4}s`
                }}
              />
            ))}
          </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{
        __html: `
          @keyframes fadeIn {
            from { opacity: 0; transform: translateY(20px); }
            to { opacity: 1; transform: translateY(0); }
          }
          
          @keyframes float {
            0%, 100% { transform: translateY(0px) rotate(0deg); }
            33% { transform: translateY(-20px) rotate(120deg); }
            66% { transform: translateY(10px) rotate(240deg); }
          }
          
          .animate-fadeIn {
            animation: fadeIn 0.8s ease-out;
          }
          
          .animate-float {
            animation: float 4s ease-in-out infinite;
          }
        `
      }} />
    </>
  );
};

export default DailyInspiration;