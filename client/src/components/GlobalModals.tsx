import React from 'react';
import { useUpgradePrompt } from '../hooks/useUpgradePrompt';
import UpgradeModal from './ui/UpgradeModal';

const GlobalModals: React.FC = () => {
  const { showUpgradeModal, dismissModal } = useUpgradePrompt();

  return (
    <>
      {/* Upgrade Modal for Free Users */}
      <UpgradeModal
        isOpen={showUpgradeModal}
        onClose={dismissModal}
      />
    </>
  );
};

export default GlobalModals;