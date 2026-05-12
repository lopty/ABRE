import React, { useState } from 'react';
import { X, Star } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiCall } from '../hooks/useApi';
import toast from 'react-hot-toast';

interface RatingModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: {
    id: string;
    title: string;
    assigneeName: string;
  };
  onRated?: () => void;
}

export function RatingModal({ isOpen, onClose, task, onRated }: RatingModalProps) {
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [hoveredRating, setHoveredRating] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { token } = useAuth();

  const handleSubmit = async () => {
    if (rating === 0) return;
    
    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/tasks/${task.id}/rate`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ rating, feedback })
      });
      
      if (!response.ok) {
        throw new Error('Failed to rate task');
      }
      
      toast.success('Task rated successfully!');
      if (onRated) onRated();
    } catch (error: any) {
      toast.error(error.message || 'Failed to rate task');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setRating(0);
    setFeedback("");
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto bg-black/60 backdrop-blur-sm pt-8 pb-8">
      <div className="bg-[#111013] rounded-xl shadow-2xl w-full max-w-lg border border-[#2a2a2a]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2a2a2a]">
          <h3 className="text-xl font-bold text-white">
            Task Rating Performance
          </h3>
          <button
            onClick={handleClose}
            className="p-2 rounded-lg hover:bg-gray-800 text-gray-500 dark:text-gray-400"
            disabled={isSubmitting}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-6 space-y-6">
          {/* Task Info */}
          <div className="text-center bg-[#1a1a1a] p-4 rounded-xl border border-[#2a2a2a]">
            <h4 className="font-semibold text-white mb-1">
              {task.title}
            </h4>
            <p className="text-sm text-gray-400">
              Assignee: {task.assigneeName}
            </p>
          </div>

          {/* Star Rating with Emoji Stickers */}
          <div>
            <label className="block text-sm font-semibold text-gray-300 text-center mb-4">
              Click the stars to rate
            </label>
            <div className="flex justify-center space-x-1">
              {[1, 2, 3, 4, 5].map((star) => {
                const isActive = star <= (hoveredRating || rating);
                const ratingDetails = {
                  1: { emoji: '😞', label: 'Poor' },
                  2: { emoji: '😐', label: 'Fair' },
                  3: { emoji: '🙂', label: 'Good' },
                  4: { emoji: '😊', label: 'Great' },
                  5: { emoji: '🤩', label: 'Excellent' }
                }[star];
                
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    onMouseEnter={() => {
                      if (!isSubmitting) setHoveredRating(star);
                    }}
                    onMouseLeave={() => {
                      if (!isSubmitting) setHoveredRating(0);
                    }}
                    className="p-2 rounded-xl hover:bg-gray-800 transition-all duration-200 transform hover:scale-110"
                    disabled={isSubmitting}
                  >
                    <div className="relative">
                      <Star
                        className={`h-8 w-8 transition-all duration-200 ${
                          isActive
                            ? 'text-yellow-400 fill-current drop-shadow-lg'
                            : 'text-gray-300 dark:text-gray-600'
                        }`}
                      />
                      {/* Emoji Sticker */}
                      <div className={`absolute -top-1 -right-1 text-lg transition-all duration-200 ${
                        isActive ? 'opacity-100 scale-100' : 'opacity-0 scale-75'
                      }`}>
                        {ratingDetails?.emoji}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Emoji Selection */}
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-gray-300 text-center">
              Or choose a quick rating
            </label>
            <div className="grid grid-cols-5 gap-2">
              {[
                { rating: 1, emoji: '😞', label: 'Poor' },
                { rating: 2, emoji: '😐', label: 'Fair' },
                { rating: 3, emoji: '🙂', label: 'Good' },
                { rating: 4, emoji: '😊', label: 'Great' },
                { rating: 5, emoji: '🤩', label: 'Excellent' }
              ].map((emojiData) => (
                <button
                  key={emojiData.rating}
                  type="button"
                  onClick={() => setRating(emojiData.rating)}
                  className={`p-3 rounded-xl border-2 transition-all duration-200 hover:scale-105 transform ${
                    rating === emojiData.rating
                      ? 'border-purple-500 bg-purple-900/20 shadow-lg scale-105'
                      : 'border-[#2a2a2a] hover:border-gray-300 dark:hover:border-gray-600 bg-[#1a1a1a]'
                  }`}
                  disabled={isSubmitting}
                >
                  <div className="flex flex-col items-center">
                    <div className="text-2xl mb-1">{emojiData.emoji}</div>
                    <div className="text-xs font-bold text-gray-300">
                      {emojiData.label}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      {emojiData.rating} star{emojiData.rating !== 1 ? 's' : ''}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Feedback */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Feedback (Optional)
            </label>
            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              className="w-full px-4 py-3 border rounded-xl bg-[#1a1a1a] border-[#2a2a2a] text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors placeholder-gray-500 dark:placeholder-gray-400"
              rows={3}
              placeholder="Provide specific feedback on the task completion..."
              disabled={isSubmitting}
            />
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4 border-t border-[#2a2a2a]">
            <button
              onClick={handleClose}
              className="flex-1 px-6 py-3 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] text-gray-300 hover:bg-gray-800 transition-colors font-medium"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={rating === 0 || isSubmitting}
              className="flex-1 px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Rating'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}