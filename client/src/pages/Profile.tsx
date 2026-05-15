import { useState, useEffect } from 'react';
import { useApi, apiCall } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Camera, Save, X, Sun, Moon, Mail, Bot, MessageCircle } from 'lucide-react';
import ConnectedApps from '../components/ConnectedApps';

const Profile: React.FC = () => {
  const location = useLocation();
  
  // Handle hash navigation to scroll to specific sections
  useEffect(() => {
    if (location.hash) {
      // Small delay to ensure the page is rendered
      setTimeout(() => {
        const element = document.getElementById(location.hash.substring(1));
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
          // Highlight the section briefly
          element.classList.add('ring-2', 'ring-purple-500', 'ring-opacity-50');
          setTimeout(() => {
            element.classList.remove('ring-2', 'ring-purple-500', 'ring-opacity-50');
          }, 2000);
        }
      }, 300);
    }
  }, [location.hash]);

  const { user, updateUser, token } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    avatar: user?.avatar || '',
    bio: (user as any)?.bio || '',
    country: (user as any)?.country || '',
    city: (user as any)?.city || '',
    timezone: (user as any)?.timezone || 'Asia/Dubai',
    jobTitle: (user as any)?.jobTitle || '',
    skills: (user as any)?.skills || '',
    hobbies: (user as any)?.hobbies || ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  const [sigForm, setSigForm] = useState({
    personalSigEnabled: false,
    personalSigCompanyName: '',
    personalSigSocialLinkedin: '',
    personalSigSocialInstagram: '',
    personalSigSocialFacebook: '',
    personalSigSocialTwitter: '',
    personalSigSocialYoutube: '',
  });
  const [ariaForm, setAriaForm] = useState({
    personalAriaAutoReplyEnabled: false,
    personalAriaAutoReplyMinutes: 30,
    personalAriaBizHoursStart: '09:00',
    personalAriaBizHoursEnd: '18:00',
    personalAriaBizTimezone: 'Asia/Dubai',
    personalAriaBizDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as string[],
  });
  const [isSavingSig, setIsSavingSig] = useState(false);
  const [isSavingAria, setIsSavingAria] = useState(false);
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [isSavingWhatsapp, setIsSavingWhatsapp] = useState(false);
  const [notifChannel, setNotifChannel] = useState<'email' | 'telegram' | 'whatsapp' | 'both' | 'all'>('email');
  const [isSavingNotifChannel, setIsSavingNotifChannel] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch('/api/profile/signature', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((d) => {
        setSigForm({
          personalSigEnabled: d.personalSigEnabled || false,
          personalSigCompanyName: d.personalSigCompanyName || '',
          personalSigSocialLinkedin: d.personalSigSocialLinkedin || '',
          personalSigSocialInstagram: d.personalSigSocialInstagram || '',
          personalSigSocialFacebook: d.personalSigSocialFacebook || '',
          personalSigSocialTwitter: d.personalSigSocialTwitter || '',
          personalSigSocialYoutube: d.personalSigSocialYoutube || '',
        });
        setAriaForm({
          personalAriaAutoReplyEnabled: d.personalAriaAutoReplyEnabled || false,
          personalAriaAutoReplyMinutes: d.personalAriaAutoReplyMinutes || 30,
          personalAriaBizHoursStart: d.personalAriaBizHoursStart || '09:00',
          personalAriaBizHoursEnd: d.personalAriaBizHoursEnd || '18:00',
          personalAriaBizTimezone: d.personalAriaBizTimezone || 'Asia/Dubai',
          personalAriaBizDays: d.personalAriaBizDays || ['monday','tuesday','wednesday','thursday','friday'],
        });
      })
      .catch(() => {});
  }, [token]);

  const handleSaveSignature = async () => {
    try {
      setIsSavingSig(true);
      await fetch('/api/profile/signature', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(sigForm),
      });
      toast.success('Email signature saved');
    } catch {
      toast.error('Failed to save signature');
    } finally {
      setIsSavingSig(false);
    }
  };

  const handleSaveAria = async () => {
    try {
      setIsSavingAria(true);
      await fetch('/api/profile/signature', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(ariaForm),
      });
      toast.success('Auto-reply settings saved');
    } catch {
      toast.error('Failed to save auto-reply settings');
    } finally {
      setIsSavingAria(false);
    }
  };

  // Load WhatsApp phone + notification channel
  useEffect(() => {
    if (!token) return;
    fetch('/api/profile/whatsapp', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(d => {
        setWhatsappPhone(d.whatsappPhone || '');
        setNotifChannel(d.notifChannel || 'email');
      })
      .catch(() => {});
  }, [token]);

  const handleSaveWhatsapp = async () => {
    try {
      setIsSavingWhatsapp(true);
      const r = await fetch('/api/profile/whatsapp', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ whatsappPhone }),
      });
      if (!r.ok) throw new Error();
      toast.success('WhatsApp number saved');
    } catch {
      toast.error('Failed to save WhatsApp number');
    } finally {
      setIsSavingWhatsapp(false);
    }
  };

  const handleSaveNotifChannel = async () => {
    try {
      setIsSavingNotifChannel(true);
      const r = await fetch('/api/profile/notif-channel', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ notifChannel }),
      });
      if (!r.ok) throw new Error();
      toast.success('Notification channel saved');
    } catch {
      toast.error('Failed to save notification channel');
    } finally {
      setIsSavingNotifChannel(false);
    }
  };

  const { data: organization } = useApi('/api/organization');
  const { data: branches } = useApi('/api/branches');
  const { data: departments } = useApi('/api/departments');
  const branch = branches?.find((b: any) => b.id === user?.branchId);
  const department = departments?.find((d: any) => d.id === user?.departmentId);

  const handleAvatarUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size must be less than 5MB');
        return;
      }

      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file');
        return;
      }

      setIsProcessingImage(true);

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();
      
      img.onload = () => {
        const maxSize = 200;
        let { width, height } = img;
        
        if (width > maxSize || height > maxSize) {
          if (width > height) {
            height = (height * maxSize) / width;
            width = maxSize;
          } else {
            width = (width * maxSize) / height;
            height = maxSize;
          }
        }
        
        canvas.width = width;
        canvas.height = height;
        ctx?.drawImage(img, 0, 0, width, height);
        
        const compressedImage = canvas.toDataURL('image/jpeg', 0.8);
        setEditForm(prev => ({ ...prev, avatar: compressedImage }));
        setIsProcessingImage(false);
        toast.success('Image uploaded');
      };
      
      img.onerror = () => {
        setIsProcessingImage(false);
        toast.error('Failed to load image');
      };
      
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    try {
      setIsLoading(true);
      const response = await apiCall('/api/profile', { 
        method: 'PUT', 
        body: editForm, 
        token: token! 
      });
      updateUser(response);
      setIsEditing(false);
      toast.success('Profile updated successfully!');
    } catch (error) {
      toast.error('Failed to update profile. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const resetForm = () => {
    setEditForm({
      name: user?.name || '',
      email: user?.email || '',
      avatar: user?.avatar || '',
      bio: (user as any)?.bio || '',
      country: (user as any)?.country || '',
      city: (user as any)?.city || '',
      timezone: (user as any)?.timezone || 'Asia/Dubai',
      jobTitle: (user as any)?.jobTitle || '',
      skills: (user as any)?.skills || '',
      hobbies: (user as any)?.hobbies || ''
    });
  };

  return (
    <div style={{ backgroundColor: '#000000', minHeight: '100vh', paddingBottom: '8rem', position: 'relative' }}>
      {/* Gradient accent background */}
      <div style={{ position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', height: '400px', background: 'linear-gradient(to bottom, rgba(129,140,248,0.03) 0%, transparent 100%)', pointerEvents: 'none' }} />
      
      <div style={{ maxWidth: '800px', margin: '0 auto', padding: '0 24px', position: 'relative', zIndex: 10 }}>
        {/* Header */}
        <header style={{ padding: '40px 0 24px 0', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div>
            <h1 style={{ fontSize: '32px', fontWeight: 700, letterSpacing: '-0.025em', color: '#ffffff', margin: 0, lineHeight: 1.2 }}>Profile</h1>
            <p style={{ fontSize: '10px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.4em', marginTop: '8px' }}>Identity & Configuration</p>
          </div>
          <button
            onClick={() => {
              if (isEditing) resetForm();
              setIsEditing(!isEditing);
            }}
            style={{
              padding: '8px 20px',
              fontSize: '9px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.15em',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              transition: 'all 0.2s',
              ...(isEditing
                ? { backgroundColor: 'transparent', color: '#71717a', border: '1px solid var(--theme-border-strong)' }
                : { backgroundColor: '#ffffff', color: '#000000' })
            }}
            data-testid="button-edit-profile"
          >
            {isEditing ? 'Cancel' : 'Edit Profile'}
          </button>
        </header>

        {/* Profile Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '32px', paddingBottom: '32px', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
          {/* Avatar */}
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <div style={{ height: '96px', width: '96px', borderRadius: '24px', backgroundColor: '#818cf8', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', border: '1px solid var(--theme-border-strong)', boxShadow: '0 10px 40px -10px rgba(129,140,248,0.3)' }}>
              {(isEditing ? editForm.avatar : user?.avatar) ? (
                <img 
                  src={isEditing ? editForm.avatar : user?.avatar} 
                  alt="Profile" 
                  style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.9 }}
                  data-testid="img-profile-avatar"
                />
              ) : (
                <span style={{ fontSize: '28px', fontWeight: 700, color: '#ffffff' }} data-testid="text-avatar-initials">
                  {user?.name?.split(' ').map(n => n[0]).join('').toUpperCase()}
                </span>
              )}
              {isProcessingImage && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                  <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </div>
            {isEditing && (
              <label htmlFor="avatar-upload" style={{ position: 'absolute', bottom: '-4px', right: '-4px', cursor: isProcessingImage ? 'not-allowed' : 'pointer', opacity: isProcessingImage ? 0.5 : 1 }}>
                <div style={{ padding: '8px', borderRadius: '12px', backgroundColor: '#818cf8', color: '#ffffff', border: '2px solid #000000', boxShadow: '0 4px 12px rgba(129,140,248,0.4)' }}>
                  <Camera style={{ height: '14px', width: '14px' }} />
                </div>
                <input
                  id="avatar-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  style={{ display: 'none' }}
                  disabled={isProcessingImage}
                  data-testid="input-avatar-upload"
                />
              </label>
            )}
            {/* Role badge */}
            <div style={{ position: 'absolute', bottom: '-8px', left: '50%', transform: 'translateX(-50%)', padding: '2px 8px', borderRadius: '6px', backgroundColor: 'rgba(129,140,248,0.1)', border: '1px solid rgba(129,140,248,0.2)' }}>
              <span style={{ fontSize: '7px', fontWeight: 700, color: '#818cf8', textTransform: 'uppercase', letterSpacing: '0.15em' }}>{user?.role}</span>
            </div>
          </div>
          
          {/* Name and Role */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {isEditing ? (
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                  style={{ fontSize: '24px', fontWeight: 700, backgroundColor: 'transparent', border: 'none', borderBottom: '1px solid rgba(255,255,255,0.1)', outline: 'none', color: '#ffffff', width: '100%', maxWidth: '280px', paddingBottom: '4px', letterSpacing: '-0.01em' }}
                  placeholder="Your Name"
                  data-testid="input-name"
                />
              ) : (
                <h2 style={{ fontSize: '24px', fontWeight: 700, color: '#ffffff', margin: 0, letterSpacing: '-0.01em' }} data-testid="text-user-name">
                  {user?.name}
                </h2>
              )}
            </div>
            <p style={{ fontSize: '12px', color: '#52525b', fontWeight: 500, marginTop: '6px' }}>
              {(user as any)?.jobTitle ? (user as any)?.jobTitle : 'Team Member'} · Active since {formatDate(user?.createdAt).split(',')[0]}
            </p>
          </div>
        </div>

        {/* Main Content */}
        <div style={{ paddingTop: '48px' }}>
          {/* Contact Information */}
          <section style={{ marginBottom: '48px' }}>
            <h3 style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em', marginBottom: '20px' }}>Contact Information</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '32px 48px' }}>
              <div style={{ gridColumn: 'span 2' }}>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Email Address</label>
                {isEditing ? (
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm(prev => ({ ...prev, email: e.target.value }))}
                    style={{ marginTop: '8px', width: '100%', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', color: '#a1a1aa', fontSize: '13px', fontWeight: 500, outline: 'none' }}
                    data-testid="input-email"
                  />
                ) : (
                  <div style={{ marginTop: '8px', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)' }}>
                    <span style={{ color: '#a1a1aa', fontSize: '13px', fontWeight: 500 }} data-testid="text-user-email">{user?.email}</span>
                  </div>
                )}
              </div>
              <div>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Country</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={editForm.country}
                    onChange={(e) => setEditForm(prev => ({ ...prev, country: e.target.value }))}
                    style={{ marginTop: '8px', width: '100%', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', color: '#a1a1aa', fontSize: '13px', fontWeight: 500, outline: 'none' }}
                    placeholder="Country"
                    data-testid="input-country"
                  />
                ) : (
                  <div style={{ marginTop: '8px', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)' }}>
                    <span style={{ color: '#a1a1aa', fontSize: '13px', fontWeight: 500 }} data-testid="text-country">{(user as any)?.country || '—'}</span>
                  </div>
                )}
              </div>
              <div>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>City</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={editForm.city}
                    onChange={(e) => setEditForm(prev => ({ ...prev, city: e.target.value }))}
                    style={{ marginTop: '8px', width: '100%', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', color: '#a1a1aa', fontSize: '13px', fontWeight: 500, outline: 'none' }}
                    placeholder="City"
                    data-testid="input-city"
                  />
                ) : (
                  <div style={{ marginTop: '8px', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)' }}>
                    <span style={{ color: '#a1a1aa', fontSize: '13px', fontWeight: 500 }} data-testid="text-city">{(user as any)?.city || '—'}</span>
                  </div>
                )}
              </div>
              <div>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Timezone</label>
                {isEditing ? (
                  <select
                    value={editForm.timezone}
                    onChange={(e) => setEditForm(prev => ({ ...prev, timezone: e.target.value }))}
                    style={{ marginTop: '8px', width: '100%', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', color: '#a1a1aa', fontSize: '13px', fontWeight: 500, outline: 'none', appearance: 'none' as const }}
                    data-testid="select-timezone"
                  >
                    <option value="Asia/Dubai">Asia/Dubai (GMT+4)</option>
                    <option value="Asia/Riyadh">Asia/Riyadh (GMT+3)</option>
                    <option value="Asia/Muscat">Asia/Muscat (GMT+4)</option>
                    <option value="Asia/Bahrain">Asia/Bahrain (GMT+3)</option>
                    <option value="Asia/Qatar">Asia/Qatar (GMT+3)</option>
                    <option value="Asia/Kuwait">Asia/Kuwait (GMT+3)</option>
                    <option value="Europe/London">Europe/London (GMT+0)</option>
                    <option value="Europe/Paris">Europe/Paris (GMT+1)</option>
                    <option value="Europe/Berlin">Europe/Berlin (GMT+1)</option>
                    <option value="Europe/Moscow">Europe/Moscow (GMT+3)</option>
                    <option value="America/New_York">America/New York (GMT-5)</option>
                    <option value="America/Chicago">America/Chicago (GMT-6)</option>
                    <option value="America/Denver">America/Denver (GMT-7)</option>
                    <option value="America/Los_Angeles">America/Los Angeles (GMT-8)</option>
                    <option value="Asia/Kolkata">Asia/Kolkata (GMT+5:30)</option>
                    <option value="Asia/Karachi">Asia/Karachi (GMT+5)</option>
                    <option value="Asia/Singapore">Asia/Singapore (GMT+8)</option>
                    <option value="Asia/Hong_Kong">Asia/Hong Kong (GMT+8)</option>
                    <option value="Asia/Tokyo">Asia/Tokyo (GMT+9)</option>
                    <option value="Asia/Shanghai">Asia/Shanghai (GMT+8)</option>
                    <option value="Australia/Sydney">Australia/Sydney (GMT+11)</option>
                    <option value="Pacific/Auckland">Pacific/Auckland (GMT+13)</option>
                    <option value="Africa/Cairo">Africa/Cairo (GMT+2)</option>
                    <option value="Africa/Johannesburg">Africa/Johannesburg (GMT+2)</option>
                  </select>
                ) : (
                  <div style={{ marginTop: '8px', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)' }}>
                    <span style={{ color: '#a1a1aa', fontSize: '13px', fontWeight: 500 }} data-testid="text-timezone">{(user as any)?.timezone || 'Asia/Dubai'}</span>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Work */}
          <section style={{ marginBottom: '48px' }}>
            <h3 style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em', marginBottom: '20px' }}>Work Information</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '32px 48px' }}>
              <div style={{ gridColumn: 'span 2' }}>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Job Title</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={editForm.jobTitle}
                    onChange={(e) => setEditForm(prev => ({ ...prev, jobTitle: e.target.value }))}
                    style={{ marginTop: '8px', width: '100%', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', color: '#a1a1aa', fontSize: '13px', fontWeight: 500, outline: 'none' }}
                    placeholder="e.g., Senior Developer"
                    data-testid="input-job-title"
                  />
                ) : (
                  <div style={{ marginTop: '8px', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)' }}>
                    <span style={{ color: '#a1a1aa', fontSize: '13px', fontWeight: 500 }} data-testid="text-job-title">{(user as any)?.jobTitle || '—'}</span>
                  </div>
                )}
              </div>
              <div>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Branch</label>
                <div style={{ marginTop: '8px', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)' }}>
                  <span style={{ color: '#a1a1aa', fontSize: '13px', fontWeight: 500 }} data-testid="text-branch">{branch?.name || '—'}</span>
                </div>
              </div>
              <div>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Department</label>
                <div style={{ marginTop: '8px', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)' }}>
                  <span style={{ color: '#a1a1aa', fontSize: '13px', fontWeight: 500 }} data-testid="text-department">{department?.name || '—'}</span>
                </div>
              </div>
              <div>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Organization</label>
                <div style={{ marginTop: '8px', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)' }}>
                  <span style={{ color: '#a1a1aa', fontSize: '13px', fontWeight: 500 }}>{organization?.name || '—'}</span>
                </div>
              </div>
              <div>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Member Since</label>
                <div style={{ marginTop: '8px', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)' }}>
                  <span style={{ color: '#a1a1aa', fontSize: '13px', fontWeight: 500 }} data-testid="text-member-since">{formatDate(user?.createdAt)}</span>
                </div>
              </div>
            </div>
          </section>

          {/* About */}
          <section style={{ marginBottom: '48px' }}>
            <h3 style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em', marginBottom: '20px' }}>About You</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Bio <span style={{ color: '#3f3f46', fontWeight: 500, textTransform: 'none', letterSpacing: 'normal' }}>(Aria uses this to personalize assistance)</span></label>
                {isEditing ? (
                  <textarea
                    value={editForm.bio}
                    onChange={(e) => setEditForm(prev => ({ ...prev, bio: e.target.value }))}
                    style={{ marginTop: '8px', width: '100%', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', color: '#a1a1aa', fontSize: '13px', fontWeight: 500, outline: 'none', resize: 'none', minHeight: '100px' }}
                    rows={4}
                    placeholder="Tell us about yourself..."
                    data-testid="input-bio"
                  />
                ) : (
                  <div style={{ marginTop: '8px', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', minHeight: '60px' }}>
                    <span style={{ color: '#a1a1aa', fontSize: '13px', fontWeight: 500, whiteSpace: 'pre-wrap' }} data-testid="text-bio">{(user as any)?.bio || '—'}</span>
                  </div>
                )}
              </div>
              <div>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Skills <span style={{ color: '#3f3f46', fontWeight: 500, textTransform: 'none', letterSpacing: 'normal' }}>(Helps with task matching)</span></label>
                {isEditing ? (
                  <textarea
                    value={editForm.skills}
                    onChange={(e) => setEditForm(prev => ({ ...prev, skills: e.target.value }))}
                    style={{ marginTop: '8px', width: '100%', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', color: '#a1a1aa', fontSize: '13px', fontWeight: 500, outline: 'none', resize: 'none' }}
                    rows={2}
                    placeholder="List your skills..."
                    data-testid="input-skills"
                  />
                ) : (
                  <div style={{ marginTop: '8px', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)' }}>
                    <span style={{ color: '#a1a1aa', fontSize: '13px', fontWeight: 500, whiteSpace: 'pre-wrap' }} data-testid="text-skills">{(user as any)?.skills || '—'}</span>
                  </div>
                )}
              </div>
              <div>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Hobbies</label>
                {isEditing ? (
                  <textarea
                    value={editForm.hobbies}
                    onChange={(e) => setEditForm(prev => ({ ...prev, hobbies: e.target.value }))}
                    style={{ marginTop: '8px', width: '100%', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', color: '#a1a1aa', fontSize: '13px', fontWeight: 500, outline: 'none', resize: 'none' }}
                    rows={2}
                    placeholder="Your hobbies and interests..."
                    data-testid="input-hobbies"
                  />
                ) : (
                  <div style={{ marginTop: '8px', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)' }}>
                    <span style={{ color: '#a1a1aa', fontSize: '13px', fontWeight: 500, whiteSpace: 'pre-wrap' }} data-testid="text-hobbies">{(user as any)?.hobbies || '—'}</span>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Preferences */}
          <section style={{ marginBottom: '48px' }}>
            <h3 style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em', marginBottom: '20px' }}>Workspace Preferences</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', opacity: 0.5 }}>
                <div>
                  <p style={{ color: '#a1a1aa', fontSize: '13px', fontWeight: 500, margin: 0 }}>Environment Theme</p>
                  <p style={{ color: '#52525b', fontSize: '11px', fontWeight: 500, marginTop: '4px' }}>
                    Deep Space (Dark)
                  </p>
                </div>
                <div
                  style={{ padding: '10px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.05)', backgroundColor: 'transparent', color: '#3f3f46', cursor: 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  data-testid="button-toggle-theme"
                >
                  <Sun style={{ height: '16px', width: '16px' }} />
                </div>
              </div>
            </div>
          </section>

          {/* Email Signature */}
          <section style={{ marginBottom: '48px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Mail style={{ width: '14px', height: '14px', color: '#52525b' }} />
                <h3 style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em', margin: 0 }}>Email Signature</h3>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <span style={{ fontSize: '11px', color: '#52525b' }}>{sigForm.personalSigEnabled ? 'Enabled' : 'Disabled'}</span>
                <div
                  onClick={() => setSigForm(p => ({ ...p, personalSigEnabled: !p.personalSigEnabled }))}
                  style={{ position: 'relative', width: '40px', height: '22px', borderRadius: '11px', backgroundColor: sigForm.personalSigEnabled ? '#9333ea' : '#27272a', cursor: 'pointer', transition: 'background 0.2s', flexShrink: 0 }}
                >
                  <div style={{ position: 'absolute', top: '2px', left: sigForm.personalSigEnabled ? '20px' : '2px', width: '18px', height: '18px', borderRadius: '50%', backgroundColor: '#ffffff', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.4)' }} />
                </div>
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px 32px', marginBottom: '16px' }}>
              <div style={{ gridColumn: 'span 2' }}>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Company / Branch Display Name</label>
                <input
                  type="text"
                  value={sigForm.personalSigCompanyName}
                  onChange={(e) => setSigForm(p => ({ ...p, personalSigCompanyName: e.target.value }))}
                  placeholder="e.g. Al Basel Real Estate"
                  style={{ marginTop: '8px', width: '100%', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', color: '#a1a1aa', fontSize: '13px', fontWeight: 500, outline: 'none', boxSizing: 'border-box' }}
                />
              </div>
              {[
                { key: 'personalSigSocialLinkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/...' },
                { key: 'personalSigSocialInstagram', label: 'Instagram', placeholder: 'https://instagram.com/...' },
                { key: 'personalSigSocialFacebook', label: 'Facebook', placeholder: 'https://facebook.com/...' },
                { key: 'personalSigSocialTwitter', label: 'X (Twitter)', placeholder: 'https://x.com/...' },
                { key: 'personalSigSocialYoutube', label: 'YouTube', placeholder: 'https://youtube.com/...' },
              ].map(({ key, label, placeholder }) => (
                <div key={key}>
                  <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>{label}</label>
                  <input
                    type="text"
                    value={(sigForm as any)[key]}
                    onChange={(e) => setSigForm(p => ({ ...p, [key]: e.target.value }))}
                    placeholder={placeholder}
                    style={{ marginTop: '8px', width: '100%', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', color: '#a1a1aa', fontSize: '13px', fontWeight: 500, outline: 'none', boxSizing: 'border-box' }}
                  />
                </div>
              ))}
            </div>
            {sigForm.personalSigEnabled && (
              <div style={{ padding: '20px', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.01)', marginBottom: '16px' }}>
                <p style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em', marginBottom: '12px' }}>Preview</p>
                <div style={{ backgroundColor: '#ffffff', borderRadius: '8px', padding: '20px' }}>
                  <p style={{ margin: '0 0 8px', fontSize: '13px', color: '#333' }}>Best regards,</p>
                  <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '2px solid #9333ea' }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#111' }}>{user?.name || 'Your Name'}</div>
                    {(user as any)?.jobTitle && <div style={{ fontSize: '12px', color: '#666', marginTop: '2px' }}>{(user as any).jobTitle}</div>}
                    {sigForm.personalSigCompanyName && <div style={{ fontSize: '13px', fontWeight: 700, color: '#9333ea', marginTop: '3px' }}>{sigForm.personalSigCompanyName}</div>}
                    <div style={{ marginTop: '6px', display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                      {sigForm.personalSigSocialLinkedin && <a href="#" style={{ fontSize: '12px', color: '#9333ea', textDecoration: 'none' }}>LinkedIn</a>}
                      {sigForm.personalSigSocialInstagram && <a href="#" style={{ fontSize: '12px', color: '#9333ea', textDecoration: 'none' }}>Instagram</a>}
                      {sigForm.personalSigSocialFacebook && <a href="#" style={{ fontSize: '12px', color: '#9333ea', textDecoration: 'none' }}>Facebook</a>}
                      {sigForm.personalSigSocialTwitter && <a href="#" style={{ fontSize: '12px', color: '#9333ea', textDecoration: 'none' }}>X (Twitter)</a>}
                      {sigForm.personalSigSocialYoutube && <a href="#" style={{ fontSize: '12px', color: '#9333ea', textDecoration: 'none' }}>YouTube</a>}
                    </div>
                  </div>
                </div>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                onClick={handleSaveSignature}
                disabled={isSavingSig}
                style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 24px', background: 'linear-gradient(135deg, #9333ea 0%, #7c3aed 100%)', color: '#ffffff', borderRadius: '10px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', border: '1px solid #a855f7', cursor: isSavingSig ? 'not-allowed' : 'pointer', opacity: isSavingSig ? 0.6 : 1 }}
              >
                <Save style={{ width: '12px', height: '12px' }} />
                {isSavingSig ? 'Saving...' : 'Save Signature'}
              </button>
            </div>
          </section>

          {/* ARIA Auto-Reply */}
          <section style={{ marginBottom: '48px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Bot style={{ width: '14px', height: '14px', color: '#52525b' }} />
                <h3 style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em', margin: 0 }}>ARIA Auto-Reply</h3>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <span style={{ fontSize: '11px', color: '#52525b' }}>{ariaForm.personalAriaAutoReplyEnabled ? 'Enabled' : 'Disabled'}</span>
                <div
                  onClick={() => setAriaForm(p => ({ ...p, personalAriaAutoReplyEnabled: !p.personalAriaAutoReplyEnabled }))}
                  style={{ position: 'relative', width: '40px', height: '22px', borderRadius: '11px', backgroundColor: ariaForm.personalAriaAutoReplyEnabled ? '#9333ea' : '#27272a', cursor: 'pointer', transition: 'background 0.2s', flexShrink: 0 }}
                >
                  <div style={{ position: 'absolute', top: '2px', left: ariaForm.personalAriaAutoReplyEnabled ? '20px' : '2px', width: '18px', height: '18px', borderRadius: '50%', backgroundColor: '#ffffff', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.4)' }} />
                </div>
              </label>
            </div>
            <div style={{ padding: '14px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.01)', marginBottom: '16px', fontSize: '12px', color: '#52525b', lineHeight: 1.6 }}>
              ARIA will automatically reply to incoming emails outside your business hours using CRM context and conversation history.
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px 32px', marginBottom: '16px' }}>
              <div>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Reply Delay</label>
                <select
                  value={ariaForm.personalAriaAutoReplyMinutes}
                  onChange={(e) => setAriaForm(p => ({ ...p, personalAriaAutoReplyMinutes: parseInt(e.target.value) }))}
                  style={{ marginTop: '8px', width: '100%', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', color: '#a1a1aa', fontSize: '13px', fontWeight: 500, outline: 'none', appearance: 'none' as const }}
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
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Timezone</label>
                <select
                  value={ariaForm.personalAriaBizTimezone}
                  onChange={(e) => setAriaForm(p => ({ ...p, personalAriaBizTimezone: e.target.value }))}
                  style={{ marginTop: '8px', width: '100%', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', color: '#a1a1aa', fontSize: '13px', fontWeight: 500, outline: 'none', appearance: 'none' as const }}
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
              <div>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Hours Start</label>
                <input
                  type="time"
                  value={ariaForm.personalAriaBizHoursStart}
                  onChange={(e) => setAriaForm(p => ({ ...p, personalAriaBizHoursStart: e.target.value }))}
                  style={{ marginTop: '8px', width: '100%', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', color: '#a1a1aa', fontSize: '13px', fontWeight: 500, outline: 'none' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Hours End</label>
                <input
                  type="time"
                  value={ariaForm.personalAriaBizHoursEnd}
                  onChange={(e) => setAriaForm(p => ({ ...p, personalAriaBizHoursEnd: e.target.value }))}
                  style={{ marginTop: '8px', width: '100%', padding: '12px 16px', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', color: '#a1a1aa', fontSize: '13px', fontWeight: 500, outline: 'none' }}
                />
              </div>
            </div>
            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em', display: 'block', marginBottom: '10px' }}>Business Days</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {['monday','tuesday','wednesday','thursday','friday','saturday','sunday'].map(day => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setAriaForm(p => ({
                      ...p,
                      personalAriaBizDays: p.personalAriaBizDays.includes(day)
                        ? p.personalAriaBizDays.filter(d => d !== day)
                        : [...p.personalAriaBizDays, day],
                    }))}
                    style={{ padding: '6px 12px', borderRadius: '8px', fontSize: '11px', fontWeight: 600, cursor: 'pointer', border: 'none', transition: 'all 0.15s', ...(ariaForm.personalAriaBizDays.includes(day) ? { backgroundColor: '#9333ea', color: '#fff' } : { backgroundColor: 'rgba(255,255,255,0.04)', color: '#52525b' }) }}
                  >
                    {day.charAt(0).toUpperCase() + day.slice(1, 3)}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                onClick={handleSaveAria}
                disabled={isSavingAria}
                style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 24px', background: 'linear-gradient(135deg, #9333ea 0%, #7c3aed 100%)', color: '#ffffff', borderRadius: '10px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', border: '1px solid #a855f7', cursor: isSavingAria ? 'not-allowed' : 'pointer', opacity: isSavingAria ? 0.6 : 1 }}
              >
                <Save style={{ width: '12px', height: '12px' }} />
                {isSavingAria ? 'Saving...' : 'Save Auto-Reply'}
              </button>
            </div>
          </section>

          {/* WhatsApp & Notifications */}
          <section style={{ marginBottom: '48px' }}>
            <h3 style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em', marginBottom: '20px' }}>WhatsApp & Notifications</h3>

            {/* WhatsApp phone */}
            <div style={{ background: 'rgba(37,211,102,0.04)', border: '1px solid rgba(37,211,102,0.12)', borderRadius: '16px', padding: '20px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <MessageCircle style={{ width: '16px', height: '16px', color: '#25d366' }} />
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#fff' }}>My WhatsApp Number</span>
              </div>
              <p style={{ fontSize: '11px', color: '#71717a', marginBottom: '14px' }}>
                ARIA will send you system notifications here. Use your full number with country code (e.g. 971501234567 — no + or spaces).
              </p>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="tel"
                  value={whatsappPhone}
                  onChange={e => setWhatsappPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="971501234567"
                  style={{ flex: 1, padding: '10px 14px', borderRadius: '10px', border: '1px solid rgba(37,211,102,0.2)', backgroundColor: 'rgba(255,255,255,0.03)', color: '#fff', fontSize: '13px', outline: 'none' }}
                />
                <button
                  onClick={handleSaveWhatsapp}
                  disabled={isSavingWhatsapp}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 18px', background: 'linear-gradient(135deg, #25d366 0%, #128c7e 100%)', color: '#fff', borderRadius: '10px', fontSize: '11px', fontWeight: 700, border: 'none', cursor: isSavingWhatsapp ? 'not-allowed' : 'pointer', opacity: isSavingWhatsapp ? 0.6 : 1 }}
                >
                  <Save style={{ width: '12px', height: '12px' }} />
                  {isSavingWhatsapp ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>

            {/* Notification delivery channel */}
            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: '16px', padding: '20px' }}>
              <div style={{ marginBottom: '14px' }}>
                <p style={{ fontSize: '13px', fontWeight: 600, color: '#fff', marginBottom: '4px' }}>Notification Delivery Channel</p>
                <p style={{ fontSize: '11px', color: '#71717a' }}>Choose how ARIA and the system delivers alerts to you.</p>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' as const, marginBottom: '14px' }}>
                {[
                  { value: 'email',    label: '✉️ Email only' },
                  { value: 'telegram', label: '✈️ Telegram only' },
                  { value: 'whatsapp', label: '💬 WhatsApp only' },
                  { value: 'both',     label: '✉️+✈️ Email + Telegram' },
                  { value: 'all',      label: '🔔 All channels' },
                ].map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => setNotifChannel(opt.value as any)}
                    style={{ padding: '7px 14px', borderRadius: '8px', fontSize: '11px', fontWeight: 600, border: 'none', cursor: 'pointer', transition: 'all 0.15s', ...(notifChannel === opt.value ? { background: '#9333ea', color: '#fff' } : { background: 'rgba(255,255,255,0.04)', color: '#71717a' }) }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  onClick={handleSaveNotifChannel}
                  disabled={isSavingNotifChannel}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 24px', background: 'linear-gradient(135deg, #9333ea 0%, #7c3aed 100%)', color: '#fff', borderRadius: '10px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: '0.1em', border: '1px solid #a855f7', cursor: isSavingNotifChannel ? 'not-allowed' : 'pointer', opacity: isSavingNotifChannel ? 0.6 : 1 }}
                >
                  <Save style={{ width: '12px', height: '12px' }} />
                  {isSavingNotifChannel ? 'Saving...' : 'Save Channel'}
                </button>
              </div>
            </div>
          </section>

          {/* Connected Apps */}
          <section style={{ marginBottom: '48px' }}>
            <h3 style={{ fontSize: '9px', fontWeight: 700, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.3em', marginBottom: '20px' }}>Connected Applications</h3>
            <ConnectedApps />
          </section>

          {/* Save Button */}
          {isEditing && (
            <div style={{ paddingTop: '24px', borderTop: '1px solid rgba(255,255,255,0.03)' }}>
              <button 
                onClick={handleSave}
                disabled={isLoading}
                className="bg-purple-600 hover:bg-purple-500 text-white"
                style={{ padding: '12px 28px', background: 'linear-gradient(135deg, #9333ea 0%, #7c3aed 100%)', color: '#ffffff', borderRadius: '10px', fontSize: '12px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em', border: '2px solid #a855f7', cursor: 'pointer', opacity: isLoading ? 0.5 : 1, display: 'flex', alignItems: 'center', gap: '10px', boxShadow: '0 4px 20px rgba(147, 51, 234, 0.4)' }}
                data-testid="button-save-profile"
              >
                <Save style={{ height: '14px', width: '14px' }} />
                {isLoading ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Profile;
