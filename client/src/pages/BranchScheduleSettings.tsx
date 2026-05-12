import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Clock, Save, Calendar, Building2 } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Switch } from '../components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import toast from 'react-hot-toast';

interface DaySchedule {
  start: string;
  end: string;
  isWorkDay: boolean;
}

interface WorkSchedule {
  monday: DaySchedule;
  tuesday: DaySchedule;
  wednesday: DaySchedule;
  thursday: DaySchedule;
  friday: DaySchedule;
  saturday: DaySchedule;
  sunday: DaySchedule;
}

interface Branch {
  id: string;
  name: string;
}

const DEFAULT_SCHEDULE: WorkSchedule = {
  monday: { start: '09:00', end: '17:00', isWorkDay: true },
  tuesday: { start: '09:00', end: '17:00', isWorkDay: true },
  wednesday: { start: '09:00', end: '17:00', isWorkDay: true },
  thursday: { start: '09:00', end: '17:00', isWorkDay: true },
  friday: { start: '09:00', end: '17:00', isWorkDay: true },
  saturday: { start: '09:00', end: '17:00', isWorkDay: false },
  sunday: { start: '09:00', end: '17:00', isWorkDay: false },
};

const DAY_LABELS: Record<string, string> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
};

export default function BranchScheduleSettings() {
  const queryClient = useQueryClient();
  const [schedule, setSchedule] = useState<WorkSchedule>(DEFAULT_SCHEDULE);
  const [hasChanges, setHasChanges] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const isPrivilegedUser = ['Admin', 'Organization Owner'].includes(user.role);
  const userBranchId = user.branchId;

  const { data: branchesData } = useQuery<Branch[]>({
    queryKey: ['/api/branches'],
    enabled: isPrivilegedUser,
  });

  useEffect(() => {
    if (isPrivilegedUser && branchesData && branchesData.length > 0 && !selectedBranchId) {
      setSelectedBranchId(branchesData[0].id);
    } else if (!isPrivilegedUser && userBranchId) {
      setSelectedBranchId(userBranchId);
    }
  }, [branchesData, isPrivilegedUser, userBranchId, selectedBranchId]);

  const activeBranchId = isPrivilegedUser ? selectedBranchId : userBranchId;

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['/api/branches', activeBranchId, 'schedule'],
    queryFn: async () => {
      if (!activeBranchId) return null;
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/branches/${activeBranchId}/schedule`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch schedule');
      return response.json();
    },
    enabled: !!activeBranchId,
  });

  useEffect(() => {
    if (data?.schedule) {
      setSchedule({ ...DEFAULT_SCHEDULE, ...data.schedule });
      setHasChanges(false);
    } else {
      setSchedule(DEFAULT_SCHEDULE);
      setHasChanges(false);
    }
  }, [data]);

  useEffect(() => {
    if (activeBranchId) {
      refetch();
    }
  }, [activeBranchId, refetch]);

  const saveMutation = useMutation({
    mutationFn: async (newSchedule: WorkSchedule) => {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/branches/${activeBranchId}/schedule`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ schedule: newSchedule }),
      });
      if (!response.ok) throw new Error('Failed to save schedule');
      return response.json();
    },
    onSuccess: () => {
      toast.success('Branch schedule saved');
      setHasChanges(false);
      queryClient.invalidateQueries({ queryKey: ['/api/branches', activeBranchId, 'schedule'] });
    },
    onError: () => {
      toast.error('Failed to save schedule');
    },
  });

  const updateDay = (day: keyof WorkSchedule, field: keyof DaySchedule, value: string | boolean) => {
    setSchedule(prev => ({
      ...prev,
      [day]: {
        ...prev[day],
        [field]: value,
      },
    }));
    setHasChanges(true);
  };

  if (!activeBranchId && !isPrivilegedUser) {
    return (
      <div className="p-6">
        <div className="bg-zinc-900 border border-zinc-800 p-6 text-center">
          <Calendar className="w-12 h-12 text-zinc-500 mx-auto mb-3" />
          <h2 className="text-lg font-medium text-white mb-2">No Branch Assigned</h2>
          <p className="text-zinc-400">You must be assigned to a branch to manage its schedule.</p>
        </div>
      </div>
    );
  }

  if (isPrivilegedUser && (!branchesData || branchesData.length === 0)) {
    return (
      <div className="p-6">
        <div className="bg-zinc-900 border border-zinc-800 p-6 text-center">
          <Building2 className="w-12 h-12 text-zinc-500 mx-auto mb-3" />
          <h2 className="text-lg font-medium text-white mb-2">No Branches Found</h2>
          <p className="text-zinc-400">Create branches in the Organization section first.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-zinc-800 w-1/3"></div>
          <div className="h-64 bg-zinc-800"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-purple-400" />
            Branch Working Schedule
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Set working hours for this branch. ARIA will use this to guide employees and schedule meetings appropriately.
          </p>
        </div>
        <Button
          onClick={() => saveMutation.mutate(schedule)}
          disabled={!hasChanges || saveMutation.isPending}
          className="bg-purple-600 hover:bg-purple-700"
        >
          <Save className="w-4 h-4 mr-2" />
          {saveMutation.isPending ? 'Saving...' : 'Save'}
        </Button>
      </div>

      {isPrivilegedUser && branchesData && branchesData.length > 0 && (
        <div className="mb-6">
          <label className="block text-sm font-medium text-zinc-400 mb-2">Select Branch</label>
          <Select value={selectedBranchId || ''} onValueChange={(value) => setSelectedBranchId(value)}>
            <SelectTrigger className="w-64 bg-zinc-900 border-zinc-700 text-white">
              <SelectValue placeholder="Select a branch" />
            </SelectTrigger>
            <SelectContent className="bg-zinc-900 border-zinc-700">
              {branchesData.map((branch: Branch) => (
                <SelectItem key={branch.id} value={branch.id} className="text-white hover:bg-zinc-800">
                  {branch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="bg-zinc-900 border border-zinc-800">
        <div className="grid grid-cols-[1fr_120px_120px_80px] gap-4 p-4 border-b border-zinc-800 text-sm font-medium text-zinc-400">
          <div>Day</div>
          <div>Start Time</div>
          <div>End Time</div>
          <div>Work Day</div>
        </div>

        {(Object.keys(DAY_LABELS) as Array<keyof WorkSchedule>).map((day) => (
          <div
            key={day}
            className={`grid grid-cols-[1fr_120px_120px_80px] gap-4 p-4 border-b border-zinc-800 items-center ${
              !schedule[day].isWorkDay ? 'opacity-50' : ''
            }`}
          >
            <div className="text-white font-medium">{DAY_LABELS[day]}</div>
            <input
              type="time"
              value={schedule[day].start}
              onChange={(e) => updateDay(day, 'start', e.target.value)}
              disabled={!schedule[day].isWorkDay}
              className="bg-zinc-800 border border-zinc-700 text-white px-3 py-2 text-sm disabled:opacity-50"
            />
            <input
              type="time"
              value={schedule[day].end}
              onChange={(e) => updateDay(day, 'end', e.target.value)}
              disabled={!schedule[day].isWorkDay}
              className="bg-zinc-800 border border-zinc-700 text-white px-3 py-2 text-sm disabled:opacity-50"
            />
            <Switch
              checked={schedule[day].isWorkDay}
              onCheckedChange={(checked) => updateDay(day, 'isWorkDay', checked)}
            />
          </div>
        ))}
      </div>

      <div className="mt-4 p-4 bg-zinc-900/50 border border-zinc-800 text-sm text-zinc-400">
        <strong className="text-zinc-300">How ARIA uses this:</strong>
        <ul className="mt-2 space-y-1 list-disc list-inside">
          <li>Warns when scheduling meetings outside working hours</li>
          <li>Guides employees on expected availability</li>
          <li>Considers work days when assigning tasks</li>
        </ul>
      </div>
    </div>
  );
}
