import { useState, useMemo } from 'react';
import { useApi, apiCall } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { 
  Calendar as CalendarIcon, 
  Plus, 
  ChevronLeft, 
  ChevronRight,
  Hash,
  Video,
  X,
  Edit,
  Trash2,
  Users,
  UserPlus,
  Mail
} from 'lucide-react';

interface Meeting {
  id: string;
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  type: string;
  status: string;
}

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface ExternalGuest {
  name: string;
  email: string;
  company?: string;
}

export default function CalendarWorkspace() {
  const { user, token } = useAuth();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'week' | 'day'>('week');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<Meeting | null>(null);
  
  const { data: meetings, refetch } = useApi<Meeting[]>('/api/meetings');
  const { data: teamMembers } = useApi<TeamMember[]>('/api/users');
  const safeMeetings = Array.isArray(meetings) ? meetings : [];
  const safeTeamMembers = Array.isArray(teamMembers) ? teamMembers.filter(m => m.id !== user?.id) : [];

  const [newMeeting, setNewMeeting] = useState({
    title: '',
    description: '',
    startTime: '',
    endTime: '',
    type: 'meeting',
  });

  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
  const [externalGuests, setExternalGuests] = useState<ExternalGuest[]>([]);
  const [newGuestName, setNewGuestName] = useState('');
  const [newGuestEmail, setNewGuestEmail] = useState('');
  const [newGuestCompany, setNewGuestCompany] = useState('');

  const [editParticipants, setEditParticipants] = useState<string[]>([]);
  const [editExternalGuests, setEditExternalGuests] = useState<ExternalGuest[]>([]);
  const [editGuestName, setEditGuestName] = useState('');
  const [editGuestEmail, setEditGuestEmail] = useState('');
  const [editGuestCompany, setEditGuestCompany] = useState('');

  const toggleParticipant = (userId: string) => {
    setSelectedParticipants(prev => 
      prev.includes(userId) 
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  const toggleEditParticipant = (userId: string) => {
    setEditParticipants(prev => 
      prev.includes(userId) 
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  const addExternalGuest = () => {
    if (newGuestName && newGuestEmail) {
      setExternalGuests([...externalGuests, { name: newGuestName, email: newGuestEmail, company: newGuestCompany || undefined }]);
      setNewGuestName('');
      setNewGuestEmail('');
      setNewGuestCompany('');
    }
  };

  const removeExternalGuest = (index: number) => {
    setExternalGuests(externalGuests.filter((_, i) => i !== index));
  };

  const addEditExternalGuest = () => {
    if (editGuestName && editGuestEmail) {
      setEditExternalGuests([...editExternalGuests, { name: editGuestName, email: editGuestEmail, company: editGuestCompany || undefined }]);
      setEditGuestName('');
      setEditGuestEmail('');
      setEditGuestCompany('');
    }
  };

  const removeEditExternalGuest = (index: number) => {
    setEditExternalGuests(editExternalGuests.filter((_, i) => i !== index));
  };

  const resetCreateForm = () => {
    setNewMeeting({ title: '', description: '', startTime: '', endTime: '', type: 'meeting' });
    setSelectedParticipants([]);
    setExternalGuests([]);
    setNewGuestName('');
    setNewGuestEmail('');
    setNewGuestCompany('');
  };

  const getWeekDays = () => {
    const start = new Date(currentDate);
    const day = start.getDay();
    start.setDate(start.getDate() - day);
    
    const days = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      days.push(date);
    }
    return days;
  };

  const weekDays = getWeekDays();
  const timeSlots = Array.from({ length: 24 }, (_, i) => i); // 12 AM to 11 PM (full 24 hours)

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const formatDateRange = () => {
    const start = weekDays[0];
    const end = weekDays[6];
    const startMonth = start.toLocaleDateString('en-US', { month: 'long' });
    const endMonth = end.toLocaleDateString('en-US', { month: 'long' });
    
    if (startMonth === endMonth) {
      return `${startMonth} ${start.getFullYear()}`;
    }
    return `${startMonth} - ${endMonth} ${end.getFullYear()}`;
  };

  const navigateWeek = (direction: number) => {
    const newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() + direction * 7);
    setCurrentDate(newDate);
  };

  const navigateDay = (direction: number) => {
    const newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() + direction);
    setCurrentDate(newDate);
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const isToday = (date: Date) => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const getMeetingsForSlot = (date: Date, hour: number) => {
    return safeMeetings.filter(meeting => {
      const meetingDate = new Date(meeting.startTime);
      return meetingDate.toDateString() === date.toDateString() && 
             meetingDate.getHours() === hour;
    });
  };

  const getMeetingDuration = (meeting: Meeting) => {
    const start = new Date(meeting.startTime);
    const end = new Date(meeting.endTime);
    return (end.getTime() - start.getTime()) / (1000 * 60 * 60);
  };

  // Convert ISO string to local datetime-local format (YYYY-MM-DDTHH:mm)
  const toLocalDatetimeString = (isoString: string) => {
    const date = new Date(isoString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const getEventColor = (type: string) => {
    switch (type) {
      case 'video': return 'border-l-[hsl(var(--info))] bg-[hsl(var(--info-subtle))]';
      case 'call': return 'border-l-[hsl(var(--success))] bg-[hsl(var(--success-subtle))]';
      case 'external': return 'border-l-[hsl(var(--warning))] bg-[hsl(var(--warning-subtle))]';
      default: return 'border-l-[hsl(var(--primary))] bg-[hsl(var(--primary-subtle))]';
    }
  };

  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const meetingData = {
        ...newMeeting,
        attendees: selectedParticipants,
        externalAttendees: externalGuests
      };
      await apiCall('/api/meetings', {
        method: 'POST',
        body: meetingData,
        token: token!
      });
      toast.success('Meeting created successfully!');
      setShowCreateModal(false);
      resetCreateForm();
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to create meeting');
    }
  };

  const openEditModal = async (meeting: Meeting) => {
    console.log('Opening edit modal for meeting:', meeting.id);
    setEditingMeeting(meeting);
    setShowEditModal(true);
    
    // Fetch existing attendees for this meeting
    try {
      const response = await fetch(`/api/meetings/${meeting.id}/attendees`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const attendees = await response.json();
        console.log('Fetched meeting attendees:', attendees);
        
        // Separate internal and external attendees
        const internalIds: string[] = [];
        const externalList: ExternalGuest[] = [];
        
        for (const att of attendees) {
          if (att.attendeeType === 'internal' && att.userId) {
            internalIds.push(att.userId);
          } else if (att.attendeeType === 'external') {
            externalList.push({
              name: att.externalName || '',
              email: att.externalEmail || '',
              company: att.externalCompany || undefined
            });
          }
        }
        
        setEditParticipants(internalIds);
        setEditExternalGuests(externalList);
      }
    } catch (error) {
      console.error('Failed to fetch meeting attendees:', error);
    }
  };

  const handleEditMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMeeting) return;
    
    // Convert local datetime strings to ISO format for the API
    const startTimeISO = editingMeeting.startTime.includes('T') && !editingMeeting.startTime.includes('Z')
      ? new Date(editingMeeting.startTime).toISOString()
      : editingMeeting.startTime;
    const endTimeISO = editingMeeting.endTime.includes('T') && !editingMeeting.endTime.includes('Z')
      ? new Date(editingMeeting.endTime).toISOString()
      : editingMeeting.endTime;
    
    try {
      await apiCall(`/api/meetings/${editingMeeting.id}`, {
        method: 'PUT',
        body: {
          title: editingMeeting.title,
          description: editingMeeting.description,
          startTime: startTimeISO,
          endTime: endTimeISO,
          type: editingMeeting.type,
          status: editingMeeting.status,
          attendees: editParticipants,
          externalAttendees: editExternalGuests
        },
        token: token!
      });
      toast.success('Meeting updated successfully!');
      setShowEditModal(false);
      setEditingMeeting(null);
      setEditParticipants([]);
      setEditExternalGuests([]);
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update meeting');
    }
  };

  const handleDeleteMeeting = async (meetingId: string) => {
    if (!confirm('Are you sure you want to delete this meeting?')) return;
    
    try {
      await apiCall(`/api/meetings/${meetingId}`, {
        method: 'DELETE',
        token: token!
      });
      toast.success('Meeting deleted successfully!');
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete meeting');
    }
  };

  const handleCancelMeeting = async () => {
    if (!editingMeeting) return;
    
    try {
      await apiCall(`/api/meetings/${editingMeeting.id}`, {
        method: 'PUT',
        body: { status: 'cancelled' },
        token: token!
      });
      toast.success('Meeting cancelled successfully!');
      setShowEditModal(false);
      setEditingMeeting(null);
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to cancel meeting');
    }
  };

  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: 'var(--theme-bg-primary)' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: '1px solid var(--theme-border-strong)', backgroundColor: 'var(--theme-bg-primary)' }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 flex items-center justify-center" style={{ backgroundColor: '#818cf8', borderRadius: '8px' }}>
            <CalendarIcon size={20} className="text-white" />
          </div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Calendar</h1>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={() => toast('Coming soon!', { icon: '🚀' })}
            className="flex items-center gap-2 px-3 py-2 text-sm transition-colors"
            style={{ color: 'var(--theme-text-muted)', borderRadius: '8px' }}
            data-testid="button-join-id"
          >
            <Hash size={16} />
            Join with an ID
          </button>
          <button 
            onClick={() => toast('Coming soon!', { icon: '🚀' })}
            className="flex items-center gap-2 px-3 py-2 text-sm transition-colors"
            style={{ color: 'var(--theme-text-muted)', borderRadius: '8px' }}
            data-testid="button-meet-now"
          >
            <Video size={16} />
            Meet now
          </button>
          <button 
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 text-white text-sm font-medium"
            style={{ backgroundColor: '#818cf8', borderRadius: '8px' }}
            data-testid="button-new-meeting"
          >
            <Plus size={16} />
            New meeting
          </button>
        </div>
      </div>

      {/* Calendar Navigation */}
      <div className="flex items-center justify-between px-6 py-3" style={{ borderBottom: '1px solid var(--theme-border-strong)', backgroundColor: 'var(--theme-bg-primary)' }}>
        <div className="flex items-center gap-4">
          <button 
            onClick={goToToday}
            className="flex items-center gap-2 px-3 py-1.5 text-sm transition-colors"
            style={{ color: 'var(--theme-text-secondary)', border: '1px solid var(--theme-border-strong)', borderRadius: '8px' }}
            data-testid="button-today"
          >
            <CalendarIcon size={14} />
            Today
          </button>
          <div className="flex items-center gap-1">
            <button 
              onClick={() => viewMode === 'week' ? navigateWeek(-1) : navigateDay(-1)}
              className="p-1.5 transition-colors"
              style={{ color: 'var(--theme-text-muted)', borderRadius: '4px' }}
              data-testid="button-prev"
            >
              <ChevronLeft size={18} />
            </button>
            <button 
              onClick={() => viewMode === 'week' ? navigateWeek(1) : navigateDay(1)}
              className="p-1.5 transition-colors"
              style={{ color: 'var(--theme-text-muted)', borderRadius: '4px' }}
              data-testid="button-next"
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <span className="text-sm font-medium" style={{ color: 'var(--theme-text-primary)' }}>
            {viewMode === 'week' ? formatDateRange() : currentDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setViewMode('week')}
            className="px-3 py-1.5 text-sm font-medium transition-colors"
            style={{ 
              backgroundColor: viewMode === 'week' ? '#818cf8' : 'transparent',
              color: viewMode === 'week' ? '#ffffff' : '#71717a',
              borderRadius: '8px'
            }}
            data-testid="button-week-view"
          >
            Week
          </button>
          <button
            onClick={() => setViewMode('day')}
            className="px-3 py-1.5 text-sm font-medium transition-colors"
            style={{ 
              backgroundColor: viewMode === 'day' ? '#818cf8' : 'transparent',
              color: viewMode === 'day' ? '#ffffff' : '#71717a',
              borderRadius: '8px'
            }}
            data-testid="button-day-view"
          >
            Day
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="flex-1 overflow-auto" style={{ backgroundColor: 'var(--theme-bg-primary)' }}>
        {viewMode === 'week' ? (
          <div className="min-w-[800px]">
            {/* Week View - Day Headers */}
            <div className="grid grid-cols-8 sticky top-0 z-10" style={{ borderBottom: '1px solid var(--theme-border-strong)', backgroundColor: 'var(--theme-bg-primary)' }}>
              <div className="p-3"></div>
              {weekDays.map((date, i) => (
                <div 
                  key={i} 
                  className="p-3 text-center"
                  style={{ 
                    borderLeft: '1px solid var(--theme-border)',
                    backgroundColor: isToday(date) ? 'rgba(129,140,248,0.1)' : 'transparent'
                  }}
                >
                  <div className="text-2xl font-semibold" style={{ color: isToday(date) ? '#818cf8' : '#ffffff' }}>
                    {date.getDate()}
                  </div>
                  <div className="text-xs" style={{ color: isToday(date) ? '#818cf8' : '#71717a' }}>
                    {date.toLocaleDateString('en-US', { weekday: 'long' })}
                  </div>
                </div>
              ))}
            </div>

            {/* Week View - Time Slots */}
            {timeSlots.map((hour) => (
              <div key={hour} className="grid grid-cols-8" style={{ borderBottom: '1px solid var(--theme-border)' }}>
                <div className="p-2 text-right pr-4 text-xs h-16 flex items-start justify-end" style={{ color: 'var(--theme-text-dim)' }}>
                  {hour === 12 ? '12 PM' : hour > 12 ? `${hour - 12} PM` : `${hour} AM`}
                </div>
                {weekDays.map((date, dayIndex) => {
                  const slotMeetings = getMeetingsForSlot(date, hour);
                  return (
                    <div 
                      key={dayIndex} 
                      className="h-16 relative"
                      style={{ 
                        borderLeft: '1px solid var(--theme-border)',
                        backgroundColor: isToday(date) ? 'rgba(129,140,248,0.05)' : 'transparent'
                      }}
                    >
                      {slotMeetings.map((meeting, mIndex) => {
                        const total = slotMeetings.length;
                        const widthPercent = total > 1 ? (100 / total) : 100;
                        const leftPercent = total > 1 ? (mIndex * widthPercent) : 0;
                        return (
                        <div
                          key={meeting.id}
                          onClick={() => openEditModal(meeting)}
                          className="absolute top-1 p-1.5 text-xs cursor-pointer hover:opacity-80 transition-all overflow-hidden"
                          style={{ 
                            height: `${Math.max(getMeetingDuration(meeting) * 64 - 8, 48)}px`,
                            zIndex: 10 + mIndex,
                            left: `calc(${leftPercent}% + 2px)`,
                            width: `calc(${widthPercent}% - 4px)`,
                            backgroundColor: 'rgba(129,140,248,0.15)',
                            borderLeft: '2px solid #818cf8',
                            borderRadius: '4px',
                            opacity: meeting.status === 'cancelled' ? 0.5 : 1
                          }}
                          data-testid={`meeting-${meeting.id}`}
                        >
                          <div className="font-medium truncate" style={{ color: 'var(--theme-text-primary)', textDecoration: meeting.status === 'cancelled' ? 'line-through' : 'none', fontSize: total > 2 ? '10px' : undefined }}>{meeting.title}</div>
                          <div className="truncate" style={{ color: 'var(--theme-text-secondary)', marginTop: '2px', fontSize: total > 2 ? '9px' : undefined }}>
                            {new Date(meeting.startTime).toLocaleTimeString('en-US', { 
                              hour: 'numeric', 
                              minute: '2-digit',
                              hour12: true 
                            })} - {new Date(meeting.endTime).toLocaleTimeString('en-US', { 
                              hour: 'numeric', 
                              minute: '2-digit',
                              hour12: true 
                            })}
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <div className="max-w-3xl mx-auto">
            {/* Day View - Single Column */}
            <div className="sticky top-0 z-10 py-4" style={{ borderBottom: '1px solid var(--theme-border-strong)', backgroundColor: 'var(--theme-bg-primary)' }}>
              <div className="text-center" style={{ color: isToday(currentDate) ? '#818cf8' : '#ffffff' }}>
                <div className="text-3xl font-semibold">{currentDate.getDate()}</div>
                <div className="text-sm">{currentDate.toLocaleDateString('en-US', { weekday: 'long' })}</div>
              </div>
            </div>

            {/* Day View - Time Slots */}
            {timeSlots.map((hour) => {
              const slotMeetings = getMeetingsForSlot(currentDate, hour);
              return (
                <div key={hour} className="flex" style={{ borderBottom: '1px solid var(--theme-border)' }}>
                  <div className="w-20 shrink-0 p-3 text-right text-xs" style={{ color: 'var(--theme-text-dim)' }}>
                    {hour === 12 ? '12 PM' : hour > 12 ? `${hour - 12} PM` : `${hour} AM`}
                  </div>
                  <div 
                    className="flex-1 min-h-[80px] relative"
                    style={{ 
                      borderLeft: '1px solid var(--theme-border)',
                      backgroundColor: isToday(currentDate) ? 'rgba(129,140,248,0.05)' : 'transparent'
                    }}
                  >
                    {slotMeetings.map((meeting, mIndex) => {
                      const total = slotMeetings.length;
                      const widthPercent = total > 1 ? (100 / total) : 100;
                      const leftPercent = total > 1 ? (mIndex * widthPercent) : 0;
                      return (
                      <div
                        key={meeting.id}
                        onClick={() => openEditModal(meeting)}
                        className="absolute top-2 p-3 cursor-pointer hover:opacity-80 transition-all overflow-hidden"
                        style={{ 
                          height: `${Math.max(getMeetingDuration(meeting) * 80 - 16, 60)}px`,
                          zIndex: 10 + mIndex,
                          left: `calc(${leftPercent}% + 4px)`,
                          width: `calc(${widthPercent}% - 8px)`,
                          backgroundColor: 'rgba(129,140,248,0.15)',
                          borderLeft: '4px solid #818cf8',
                          borderRadius: '8px',
                          opacity: meeting.status === 'cancelled' ? 0.5 : 1
                        }}
                        data-testid={`meeting-${meeting.id}`}
                      >
                        <div className="font-medium truncate" style={{ color: 'var(--theme-text-primary)', textDecoration: meeting.status === 'cancelled' ? 'line-through' : 'none' }}>{meeting.title}</div>
                        <div className="text-sm truncate" style={{ color: 'var(--theme-text-secondary)', marginTop: '4px' }}>
                          {new Date(meeting.startTime).toLocaleTimeString('en-US', { 
                            hour: 'numeric', 
                            minute: '2-digit',
                            hour12: true 
                          })} - {new Date(meeting.endTime).toLocaleTimeString('en-US', { 
                            hour: 'numeric', 
                            minute: '2-digit',
                            hour12: true 
                          })}
                        </div>
                        {meeting.description && (
                          <div className="text-xs mt-1 line-clamp-2" style={{ color: 'var(--theme-text-muted)' }}>{meeting.description}</div>
                        )}
                        {meeting.status === 'cancelled' && (
                          <div className="text-xs text-red-500 font-medium mt-1">Cancelled</div>
                        )}
                      </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Meeting Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[hsl(var(--surface))] rounded-xl border border-[hsl(var(--border))] w-full max-w-lg shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))]">
              <h2 className="text-lg font-semibold text-[hsl(var(--text-main))]">New Meeting</h2>
              <button 
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-[hsl(var(--text-sub))] hover:text-[hsl(var(--text-main))] rounded"
                data-testid="button-close-modal"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateMeeting} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--text-main))] mb-1">Title</label>
                <input
                  type="text"
                  value={newMeeting.title}
                  onChange={(e) => setNewMeeting({...newMeeting, title: e.target.value})}
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] placeholder-[hsl(var(--text-sub))] focus:outline-none focus:border-[hsl(var(--primary))]"
                  placeholder="Meeting title"
                  required
                  data-testid="input-meeting-title"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--text-main))] mb-1">Start</label>
                  <input
                    type="datetime-local"
                    value={newMeeting.startTime}
                    onChange={(e) => setNewMeeting({...newMeeting, startTime: e.target.value})}
                    className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] focus:outline-none focus:border-[hsl(var(--primary))]"
                    required
                    data-testid="input-meeting-start"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--text-main))] mb-1">End</label>
                  <input
                    type="datetime-local"
                    value={newMeeting.endTime}
                    onChange={(e) => setNewMeeting({...newMeeting, endTime: e.target.value})}
                    className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] focus:outline-none focus:border-[hsl(var(--primary))]"
                    required
                    data-testid="input-meeting-end"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--text-main))] mb-1">Type</label>
                <select
                  value={newMeeting.type}
                  onChange={(e) => setNewMeeting({...newMeeting, type: e.target.value})}
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] focus:outline-none focus:border-[hsl(var(--primary))]"
                  data-testid="select-meeting-type"
                >
                  <option value="meeting">Meeting</option>
                  <option value="video">Video Call</option>
                  <option value="call">Phone Call</option>
                  <option value="external">External</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-[hsl(var(--text-main))] mb-1 flex items-center gap-2">
                  <Users size={16} />
                  Team Participants
                </label>
                <div className="max-h-32 overflow-y-auto border border-[hsl(var(--border))] rounded-lg bg-[hsl(var(--background))]">
                  {safeTeamMembers.length > 0 ? (
                    safeTeamMembers.map(member => (
                      <label 
                        key={member.id} 
                        className="flex items-center gap-2 px-3 py-2 hover:bg-[hsl(var(--surface-hover))] cursor-pointer border-b border-[hsl(var(--border))] last:border-b-0"
                      >
                        <input
                          type="checkbox"
                          checked={selectedParticipants.includes(member.id)}
                          onChange={() => toggleParticipant(member.id)}
                          className="rounded border-[hsl(var(--border))]"
                        />
                        <span className="text-sm text-[hsl(var(--text-main))]">{member.name}</span>
                        <span className="text-xs text-[hsl(var(--text-sub))]">({member.role})</span>
                      </label>
                    ))
                  ) : (
                    <div className="px-3 py-2 text-sm text-[hsl(var(--text-sub))]">No team members available</div>
                  )}
                </div>
                {selectedParticipants.length > 0 && (
                  <div className="text-xs text-[hsl(var(--text-sub))] mt-1">{selectedParticipants.length} participant(s) selected</div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[hsl(var(--text-main))] mb-1 flex items-center gap-2">
                  <UserPlus size={16} />
                  External Guests
                </label>
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newGuestName}
                      onChange={(e) => setNewGuestName(e.target.value)}
                      placeholder="Name"
                      className="flex-1 px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] placeholder-[hsl(var(--text-sub))] focus:outline-none focus:border-[hsl(var(--primary))] text-sm"
                    />
                    <input
                      type="email"
                      value={newGuestEmail}
                      onChange={(e) => setNewGuestEmail(e.target.value)}
                      placeholder="Email"
                      className="flex-1 px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] placeholder-[hsl(var(--text-sub))] focus:outline-none focus:border-[hsl(var(--primary))] text-sm"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newGuestCompany}
                      onChange={(e) => setNewGuestCompany(e.target.value)}
                      placeholder="Company (optional)"
                      className="flex-1 px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] placeholder-[hsl(var(--text-sub))] focus:outline-none focus:border-[hsl(var(--primary))] text-sm"
                    />
                    <button
                      type="button"
                      onClick={addExternalGuest}
                      disabled={!newGuestName || !newGuestEmail}
                      className="px-3 py-2 bg-[hsl(var(--primary))] text-white rounded-lg hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                    >
                      Add
                    </button>
                  </div>
                  {externalGuests.length > 0 && (
                    <div className="border border-[hsl(var(--border))] rounded-lg bg-[hsl(var(--background))] divide-y divide-[hsl(var(--border))]">
                      {externalGuests.map((guest, index) => (
                        <div key={index} className="flex items-center justify-between px-3 py-2">
                          <div className="flex items-center gap-2">
                            <Mail size={14} className="text-[hsl(var(--text-sub))]" />
                            <span className="text-sm text-[hsl(var(--text-main))]">{guest.name}</span>
                            <span className="text-xs text-[hsl(var(--text-sub))]">({guest.email})</span>
                            {guest.company && <span className="text-xs text-[hsl(var(--text-sub))]">- {guest.company}</span>}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeExternalGuest(index)}
                            className="text-[hsl(var(--text-sub))] hover:text-red-500"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[hsl(var(--text-main))] mb-1">Description</label>
                <textarea
                  value={newMeeting.description}
                  onChange={(e) => setNewMeeting({...newMeeting, description: e.target.value})}
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] placeholder-[hsl(var(--text-sub))] focus:outline-none focus:border-[hsl(var(--primary))] resize-none"
                  rows={2}
                  placeholder="Optional description"
                  data-testid="input-meeting-description"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-sm text-[hsl(var(--text-sub))] hover:text-[hsl(var(--text-main))] rounded-lg hover:bg-[hsl(var(--surface-hover))] dark:hover:bg-[#2C2E33] transition-colors"
                  data-testid="button-cancel-meeting"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[hsl(var(--primary))] text-white rounded-lg hover:opacity-90 transition-opacity text-sm font-medium"
                  data-testid="button-create-meeting"
                >
                  Create Meeting
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Meeting Modal */}
      {showEditModal && editingMeeting && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowEditModal(false)}>
          <div 
            className="bg-[hsl(var(--surface))] rounded-xl shadow-xl w-full max-w-md max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-[hsl(var(--border))] flex-shrink-0">
              <h2 className="text-lg font-semibold text-[hsl(var(--text-main))]">Edit Meeting</h2>
              <button 
                onClick={() => setShowEditModal(false)}
                className="p-1 hover:bg-[hsl(var(--surface-hover))] rounded transition-colors"
                data-testid="button-close-edit-modal"
              >
                <X size={20} className="text-[hsl(var(--text-sub))]" />
              </button>
            </div>
            <form onSubmit={handleEditMeeting} className="p-6 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--text-main))] mb-1">Title</label>
                <input
                  type="text"
                  value={editingMeeting.title}
                  onChange={(e) => setEditingMeeting({...editingMeeting, title: e.target.value})}
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] placeholder-[hsl(var(--text-sub))] focus:outline-none focus:border-[hsl(var(--primary))]"
                  required
                  data-testid="input-edit-title"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--text-main))] mb-1">Start</label>
                  <input
                    type="datetime-local"
                    value={editingMeeting.startTime ? toLocalDatetimeString(editingMeeting.startTime) : ''}
                    onChange={(e) => setEditingMeeting({...editingMeeting, startTime: e.target.value})}
                    className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] focus:outline-none focus:border-[hsl(var(--primary))]"
                    required
                    data-testid="input-edit-start"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--text-main))] mb-1">End</label>
                  <input
                    type="datetime-local"
                    value={editingMeeting.endTime ? toLocalDatetimeString(editingMeeting.endTime) : ''}
                    onChange={(e) => setEditingMeeting({...editingMeeting, endTime: e.target.value})}
                    className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] focus:outline-none focus:border-[hsl(var(--primary))]"
                    required
                    data-testid="input-edit-end"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--text-main))] mb-1">Type</label>
                <select
                  value={editingMeeting.type}
                  onChange={(e) => setEditingMeeting({...editingMeeting, type: e.target.value})}
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] focus:outline-none focus:border-[hsl(var(--primary))]"
                  data-testid="select-edit-type"
                >
                  <option value="meeting">Meeting</option>
                  <option value="video">Video Call</option>
                  <option value="call">Phone Call</option>
                  <option value="external">External</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--text-main))] mb-1">Status</label>
                <select
                  value={editingMeeting.status}
                  onChange={(e) => setEditingMeeting({...editingMeeting, status: e.target.value})}
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] focus:outline-none focus:border-[hsl(var(--primary))]"
                  data-testid="select-edit-status"
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--text-main))] mb-1">Description</label>
                <textarea
                  value={editingMeeting.description}
                  onChange={(e) => setEditingMeeting({...editingMeeting, description: e.target.value})}
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] placeholder-[hsl(var(--text-sub))] focus:outline-none focus:border-[hsl(var(--primary))] resize-none"
                  rows={3}
                  placeholder="Optional description"
                  data-testid="input-edit-description"
                />
              </div>
              
              {/* Team Participants Section */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-[hsl(var(--text-main))] mb-2">
                  <Users size={16} />
                  Team Participants ({editParticipants.length})
                </label>
                <div className="max-h-32 overflow-y-auto border border-[hsl(var(--border))] rounded-lg bg-[hsl(var(--background))]">
                  {safeTeamMembers.length === 0 ? (
                    <p className="p-3 text-sm text-[hsl(var(--text-sub))]">No team members available</p>
                  ) : (
                    safeTeamMembers.map((member) => (
                      <label
                        key={member.id}
                        className="flex items-center gap-3 p-3 hover:bg-[hsl(var(--surface-hover))] cursor-pointer border-b border-[hsl(var(--border))] last:border-b-0"
                      >
                        <input
                          type="checkbox"
                          checked={editParticipants.includes(member.id)}
                          onChange={() => toggleEditParticipant(member.id)}
                          className="w-4 h-4 rounded border-[hsl(var(--border))] text-[hsl(var(--primary))] focus:ring-[hsl(var(--primary))]"
                        />
                        <div>
                          <p className="text-sm font-medium text-[hsl(var(--text-main))]">{member.name}</p>
                          <p className="text-xs text-[hsl(var(--text-sub))]">{member.role}</p>
                        </div>
                      </label>
                    ))
                  )}
                </div>
              </div>

              {/* External Guests Section */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-[hsl(var(--text-main))] mb-2">
                  <UserPlus size={16} />
                  External Guests ({editExternalGuests.length})
                </label>
                
                {editExternalGuests.length > 0 && (
                  <div className="mb-3 space-y-2">
                    {editExternalGuests.map((guest, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg">
                        <div>
                          <p className="text-sm font-medium text-[hsl(var(--text-main))]">{guest.name}</p>
                          <p className="text-xs text-[hsl(var(--text-sub))]">{guest.email}{guest.company ? ` • ${guest.company}` : ''}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeEditExternalGuest(index)}
                          className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Guest name"
                      value={editGuestName}
                      onChange={(e) => setEditGuestName(e.target.value)}
                      className="px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--text-main))] placeholder-[hsl(var(--text-sub))] focus:outline-none focus:border-[hsl(var(--primary))]"
                    />
                    <input
                      type="email"
                      placeholder="Email"
                      value={editGuestEmail}
                      onChange={(e) => setEditGuestEmail(e.target.value)}
                      className="px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--text-main))] placeholder-[hsl(var(--text-sub))] focus:outline-none focus:border-[hsl(var(--primary))]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Company (optional)"
                      value={editGuestCompany}
                      onChange={(e) => setEditGuestCompany(e.target.value)}
                      className="flex-1 px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--text-main))] placeholder-[hsl(var(--text-sub))] focus:outline-none focus:border-[hsl(var(--primary))]"
                    />
                    <button
                      type="button"
                      onClick={addEditExternalGuest}
                      disabled={!editGuestName || !editGuestEmail}
                      className="px-3 py-2 bg-[hsl(var(--primary))] text-white rounded-lg text-sm hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={handleCancelMeeting}
                  className="px-4 py-2 text-sm text-red-500 hover:text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                  data-testid="button-cancel-this-meeting"
                >
                  Cancel Meeting
                </button>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="px-4 py-2 text-sm text-[hsl(var(--text-sub))] hover:text-[hsl(var(--text-main))] rounded-lg hover:bg-[hsl(var(--surface-hover))] transition-colors"
                    data-testid="button-close-edit"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[hsl(var(--primary))] text-white rounded-lg hover:opacity-90 transition-opacity text-sm font-medium"
                    data-testid="button-save-meeting"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
