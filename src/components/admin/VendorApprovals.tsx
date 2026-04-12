import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Check, X, Search, Store, Mail, Phone, Globe, ExternalLink } from 'lucide-react';
import { format } from 'date-fns';

interface Vendor {
  id: string;
  business_name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  description: string | null;
  is_approved: boolean;
  is_active: boolean;
  is_featured: boolean;
  created_at: string;
  slug: string;
  categories: { name: string } | null;
  cities: { name: string } | null;
}

export function VendorApprovals() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [actionType, setActionType] = useState<'approve' | 'reject' | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: vendors, isLoading } = useQuery({
    queryKey: ['admin-vendors'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('vendors')
        .select(`
          *,
          categories:category_id(name),
          cities:city_id(name)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as Vendor[];
    }
  });

  const updateVendorMutation = useMutation({
    mutationFn: async ({ vendorId, updates, action }: { vendorId: string; updates: Partial<Vendor>; action: 'approve' | 'reject' }) => {
      const { error } = await supabase
        .from('vendors')
        .update(updates)
        .eq('id', vendorId);

      if (error) throw error;
      return { action };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-vendors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
      toast({
        title: data.action === 'approve' ? 'Vendor Approved' : 'Vendor Rejected',
        description: data.action === 'approve' 
          ? 'The vendor is now visible on the platform.'
          : 'The vendor has been deactivated.',
      });
      setSelectedVendor(null);
      setActionType(null);
    },
    onError: (error) => {
      toast({
        variant: 'destructive',
        title: 'Action Failed',
        description: error.message,
      });
    }
  });

  const handleApprove = (vendor: Vendor) => {
    setSelectedVendor(vendor);
    setActionType('approve');
  };

  const handleReject = (vendor: Vendor) => {
    setSelectedVendor(vendor);
    setActionType('reject');
  };

  const confirmAction = () => {
    if (!selectedVendor || !actionType) return;

    updateVendorMutation.mutate({
      vendorId: selectedVendor.id,
      updates: actionType === 'approve' 
        ? { is_approved: true, is_active: true }
        : { is_approved: false, is_active: false },
      action: actionType
    });
  };

  const toggleFeatured = (vendor: Vendor) => {
    updateVendorMutation.mutate({
      vendorId: vendor.id,
      updates: { is_featured: !vendor.is_featured },
      action: vendor.is_featured ? 'reject' : 'approve'
    });
  };

  const filteredVendors = vendors?.filter(vendor =>
    vendor.business_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    vendor.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    vendor.categories?.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const pendingVendors = filteredVendors?.filter(v => !v.is_approved);
  const approvedVendors = filteredVendors?.filter(v => v.is_approved);

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search vendors by name, email, or category..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Pending Approvals */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Store className="h-5 w-5" />
            Pending Approvals
            {pendingVendors && pendingVendors.length > 0 && (
              <Badge variant="secondary">{pendingVendors.length}</Badge>
            )}
          </CardTitle>
          <CardDescription>Review and approve new vendor registrations</CardDescription>
        </CardHeader>
        <CardContent>
          {pendingVendors?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Store className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No pending vendor approvals</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Business</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Registered</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingVendors?.map((vendor) => (
                  <TableRow key={vendor.id}>
                    <TableCell>
                      <div className="font-medium">{vendor.business_name}</div>
                      {vendor.website && (
                        <a 
                          href={vendor.website} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-xs text-primary hover:underline flex items-center gap-1"
                        >
                          <Globe className="h-3 w-3" />
                          Website
                        </a>
                      )}
                    </TableCell>
                    <TableCell>{vendor.categories?.name || 'N/A'}</TableCell>
                    <TableCell>{vendor.cities?.name || 'N/A'}</TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {vendor.email && (
                          <div className="flex items-center gap-1 text-xs">
                            <Mail className="h-3 w-3" />
                            {vendor.email}
                          </div>
                        )}
                        {vendor.phone && (
                          <div className="flex items-center gap-1 text-xs">
                            <Phone className="h-3 w-3" />
                            {vendor.phone}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(new Date(vendor.created_at), 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-green-600 hover:text-green-700 hover:bg-green-50"
                          onClick={() => handleApprove(vendor)}
                        >
                          <Check className="h-4 w-4 mr-1" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => handleReject(vendor)}
                        >
                          <X className="h-4 w-4 mr-1" />
                          Reject
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Approved Vendors */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Check className="h-5 w-5 text-green-600" />
            Approved Vendors
            {approvedVendors && (
              <Badge variant="outline">{approvedVendors.length}</Badge>
            )}
          </CardTitle>
          <CardDescription>Manage existing vendor profiles</CardDescription>
        </CardHeader>
        <CardContent>
          {approvedVendors?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No approved vendors yet</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Business</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Contact Details</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Featured</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {approvedVendors?.map((vendor) => (
                  <TableRow key={vendor.id}>
                    <TableCell>
                      <div className="font-medium">{vendor.business_name}</div>
                      {vendor.website && (
                        <a 
                          href={vendor.website} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-xs text-primary hover:underline flex items-center gap-1"
                        >
                          <Globe className="h-3 w-3" />
                          Website
                        </a>
                      )}
                    </TableCell>
                    <TableCell>{vendor.categories?.name || 'N/A'}</TableCell>
                    <TableCell>{vendor.cities?.name || 'N/A'}</TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {vendor.email && (
                          <a href={`mailto:${vendor.email}`} className="flex items-center gap-1 text-xs hover:text-primary">
                            <Mail className="h-3 w-3" />
                            {vendor.email}
                          </a>
                        )}
                        {vendor.phone && (
                          <a href={`tel:${vendor.phone}`} className="flex items-center gap-1 text-xs hover:text-primary">
                            <Phone className="h-3 w-3" />
                            {vendor.phone}
                          </a>
                        )}
                        {!vendor.email && !vendor.phone && (
                          <span className="text-xs text-muted-foreground">No contact info</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={vendor.is_active ? 'default' : 'secondary'}>
                        {vendor.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant={vendor.is_featured ? 'default' : 'outline'}
                        onClick={() => toggleFeatured(vendor)}
                      >
                        {vendor.is_featured ? 'Featured' : 'Feature'}
                      </Button>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" asChild>
                          <a href={`/vendor/${vendor.slug}`} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => handleReject(vendor)}
                        >
                          Deactivate
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Confirmation Dialog */}
      <AlertDialog open={!!selectedVendor && !!actionType} onOpenChange={() => {
        setSelectedVendor(null);
        setActionType(null);
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {actionType === 'approve' ? 'Approve Vendor' : 'Reject/Deactivate Vendor'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {actionType === 'approve' 
                ? `Are you sure you want to approve "${selectedVendor?.business_name}"? They will be visible on the platform.`
                : `Are you sure you want to reject/deactivate "${selectedVendor?.business_name}"? They will no longer be visible on the platform.`
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmAction}
              className={actionType === 'reject' ? 'bg-destructive hover:bg-destructive/90' : ''}
            >
              {actionType === 'approve' ? 'Approve' : 'Reject'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
