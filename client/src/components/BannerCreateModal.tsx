import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { X, Plus, Calendar as CalendarIcon } from 'lucide-react';

interface BannerCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  banner?: any;
}

export function BannerCreateModal({ isOpen, onClose, banner }: BannerCreateModalProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    imageUrl: '',
    linkUrl: '',
    linkText: 'Learn More',
    backgroundColor: '#667eea',
    textColor: '#ffffff',
    priority: 1,
    isActive: true,
    showToEveryone: true,
    targetRoles: [],
    targetPlans: [],
    startDate: undefined,
    endDate: undefined,
  });

  // Update form data when banner prop changes
  useEffect(() => {
    if (banner) {
      setFormData({
        title: banner.title || '',
        content: banner.content || '',
        imageUrl: banner.imageUrl || '',
        linkUrl: banner.linkUrl || '',
        linkText: banner.linkText || 'Learn More',
        backgroundColor: banner.backgroundColor || '#667eea',
        textColor: banner.textColor || '#ffffff',
        priority: banner.priority || 1,
        isActive: banner.isActive !== undefined ? banner.isActive : true,
        showToEveryone: banner.showToEveryone !== undefined ? banner.showToEveryone : true,
        targetRoles: banner.targetRoles || [],
        targetPlans: banner.targetPlans || [],
        startDate: banner.startDate ? new Date(banner.startDate) : undefined,
        endDate: banner.endDate ? new Date(banner.endDate) : undefined,
      });
    } else {
      // Reset form for new banner
      setFormData({
        title: '',
        content: '',
        imageUrl: '',
        linkUrl: '',
        linkText: 'Learn More',
        backgroundColor: '#667eea',
        textColor: '#ffffff',
        priority: 1,
        isActive: true,
        showToEveryone: true,
        targetRoles: [],
        targetPlans: [],
        startDate: undefined,
        endDate: undefined,
      });
    }
  }, [banner]);

  const roles = ['Admin', 'Branch Manager', 'Coordinator', 'Employee', 'Intern'];
  const plans = ['free', 'unlock', 'pro', 'business', 'enterprise'];

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const endpoint = banner ? `/api/admin/banners/${banner.id}` : '/api/admin/banners';
      const method = banner ? 'PUT' : 'POST';
      return apiRequest(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': 'replit123admin'
        },
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/banners'] });
      toast({
        title: "Success",
        description: banner ? "Banner updated successfully" : "Banner created successfully",
      });
      onClose();
      resetForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save banner",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      title: '',
      content: '',
      imageUrl: '',
      linkUrl: '',
      linkText: 'Learn More',
      backgroundColor: '#667eea',
      textColor: '#ffffff',
      priority: 1,
      isActive: true,
      showToEveryone: true,
      targetRoles: [],
      targetPlans: [],
      startDate: undefined,
      endDate: undefined,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log('Form submitted with data:', formData);
    
    if (!formData.title.trim() || !formData.content.trim()) {
      toast({
        title: "Validation Error",
        description: "Title and content are required",
        variant: "destructive",
      });
      return;
    }

    // Convert Date objects to ISO strings for API
    const submitData = {
      ...formData,
      startDate: formData.startDate ? formData.startDate.toISOString() : undefined,
      endDate: formData.endDate ? formData.endDate.toISOString() : undefined,
    };

    console.log('Submitting data:', submitData);
    createMutation.mutate(submitData);
  };

  const handleRoleToggle = (role: string) => {
    setFormData(prev => ({
      ...prev,
      targetRoles: prev.targetRoles.includes(role)
        ? prev.targetRoles.filter(r => r !== role)
        : [...prev.targetRoles, role]
    }));
  };

  const handlePlanToggle = (plan: string) => {
    setFormData(prev => ({
      ...prev,
      targetPlans: prev.targetPlans.includes(plan)
        ? prev.targetPlans.filter(p => p !== plan)
        : [...prev.targetPlans, plan]
    }));
  };

  console.log('Banner modal rendered, isOpen:', isOpen, 'banner:', banner);
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{banner ? 'Edit Banner' : 'Create New Banner'}</DialogTitle>
          <DialogDescription>
            {banner ? 'Update banner details and targeting options' : 'Create a promotional banner with targeting options'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 pb-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <div>
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Enter banner title"
                required
              />
            </div>

            <div>
              <Label htmlFor="content">Content</Label>
              <Textarea
                id="content"
                value={formData.content}
                onChange={(e) => setFormData(prev => ({ ...prev, content: e.target.value }))}
                placeholder="Enter banner message"
                rows={3}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="imageUrl">Image URL (optional)</Label>
                <Input
                  id="imageUrl"
                  value={formData.imageUrl}
                  onChange={(e) => setFormData(prev => ({ ...prev, imageUrl: e.target.value }))}
                  placeholder="https://example.com/image.jpg"
                />
              </div>

              <div>
                <Label htmlFor="linkUrl">Link URL (optional)</Label>
                <Input
                  id="linkUrl"
                  value={formData.linkUrl}
                  onChange={(e) => setFormData(prev => ({ ...prev, linkUrl: e.target.value }))}
                  placeholder="https://example.com"
                />
              </div>
            </div>

            {formData.linkUrl && (
              <div>
                <Label htmlFor="linkText">Button Text</Label>
                <Input
                  id="linkText"
                  value={formData.linkText}
                  onChange={(e) => setFormData(prev => ({ ...prev, linkText: e.target.value }))}
                  placeholder="Learn More"
                />
              </div>
            )}
          </div>

          {/* Styling */}
          <div className="space-y-4">
            <h4 className="font-medium">Styling</h4>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="backgroundColor">Background Color</Label>
                <Input
                  id="backgroundColor"
                  type="color"
                  value={formData.backgroundColor}
                  onChange={(e) => setFormData(prev => ({ ...prev, backgroundColor: e.target.value }))}
                />
              </div>

              <div>
                <Label htmlFor="textColor">Text Color</Label>
                <Input
                  id="textColor"
                  type="color"
                  value={formData.textColor}
                  onChange={(e) => setFormData(prev => ({ ...prev, textColor: e.target.value }))}
                />
              </div>

              <div>
                <Label htmlFor="priority">Priority</Label>
                <Input
                  id="priority"
                  type="number"
                  min="1"
                  max="10"
                  value={formData.priority}
                  onChange={(e) => setFormData(prev => ({ ...prev, priority: parseInt(e.target.value) }))}
                />
              </div>
            </div>
          </div>

          {/* Settings */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <Switch
                id="isActive"
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, isActive: checked }))}
              />
              <Label htmlFor="isActive">Active</Label>
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="showToEveryone"
                checked={formData.showToEveryone}
                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, showToEveryone: checked }))}
              />
              <Label htmlFor="showToEveryone">Show to Everyone (overrides targeting)</Label>
            </div>
          </div>

          {/* Targeting */}
          {!formData.showToEveryone && (
            <div className="space-y-4">
              <h4 className="font-medium">Targeting Options</h4>
              
              <div>
                <Label>Target Roles</Label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {roles.map(role => (
                    <div key={role} className="flex items-center space-x-2">
                      <Checkbox
                        id={`role-${role}`}
                        checked={formData.targetRoles.includes(role)}
                        onCheckedChange={() => handleRoleToggle(role)}
                      />
                      <Label htmlFor={`role-${role}`} className="text-sm">{role}</Label>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <Label>Target Plans</Label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {plans.map(plan => (
                    <div key={plan} className="flex items-center space-x-2">
                      <Checkbox
                        id={`plan-${plan}`}
                        checked={formData.targetPlans.includes(plan)}
                        onCheckedChange={() => handlePlanToggle(plan)}
                      />
                      <Label htmlFor={`plan-${plan}`} className="text-sm capitalize">{plan}</Label>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Schedule */}
          <div className="space-y-4">
            <h4 className="font-medium">Schedule (optional)</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Start Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formData.startDate ? format(formData.startDate, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={formData.startDate}
                      onSelect={(date) => setFormData(prev => ({ ...prev, startDate: date }))}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div>
                <Label>End Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formData.endDate ? format(formData.endDate, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={formData.endDate}
                      onSelect={(date) => setFormData(prev => ({ ...prev, endDate: date }))}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </div>

          {/* Preview */}
          <div className="space-y-2 mb-6">
            <Label>Preview</Label>
            <div 
              className="p-4 rounded-lg"
              style={{
                backgroundColor: formData.backgroundColor,
                color: formData.textColor
              }}
            >
              <div className="flex items-center space-x-4">
                {formData.imageUrl && (
                  <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
                    <img src={formData.imageUrl} alt="Preview" className="w-10 h-10 object-cover rounded" />
                  </div>
                )}
                <div className="flex-1">
                  <h3 className="font-semibold">{formData.title || 'Banner Title'}</h3>
                  <p className="text-sm opacity-90">{formData.content || 'Banner content will appear here'}</p>
                </div>
                {formData.linkUrl && (
                  <button className="bg-white/20 px-3 py-1 rounded text-sm">
                    {formData.linkText}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Form Footer */}
          <div className="flex justify-end space-x-4 mt-6 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? 'Saving...' : banner ? 'Update Banner' : 'Create Banner'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}