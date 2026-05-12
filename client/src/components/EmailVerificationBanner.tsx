import { useState } from "react";
import { X, Mail, AlertCircle } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

export function EmailVerificationBanner() {
  const [isDismissed, setIsDismissed] = useState(false);
  const { toast } = useToast();

  // Get current user from auth context
  const { user } = useAuth();

  // For debugging - this can be removed later
  console.log('EmailVerificationBanner - User:', user?.email, 'Verified:', user?.emailVerified);

  // Send verification email mutation
  const sendVerificationMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/auth/send-verification'),
    onSuccess: () => {
      toast({
        title: "Verification Email Sent",
        description: "Please check your inbox and spam folder for the verification link.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send verification email",
        variant: "destructive",
      });
    },
  });

  // Don't show if user is verified, dismissed, or not loaded yet
  if (!user || user.emailVerified || isDismissed) {
    return null;
  }

  return (
    <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-l-4 border-amber-400 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="flex-shrink-0">
              <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                Please verify your email address
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                We sent a verification link to <span className="font-semibold">{user.email}</span>. 
                Check your inbox and spam folder.
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <button
              onClick={() => sendVerificationMutation.mutate()}
              disabled={sendVerificationMutation.isPending}
              className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-800/30 hover:bg-amber-200 dark:hover:bg-amber-700/40 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Mail className="h-3 w-3 mr-1" />
              {sendVerificationMutation.isPending ? 'Sending...' : 'Resend Email'}
            </button>
            
            <button
              onClick={() => setIsDismissed(true)}
              className="p-1.5 text-amber-600 hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-200 rounded-md hover:bg-amber-100 dark:hover:bg-amber-800/30 transition-colors"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default EmailVerificationBanner;