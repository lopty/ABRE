import { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';

interface AsusKpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  onClick?: () => void;
}

export default function AsusKpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  trendValue,
  onClick
}: AsusKpiCardProps) {
  return (
    <Card 
      onClick={onClick}
      data-testid={`kpi-card-${title.toLowerCase().replace(/\s+/g, '-')}`}
      className="bg-[#1A1A1A] hover:bg-[#2A2A2A] border-[#2E2E2E] cursor-pointer transition-all duration-200 p-5 rounded-md group"
      style={{ borderRadius: '6px' }}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="p-2 bg-[#242424] rounded-md">
          <Icon className="w-5 h-5 text-purple-400" />
        </div>
        {trend && trendValue && (
          <span className={`text-xs font-medium ${
            trend === 'up' ? 'text-green-400' : 
            trend === 'down' ? 'text-red-400' : 
            'text-gray-400'
          }`}>
            {trendValue}
          </span>
        )}
      </div>
      
      <div>
        <h3 className="text-sm font-medium text-[#A0A0A0] mb-2">
          {title}
        </h3>
        <p className="text-3xl font-semibold text-white mb-1">
          {value}
        </p>
        {subtitle && (
          <p className="text-xs text-[#707070]">
            {subtitle}
          </p>
        )}
      </div>
    </Card>
  );
}
