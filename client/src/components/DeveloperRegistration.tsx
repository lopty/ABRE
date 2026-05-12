import { useState } from 'react';
import { User, Mail, Phone, Building2, Check, AlertCircle, Key } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

interface RegistrationData {
  name: string;
  email: string;
  phone: string;
  businessLocation: string;
  company: string;
}

interface DeveloperResponse {
  success: boolean;
  developer: {
    id: string;
    name: string;
    email: string;
    apiKey: string;
  };
}

export default function DeveloperRegistration() {
  const { toast } = useToast();
  const [formData, setFormData] = useState<RegistrationData>({
    name: '',
    email: '',
    phone: '',
    businessLocation: '',
    company: ''
  });
  const [registeredDeveloper, setRegisteredDeveloper] = useState<DeveloperResponse['developer'] | null>(null);

  const registerMutation = useMutation({
    mutationFn: async (data: RegistrationData) => {
      return await apiRequest('POST', '/api/developers/register', data) as DeveloperResponse;
    },
    onSuccess: (response) => {
      setRegisteredDeveloper(response.developer);
      toast({
        title: "Registration Successful!",
        description: "Your developer account has been created and API key generated.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Registration Failed",
        description: error.message || "Failed to register developer account",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email) {
      toast({
        title: "Validation Error",
        description: "Name and email are required fields",
        variant: "destructive",
      });
      return;
    }
    registerMutation.mutate(formData);
  };

  const handleInputChange = (field: keyof RegistrationData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const copyApiKey = () => {
    if (registeredDeveloper?.apiKey) {
      navigator.clipboard.writeText(registeredDeveloper.apiKey);
      toast({
        title: "API Key Copied",
        description: "API key has been copied to clipboard",
      });
    }
  };

  if (registeredDeveloper) {
    return (
      <Card className="w-full max-w-2xl mx-auto">
        <CardHeader className="text-center">
          <div className="mx-auto w-12 h-12 bg-green-900 rounded-full flex items-center justify-center mb-4">
            <Check className="w-6 h-6 text-green-600 dark:text-green-400" />
          </div>
          <CardTitle className="text-2xl text-green-600 dark:text-green-400">Registration Complete!</CardTitle>
          <CardDescription>
            Your developer account has been successfully created
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-gray-800 rounded-lg p-4">
            <h3 className="font-semibold mb-3 flex items-center">
              <User className="w-4 h-4 mr-2" />
              Developer Details
            </h3>
            <div className="space-y-2 text-sm">
              <div><span className="font-medium">Name:</span> {registeredDeveloper.name}</div>
              <div><span className="font-medium">Email:</span> {registeredDeveloper.email}</div>
              <div><span className="font-medium">Developer ID:</span> {registeredDeveloper.id}</div>
            </div>
          </div>
          
          <div className="bg-blue-900/20 rounded-lg p-4 border border-blue-800">
            <h3 className="font-semibold mb-3 flex items-center text-blue-600 dark:text-blue-400">
              <Key className="w-4 h-4 mr-2" />
              Your API Key
            </h3>
            <div className="bg-gray-900 dark:bg-gray-800 rounded-md p-3 font-mono text-sm break-all text-white">
              {registeredDeveloper.apiKey}
            </div>
            <Button
              onClick={copyApiKey}
              variant="outline"
              size="sm"
              className="mt-3"
            >
              Copy API Key
            </Button>
            <p className="text-xs text-blue-600 dark:text-blue-400 mt-2">
              Keep this API key secure. You'll need it to access the Team-IT APIs and download SDKs.
            </p>
          </div>

          <div className="text-center pt-4">
            <Button 
              onClick={() => {
                setRegisteredDeveloper(null);
                setFormData({
                  name: '',
                  email: '',
                  phone: '',
                  businessLocation: '',
                  company: ''
                });
              }}
              variant="outline"
            >
              Register Another Developer
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center">
          <User className="w-5 h-5 mr-2" />
          Developer Registration
        </CardTitle>
        <CardDescription>
          Register as a developer to get API access and download SDKs for Team-IT platform
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="flex items-center">
                <User className="w-4 h-4 mr-2" />
                Full Name *
              </Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                placeholder="John Smith"
                required
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="email" className="flex items-center">
                <Mail className="w-4 h-4 mr-2" />
                Email Address *
              </Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                placeholder="john@company.com"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="phone" className="flex items-center">
                <Phone className="w-4 h-4 mr-2" />
                Phone Number
              </Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                placeholder="+1 (555) 123-4567"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="company" className="flex items-center">
                <Building2 className="w-4 h-4 mr-2" />
                Company Name
              </Label>
              <Input
                id="company"
                value={formData.company}
                onChange={(e) => handleInputChange('company', e.target.value)}
                placeholder="Acme Corporation"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="businessLocation" className="flex items-center">
              <Building2 className="w-4 h-4 mr-2" />
              Business Location
            </Label>
            <Input
              id="businessLocation"
              value={formData.businessLocation}
              onChange={(e) => handleInputChange('businessLocation', e.target.value)}
              placeholder="New York, NY, USA"
            />
          </div>

          <div className="flex items-start space-x-2 p-4 bg-blue-900/20 rounded-lg border border-blue-800">
            <AlertCircle className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
            <div className="text-sm text-blue-700 dark:text-blue-300">
              <p className="font-medium mb-1">What you'll get:</p>
              <ul className="list-disc list-inside space-y-1">
                <li>Unique API key for accessing Team-IT APIs</li>
                <li>Access to JavaScript and Python SDKs</li>
                <li>Complete API documentation and examples</li>
                <li>Download tracking and usage analytics</li>
              </ul>
            </div>
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={registerMutation.isPending}
          >
            {registerMutation.isPending ? (
              <>
                <div className="animate-spin w-4 h-4 mr-2 border-2 border-current border-t-transparent rounded-full" />
                Registering...
              </>
            ) : (
              'Register as Developer'
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}