import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { apiCall } from '../hooks/useApi';
import toast from 'react-hot-toast';
import { 
  Copy, 
  CheckCircle, 
  Clock, 
  AlertCircle,
  Bitcoin,
  DollarSign,
  QrCode,
  ArrowLeft
} from 'lucide-react';

interface CryptoPaymentData {
  transaction: any;
  cryptoPayment: any;
  walletAddress: string;
  expectedAmount: number;
  qrCode: string;
  currency: string;
  planName: string;
  usdAmount: number;
}

const CryptoPayment: React.FC = () => {
  const { transactionId } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();
  const [paymentData, setPaymentData] = useState<CryptoPaymentData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [txHash, setTxHash] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);

  useEffect(() => {
    const fetchPaymentData = async () => {
      try {
        const response = await apiCall(`/api/payment-transactions/${transactionId}`, {
          token: token!
        });
        setPaymentData(response);
      } catch (error: any) {
        toast.error('Failed to load payment details');
        navigate('/subscription');
      } finally {
        setIsLoading(false);
      }
    };

    if (transactionId && token) {
      fetchPaymentData();
    }
  }, [transactionId, token, navigate]);

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success('Copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast.error('Failed to copy to clipboard');
    }
  };

  const confirmPayment = async () => {
    if (!txHash.trim()) {
      toast.error('Please enter the transaction hash');
      return;
    }

    setIsConfirming(true);
    try {
      await apiCall('/api/subscription/crypto/confirm', {
        method: 'POST',
        body: {
          cryptoPaymentId: paymentData?.cryptoPayment.id,
          txHash: txHash.trim()
        },
        token: token!
      });

      toast.success('Payment confirmed! Your subscription will be activated shortly.');
      navigate('/subscription');
    } catch (error: any) {
      toast.error(error.message || 'Failed to confirm payment');
    } finally {
      setIsConfirming(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-blue-900 dark:to-purple-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!paymentData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-blue-900 dark:to-purple-900 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Payment Not Found</h1>
          <p className="text-gray-400 mb-6">The payment details could not be loaded.</p>
          <button
            onClick={() => navigate('/subscription')}
            className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded-lg transition-colors"
          >
            Back to Subscription
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-blue-900 dark:to-purple-900">
      <div className="container mx-auto px-4 py-12">
        {/* Header */}
        <div className="max-w-2xl mx-auto">
          <button
            onClick={() => navigate('/subscription')}
            className="flex items-center text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 mb-6"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Subscription
          </button>

          <div className="bg-gray-800 rounded-2xl shadow-xl border border-gray-700 p-8">
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-gradient-to-br from-orange-500 to-yellow-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                {paymentData.currency === 'BITCOIN' ? (
                  <Bitcoin className="h-8 w-8 text-white" />
                ) : (
                  <DollarSign className="h-8 w-8 text-white" />
                )}
              </div>
              <h1 className="text-3xl font-bold text-white mb-2">
                Complete Your Payment
              </h1>
              <p className="text-gray-400">
                Send {paymentData.currency} to the address below to activate your {paymentData.planName} subscription
              </p>
            </div>

            {/* Payment Details */}
            <div className="space-y-6">
              {/* Amount */}
              <div className="bg-gray-700 rounded-xl p-6">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-lg font-semibold text-white">Amount to Send</span>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-white">
                      {paymentData.expectedAmount} {paymentData.currency}
                    </div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">
                      ≈ ${paymentData.usdAmount} USD
                    </div>
                  </div>
                </div>
              </div>

              {/* Wallet Address */}
              <div className="bg-gray-700 rounded-xl p-6">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-lg font-semibold text-white">
                    Send to Address
                  </span>
                  <button
                    onClick={() => copyToClipboard(paymentData.walletAddress)}
                    className="flex items-center text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
                  >
                    {copied ? <CheckCircle className="h-4 w-4 mr-1" /> : <Copy className="h-4 w-4 mr-1" />}
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <div className="font-mono text-sm bg-gray-800 rounded-lg p-3 border break-all">
                  {paymentData.walletAddress}
                </div>
              </div>

              {/* QR Code */}
              <div className="bg-gray-700 rounded-xl p-6 text-center">
                <div className="flex items-center justify-center mb-4">
                  <QrCode className="h-5 w-5 mr-2 text-gray-400" />
                  <span className="text-lg font-semibold text-white">
                    QR Code
                  </span>
                </div>
                {paymentData.qrCode && (
                  <img 
                    src={paymentData.qrCode} 
                    alt="Payment QR Code" 
                    className="mx-auto w-48 h-48 border rounded-lg"
                  />
                )}
              </div>

              {/* Transaction Hash Input */}
              <div className="bg-yellow-900/20 border border-yellow-800 rounded-xl p-6">
                <div className="flex items-center mb-4">
                  <Clock className="h-5 w-5 mr-2 text-yellow-600 dark:text-yellow-400" />
                  <span className="text-lg font-semibold text-white">
                    After Sending Payment
                  </span>
                </div>
                <p className="text-gray-400 mb-4">
                  Once you've sent the payment, paste your transaction hash below to expedite verification:
                </p>
                <div className="space-y-4">
                  <input
                    type="text"
                    value={txHash}
                    onChange={(e) => setTxHash(e.target.value)}
                    placeholder="Enter transaction hash (optional)"
                    className="w-full px-4 py-3 border border-gray-600 rounded-lg bg-gray-800 text-white placeholder-gray-500 dark:placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <button
                    onClick={confirmPayment}
                    disabled={isConfirming || !txHash.trim()}
                    className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 px-6 rounded-lg transition-all"
                  >
                    {isConfirming ? 'Confirming...' : 'Confirm Payment'}
                  </button>
                </div>
              </div>

              {/* Instructions */}
              <div className="bg-blue-900/20 border border-blue-800 rounded-xl p-6">
                <h3 className="text-lg font-semibold text-white mb-4">
                  Payment Instructions
                </h3>
                <div className="space-y-2 text-sm text-gray-400">
                  <p>• Send exactly {paymentData.expectedAmount} {paymentData.currency} to the address above</p>
                  <p>• Payments are automatically detected within 1-2 confirmations</p>
                  <p>• Your subscription will be activated once payment is confirmed</p>
                  <p>• Contact support if you need assistance</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CryptoPayment;