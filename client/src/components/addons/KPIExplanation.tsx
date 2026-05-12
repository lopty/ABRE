import React from 'react';
import { Card } from '@/components/ui/card';
import { Info, CheckCircle, Clock, DollarSign } from 'lucide-react';

interface KPIExplanationProps {
  isVisible: boolean;
  onClose: () => void;
}

export function KPIExplanation({ isVisible, onClose }: KPIExplanationProps) {
  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
      <Card className="max-w-md w-full bg-gray-900 p-6 shadow-xl h-fit">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 bg-blue-900 rounded-lg flex items-center justify-center">
            <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <h3 className="text-lg font-medium text-white">
            Performance Score System
          </h3>
        </div>

        <div className="space-y-4 text-sm text-gray-400">
          <p>
            The Performance Score tracks team productivity based on real platform activity:
          </p>

          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
              <div>
                <div className="font-medium text-white">Task Completion</div>
                <div>+5 points per completed task</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
              <div>
                <div className="font-medium text-white">On-Time Delivery</div>
                <div>+3 bonus points for tasks completed before deadline</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <DollarSign className="h-4 w-4 text-yellow-500 mt-0.5 flex-shrink-0" />
              <div>
                <div className="font-medium text-white">Revenue Impact</div>
                <div>+10 points per $1000 in sales revenue</div>
              </div>
            </div>
          </div>

          <div className="bg-gray-800 p-3 rounded-lg">
            <div className="font-medium text-white mb-1">
              Live Calculation
            </div>
            <div className="text-xs">
              Performance scores update automatically as team members complete tasks, 
              meet deadlines, and generate revenue through the platform.
            </div>
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full mt-6 bg-gray-800 hover:bg-gray-900 text-white py-2 px-4 rounded-lg text-sm font-medium transition-colors"
        >
          Got it
        </button>
      </Card>
    </div>
  );
}