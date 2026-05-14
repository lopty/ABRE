import { useState, useRef, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Settings, Upload, Palette, Save, Trash2, Mail, Globe, Phone, MapPin, Link, Bot, Building } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

interface BranchBranding {
  id: string;
  name: string;
  logoData: string;
  primaryColor: string;
  website: string;
  phone: string;
  address: string;
  industry: string;
  companyDisplayName: string;
  emailSignatureEnabled: boolean;
  socialLinkedin: string;
  socialInstagram: string;
  socialFacebook: string;
  socialTwitter: string;
  socialYoutube: string;
  ariaAutoReplyEnabled: boolean;
  ariaAutoReplyAfterMinutes: number;
  businessHoursStart: string;
  businessHoursEnd: string;
  businessTimezone: string;
  businessDays: string[];
}

export default function BranchSettings() {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [branding, setBranding] = useState<BranchBranding | null>(null);
  const [loadingData, setLoadingData] = useState(true);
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

  const [autoReplyForm, setAutoReplyForm] = useState({
    ariaAutoReplyEnabled: false,
    ariaAutoReplyAfterMinutes: 30,
    businessHoursStart: '09:00',
    businessHoursEnd: '18:00',
    businessTimezone: 'Asia/Dubai',
    businessDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as string[],
  });

  const branchId = user?.branchId;

  useEffect(() => {
    if (!branchId) return;
    const token = localStorage.getItem('token');
    fetch(`/api/branches/${branchId}/branding`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data: BranchBranding) => {
        setBranding(data);
        setLocalColor(data.primaryColor || '#2563eb');
        setSignatureForm({
          companyDisplayName: data.companyDisplayName || '',
          companyAddress: data.address || '',
          companyPhone: data.phone || '',
          companyWebsite: data.website || '',
          socialLinkedin: data.socialLinkedin || '',
          socialInstagram: data.socialInstagram || '',
          socialFacebook: data.socialFacebook || '',
          socialTwitter: data.socialTwitter || '',
          socialYoutube: data.socialYoutube || '',
          emailSignatureEnabled: data.emailSignatureEnabled || false,
        });
        setAutoReplyForm({
          ariaAutoReplyEnabled: data.ariaAutoReplyEnabled || false,
          ariaAutoReplyAfterMinutes: data.ariaAutoReplyAfterMinutes || 30,
          businessHoursStart: data.businessHoursStart || '09:00',
          businessHoursEnd: data.businessHoursEnd || '18:00',
          businessTimezone: data.businessTimezone || 'Asia/Dubai',
          businessDays: data.businessDays || ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
        });
      })
      .catch(() => toast.error('Failed to load branch settings'))
      .finally(() => setLoadingData(false));
  }, [branchId]);

  const updateBranchMutation = useMutation({
    mutationFn: async (data: Record<string, any>) => {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/branches/${branchId}/branding`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to update branch settings');
      return response.json();
    },
    onSuccess: (res) => {
      toast.success('Branch settings saved');
      if (res.branch) {
        setBranding((prev) => prev ? { ...prev, ...res.branch } : prev);
      }
    },
    onError: () => toast.error('Failed to save branch settings'),
  });

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error('Logo must be smaller than 2MB'); return; }
    if (!file.type.startsWith('image/')) { toast.error('Please select a valid image file'); return; }
    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64Data = reader.result as string;
      setLogoPreview(base64Data);
      await updateBranchMutation.mutateAsync({ logoData: base64Data });
      setIsUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setLogoPreview(null);
    updateBranchMutation.mutate({ logoData: '' });
  };

  const handleColorChange = (color: string) => {
    setLocalColor(color);
    if (colorSaveTimer.current) clearTimeout(colorSaveTimer.current);
    colorSaveTimer.current = setTimeout(() => {
      updateBranchMutation.mutate({ primaryColor: color });
    }, 600);
  };

  const handleColorHexInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setLocalColor(val);
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      if (colorSaveTimer.current) clearTimeout(colorSaveTimer.current);
      colorSaveTimer.current = setTimeout(() => {
        updateBranchMutation.mutate({ primaryColor: val });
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
    updateBranchMutation.mutate({ primaryColor: color });
  };

  const handleSaveSignature = () => {
    updateBranchMutation.mutate({
      companyDisplayName: signatureForm.companyDisplayName,
      address: signatureForm.companyAddress,
      phone: signatureForm.companyPhone,
      website: signatureForm.companyWebsite,
      socialLinkedin: signatureForm.socialLinkedin,
      socialInstagram: signatureForm.socialInstagram,
      socialFacebook: signatureForm.socialFacebook,
      socialTwitter: signatureForm.socialTwitter,
      socialYoutube: signatureForm.socialYoutube,
      emailSignatureEnabled: signatureForm.emailSignatureEnabled,
    });
  };

  const handleSaveAutoReply = () => {
    updateBranchMutation.mutate(autoReplyForm);
  };

  const currentLogo = logoPreview || branding?.logoData;
  const currentColor = localColor;
  const isPending = updateBranchMutation.isPending;

  if (loadingData) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!branchId) {
    return (
      <div className="flex items-center justify-center min-h-screen text-gray-400">
        No branch assigned to your account.
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-gray-800 rounded-md">
              <Building className="w-5 h-5 text-gray-300" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-white">Branch Settings</h1>
              <p className="text-sm text-gray-400">
                Configure branding, email signature, and auto-reply settings for{' '}
                <span className="text-white font-medium">{branding?.name || 'your branch'}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-6">
          {/* Branch Name */}
          <div className="bg-gray-900 border border-gray-800 rounded-lg">
            <div className="p-6 border-b border-gray-700">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gray-800 rounded-md">
                  <Settings className="w-4 h-4 text-gray-300" />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-white">Branch Name</h3>
                  <p className="text-sm text-gray-400">The official name of this branch</p>
                </div>
              </div>
            </div>
            <div className="p-6">
              <div className="flex items-end gap-4">
                <div className="flex-1">
                  <label className="text-sm font-medium text-gray-300 mb-2 block">Branch Name</label>
                  <input
                    type="text"
                    defaultValue={branding?.name || ''}
                    id="branchNameInput"
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="e.g. Najd Rent a Car"
                  />
                </div>
                <button
                  onClick={() => {
                    const input = document.getElementById('branchNameInput') as HTMLInputElement;
                    if (input?.value.trim()) updateBranchMutation.mutate({ name: input.value.trim() });
                  }}
                  disabled={isPending}
                  className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors text-sm font-medium"
                >
                  <Save className="w-4 h-4" /> Save
                </button>
              </div>
            </div>
          </div>

          {/* Logo */}
          <div className="bg-gray-900 border border-gray-800 rounded-lg">
            <div className="p-6 border-b border-gray-700">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gray-800 rounded-md">
                  <Upload className="w-4 h-4 text-gray-300" />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-white">Branch Logo</h3>
                  <p className="text-sm text-gray-400">Used on invoices, emails, and system branding for this branch</p>
                </div>
              </div>
            </div>
            <div className="p-6">
              <div className="flex flex-col md:flex-row items-start gap-6">
                <div className="w-24 h-24 border border-gray-700 rounded-lg flex items-center justify-center overflow-hidden bg-gray-800">
                  {currentLogo ? (
                    <img src={currentLogo} alt="Branch Logo" className="w-full h-full object-cover" />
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
                      disabled={isUploading || isPending}
                      className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium"
                    >
                      <Upload className="w-4 h-4" />
                      {isUploading ? 'Uploading...' : 'Upload Logo'}
                    </button>
                    {currentLogo && (
                      <button
                        onClick={handleRemoveLogo}
                        disabled={isPending}
                        className="inline-flex items-center gap-2 border border-red-700 text-red-400 px-4 py-2 rounded-md hover:bg-red-900/10 disabled:opacity-50 transition-colors text-sm font-medium"
                      >
                        <Trash2 className="w-4 h-4" /> Remove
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

          {/* Brand Color */}
          <div className="bg-gray-900 border border-gray-800 rounded-lg">
            <div className="p-6 border-b border-gray-700">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gray-800 rounded-md">
                  <Palette className="w-4 h-4 text-gray-300" />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-white">Brand Color</h3>
                  <p className="text-sm text-gray-400">Primary color used on invoices and emails for this branch</p>
                </div>
              </div>
            </div>
            <div className="p-6">
              <div className="flex flex-col md:flex-row items-start gap-6">
                <div className="w-24 h-24 border border-gray-700 rounded-lg overflow-hidden">
                  <div
                    className="w-full h-full flex items-center justify-center text-white text-sm font-medium"
                    style={{ backgroundColor: currentColor }}
                  >
                    Preview
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center gap-3">
                      <label htmlFor="primaryColor" className="text-sm font-medium text-gray-300">Primary Color:</label>
                      <input
                        id="primaryColor"
                        type="color"
                        value={/^#[0-9a-fA-F]{6}$/.test(currentColor) ? currentColor : '#2563eb'}
                        onChange={(e) => handleColorChange(e.target.value)}
                        className="w-10 h-10 p-1 border border-gray-600 rounded-md cursor-pointer"
                        disabled={isPending}
                      />
                      <input
                        type="text"
                        value={currentColor}
                        onChange={handleColorHexInput}
                        onBlur={handleColorHexBlur}
                        className="font-mono text-sm px-3 py-2 border border-gray-600 bg-gray-800 text-white rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-32"
                        placeholder="#2563eb"
                        maxLength={7}
                      />
                      {isPending && <span className="text-xs text-gray-500 italic">Saving…</span>}
                    </div>
                    <div className="mt-2">
                      <h4 className="text-sm font-medium text-gray-300 mb-3">Presets:</h4>
                      <div className="grid grid-cols-8 gap-2">
                        {['#2563eb','#dc2626','#16a34a','#ca8a04','#9333ea','#ea580c','#0891b2','#be185d'].map((color) => (
                          <button
                            key={color}
                            onClick={() => handlePresetClick(color)}
                            className="w-8 h-8 border border-gray-600 rounded-md hover:scale-105 transition-transform relative"
                            style={{ backgroundColor: color }}
                            disabled={isPending}
                          >
                            {localColor === color && (
                              <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border border-white" />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Email Signature */}
          <div className="bg-gray-900 border border-gray-800 rounded-lg">
            <div className="p-6 border-b border-gray-700">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gray-800 rounded-md">
                    <Mail className="w-4 h-4 text-gray-300" />
                  </div>
                  <div>
                    <h3 className="text-lg font-medium text-white">Email Signature</h3>
                    <p className="text-sm text-gray-400">Branch signature appended to all outgoing emails from this branch</p>
                  </div>
                </div>
                <label className="flex items-center gap-3 cursor-pointer">
                  <span className="text-sm text-gray-400">{signatureForm.emailSignatureEnabled ? 'Enabled' : 'Disabled'}</span>
                  <div className="relative">
                    <input
                      type="checkbox"
                      checked={signatureForm.emailSignatureEnabled}
                      onChange={(e) => setSignatureForm((prev) => ({ ...prev, emailSignatureEnabled: e.target.checked }))}
                      className="sr-only"
                    />
                    <div className={`w-11 h-6 rounded-full transition-colors ${signatureForm.emailSignatureEnabled ? 'bg-blue-600' : 'bg-gray-600'}`}>
                      <div className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-transform mt-0.5 ${signatureForm.emailSignatureEnabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
                    </div>
                  </div>
                </label>
              </div>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-300 mb-2">
                    <Settings className="w-3.5 h-3.5" /> Branch Display Name
                  </label>
                  <input
                    type="text"
                    value={signatureForm.companyDisplayName}
                    onChange={(e) => setSignatureForm((prev) => ({ ...prev, companyDisplayName: e.target.value }))}
                    placeholder="e.g. Najd Rent a Car"
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-300 mb-2">
                    <Phone className="w-3.5 h-3.5" /> Phone Number
                  </label>
                  <input
                    type="text"
                    value={signatureForm.companyPhone}
                    onChange={(e) => setSignatureForm((prev) => ({ ...prev, companyPhone: e.target.value }))}
                    placeholder="+971 4 XXX XXXX"
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-300 mb-2">
                    <Globe className="w-3.5 h-3.5" /> Website
                  </label>
                  <input
                    type="text"
                    value={signatureForm.companyWebsite}
                    onChange={(e) => setSignatureForm((prev) => ({ ...prev, companyWebsite: e.target.value }))}
                    placeholder="https://www.najdrentacar.ae"
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-300 mb-2">
                    <MapPin className="w-3.5 h-3.5" /> Address
                  </label>
                  <input
                    type="text"
                    value={signatureForm.companyAddress}
                    onChange={(e) => setSignatureForm((prev) => ({ ...prev, companyAddress: e.target.value }))}
                    placeholder="Branch office address"
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="mb-6">
                <h4 className="flex items-center gap-2 text-sm font-medium text-gray-300 mb-3">
                  <Link className="w-3.5 h-3.5" /> Social Media Links
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { key: 'socialLinkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/company/...' },
                    { key: 'socialInstagram', label: 'Instagram', placeholder: 'https://instagram.com/...' },
                    { key: 'socialFacebook', label: 'Facebook', placeholder: 'https://facebook.com/...' },
                    { key: 'socialTwitter', label: 'X (Twitter)', placeholder: 'https://x.com/...' },
                    { key: 'socialYoutube', label: 'YouTube', placeholder: 'https://youtube.com/...' },
                  ].map(({ key, label, placeholder }) => (
                    <div key={key}>
                      <label className="text-xs text-gray-400 mb-1 block">{label}</label>
                      <input
                        type="text"
                        value={(signatureForm as any)[key]}
                        onChange={(e) => setSignatureForm((prev) => ({ ...prev, [key]: e.target.value }))}
                        placeholder={placeholder}
                        className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  ))}
                </div>
              </div>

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
                                {signatureForm.companyDisplayName || branding?.name || 'Your Branch'}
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
                  disabled={isPending}
                  className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors text-sm font-medium"
                >
                  <Save className="w-4 h-4" />
                  {isPending ? 'Saving...' : 'Save Email Signature'}
                </button>
              </div>
            </div>
          </div>

          {/* ARIA Auto-Reply */}
          <div className="bg-gray-900 border border-gray-800 rounded-lg">
            <div className="p-6 border-b border-gray-700">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-900/50 rounded-md">
                  <Bot className="w-4 h-4 text-blue-400" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-medium text-white">ARIA Auto-Reply</h3>
                  <p className="text-sm text-gray-400">ARIA will automatically reply to incoming emails outside your branch's business hours</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoReplyForm.ariaAutoReplyEnabled}
                    onChange={(e) => setAutoReplyForm((prev) => ({ ...prev, ariaAutoReplyEnabled: e.target.checked }))}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600" />
                </label>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-gray-800/50 border border-gray-700 rounded-md p-4 text-sm text-gray-300">
                <p className="mb-2">When enabled, ARIA will:</p>
                <ul className="list-disc list-inside space-y-1 text-gray-400">
                  <li>Monitor incoming emails outside your branch business hours</li>
                  <li>Reply intelligently using CRM context and conversation history</li>
                  <li>Send a polite acknowledgment when it doesn't have enough context</li>
                  <li>Skip automated/no-reply emails and already-answered messages</li>
                </ul>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-300 mb-2 block">Reply Delay (minutes)</label>
                  <p className="text-xs text-gray-500 mb-1">Wait before auto-replying, giving your team a chance to respond first</p>
                  <select
                    value={autoReplyForm.ariaAutoReplyAfterMinutes}
                    onChange={(e) => setAutoReplyForm((prev) => ({ ...prev, ariaAutoReplyAfterMinutes: parseInt(e.target.value) }))}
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
                    onChange={(e) => setAutoReplyForm((prev) => ({ ...prev, businessTimezone: e.target.value }))}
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
                    onChange={(e) => setAutoReplyForm((prev) => ({ ...prev, businessHoursStart: e.target.value }))}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-300 mb-2 block">Business Hours End</label>
                  <input
                    type="time"
                    value={autoReplyForm.businessHoursEnd}
                    onChange={(e) => setAutoReplyForm((prev) => ({ ...prev, businessHoursEnd: e.target.value }))}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-md text-white text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-300 mb-2 block">Business Days</label>
                <div className="flex flex-wrap gap-2">
                  {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setAutoReplyForm((prev) => ({
                          ...prev,
                          businessDays: prev.businessDays.includes(day)
                            ? prev.businessDays.filter((d) => d !== day)
                            : [...prev.businessDays, day],
                        }))
                      }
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
                  onClick={handleSaveAutoReply}
                  disabled={isPending}
                  className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors text-sm font-medium"
                >
                  <Save className="w-4 h-4" />
                  {isPending ? 'Saving...' : 'Save Auto-Reply Settings'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
