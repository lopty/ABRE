import React from 'react';
import { motion } from 'framer-motion';
import PremiumIcon from './PremiumIcon';

// Import different icon libraries
import { 
  ChartBarIcon, 
  UserGroupIcon, 
  DocumentCheckIcon,
  CogIcon,
  HomeIcon,
  DocumentTextIcon,
  CalendarIcon,
  ChatBubbleBottomCenterTextIcon,
  TrophyIcon,
  BuildingOfficeIcon
} from '@heroicons/react/24/outline';

import {
  Users,
  Activity,
  BarChart3,
  Settings,
  MessageSquare,
  Calendar,
  Trophy,
  Building,
  Target,
  Zap
} from 'lucide-react';

import {
  FaUsers,
  FaChartLine,
  FaTasks,
  FaCog,
  FaHome,
  FaCalendarAlt,
  FaComments,
  FaTrophy,
  FaBuilding,
  FaBullseye
} from 'react-icons/fa';

import {
  HiOutlineUsers,
  HiOutlineChartBar,
  HiOutlineCog,
  HiOutlineHome,
  HiOutlineCalendar
} from 'react-icons/hi2';

interface IconDemoProps {
  title: string;
  description: string;
}

export const IconShowcase: React.FC<IconDemoProps> = ({ title, description }) => {
  const iconSets = [
    {
      name: 'Heroicons (Tailwind)',
      description: 'Clean, modern outline icons',
      icons: [
        { icon: UserGroupIcon, name: 'Users' },
        { icon: ChartBarIcon, name: 'Analytics' },
        { icon: DocumentCheckIcon, name: 'Tasks' },
        { icon: CogIcon, name: 'Settings' },
        { icon: HomeIcon, name: 'Home' },
        { icon: CalendarIcon, name: 'Calendar' },
        { icon: ChatBubbleBottomCenterTextIcon, name: 'Messages' },
        { icon: TrophyIcon, name: 'Gamification' },
        { icon: BuildingOfficeIcon, name: 'Organization' },
        { icon: DocumentTextIcon, name: 'Reports' }
      ]
    },
    {
      name: 'Lucide React (Current)',
      description: 'Consistent, lightweight SVG icons',
      icons: [
        { icon: Users, name: 'Users' },
        { icon: BarChart3, name: 'Analytics' },
        { icon: Activity, name: 'Tasks' },
        { icon: Settings, name: 'Settings' },
        { icon: MessageSquare, name: 'Messages' },
        { icon: Calendar, name: 'Calendar' },
        { icon: Trophy, name: 'Gamification' },
        { icon: Building, name: 'Organization' },
        { icon: Target, name: 'Reports' },
        { icon: Zap, name: 'Performance' }
      ]
    },
    {
      name: 'React Icons (FontAwesome)',
      description: 'Popular, recognizable icon designs',
      icons: [
        { icon: FaUsers, name: 'Users' },
        { icon: FaChartLine, name: 'Analytics' },
        { icon: FaTasks, name: 'Tasks' },
        { icon: FaCog, name: 'Settings' },
        { icon: FaHome, name: 'Home' },
        { icon: FaCalendarAlt, name: 'Calendar' },
        { icon: FaComments, name: 'Messages' },
        { icon: FaTrophy, name: 'Gamification' },
        { icon: FaBuilding, name: 'Organization' },
        { icon: FaBullseye, name: 'Reports' }
      ]
    },
    {
      name: 'Heroicons v2 (Modern)',
      description: 'Latest Heroicons with enhanced design',
      icons: [
        { icon: HiOutlineUsers, name: 'Users' },
        { icon: HiOutlineChartBar, name: 'Analytics' },
        { icon: HiOutlineCog, name: 'Settings' },
        { icon: HiOutlineHome, name: 'Home' },
        { icon: HiOutlineCalendar, name: 'Calendar' }
      ]
    }
  ];

  const variants = ['default', 'gradient', 'microsoft', 'outline'] as const;

  return (
    <div className="p-8 bg-gray-900 rounded-xl space-y-8">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-white mb-2">{title}</h2>
        <p className="text-gray-400">{description}</p>
      </div>

      {iconSets.map((set, setIndex) => (
        <motion.div
          key={set.name}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: setIndex * 0.1 }}
          className="space-y-4"
        >
          <div>
            <h3 className="text-xl font-semibold text-white">{set.name}</h3>
            <p className="text-sm text-gray-400">{set.description}</p>
          </div>

          {variants.map((variant) => (
            <div key={variant} className="space-y-2">
              <h4 className="text-sm font-medium text-gray-300 capitalize">
                {variant} Style
              </h4>
              <div className="grid grid-cols-5 md:grid-cols-10 gap-4 p-4 bg-gray-800 rounded-lg">
                {set.icons.map((iconItem, index) => (
                  <motion.div
                    key={iconItem.name}
                    whileHover={{ scale: 1.1 }}
                    className="flex flex-col items-center space-y-1 p-2 rounded-lg hover:bg-white dark:hover:bg-gray-700 transition-colors"
                  >
                    <PremiumIcon 
                      icon={iconItem.icon} 
                      variant={variant}
                      size="lg"
                    />
                    <span className="text-xs text-gray-400 text-center">
                      {iconItem.name}
                    </span>
                  </motion.div>
                ))}
              </div>
            </div>
          ))}
        </motion.div>
      ))}

      <div className="mt-8 p-6 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-xl">
        <h3 className="text-lg font-semibold text-white mb-2">
          Premium Icon Enhancement Options
        </h3>
        <div className="grid md:grid-cols-2 gap-4 text-sm text-gray-300">
          <div>
            <h4 className="font-medium mb-1">Available Libraries:</h4>
            <ul className="space-y-1">
              <li>• Heroicons - Tailwind's official icon set</li>
              <li>• React Icons - 40+ popular icon libraries</li>
              <li>• Phosphor Icons - Modern, flexible designs</li>
              <li>• Tabler Icons - 4,000+ free SVG icons</li>
            </ul>
          </div>
          <div>
            <h4 className="font-medium mb-1">Enhancement Features:</h4>
            <ul className="space-y-1">
              <li>• Microsoft-inspired gradients</li>
              <li>• Hover animations and transitions</li>
              <li>• Multiple size variants</li>
              <li>• Brand-consistent styling</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IconShowcase;