import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
 import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
 import { User, Mail, Phone, MapPin, Save, Loader2, Calendar, Star, Heart, FileText } from 'lucide-react';
import { CustomerBankDetails } from './CustomerBankDetails';

interface Profile {
  id: string;
  user_id: string;
  full_name: string | null;
  phone: string | null;
  city: string | null;
  avatar_url: string | null;
}

export function ProfileSettings() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    full_name: '',
    phone: '',
    city: '',
  });

  const { data: profile, isLoading } = useQuery({
    queryKey: ['customer-profile', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user?.id)
        .maybeSingle();

      if (error) throw error;
      return data as Profile | null;
    },
    enabled: !!user?.id,
  });

  useEffect(() => {
    if (profile) {
      setFormData({
        full_name: profile.full_name || '',
        phone: profile.phone || '',
        city: profile.city || '',
      });
    }
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (profile) {
        // Update existing profile
        const { error } = await supabase
          .from('profiles')
          .update({
            full_name: data.full_name,
            phone: data.phone,
            city: data.city,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', user?.id);

        if (error) throw error;
      } else {
        // Create new profile
        const { error } = await supabase
          .from('profiles')
          .insert({
            user_id: user?.id,
            full_name: data.full_name,
            phone: data.phone,
            city: data.city,
          });

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-profile'] });
      toast({
        title: 'Profile Updated',
        description: 'Your profile has been updated successfully.',
      });
    },
    onError: () => {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to update profile. Please try again.',
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate(formData);
  };

  const getInitials = (name: string | null) => {
    if (!name) return user?.email?.charAt(0).toUpperCase() || 'U';
    return name
      .split(' ')
      .map((n) => n.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-64" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
     <div className="space-y-6 animate-fade-in">
      {/* Profile Header */}
       <Card className="overflow-hidden">
         <div className="h-24 bg-gradient-to-r from-primary to-primary/70" />
         <CardContent className="flex flex-col sm:flex-row items-center gap-6 py-6 -mt-12">
           <Avatar className="h-24 w-24 border-4 border-background shadow-xl">
            <AvatarImage src={profile?.avatar_url || undefined} />
             <AvatarFallback className="text-2xl bg-primary text-primary-foreground animate-pulse-glow">
              {getInitials(profile?.full_name)}
            </AvatarFallback>
          </Avatar>
          <div className="text-center sm:text-left">
            <h2 className="text-2xl font-bold">
              {profile?.full_name || 'Welcome!'}
            </h2>
            <p className="text-muted-foreground">{user?.email}</p>
             <div className="flex items-center gap-2 mt-2 flex-wrap justify-center sm:justify-start">
               <Badge variant="secondary" className="flex items-center gap-1">
                 <Calendar className="h-3 w-3" />
                 Member since {user?.created_at ? new Date(user.created_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : 'N/A'}
               </Badge>
             </div>
          </div>
        </CardContent>
      </Card>

      {/* Profile Form */}
      <Card>
        <CardHeader>
          <CardTitle>Personal Information</CardTitle>
          <CardDescription>
            Update your personal details and contact information
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="full_name" className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Full Name
                </Label>
                <Input
                  id="full_name"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  placeholder="Enter your full name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  Email Address
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="bg-muted"
                />
                <p className="text-xs text-muted-foreground">
                  Email cannot be changed
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone" className="flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  Phone Number
                </Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+91 9876543210"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="city" className="flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  City
                </Label>
                <Input
                  id="city"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="Enter your city"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Save Changes
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Bank Details for Refund */}
      <CustomerBankDetails />

      {/* Account Stats */}
       <Card className="hover-lift">
        <CardHeader>
           <CardTitle className="flex items-center gap-2">
             <Star className="h-5 w-5 text-primary" />
             Account Activity
           </CardTitle>
          <CardDescription>
            Overview of your activity on Sadi Wallah
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <AccountStatCard
              label="Total Bookings"
              userId={user?.id}
              queryFn={async (userId) => {
                const { count } = await supabase
                  .from('bookings')
                  .select('*', { count: 'exact', head: true })
                  .eq('customer_id', userId);
                return count || 0;
              }}
            />
            <AccountStatCard
              label="Completed Events"
              userId={user?.id}
              queryFn={async (userId) => {
                const { count } = await supabase
                  .from('bookings')
                  .select('*', { count: 'exact', head: true })
                  .eq('customer_id', userId)
                  .eq('status', 'completed');
                return count || 0;
              }}
            />
            <AccountStatCard
              label="Reviews Given"
              userId={user?.id}
              queryFn={async (userId) => {
                const { count } = await supabase
                  .from('reviews')
                  .select('*', { count: 'exact', head: true })
                  .eq('user_id', userId);
                return count || 0;
              }}
            />
            <AccountStatCard
              label="Wishlist Items"
              userId={user?.id}
              queryFn={async (userId) => {
                const { count } = await supabase
                  .from('wishlists')
                  .select('*', { count: 'exact', head: true })
                  .eq('user_id', userId);
                return count || 0;
              }}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function AccountStatCard({
  label,
  userId,
  queryFn,
}: {
  label: string;
  userId: string | undefined;
  queryFn: (userId: string) => Promise<number>;
}) {
  const { data: count, isLoading } = useQuery({
    queryKey: ['account-stat', label, userId],
    queryFn: () => queryFn(userId!),
    enabled: !!userId,
  });

   const getIcon = () => {
     switch (label) {
       case 'Total Bookings':
         return <Calendar className="h-5 w-5 text-primary mb-1" />;
       case 'Completed Events':
         return <Star className="h-5 w-5 text-primary mb-1" />;
       case 'Reviews Given':
         return <FileText className="h-5 w-5 text-primary mb-1" />;
       case 'Wishlist Items':
         return <Heart className="h-5 w-5 text-primary mb-1" />;
       default:
         return null;
     }
   };

  return (
     <div className="text-center p-4 bg-muted/50 rounded-lg hover-scale cursor-default">
       {getIcon()}
      {isLoading ? (
        <Skeleton className="h-8 w-12 mx-auto mb-1" />
      ) : (
         <div className="text-2xl font-bold text-gradient">{count}</div>
      )}
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
  );
}
