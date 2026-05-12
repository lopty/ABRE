import React, { useState } from 'react';
import { CreditCard } from 'lucide-react';
import toast from 'react-hot-toast';

interface PayPalCheckoutButtonProps {
  planName: string;
  amount: number;
  billingCycle: string;
  disabled?: boolean;
}

const PayPalCheckoutButton: React.FC<PayPalCheckoutButtonProps> = ({
  planName,
  amount,
  billingCycle,
  disabled = false
}) => {
  const [isProcessing, setIsProcessing] = useState(false);

  const handlePayPalCheckout = async () => {
    if (disabled || isProcessing) return;
    
    setIsProcessing(true);
    try {
      const response = await fetch('/api/paypal/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          intent: 'CAPTURE',
          amount: amount.toString(),
          currency: 'USD',
          planName,
          billingCycle
        }),
      });

      const data = await response.json();
      
      if (data.orderID && data.approvalURL) {
        // Redirect to PayPal for payment approval
        window.location.href = data.approvalURL;
      } else {
        toast.error('Failed to create PayPal order');
        setIsProcessing(false);
      }
    } catch (error) {
      console.error('PayPal payment error:', error);
      toast.error('Failed to initiate PayPal payment. Please try again.');
      setIsProcessing(false);
    }
  };

  return (
    <button
      onClick={handlePayPalCheckout}
      disabled={disabled || isProcessing}
      className={`
        w-full flex items-center justify-center gap-3 px-6 py-4 rounded-xl font-semibold text-lg transition-all duration-200
        ${disabled || isProcessing
          ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
          : 'bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl transform hover:-translate-y-0.5'
        }
      `}
    >
      {isProcessing ? (
        <>
          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
          Processing...
        </>
      ) : (
        <>
          <CreditCard className="h-5 w-5" />
          Pay with PayPal - ${amount}
        </>
      )}
    </button>
  );
};

export default PayPalCheckoutButton;