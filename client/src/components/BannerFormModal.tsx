import { useState, useEffect } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

const bannerSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  content: z.string().min(1, 'Content is required'),
  imageUrl: z.string().url().optional().or(z.literal('')),
  linkUrl: z.string().url().optional().or(z.literal('')),
  linkText: z.string().optional(),
  backgroundColor: z.string().optional(),
  textColor: z.string().optional(),
  isActive: z.boolean().default(true),
  priority: z.number().min(1).max(10).default(5),
  showToEveryone: z.boolean().default(false),
  targetRoles: z.array(z.string()).optional(),
  targetPlans: z.array(z.string()).optional(),
  targetOrganizations: z.array(z.string()).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

type BannerFormData = z.infer<typeof bannerSchema>;

interface Banner {
  id: string;
  title: string;
  content: string;
  imageUrl?: string;
  linkUrl?: string;
  linkText?: string;
  backgroundColor?: string;
  textColor?: string;
  isActive: boolean;
  priority: number;
  showToEveryone: boolean;
  targetRoles?: string[];
  targetPlans?: string[];
  targetOrganizations?: string[];
  startDate?: string;
  endDate?: string;
}

interface BannerFormModalProps {
  banner?: Banner | null;
  isOpen: boolean;
  onClose: () => void;
}

const AVAILABLE_ROLES = ['Admin', 'Branch Manager', 'Coordinator', 'Employee', 'Intern'];
const AVAILABLE_PLANS = ['free', 'unlock', 'pro', 'business', 'enterprise'];

