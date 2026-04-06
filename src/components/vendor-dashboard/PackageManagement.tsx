import { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Star, Package as PackageIcon, Check, Crown } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
  FormDescription,
} from '@/components/ui/form';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { PLANS } from './PlanUpgrade';

interface PackageManagementProps {
  vendorId: string;
}

interface VendorPackage {
  id: string;
  name: string;
  description: string | null;
  price: number;
  features: (string | { service: string; charge: number })[];
  is_popular: boolean | null;
  is_active: boolean | null;
}

interface ServiceItem {
  service: string;
  charge: number;
}

const packageSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  price: z.string().min(1, 'Please enter a price'),
  features: z.string().optional(),
  is_popular: z.boolean(),
  is_active: z.boolean(),
});

type PackageFormData = z.infer<typeof packageSchema>;

export function PackageManagement({ vendorId }: PackageManagementProps) {
  const [packages, setPackages] = useState<VendorPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<VendorPackage | null>(null);
  const [deletePackage, setDeletePackage] = useState<VendorPackage | null>(null);
  const [saving, setSaving] = useState(false);
  const [currentPlan, setCurrentPlan] = useState('free');
  const [serviceItems, setServiceItems] = useState<ServiceItem[]>([]);
  const [newService, setNewService] = useState('');
  const [newCharge, setNewCharge] = useState('');
  const { toast } = useToast();

  const planConfig = PLANS.find(p => p.id === currentPlan) || PLANS[0];
  const packageLimit = planConfig.limits.packages;
  const isAtLimit = packages.length >= packageLimit;

  const form = useForm<PackageFormData>({
    resolver: zodResolver(packageSchema),
    defaultValues: {
      name: '',
      description: '',
      price: '',
      features: '',
      is_popular: false,
      is_active: true,
    },
  });

  useEffect(() => {
    fetchPackages();
    fetchPlan();
  }, [vendorId]);

  const fetchPlan = async () => {
    const { data } = await supabase
      .from('vendor_subscriptions')
      .select('plan, status, expires_at')
      .eq('vendor_id', vendorId)
      .maybeSingle();
    if (data && data.status === 'active' && (!data.expires_at || new Date(data.expires_at) > new Date())) {
      setCurrentPlan(data.plan);
    }
  };

  useEffect(() => {
    if (editingPackage) {
      const plainFeatures = editingPackage.features
        ?.filter(f => typeof f === 'string')
        .join('\n') || '';
      const svcItems = editingPackage.features
        ?.filter(f => typeof f === 'object' && f !== null) as ServiceItem[] || [];
      form.reset({
        name: editingPackage.name,
        description: editingPackage.description || '',
        price: editingPackage.price.toString(),
        features: plainFeatures,
        is_popular: editingPackage.is_popular || false,
        is_active: editingPackage.is_active ?? true,
      });
      setServiceItems(svcItems);
    } else {
      form.reset({ name: '', description: '', price: '', features: '', is_popular: false, is_active: true });
      setServiceItems([]);
    }
  }, [editingPackage, form]);

  const fetchPackages = async () => {
    try {
      const { data, error } = await supabase
        .from('vendor_packages')
        .select('*')
        .eq('vendor_id', vendorId)
        .order('price', { ascending: true });

      if (error) throw error;
      
      // Parse features from JSON if needed
      const parsedPackages: VendorPackage[] = (data || []).map(pkg => ({
        id: pkg.id,
        name: pkg.name,
        description: pkg.description,
        price: pkg.price,
        features: Array.isArray(pkg.features) ? pkg.features as any[] : [],
        is_popular: pkg.is_popular,
        is_active: pkg.is_active,
      }));
      
      setPackages(parsedPackages);
    } catch (error) {
      console.error('Error fetching packages:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (data: PackageFormData) => {
    setSaving(true);
    try {
      const plainFeatures = (data.features || '')
        .split('\n')
        .map((f) => f.trim())
        .filter((f) => f.length > 0);

      const allFeatures: any[] = [...plainFeatures, ...serviceItems];
      const totalPrice = serviceItems.length > 0
        ? serviceItems.reduce((s, item) => s + item.charge, 0)
        : parseFloat(data.price);

      const packageData = {
        vendor_id: vendorId,
        name: data.name,
        description: data.description,
        price: totalPrice,
        features: allFeatures,
        is_popular: data.is_popular,
        is_active: data.is_active,
      };

      if (editingPackage) {
        const { error } = await supabase
          .from('vendor_packages')
          .update(packageData)
          .eq('id', editingPackage.id);

        if (error) throw error;

        toast({
          title: 'Package Updated',
          description: 'Your package has been updated successfully.',
        });
      } else {
        const { error } = await supabase.from('vendor_packages').insert(packageData);

        if (error) throw error;

        toast({
          title: 'Package Created',
          description: 'Your new package has been created successfully.',
        });
      }

      setDialogOpen(false);
      setEditingPackage(null);
      fetchPackages();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to save package.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletePackage) return;

    try {
      const { error } = await supabase
        .from('vendor_packages')
        .delete()
        .eq('id', deletePackage.id);

      if (error) throw error;

      toast({
        title: 'Package Deleted',
        description: 'The package has been removed.',
      });

      fetchPackages();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Delete Failed',
        description: error.message || 'Failed to delete package.',
      });
    } finally {
      setDeletePackage(null);
    }
  };

  const openEditDialog = (pkg: VendorPackage) => {
    setEditingPackage(pkg);
    setDialogOpen(true);
  };

  const openCreateDialog = () => {
    if (isAtLimit) {
      toast({
        variant: 'destructive',
        title: 'Plan Limit Reached',
        description: `Your ${planConfig.name} plan allows ${packageLimit === 999 ? 'unlimited' : packageLimit} packages. Please upgrade your plan.`,
      });
      return;
    }
    setEditingPackage(null);
    setDialogOpen(true);
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-6">
              <div className="h-48 bg-muted rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold">Package Management</h2>
          <p className="text-muted-foreground">
            Create and manage your service packages ({packages.length}/{packageLimit === 999 ? '∞' : packageLimit} packages)
          </p>
          {isAtLimit && (
            <p className="text-sm text-destructive flex items-center gap-1 mt-1">
              <Crown className="h-3 w-3" />
              Limit reached — upgrade your plan for more packages
            </p>
          )}
        </div>

        <Button onClick={openCreateDialog}>
          <Plus className="h-4 w-4 mr-2" />
          Add Package
        </Button>
      </div>

      {packages.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <PackageIcon className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h3 className="font-semibold text-lg mb-2">No Packages Yet</h3>
            <p className="text-muted-foreground mb-4">
              Create service packages to help customers understand your offerings and pricing.
            </p>
            <Button onClick={openCreateDialog}>
              <Plus className="h-4 w-4 mr-2" />
              Create Your First Package
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {packages.map((pkg) => (
            <Card 
              key={pkg.id} 
              className={`relative ${pkg.is_popular ? 'ring-2 ring-primary' : ''} ${!pkg.is_active ? 'opacity-60' : ''}`}
            >
              {pkg.is_popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="bg-primary">
                    <Star className="h-3 w-3 mr-1" />
                    Popular
                  </Badge>
                </div>
              )}
              
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle>{pkg.name}</CardTitle>
                    {!pkg.is_active && (
                      <Badge variant="secondary" className="mt-1">Inactive</Badge>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openEditDialog(pkg)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setDeletePackage(pkg)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <p className="text-3xl font-bold text-primary">
                  ₹{pkg.price.toLocaleString()}
                </p>
              </CardHeader>
              
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">{pkg.description}</p>
                
                {pkg.features && pkg.features.length > 0 && (
                  <ul className="space-y-2">
                    {pkg.features.map((feature, index) => (
                      <li key={index} className="flex items-start justify-between gap-2 text-sm">
                        <div className="flex items-start gap-2">
                          <Check className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                          <span>{typeof feature === 'object' && feature !== null ? (feature as ServiceItem).service : String(feature)}</span>
                        </div>
                        {typeof feature === 'object' && feature !== null && (
                          <span className="font-semibold text-primary whitespace-nowrap">₹{(feature as ServiceItem).charge.toLocaleString()}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingPackage ? 'Edit Package' : 'Create New Package'}
            </DialogTitle>
            <DialogDescription>
              {editingPackage
                ? 'Update the details of your package.'
                : 'Create a new service package for your customers.'}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Package Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Basic, Premium, Deluxe" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Price (₹)</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="50000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe what's included in this package..."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="features"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Additional Features (one per line)</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Online gallery&#10;Free consultation&#10;Travel included"
                        className="min-h-20"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Service Items with Charges */}
              <div className="space-y-3">
                <FormLabel>Services with Individual Charges</FormLabel>
                {serviceItems.map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm border rounded-md p-2">
                    <span className="flex-1">{item.service}</span>
                    <span className="font-semibold">₹{item.charge.toLocaleString()}</span>
                    <Button type="button" size="icon" variant="ghost" className="h-6 w-6" onClick={() => setServiceItems(prev => prev.filter((_, idx) => idx !== i))}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
                <div className="flex gap-2">
                  <Input placeholder="Service name" value={newService} onChange={(e) => setNewService(e.target.value)} className="flex-1" />
                  <Input placeholder="Charge ₹" type="number" value={newCharge} onChange={(e) => setNewCharge(e.target.value)} className="w-28" />
                  <Button type="button" variant="outline" size="sm" onClick={() => {
                    if (newService.trim() && newCharge) {
                      setServiceItems(prev => [...prev, { service: newService.trim(), charge: parseFloat(newCharge) }]);
                      setNewService('');
                      setNewCharge('');
                    }
                  }}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {serviceItems.length > 0 && (
                  <p className="text-xs text-muted-foreground">Total from services: ₹{serviceItems.reduce((s, i) => s + i.charge, 0).toLocaleString()} (auto-updates package price)</p>
                )}
              </div>

              <div className="flex items-center gap-6">
                <FormField
                  control={form.control}
                  name="is_popular"
                  render={({ field }) => (
                    <FormItem className="flex items-center gap-2">
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <FormLabel className="!mt-0">Mark as Popular</FormLabel>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="is_active"
                  render={({ field }) => (
                    <FormItem className="flex items-center gap-2">
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <FormLabel className="!mt-0">Active</FormLabel>
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : editingPackage ? 'Update Package' : 'Create Package'}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deletePackage} onOpenChange={() => setDeletePackage(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Package</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deletePackage?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletePackage(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
