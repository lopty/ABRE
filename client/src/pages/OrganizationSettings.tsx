import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Settings, Upload, Palette, Save, Trash2, Mail, Globe, Phone, MapPin, Link, Clock, Bot, MessageSquare, Zap, Copy, CheckCircle, ToggleLeft, ToggleRight } from 'lucide-react';
import PremiumIcon from '../components/PremiumIcon';
import { useApiOptimized } from '../hooks/useApiOptimized';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

export default function OrganizationSettings() {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [localColor, setLocalColor] = useState('#2563eb');
  const colorSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [signatureForm, setSignatureForm] = useState({
    companyDisplayName: '',
    companyAddress: '',
    companyPhone: '',
    companyWebsite: '',
    socialLinkedin: '',
    socialInstagram: '',
    socialFacebook: '',
    socialTwitter: '',
    socialYoutube: '',
    emailSignatureEnabled: false,
  });

  const [metaForm, setMetaForm] = useState({
    metaPageAccessToken: '',
    metaWebhookVerifyToken: 'abre_meta_verify',
    metaWhatsappPhoneNumberId: '',
    metaPageId: '',
    metaDefaultAssigneeId: '',
    metaLeadgenEnabled: false,
    metaWhatsappEnabled: false,
  });
  const [metaLoaded, setMetaLoaded] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const [autoReplyForm, setAutoReplyForm] = useState({
    ariaAutoReplyEnabled: false,
    ariaAutoReplyAfterMinutes: 30,
    businessHoursStart: '09:00',
    businessHoursEnd: '18:00',
    businessTimezone: 'Asia/Dubai',
    businessDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as string[],
  });

  const isAdmin = user && ['Admin', 'Organization Owner'].includes((user as any).role);

  const { data: branding, loading } = useApiOptimized('/api/organization/branding');
  const { data: teamMembers } = useQuery({
    queryKey: ['team-members'],
    queryFn: async () => {
      const token = localStorage.getItem('token');
      const r = await fetch('/api/users/team-members', { headers: { Authorization: `Bearer ${token}` } });
      return r.json();
    },
  });

  // Load Meta settings
  useEffect(() => {
    if (!isAdmin || metaLoaded) return;
    const token = localStorage.getItem('token');
    fetch('/api/organization/meta-settings', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (!d) return;
        setMetaForm({
          metaPageAccessToken: d._hasToken ? '••••••••' : '',
          metaWebhookVerifyToken: d.metaWebhookVerifyToken || 'abre_meta_verify',
          metaWhatsappPhoneNumberId: d.metaWhatsappPhoneNumberId || '',
          metaPageId: d.metaPageId || '',
          metaDefaultAssigneeId: d.metaDefaultAssigneeId || '',
          metaLeadgenEnabled: d.metaLeadgenEnabled || false,
          metaWhatsappEnabled: d.metaWhatsappEnabled || false,
        });
        setMetaLoaded(true);
      })
      .catch(() => {});
  }, [isAdmin, metaLoaded]);

  const saveMetaMutation = useMutation({
    mutationFn: async (data: typeof metaForm) => {
      const token = localStorage.getItem('token');
      const r = await fetch('/api/organization/meta-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(data),
      });
      if (!r.ok) throw new Error('Failed to save');
      return r.json();
    },
    onSuccess: () => toast.success('Meta settings saved'),
    onError: () => toast.error('Failed to save Meta settings'),
  });

  useEffect(() => {
    if (branding?.primaryColor) {
      setLocalColor(branding.primaryColor);
    }
  }, [branding?.primaryColor]);

  useEffect(() => {
    if (branding) {
      setSignatureForm({
        companyDisplayName: branding.companyDisplayName || '',
        companyAddress: branding.companyAddress || '',
        companyPhone: branding.companyPhone || '',
        companyWebsite: branding.companyWebsite || '',
        socialLinkedin: branding.socialLinkedin || '',
        socialInstagram: branding.socialInstagram || '',
        socialFacebook: branding.socialFacebook || '',
        socialTwitter: branding.socialTwitter || '',
        socialYoutube: branding.socialYoutube || '',
        emailSignatureEnabled: branding.emailSignatureEnabled || false,
      });
      setAutoReplyForm({
        ariaAutoReplyEnabled: branding.ariaAutoReplyEnabled || false,
        ariaAutoReplyAfterMinutes: branding.ariaAutoReplyAfterMinutes || 30,
        businessHoursStart: branding.businessHoursStart || '09:00',
        businessHoursEnd: branding.businessHoursEnd || '18:00',
        businessTimezone: branding.businessTimezone || 'Asia/Dubai',
        businessDays: branding.businessDays || ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      });
    }
  }, [branding]);

  const updateBrandingMutation = useMutation({
    mutationFn: async (data: Record<string, any>) => {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/organization/branding', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      
      if (!response.ok) {
        throw new Error('Failed to update branding');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast.success('Settings updated successfully');
    },
    onError: () => {
      toast.error('Failed to update settings');
    },
  });

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Logo file must be smaller than 2MB');
      return;
    }

    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file');
      return;
    }

    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64Data = reader.result as string;
        setLogoPreview(base64Data);
        await updateBrandingMutation.mutateAsync({ logoData: base64Data });
        setIsUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      setIsUploading(false);
      toast.error('Failed to upload logo');
    }
  };

  const handleColorChange = (color: string) => {
    setLocalColor(color);
    if (colorSaveTimer.current) clearTimeout(colorSaveTimer.current);
    colorSaveTimer.current = setTimeout(() => {
      updateBrandingMutation.mutate({ primaryColor: color });
    }, 600);
  };

  const handleColorHexInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setLocalColor(val);
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      if (colorSaveTimer.current) clearTimeout(colorSaveTimer.current);
      colorSaveTimer.current = setTimeout(() => {
        updateBrandingMutation.mutate({ primaryColor: val });
      }, 800);
    }
  };

  const handleColorHexBlur = () => {
    if (!/^#[0-9a-fA-F]{6}$/.test(localColor)) {
      setLocalColor(branding?.primaryColor || '#2563eb');
    }
  };

  const handlePresetClick = (color: string) => {
    setLocalColor(color);
    if (colorSaveTimer.current) clearTimeout(colorSaveTimer.current);
    updateBrandingMutation.mutate({ primaryColor: color });
  };

  const handleRemoveLogo = async () => {
    setLogoPreview(null);
    await updateBrandingMutation.mutateAsync({ logoData: '' });
  };

  const handleSaveSignature = async () => {
    await updateBrandingMutation.mutateAsync(signatureForm);
  };

  const currentLogo = logoPreview || branding?.logoData;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-gray-800 rounded-md">
              <Settings className="w-5 h-5 text-gray-300" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-white">
                Organization Settings
              </h1>
              <p className="text-sm text-gray-400">
                Customize your organization's branding, appearance, and email signature
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-6">
          {/* Logo Management */}
          <div className="bg-gray-900 border border-gray-800 rounded-lg">
            <div className="p-6 border-b border-gray-700">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gray-800 rounded-md">
                  <Upload className="w-4 h-4 text-gray-300" />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-white">Organization Logo</h3>
                  <p className="text-sm text-gray-400">Upload your organization logo for emails and system branding</p>
                </div>
              </div>
            </div>
            <div className="p-6">
              <div className="flex flex-col md:flex-row items-start gap-6">
                <div className="w-24 h-24 border border-gray-700 rounded-lg flex items-center justify-center overflow-hidden bg-gray-800">
                  {currentLogo ? (
                    <img src={currentLogo} alt="Organization Logo" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-gray-400 text-center">
                      <Upload className="w-6 h-6 mx-auto mb-1" />
                      <span className="text-xs">No Logo</span>
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex flex-wrap gap-3 mb-4">
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading || updateBrandingMutation.isPending}
                      className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium"
                    >
                      <Upload className="w-4 h-4" />
                      {isUploading ? 'Uploading...' : 'Upload Logo'}
                    </button>
                    {currentLogo && (
                      <button
                        onClick={handleRemoveLogo}
                        disabled={updateBrandingMutation.isPending}
                        className="inline-flex items-center gap-2 border border-red-700 text-red-400 px-4 py-2 rounded-md hover:bg-red-900/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium"
                      >
                        <Trash2 className="w-4 h-4" />
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="p-3 bg-blue-900/20 border border-blue-800 rounded-md">
                    <p className="text-sm text-blue-300">
                      <strong>Recommended:</strong> Square image, max 2MB, JPG/PNG format
                    </p>
                  </div>
                </div>
              </div>
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
            </div>
          </div>

          {/* Color Customization */}
          <div className="bg-gray-900 border border-gray-800 rounded-lg">
            <div className="p-6 border-b border-gray-700">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gray-800 rounded-md">
                  <Palette className="w-4 h-4 text-gray-300" />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-white">Brand Colors</h3>
                  <p className="text-sm text-gray-400">Choose your organization's primary brand color</p>
                </div>
              </div>
            </div>
            <div className="p-6">
              <div className="flex flex-col md:flex-row items-start gap-6">
                <div className="w-24 h-24 border border-gray-700 rounded-lg overflow-hidden">
                  <div className="w-full h-full flex items-center justify-center text-white text-sm font-medium" style={{ backgroundColor: localColor }}>Preview</div>
                </div>
                <div className="flex-1">
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center gap-3">
                      <label htmlFor="primaryColor" className="text-sm font-medium text-gray-300">Primary Color:</label>
                      <input
                        id="primaryColor"
                        type="color"
                        value={/^#[0-9a-fA-F]{6}$/.test(localColor) ? localColor : '#2563eb'}
                        onChange={(e) => handleColorChange(e.target.value)}
                        className="w-10 h-10 p-1 border border-gray-600 rounded-md cursor-pointer"
                        disabled={updateBrandingMutation.isPending}
                      />
                      <input
                        type="text"
                        value={localColor}
                        onChange={handleColorHexInput}
                        onBlur={handleColorHexBlur}
                        className="font-mono text-sm px-3 py-2 border border-gray-600 bg-gray-800 text-white rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-32"
                        placeholder="#2563eb"
                        maxLength={7}
                      />
                      {updateBrandingMutation.isPending && (
                        <span className="text-xs text-gray-500 italic">Saving…</span>
                      )}
                    </div>
                    <div className="mt-4">
                      <h4 className="text-sm font-medium text-gray-300 mb-3">Popular Presets:</h4>
                      <div className="grid grid-cols-8 gap-2">
                        {['#2563eb', '#dc2626', '#16a34a', '#ca8a04', '#9333ea', '#ea580c', '#0891b2', '#be185d'].map((color) => (
                          <button key={color} onClick={() => handlePresetClick(color)} className="w-8 h-8 border border-gray-600 rounded-md hover:scale-105 transition-transform relative" style={{ backgroundColor: color }} disabled={updateBrandingMutation.isPending}>
                            {localColor === color && (<div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border border-white"></div>)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Email Signature Section */}
          <div className="bg-gray-900 border border-gray-800 rounded-lg">
            <div className="p-6 border-b border-gray-700">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gray-800 rounded-md">
                    <Mail className="w-4 h-4 text-gray-300" />
                  </div>
                  <div>
                    <h3 className="text-lg font-medium text-white">Email Signature</h3>
                    <p className="text-sm text-gray-400">Configure a company signature that appears on all outgoing emails</p>
                  </div>
                </div>
                <label className="flex items-center gap-3 cursor-pointer">
                  <span className="text-sm text-gray-400">{signatureForm.emailSignatureEnabled ? 'Enabled' : 'Disabled'}</span>
                  <div className="relative">
                    <input
                      type="checkbox"
                      checked={signatureForm.emailSignatureEnabled}
                      onChange={(e) => setSignatureForm(prev => ({ ...prev, emailSignatureEnabled: e.target.checked }))}
                      className="sr-only"
                    />
                    <div className={`w-11 h-6 rounded-full transition-colors ${signatureForm.emailSignatureEnabled ? 'bg-blue-600' : 'bg-gray-600'}`}>
                      <div className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-transform ${signatureForm.emailSignatureEnabled ? 'translate-x-5' : 'translate-x-0.5'} mt-0.5`}></div>
                    </div>
                  </div>
                </label>
              </div>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-300 mb-2">
                    <Settings className="w-3.5 h-3.5" /> Company Display Name
                  </label>
                  <input
                    type="text"
                    value={signatureForm.companyDisplayName}
                    onChange={(e) => setSignatureForm(prev => ({ ...prev, companyDisplayName: e.target.value }))}
                    placeholder="Enter company display name"
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-300 mb-2">
                    <Phone className="w-3.5 h-3.5" /> Phone Number
                  </label>
                  <input
                    type="text"
                    value={signatureForm.companyPhone}
                    onChange={(e) => setSignatureForm(prev => ({ ...prev, companyPhone: e.target.value }))}
                    placeholder="+971 4 XXX XXXX"
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-300 mb-2">
                    <Globe className="w-3.5 h-3.5" /> Website
                  </label>
                  <input
                    type="text"
                    value={signatureForm.companyWebsite}
                    onChange={(e) => setSignatureForm(prev => ({ ...prev, companyWebsite: e.target.value }))}
                    placeholder="https://www.albaselrealestate.ae"
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-300 mb-2">
                    <MapPin className="w-3.5 h-3.5" /> Address
                  </label>
                  <input
                    type="text"
                    value={signatureForm.companyAddress}
                    onChange={(e) => setSignatureForm(prev => ({ ...prev, companyAddress: e.target.value }))}
                    placeholder="Office address"
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="mb-6">
                <h4 className="flex items-center gap-2 text-sm font-medium text-gray-300 mb-3">
                  <Link className="w-3.5 h-3.5" /> Social Media Links
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">LinkedIn</label>
                    <input
                      type="text"
                      value={signatureForm.socialLinkedin}
                      onChange={(e) => setSignatureForm(prev => ({ ...prev, socialLinkedin: e.target.value }))}
                      placeholder="https://linkedin.com/company/..."
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">Instagram</label>
                    <input
                      type="text"
                      value={signatureForm.socialInstagram}
                      onChange={(e) => setSignatureForm(prev => ({ ...prev, socialInstagram: e.target.value }))}
                      placeholder="https://instagram.com/..."
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">Facebook</label>
                    <input
                      type="text"
                      value={signatureForm.socialFacebook}
                      onChange={(e) => setSignatureForm(prev => ({ ...prev, socialFacebook: e.target.value }))}
                      placeholder="https://facebook.com/..."
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">X (Twitter)</label>
                    <input
                      type="text"
                      value={signatureForm.socialTwitter}
                      onChange={(e) => setSignatureForm(prev => ({ ...prev, socialTwitter: e.target.value }))}
                      placeholder="https://x.com/..."
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">YouTube</label>
                    <input
                      type="text"
                      value={signatureForm.socialYoutube}
                      onChange={(e) => setSignatureForm(prev => ({ ...prev, socialYoutube: e.target.value }))}
                      placeholder="https://youtube.com/..."
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Signature Preview */}
              {signatureForm.emailSignatureEnabled && (
                <div className="mb-6">
                  <h4 className="text-sm font-medium text-gray-300 mb-3">Signature Preview</h4>
                  <div className="bg-white rounded-lg p-6 text-black">
                    <p style={{ margin: '0 0 8px', fontSize: '14px', color: '#333' }}>Best regards,</p>
                    <div style={{ marginTop: '20px', paddingTop: '15px', borderTop: `2px solid ${currentColor}` }}>
                      <table cellPadding={0} cellSpacing={0} style={{ fontFamily: 'Arial, sans-serif' }}>
                        <tbody>
                          <tr>
                            {currentLogo && (
                              <td style={{ paddingRight: '15px', verticalAlign: 'top' }}>
                                <img src={currentLogo} alt="Logo" style={{ maxHeight: '50px', maxWidth: '150px', display: 'block' }} />
                              </td>
                            )}
                            <td style={{ verticalAlign: 'top' }}>
                              <div style={{ fontSize: '15px', fontWeight: 'bold', color: '#333' }}>{user?.name || 'Your Name'}</div>
                              {user?.jobTitle && <div style={{ fontSize: '13px', color: '#666', marginTop: '2px' }}>{user.jobTitle}</div>}
                              <div style={{ fontSize: '14px', fontWeight: 'bold', color: currentColor, marginTop: '4px' }}>
                                {signatureForm.companyDisplayName || branding?.name || 'Your Company'}
                              </div>
                              <div style={{ marginTop: '6px' }}>
                                {signatureForm.companyPhone && <span style={{ display: 'block', color: '#666', fontSize: '13px' }}>Phone: {signatureForm.companyPhone}</span>}
                                {signatureForm.companyWebsite && <a href="#" style={{ display: 'block', color: currentColor, fontSize: '13px', textDecoration: 'none' }}>{signatureForm.companyWebsite}</a>}
                                {signatureForm.companyAddress && <span style={{ display: 'block', color: '#666', fontSize: '13px' }}>{signatureForm.companyAddress}</span>}
                              </div>
                              {(signatureForm.socialLinkedin || signatureForm.socialInstagram || signatureForm.socialFacebook || signatureForm.socialTwitter || signatureForm.socialYoutube) && (
                                <div style={{ marginTop: '8px' }}>
                                  {signatureForm.socialLinkedin && <a href="#" style={{ color: currentColor, textDecoration: 'none', marginRight: '12px', fontSize: '13px' }}>LinkedIn</a>}
                                  {signatureForm.socialInstagram && <a href="#" style={{ color: currentColor, textDecoration: 'none', marginRight: '12px', fontSize: '13px' }}>Instagram</a>}
                                  {signatureForm.socialFacebook && <a href="#" style={{ color: currentColor, textDecoration: 'none', marginRight: '12px', fontSize: '13px' }}>Facebook</a>}
                                  {signatureForm.socialTwitter && <a href="#" style={{ color: currentColor, textDecoration: 'none', marginRight: '12px', fontSize: '13px' }}>X (Twitter)</a>}
                                  {signatureForm.socialYoutube && <a href="#" style={{ color: currentColor, textDecoration: 'none', marginRight: '12px', fontSize: '13px' }}>YouTube</a>}
                                </div>
                              )}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  onClick={handleSaveSignature}
                  disabled={updateBrandingMutation.isPending}
                  className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium"
                >
                  <Save className="w-4 h-4" />
                  {updateBrandingMutation.isPending ? 'Saving...' : 'Save Email Signature'}
                </button>
              </div>
            </div>
          </div>

          {/* ARIA Auto-Reply Settings */}
          <div className="bg-gray-900 border border-gray-800 rounded-lg">
            <div className="p-6 border-b border-gray-700">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-900/50 rounded-md">
                  <Bot className="w-4 h-4 text-blue-400" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-medium text-white">ARIA Auto-Reply</h3>
                  <p className="text-sm text-gray-400">ARIA will automatically reply to incoming emails when your team is outside business hours</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoReplyForm.ariaAutoReplyEnabled}
                    onChange={(e) => setAutoReplyForm(prev => ({ ...prev, ariaAutoReplyEnabled: e.target.checked }))}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-gray-800/50 border border-gray-700 rounded-md p-4 text-sm text-gray-300">
                <p className="mb-2">When enabled, ARIA will:</p>
                <ul className="list-disc list-inside space-y-1 text-gray-400">
                  <li>Monitor incoming emails outside your business hours</li>
                  <li>Reply intelligently using CRM context and conversation history</li>
                  <li>Send a polite acknowledgment when it doesn't have enough context</li>
                  <li>Skip automated/no-reply emails and already-answered messages</li>
                </ul>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-300 mb-2 block">Reply Delay (minutes)</label>
                  <p className="text-xs text-gray-500 mb-1">Wait this long before auto-replying, giving your team a chance to respond first</p>
                  <select
                    value={autoReplyForm.ariaAutoReplyAfterMinutes}
                    onChange={(e) => setAutoReplyForm(prev => ({ ...prev, ariaAutoReplyAfterMinutes: parseInt(e.target.value) }))}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={5}>5 minutes</option>
                    <option value={10}>10 minutes</option>
                    <option value={15}>15 minutes</option>
                    <option value={30}>30 minutes</option>
                    <option value={60}>1 hour</option>
                    <option value={120}>2 hours</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-300 mb-2 block">Timezone</label>
                  <p className="text-xs text-gray-500 mb-1">Business hours are based on this timezone</p>
                  <select
                    value={autoReplyForm.businessTimezone}
                    onChange={(e) => setAutoReplyForm(prev => ({ ...prev, businessTimezone: e.target.value }))}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Asia/Dubai">Dubai (GMT+4)</option>
                    <option value="Asia/Riyadh">Riyadh (GMT+3)</option>
                    <option value="Asia/Kolkata">India (GMT+5:30)</option>
                    <option value="Europe/London">London (GMT+0/+1)</option>
                    <option value="America/New_York">New York (GMT-5/-4)</option>
                    <option value="America/Los_Angeles">Los Angeles (GMT-8/-7)</option>
                    <option value="Asia/Shanghai">Shanghai (GMT+8)</option>
                    <option value="Asia/Tokyo">Tokyo (GMT+9)</option>
                    <option value="Australia/Sydney">Sydney (GMT+10/+11)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-300 mb-2 block">Business Hours Start</label>
                  <input
                    type="time"
                    value={autoReplyForm.businessHoursStart}
                    onChange={(e) => setAutoReplyForm(prev => ({ ...prev, businessHoursStart: e.target.value }))}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-300 mb-2 block">Business Hours End</label>
                  <input
                    type="time"
                    value={autoReplyForm.businessHoursEnd}
                    onChange={(e) => setAutoReplyForm(prev => ({ ...prev, businessHoursEnd: e.target.value }))}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-300 mb-2 block">Business Days</label>
                <div className="flex flex-wrap gap-2">
                  {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(day => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => {
                        setAutoReplyForm(prev => ({
                          ...prev,
                          businessDays: prev.businessDays.includes(day)
                            ? prev.businessDays.filter(d => d !== day)
                            : [...prev.businessDays, day]
                        }));
                      }}
                      className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                        autoReplyForm.businessDays.includes(day)
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                      }`}
                    >
                      {day.charAt(0).toUpperCase() + day.slice(1, 3)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => {
                    updateBrandingMutation.mutate(autoReplyForm);
                  }}
                  disabled={updateBrandingMutation.isPending}
                  className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium"
                >
                  <Save className="w-4 h-4" />
                  {updateBrandingMutation.isPending ? 'Saving...' : 'Save Auto-Reply Settings'}
                </button>
              </div>
            </div>
          </div>

          {/* Organization Name */}
          <div className="bg-gray-900 border border-gray-800 rounded-lg">
            <div className="p-6 border-b border-gray-700">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gray-800 rounded-md">
                  <Settings className="w-4 h-4 text-gray-300" />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-white">Organization Name</h3>
                  <p className="text-sm text-gray-400">The name of your organization as it appears across the system</p>
                </div>
              </div>
            </div>
            <div className="p-6">
              <div className="flex items-end gap-4">
                <div className="flex-1">
                  <label className="text-sm font-medium text-gray-300 mb-2 block">Organization Name</label>
                  <input
                    type="text"
                    defaultValue={branding?.name || ''}
                    id="orgNameInput"
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter organization name"
                  />
                </div>
                <button
                  onClick={() => {
                    const input = document.getElementById('orgNameInput') as HTMLInputElement;
                    if (input?.value.trim()) {
                      updateBrandingMutation.mutate({ name: input.value.trim() });
                    }
                  }}
                  disabled={updateBrandingMutation.isPending}
                  className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors text-sm font-medium"
                >
                  <Save className="w-4 h-4" />
                  Save
                </button>
              </div>
            </div>
          </div>

          {/* Meta Ads Integration */}
          {isAdmin && (
            <div className="bg-gray-900 border border-gray-800 rounded-lg">
              <div className="p-6 border-b border-gray-700">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-md" style={{ background: 'linear-gradient(135deg, #1877f2 0%, #42a5f5 100%)' }}>
                    <Zap className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-medium text-white">Meta Ads Integration</h3>
                    <p className="text-sm text-gray-400">Connect Facebook/Instagram Lead Gen Forms and Click-to-WhatsApp ads</p>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-6">
                {/* Feature toggles */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <button
                    onClick={() => setMetaForm(f => ({ ...f, metaLeadgenEnabled: !f.metaLeadgenEnabled }))}
                    className={`flex items-center justify-between p-4 rounded-lg border transition-all ${metaForm.metaLeadgenEnabled ? 'border-blue-500 bg-blue-500/10' : 'border-gray-700 bg-gray-800/50'}`}
                  >
                    <div className="flex items-center gap-3">
                      <MessageSquare className={`w-4 h-4 ${metaForm.metaLeadgenEnabled ? 'text-blue-400' : 'text-gray-500'}`} />
                      <div className="text-left">
                        <p className="text-sm font-medium text-white">Lead Gen Forms</p>
                        <p className="text-xs text-gray-400">Auto-import Facebook form leads</p>
                      </div>
                    </div>
                    {metaForm.metaLeadgenEnabled
                      ? <ToggleRight className="w-5 h-5 text-blue-400" />
                      : <ToggleLeft className="w-5 h-5 text-gray-500" />}
                  </button>

                  <button
                    onClick={() => setMetaForm(f => ({ ...f, metaWhatsappEnabled: !f.metaWhatsappEnabled }))}
                    className={`flex items-center justify-between p-4 rounded-lg border transition-all ${metaForm.metaWhatsappEnabled ? 'border-green-500 bg-green-500/10' : 'border-gray-700 bg-gray-800/50'}`}
                  >
                    <div className="flex items-center gap-3">
                      <MessageSquare className={`w-4 h-4 ${metaForm.metaWhatsappEnabled ? 'text-green-400' : 'text-gray-500'}`} />
                      <div className="text-left">
                        <p className="text-sm font-medium text-white">WhatsApp Channel</p>
                        <p className="text-xs text-gray-400">Click-to-WhatsApp ads + ARIA auto-reply</p>
                      </div>
                    </div>
                    {metaForm.metaWhatsappEnabled
                      ? <ToggleRight className="w-5 h-5 text-green-400" />
                      : <ToggleLeft className="w-5 h-5 text-gray-500" />}
                  </button>
                </div>

                {/* Webhook URL */}
                <div>
                  <label className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2 block">Webhook URL (paste into Meta Developer App)</label>
                  <div className="flex items-center gap-2">
                    <input
                      readOnly
                      value={`${window.location.origin}/api/webhooks/meta`}
                      className="flex-1 px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-gray-300 text-sm font-mono"
                    />
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}/api/webhooks/meta`);
                        setCopiedWebhook(true);
                        setTimeout(() => setCopiedWebhook(false), 2000);
                      }}
                      className="p-2 bg-gray-700 hover:bg-gray-600 rounded-md transition-colors"
                      title="Copy URL"
                    >
                      {copiedWebhook ? <CheckCircle className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-gray-400" />}
                    </button>
                  </div>
                </div>

                {/* Credentials grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2 block">Page Access Token</label>
                    <input
                      type="password"
                      value={metaForm.metaPageAccessToken}
                      onChange={e => setMetaForm(f => ({ ...f, metaPageAccessToken: e.target.value }))}
                      placeholder="EAAxxxx..."
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <p className="text-xs text-gray-500 mt-1">From Meta Developer App → Access Tokens</p>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2 block">Webhook Verify Token</label>
                    <input
                      type="text"
                      value={metaForm.metaWebhookVerifyToken}
                      onChange={e => setMetaForm(f => ({ ...f, metaWebhookVerifyToken: e.target.value }))}
                      placeholder="abre_meta_verify"
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <p className="text-xs text-gray-500 mt-1">Enter this same value in Meta webhook settings</p>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2 block">WhatsApp Phone Number ID</label>
                    <input
                      type="text"
                      value={metaForm.metaWhatsappPhoneNumberId}
                      onChange={e => setMetaForm(f => ({ ...f, metaWhatsappPhoneNumberId: e.target.value }))}
                      placeholder="1234567890"
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <p className="text-xs text-gray-500 mt-1">Meta Developer App → WhatsApp → Phone Numbers</p>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2 block">Facebook Page ID</label>
                    <input
                      type="text"
                      value={metaForm.metaPageId}
                      onChange={e => setMetaForm(f => ({ ...f, metaPageId: e.target.value }))}
                      placeholder="1234567890"
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <p className="text-xs text-gray-500 mt-1">Found in your Facebook Page settings → About</p>
                  </div>

                  <div className="md:col-span-2">
                    <label className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2 block">Default Lead Assignee</label>
                    <select
                      value={metaForm.metaDefaultAssigneeId}
                      onChange={e => setMetaForm(f => ({ ...f, metaDefaultAssigneeId: e.target.value }))}
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="">— Auto-assign (round robin) —</option>
                      {(teamMembers || []).map((m: any) => (
                        <option key={m.id} value={m.id}>{m.firstName} {m.lastName} ({m.role})</option>
                      ))}
                    </select>
                    <p className="text-xs text-gray-500 mt-1">Leads from Meta ads will be assigned to this team member</p>
                  </div>
                </div>

                {/* Setup instructions */}
                <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-4">
                  <p className="text-xs font-semibold text-blue-400 uppercase tracking-widest mb-3">Quick Setup Guide</p>
                  <ol className="space-y-2 text-xs text-gray-400">
                    <li><span className="text-blue-400 font-semibold">1.</span> Go to <a href="https://developers.facebook.com" target="_blank" rel="noreferrer" className="text-blue-400 underline">developers.facebook.com</a> → My Apps → Your App → Webhooks</li>
                    <li><span className="text-blue-400 font-semibold">2.</span> Paste the Webhook URL above and set the Verify Token to match the value in this form</li>
                    <li><span className="text-blue-400 font-semibold">3.</span> Subscribe to <code className="bg-gray-800 px-1 rounded">leadgen</code> (for Lead Forms) and/or <code className="bg-gray-800 px-1 rounded">messages</code> (for WhatsApp) events on your Page</li>
                    <li><span className="text-blue-400 font-semibold">4.</span> Generate a Page Access Token with <code className="bg-gray-800 px-1 rounded">pages_read_engagement</code>, <code className="bg-gray-800 px-1 rounded">leads_retrieval</code>, <code className="bg-gray-800 px-1 rounded">whatsapp_business_messaging</code> permissions</li>
                    <li><span className="text-blue-400 font-semibold">5.</span> Save settings below — new leads and WhatsApp messages will flow into Al Basel Group automatically</li>
                  </ol>
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={() => saveMetaMutation.mutate(metaForm)}
                    disabled={saveMetaMutation.isPending}
                    className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors text-sm font-medium"
                  >
                    <Save className="w-4 h-4" />
                    {saveMetaMutation.isPending ? 'Saving...' : 'Save Meta Settings'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