export function BannerFormModal({ banner, isOpen, onClose }: BannerFormModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [selectedPlans, setSelectedPlans] = useState<string[]>([]);
  const [selectedOrganizations, setSelectedOrganizations] = useState<string[]>([]);

  // Get organizations list for targeting
  const { data: organizations = [] } = useQuery({
    queryKey: ['/api/admin/organizations'],
    enabled: isOpen,
  });

  const form = useForm<BannerFormData>({
    resolver: zodResolver(bannerSchema),
    defaultValues: {
      title: '',
      content: '',
      imageUrl: '',
      linkUrl: '',
      linkText: '',
      backgroundColor: '#667eea',
      textColor: '#ffffff',
      isActive: true,
      priority: 5,
      showToEveryone: false,
      targetRoles: [],
      targetPlans: [],
      targetOrganizations: [],
      startDate: '',
      endDate: '',
    },
  });

  // Reset form when banner changes
  useEffect(() => {
    if (banner) {
      form.reset({
        title: banner.title,
        content: banner.content,
        imageUrl: banner.imageUrl || '',
        linkUrl: banner.linkUrl || '',
        linkText: banner.linkText || '',
        backgroundColor: banner.backgroundColor || '#667eea',
        textColor: banner.textColor || '#ffffff',
        isActive: banner.isActive,
        priority: banner.priority,
        showToEveryone: banner.showToEveryone,
        targetRoles: banner.targetRoles || [],
        targetPlans: banner.targetPlans || [],
        targetOrganizations: banner.targetOrganizations || [],
        startDate: banner.startDate?.split('T')[0] || '',
        endDate: banner.endDate?.split('T')[0] || '',
      });
      setSelectedRoles(banner.targetRoles || []);
      setSelectedPlans(banner.targetPlans || []);
      setSelectedOrganizations(banner.targetOrganizations || []);
    } else {
      form.reset({
        title: '',
        content: '',
        imageUrl: '',
        linkUrl: '',
        linkText: '',
        backgroundColor: '#667eea',
        textColor: '#ffffff',
        isActive: true,
        priority: 5,
        showToEveryone: false,
        targetRoles: [],
        targetPlans: [],
        targetOrganizations: [],
        startDate: '',
        endDate: '',
      });
      setSelectedRoles([]);
      setSelectedPlans([]);
      setSelectedOrganizations([]);
    }
  }, [banner, form]);

  const createMutation = useMutation({
    mutationFn: async (data: BannerFormData) => {
      const url = banner ? `/api/admin/banners/${banner.id}` : '/api/admin/banners';
      const method = banner ? 'PUT' : 'POST';
      
      return await apiRequest(url, {
        method,
        headers: {
          'x-admin-key': 'replit123admin'
        },
        body: JSON.stringify({
          ...data,
          targetRoles: selectedRoles,
          targetPlans: selectedPlans,
          targetOrganizations: selectedOrganizations,
          startDate: data.startDate || null,
          endDate: data.endDate || null,
        }),
      });
    },
    onSuccess: () => {
      toast({
        title: 'Success',
        description: `Banner ${banner ? 'updated' : 'created'} successfully`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/banners'] });
      queryClient.invalidateQueries({ queryKey: ['/api/banners/manage'] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || `Failed to ${banner ? 'update' : 'create'} banner`,
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: BannerFormData) => {
    createMutation.mutate(data);
  };

  const handleRoleToggle = (role: string) => {
    setSelectedRoles(prev => 
      prev.includes(role) 
        ? prev.filter(r => r !== role)
        : [...prev, role]
    );
  };

  const handlePlanToggle = (plan: string) => {
    setSelectedPlans(prev => 
      prev.includes(plan) 
        ? prev.filter(p => p !== plan)
        : [...prev, plan]
    );
  };

  const handleOrganizationToggle = (orgId: string) => {
    setSelectedOrganizations(prev => 
      prev.includes(orgId) 
        ? prev.filter(o => o !== orgId)
        : [...prev, orgId]
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {banner ? 'Edit Banner' : 'Create New Banner'}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Basic Information */}
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter banner title" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="content"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Content</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Enter banner content"
                        className="resize-none"
                        rows={3}
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="imageUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Image URL (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="https://example.com/image.jpg" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Priority (1-10)</FormLabel>
                      <FormControl>
                        <Input 
                          type="number" 
                          min="1" 
                          max="10" 
                          {...field}
                          onChange={(e) => field.onChange(Number(e.target.value))}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="linkUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Link URL (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="https://example.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="linkText"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Link Text</FormLabel>
                      <FormControl>
                        <Input placeholder="Learn More" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Styling */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Styling</h3>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="backgroundColor"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Background Color</FormLabel>
                      <FormControl>
                        <Input type="color" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="textColor"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Text Color</FormLabel>
                      <FormControl>
                        <Input type="color" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Scheduling */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Scheduling</h3>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="startDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Start Date (Optional)</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="endDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>End Date (Optional)</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Targeting */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Targeting</h3>
              
              <FormField
                control={form.control}
                name="showToEveryone"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Show to Everyone</FormLabel>
                      <div className="text-sm text-muted-foreground">
                        Display this banner to all users regardless of role or plan
                      </div>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              {!form.watch('showToEveryone') && (
                <>
                  {/* Role Targeting */}
                  <div className="space-y-3">
                    <FormLabel>Target Roles</FormLabel>
                    <div className="grid grid-cols-3 gap-3">
                      {AVAILABLE_ROLES.map((role) => (
                        <div key={role} className="flex items-center space-x-2">
                          <Checkbox
                            id={`role-${role}`}
                            checked={selectedRoles.includes(role)}
                            onCheckedChange={() => handleRoleToggle(role)}
                          />
                          <label
                            htmlFor={`role-${role}`}
                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                          >
                            {role}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Plan Targeting */}
                  <div className="space-y-3">
                    <FormLabel>Target Plans</FormLabel>
                    <div className="grid grid-cols-3 gap-3">
                      {AVAILABLE_PLANS.map((plan) => (
                        <div key={plan} className="flex items-center space-x-2">
                          <Checkbox
                            id={`plan-${plan}`}
                            checked={selectedPlans.includes(plan)}
                            onCheckedChange={() => handlePlanToggle(plan)}
                          />
                          <label
                            htmlFor={`plan-${plan}`}
                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 capitalize"
                          >
                            {plan}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Organization Targeting */}
                  {organizations.length > 0 && (
                    <div className="space-y-3">
                      <FormLabel>Target Organizations</FormLabel>
                      <div className="grid grid-cols-2 gap-3 max-h-32 overflow-y-auto">
                        {organizations.map((org: any) => (
                          <div key={org.id} className="flex items-center space-x-2">
                            <Checkbox
                              id={`org-${org.id}`}
                              checked={selectedOrganizations.includes(org.id)}
                              onCheckedChange={() => handleOrganizationToggle(org.id)}
                            />
                            <label
                              htmlFor={`org-${org.id}`}
                              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                            >
                              {org.name}
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Status */}
            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Active</FormLabel>
                    <div className="text-sm text-muted-foreground">
                      Enable this banner to display to targeted users
                    </div>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            {/* Submit Button */}
            <div className="flex justify-end space-x-4">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Saving...' : (banner ? 'Update Banner' : 'Create Banner')}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}