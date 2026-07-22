import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/useAuth';
import { BarChart3, Users, Store, Shield, FileText, UserCircle, MapPin, Image, Layers, ClipboardList, IndianRupee, Crown, Webhook } from 'lucide-react';
import { WebhookEvents } from '@/components/admin/WebhookEvents';
import { AdminAnalytics } from '@/components/admin/AdminAnalytics';
import { VendorApprovals } from '@/components/admin/VendorApprovals';
import { UserManagement } from '@/components/admin/UserManagement';
import { BlogApprovals } from '@/components/admin/BlogApprovals';
import { TeamManagement } from '@/components/admin/TeamManagement';
import { CategoryManagement } from '@/components/admin/CategoryManagement';
import { CityManagement } from '@/components/admin/CityManagement';
import { HeroSlideManagement } from '@/components/admin/HeroSlideManagement';
import { BookingMonitoring } from '@/components/admin/BookingMonitoring';
import { PaymentManagement } from '@/components/admin/PaymentManagement';
import { SubscriptionManagement } from '@/components/admin/SubscriptionManagement';
import { CouponManagement } from '@/components/admin/CouponManagement';

export default function Admin() {
  const { user, loading, userRole } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) navigate('/auth');
    if (!loading && user && userRole !== 'admin') navigate('/');
  }, [user, loading, userRole, navigate]);

  if (loading) {
    return (
      <Layout>
        <div className="container py-8">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </div>
      </Layout>
    );
  }

  if (!user || userRole !== 'admin') return null;

  return (
    <Layout>
      <div className="container py-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-2 rounded-lg bg-primary/10">
            <Shield className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold">Admin Panel</h1>
            <p className="text-muted-foreground">Manage vendors, users, bookings, and view platform analytics</p>
          </div>
        </div>

        <Tabs defaultValue="analytics" className="space-y-6">
          <TabsList className="flex flex-wrap w-full gap-1">
            <TabsTrigger value="analytics" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Analytics</span>
            </TabsTrigger>
            <TabsTrigger value="bookings" className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />
              <span className="hidden sm:inline">Bookings</span>
            </TabsTrigger>
            <TabsTrigger value="payments" className="flex items-center gap-2">
              <IndianRupee className="h-4 w-4" />
              <span className="hidden sm:inline">Payments</span>
            </TabsTrigger>
            <TabsTrigger value="vendors" className="flex items-center gap-2">
              <Store className="h-4 w-4" />
              <span className="hidden sm:inline">Vendors</span>
            </TabsTrigger>
            <TabsTrigger value="users" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Users</span>
            </TabsTrigger>
            <TabsTrigger value="categories" className="flex items-center gap-2">
              <Layers className="h-4 w-4" />
              <span className="hidden sm:inline">Categories</span>
            </TabsTrigger>
            <TabsTrigger value="cities" className="flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              <span className="hidden sm:inline">Cities</span>
            </TabsTrigger>
            <TabsTrigger value="hero" className="flex items-center gap-2">
              <Image className="h-4 w-4" />
              <span className="hidden sm:inline">Hero</span>
            </TabsTrigger>
            <TabsTrigger value="blogs" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">Blogs</span>
            </TabsTrigger>
            <TabsTrigger value="subscriptions" className="flex items-center gap-2">
              <Crown className="h-4 w-4" />
              <span className="hidden sm:inline">Subscriptions</span>
            </TabsTrigger>
            <TabsTrigger value="team" className="flex items-center gap-2">
              <UserCircle className="h-4 w-4" />
              <span className="hidden sm:inline">Team</span>
            </TabsTrigger>
            <TabsTrigger value="coupons" className="flex items-center gap-2">
              <Layers className="h-4 w-4" />
              <span className="hidden sm:inline">Coupons</span>
            </TabsTrigger>
            <TabsTrigger value="webhooks" className="flex items-center gap-2">
              <Webhook className="h-4 w-4" />
              <span className="hidden sm:inline">Webhooks</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="analytics"><AdminAnalytics /></TabsContent>
          <TabsContent value="bookings"><BookingMonitoring /></TabsContent>
          <TabsContent value="payments"><PaymentManagement /></TabsContent>
          <TabsContent value="vendors"><VendorApprovals /></TabsContent>
          <TabsContent value="users"><UserManagement /></TabsContent>
          <TabsContent value="categories"><CategoryManagement /></TabsContent>
          <TabsContent value="cities"><CityManagement /></TabsContent>
          <TabsContent value="hero"><HeroSlideManagement /></TabsContent>
          <TabsContent value="blogs"><BlogApprovals /></TabsContent>
          <TabsContent value="subscriptions"><SubscriptionManagement /></TabsContent>
          <TabsContent value="team"><TeamManagement /></TabsContent>
          <TabsContent value="coupons"><CouponManagement /></TabsContent>
          <TabsContent value="webhooks"><WebhookEvents /></TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
