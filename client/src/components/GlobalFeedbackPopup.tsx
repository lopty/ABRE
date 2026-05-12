import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import FeedbackPopup from './team-addons/FeedbackPopup';

interface FeedbackRequest {
  id: string;
  title: string;
  description?: string;
  requestedBy: string;
  requestedByName?: string;
  targetDate: string;
  dueDate: string;
  questions: {
    yesterday?: string;
    today?: string;
    blockers?: string;
    mood?: boolean;
    custom?: { question: string; type: 'text' | 'select' | 'rating' }[];
  };
  installationId: string;
  status: 'active' | 'completed' | 'cancelled';
  createdAt: string;
}

const GlobalFeedbackPopup: React.FC = () => {
  const [currentRequest, setCurrentRequest] = useState<FeedbackRequest | null>(null);
  const [isPopupVisible, setIsPopupVisible] = useState(false);
  const [dismissedRequests, setDismissedRequests] = useState<string[]>([]);

  // Get current user
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  // Get pending feedback requests for current user
  const { data: pendingRequests = [] } = useQuery<FeedbackRequest[]>({
    queryKey: ['/api/team-journal/global-pending-requests'],
    enabled: !!user.id,
    refetchInterval: 30000, // Check every 30 seconds for new requests
  });

  useEffect(() => {
    if (pendingRequests.length > 0) {
      // Find the first non-dismissed request
      const nextRequest = pendingRequests.find(
        request => !dismissedRequests.includes(request.id)
      );
      
      if (nextRequest && !isPopupVisible) {
        setCurrentRequest(nextRequest);
        setIsPopupVisible(true);
      }
    }
  }, [pendingRequests, dismissedRequests, isPopupVisible]);

  const handleClosePopup = () => {
    if (currentRequest) {
      // Mark as temporarily dismissed (until next reload)
      setDismissedRequests(prev => [...prev, currentRequest.id]);
    }
    setIsPopupVisible(false);
    setCurrentRequest(null);
  };

  const handleSubmitFeedback = (data: any) => {
    // Popup component handles the submission
    setIsPopupVisible(false);
    setCurrentRequest(null);
    
    // Remove from dismissed list since it's completed
    if (currentRequest) {
      setDismissedRequests(prev => prev.filter(id => id !== currentRequest.id));
    }
  };

  return (
    <FeedbackPopup
      request={currentRequest}
      isVisible={isPopupVisible}
      onClose={handleClosePopup}
      onSubmit={handleSubmitFeedback}
    />
  );
};

export default GlobalFeedbackPopup;