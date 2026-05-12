import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface MobileBackButtonProps {
  onBack?: () => void;
  className?: string;
}

const MobileBackButton: React.FC<MobileBackButtonProps> = ({ onBack, className = '' }) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      // Default behavior: go back to dashboard
      navigate('/dashboard');
    }
  };

  return (
    <button
      onClick={handleBack}
      className={`md:hidden p-2 text-gray-400 hover:text-gray-200 hover:bg-gray-800 rounded-lg transition-colors duration-200 ${className}`}
      title="Back"
    >
      <ChevronLeft className="h-5 w-5" />
    </button>
  );
};

export default MobileBackButton;