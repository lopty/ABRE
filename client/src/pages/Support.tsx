import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import { 
  Mail, 
  Phone, 
  Code, 
  Shield,
  ArrowLeft,
  Clock,
  MessageCircle,
  FileText,
  Users,
  Bug,
  Send,
  CheckCircle,
  Loader2
} from 'lucide-react';
import logoColor from '@assets/main_logo_black_text_copy_2_1764955985872.png';
import logoWhite from '@assets/main_logo_white_text_2_copy_2_1764955985872.png';

const Support: React.FC = () => {
  const { isDark } = useTheme();
  const [formData, setFormData] = useState({
    name: '',
    company: '',
    email: '',
    issueType: 'general',
    description: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitStatus('idle');

    try {
      const response = await fetch('/api/support/report-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      const data = await response.json();
      
      if (response.ok) {
        setSubmitStatus('success');
        setStatusMessage('Your issue has been submitted. Our support team will get back to you within 24 hours.');
        setFormData({ name: '', company: '', email: '', issueType: 'general', description: '' });
      } else {
        setSubmitStatus('error');
        setStatusMessage(data.message || 'Failed to submit issue. Please try again or email us directly.');
      }
    } catch (error) {
      setSubmitStatus('error');
      setStatusMessage('Connection error. Please try again or email support@albaselrealestate.ae directly.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const supportChannels = [
    {
      icon: Mail,
      title: 'General Support',
      description: 'Get help with general questions, billing, and account issues',
      contact: 'support@albaselrealestate.ae',
      color: 'blue',
      responseTime: '24 hours'
    },
    {
      icon: Code,
      title: 'Developer Support',
      description: 'Technical assistance for API integration and development',
      contact: 'developer@albaselrealestate.ae',
      color: 'green',
      responseTime: '12 hours'
    },
    {
      icon: Shield,
      title: 'Report Abuse',
      description: 'Report security issues, abuse, or policy violations',
      contact: 'abuse@albaselrealestate.ae',
      color: 'red',
      responseTime: '6 hours'
    },
    {
      icon: Phone,
      title: 'Phone Support',
      description: 'Speak directly with our support team',
      contact: '+971 529038948',
      color: 'purple',
      responseTime: 'Business hours'
    }
  ];

  const faqCategories = [
    {
      icon: Users,
      title: 'Account & Billing',
      description: 'Questions about subscriptions, payments, and account management',
      count: 12
    },
    {
      icon: FileText,
      title: 'Getting Started',
      description: 'Help with setup, onboarding, and basic features',
      count: 8
    },
    {
      icon: Code,
      title: 'API & Integration',
      description: 'Technical documentation and integration guidance',
      count: 15
    },
    {
      icon: Bug,
      title: 'Troubleshooting',
      description: 'Solutions for common issues and error messages',
      count: 10
    }
  ];

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Navigation Header */}
      <nav className="bg-gray-900 shadow-sm border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center">
              <Link to="/" className="flex items-center">
                <img 
                  src={isDark ? logoWhite : logoColor} 
                  alt="Team-IT" 
                  className="h-10 w-auto"
                />
              </Link>
            </div>
            
            <div className="flex items-center space-x-4">
              <Link 
                to="/" 
                className="flex items-center text-gray-200 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className="text-4xl font-bold text-white mb-4">
            Support Center
          </h1>
          <p className="text-xl text-gray-300 max-w-2xl mx-auto">
            Get the help you need from our dedicated support team. We're here to assist you with any questions or issues.
          </p>
        </div>

        {/* Support Channels */}
        <div className="mb-16">
          <h2 className="text-2xl font-semibold text-white mb-8 text-center">
            Contact Support
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {supportChannels.map((channel, index) => {
              const Icon = channel.icon;
              return (
                <div
                  key={index}
                  className="bg-gray-800 rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow border border-gray-700"
                >
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center mb-4 ${
                    channel.color === 'blue' ? 'bg-blue-900/20' :
                    channel.color === 'green' ? 'bg-green-900/20' :
                    channel.color === 'red' ? 'bg-red-900/20' :
                    'bg-purple-900/20'
                  }`}>
                    <Icon className={`h-6 w-6 ${
                      channel.color === 'blue' ? 'text-blue-600 dark:text-blue-400' :
                      channel.color === 'green' ? 'text-green-600 dark:text-green-400' :
                      channel.color === 'red' ? 'text-red-600 dark:text-red-400' :
                      'text-purple-400'
                    }`} />
                  </div>
                  <h3 className="text-lg font-semibold text-white mb-2">
                    {channel.title}
                  </h3>
                  <p className="text-gray-300 text-sm mb-4">
                    {channel.description}
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-center text-sm">
                      <span className="font-medium text-white">
                        {channel.contact}
                      </span>
                    </div>
                    <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                      <Clock className="h-3 w-3 mr-1" />
                      Response time: {channel.responseTime}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* FAQ Categories */}
        <div className="mb-16">
          <h2 className="text-2xl font-semibold text-white mb-8 text-center">
            Frequently Asked Questions
          </h2>
          <div className="grid md:grid-cols-2 gap-6">
            {faqCategories.map((category, index) => {
              const Icon = category.icon;
              return (
                <div
                  key={index}
                  className="bg-gray-800 rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow border border-gray-700 cursor-pointer"
                >
                  <div className="flex items-start">
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center mr-4 bg-blue-900/20">
                      <Icon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-white mb-2">
                        {category.title}
                      </h3>
                      <p className="text-gray-300 text-sm mb-3">
                        {category.description}
                      </p>
                      <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                        {category.count} articles
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Report Issue Form */}
        <div className="mb-16">
          <h2 className="text-2xl font-semibold text-white mb-8 text-center">
            Report an Issue
          </h2>
          <div className="max-w-2xl mx-auto bg-gray-800 rounded-xl p-8 shadow-sm border border-gray-700">
            {submitStatus === 'success' ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="w-8 h-8 text-green-600 dark:text-green-400" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-2">Issue Submitted</h3>
                <p className="text-gray-300 mb-6">{statusMessage}</p>
                <button
                  onClick={() => setSubmitStatus('idle')}
                  className="px-6 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
                  data-testid="button-submit-another"
                >
                  Submit Another Issue
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Your Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full px-4 py-3 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                      placeholder="John Doe"
                      data-testid="input-name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Company Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.company}
                      onChange={(e) => setFormData(prev => ({ ...prev, company: e.target.value }))}
                      className="w-full px-4 py-3 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                      placeholder="Acme Corporation"
                      data-testid="input-company"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                    placeholder="john@example.com"
                    data-testid="input-email"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Issue Type
                  </label>
                  <select
                    value={formData.issueType}
                    onChange={(e) => setFormData(prev => ({ ...prev, issueType: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                    data-testid="select-issue-type"
                  >
                    <option value="general">General Support</option>
                    <option value="technical">Technical Issue</option>
                    <option value="billing">Billing Question</option>
                    <option value="feature">Feature Request</option>
                    <option value="bug">Bug Report</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Describe Your Issue *
                  </label>
                  <textarea
                    required
                    rows={5}
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors resize-none"
                    placeholder="Please describe the issue you're experiencing in detail..."
                    data-testid="textarea-description"
                  />
                </div>
                
                {submitStatus === 'error' && (
                  <div className="p-4 bg-red-900/20 border border-red-800 rounded-lg">
                    <p className="text-red-700 dark:text-red-400 text-sm">{statusMessage}</p>
                  </div>
                )}
                
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 px-6 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-400 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                  data-testid="button-submit-issue"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      Submit Issue
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Support Hours */}
        <div className="bg-gradient-to-r from-zinc-900 to-zinc-800 rounded-xl p-8 text-center border border-zinc-700">
          <h2 className="text-2xl font-semibold text-white mb-4">
            Support Hours
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div>
              <h3 className="font-semibold text-white mb-2">Email Support</h3>
              <p className="text-gray-300">24/7 availability</p>
              <p className="text-sm text-gray-400">Response within 24 hours</p>
            </div>
            <div>
              <h3 className="font-semibold text-white mb-2">Phone Support</h3>
              <p className="text-gray-300">Mon-Fri: 9AM - 6PM GST</p>
              <p className="text-sm text-gray-400">+971 529038948</p>
            </div>
            <div>
              <h3 className="font-semibold text-white mb-2">Developer Support</h3>
              <p className="text-gray-300">24/7 availability</p>
              <p className="text-sm text-gray-400">Response within 12 hours</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Support;