import React, { useState } from 'react';
import { Calendar, ChevronDown, Clock } from 'lucide-react';
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear, subDays, subWeeks, subMonths, subYears } from 'date-fns';

export interface TimeRange {
  startDate: Date;
  endDate: Date;
  label: string;
}

interface TimeFilterProps {
  onTimeRangeChange: (timeRange: TimeRange) => void;
  currentRange?: TimeRange;
}

const TimeFilter: React.FC<TimeFilterProps> = ({ onTimeRangeChange, currentRange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState('this-month');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [showCustom, setShowCustom] = useState(false);

  const presetRanges = [
    {
      id: 'today',
      label: 'Today',
      getRange: () => ({
        startDate: startOfDay(new Date()),
        endDate: endOfDay(new Date()),
        label: 'Today'
      })
    },
    {
      id: 'yesterday',
      label: 'Yesterday',
      getRange: () => {
        const yesterday = subDays(new Date(), 1);
        return {
          startDate: startOfDay(yesterday),
          endDate: endOfDay(yesterday),
          label: 'Yesterday'
        };
      }
    },
    {
      id: 'this-week',
      label: 'This Week',
      getRange: () => ({
        startDate: startOfWeek(new Date(), { weekStartsOn: 1 }),
        endDate: endOfWeek(new Date(), { weekStartsOn: 1 }),
        label: 'This Week'
      })
    },
    {
      id: 'last-week',
      label: 'Last Week',
      getRange: () => {
        const lastWeek = subWeeks(new Date(), 1);
        return {
          startDate: startOfWeek(lastWeek, { weekStartsOn: 1 }),
          endDate: endOfWeek(lastWeek, { weekStartsOn: 1 }),
          label: 'Last Week'
        };
      }
    },
    {
      id: 'this-month',
      label: 'This Month',
      getRange: () => ({
        startDate: startOfMonth(new Date()),
        endDate: endOfMonth(new Date()),
        label: 'This Month'
      })
    },
    {
      id: 'last-month',
      label: 'Last Month',
      getRange: () => {
        const lastMonth = subMonths(new Date(), 1);
        return {
          startDate: startOfMonth(lastMonth),
          endDate: endOfMonth(lastMonth),
          label: 'Last Month'
        };
      }
    },
    {
      id: 'this-year',
      label: 'This Year',
      getRange: () => ({
        startDate: startOfYear(new Date()),
        endDate: endOfYear(new Date()),
        label: 'This Year'
      })
    },
    {
      id: 'last-year',
      label: 'Last Year',
      getRange: () => {
        const lastYear = subYears(new Date(), 1);
        return {
          startDate: startOfYear(lastYear),
          endDate: endOfYear(lastYear),
          label: 'Last Year'
        };
      }
    },
    {
      id: 'last-30-days',
      label: 'Last 30 Days',
      getRange: () => ({
        startDate: startOfDay(subDays(new Date(), 30)),
        endDate: endOfDay(new Date()),
        label: 'Last 30 Days'
      })
    },
    {
      id: 'last-90-days',
      label: 'Last 90 Days',
      getRange: () => ({
        startDate: startOfDay(subDays(new Date(), 90)),
        endDate: endOfDay(new Date()),
        label: 'Last 90 Days'
      })
    },
    {
      id: 'all-time',
      label: 'All Time',
      getRange: () => ({
        startDate: new Date('2020-01-01'), // Far back date to capture all data
        endDate: endOfDay(new Date()),
        label: 'All Time'
      })
    }
  ];

  const handlePresetSelect = (preset: any) => {
    const range = preset.getRange();
    setSelectedPreset(preset.id);
    setShowCustom(false);
    onTimeRangeChange(range);
    setIsOpen(false);
  };

  const handleCustomDateApply = () => {
    if (customStartDate && customEndDate) {
      const startDate = startOfDay(new Date(customStartDate));
      const endDate = endOfDay(new Date(customEndDate));
      
      if (startDate <= endDate) {
        const range = {
          startDate,
          endDate,
          label: `${format(startDate, 'MMM d, yyyy')} - ${format(endDate, 'MMM d, yyyy')}`
        };
        setSelectedPreset('custom');
        onTimeRangeChange(range);
        setIsOpen(false);
      }
    }
  };

  const getCurrentLabel = () => {
    if (currentRange) {
      return currentRange.label;
    }
    const preset = presetRanges.find(p => p.id === selectedPreset);
    return preset ? preset.label : 'This Month';
  };

  // Initialize with "This Month" if no current range
  React.useEffect(() => {
    if (!currentRange) {
      const thisMonth = presetRanges.find(p => p.id === 'this-month');
      if (thisMonth) {
        onTimeRangeChange(thisMonth.getRange());
      }
    }
  }, []);

  return (
    <div className="relative z-[10000]">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="meta-btn-secondary flex items-center gap-2"
      >
        <Calendar className="h-4 w-4" style={{ color: 'var(--accent-color)' }} strokeWidth={1.5} />
        <span style={{ 
          fontSize: '14px',
          fontWeight: '500',
          color: 'var(--primary-text-color)'
        }}>
          {getCurrentLabel()}
        </span>
        <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} style={{ color: 'var(--secondary-text-color)' }} strokeWidth={1.5} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-2 w-80 bg-gray-800 border border-gray-700 rounded-lg shadow-lg z-[10001]">
          <div className="p-4">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-5 h-5 rounded-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-blue-600 shadow-sm">
                <Calendar className="h-3 w-3 text-white" strokeWidth={1.5} />
              </div>
              <span className="font-medium text-gray-100">Time Range</span>
            </div>

            {/* Preset Options */}
            <div className="space-y-1 mb-4">
              {presetRanges.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => handlePresetSelect(preset)}
                  className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                    selectedPreset === preset.id
                      ? 'bg-blue-900/20 text-blue-700 dark:text-blue-300'
                      : 'hover:bg-gray-700 text-gray-300'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Custom Range Toggle */}
            <button
              onClick={() => setShowCustom(!showCustom)}
              className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                showCustom
                  ? 'bg-blue-900/20 text-blue-700 dark:text-blue-300'
                  : 'hover:bg-gray-700 text-gray-300'
              }`}
            >
              Custom Range
            </button>

            {/* Custom Date Inputs */}
            {showCustom && (
              <div className="mt-4 p-3 bg-gray-700 rounded-md">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-gray-600 rounded-md bg-gray-800 text-gray-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-gray-600 rounded-md bg-gray-800 text-gray-100"
                    />
                  </div>
                  <button
                    onClick={handleCustomDateApply}
                    disabled={!customStartDate || !customEndDate}
                    className="w-full px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-sm rounded-md transition-colors"
                  >
                    Apply Custom Range
                  </button>
                </div>
              </div>
            )}

            {/* Close Button */}
            <div className="mt-4 pt-3 border-t border-gray-600">
              <button
                onClick={() => setIsOpen(false)}
                className="w-full px-3 py-2 text-sm text-gray-400 hover:bg-gray-700 rounded-md transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TimeFilter;