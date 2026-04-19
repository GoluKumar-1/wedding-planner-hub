import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/useAuth';
import { Calendar, Heart, User, Loader2, PenLine, Wallet, GitCompareArrows } from 'lucide-react';
import { BookingHistory } from '@/components/customer-dashboard/BookingHistory';
import { WishlistManagement } from '@/components/customer-dashboard/WishlistManagement';
import { ProfileSettings } from '@/components/customer-dashboard/ProfileSettings';
import { BlogSubmitForm } from '@/components/blog/BlogSubmitForm';
import { PaymentDashboard } from '@/components/customer-dashboard/PaymentDashboard';
import { SavedComparisons } from '@/components/customer-dashboard/SavedComparisons';

export default function CustomerDashboard() {
  const { user, loading, userRole } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('bookings');

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </Layout>
    );
  }

  if (!user) {
    navigate('/auth');
    return null;
  }

  return (
    <Layout>
       <div className="min-h-screen bg-muted/30 page-transition">
        {/* Header */}
         <div className="bg-primary text-primary-foreground py-8 animate-fade-in">
          <div className="container mx-auto px-4">
            <h1 className="text-3xl font-bold">My Dashboard</h1>
            <p className="text-primary-foreground/80 mt-2">
              Manage your bookings, wishlist, and account settings
            </p>
          </div>
        </div>

        {/* Dashboard Content */}
        <div className="container mx-auto px-4 py-8">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
             <TabsList className="grid w-full grid-cols-3 sm:grid-cols-6 lg:w-auto lg:inline-grid">
              <TabsTrigger value="bookings" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                <span className="hidden sm:inline">Bookings</span>
              </TabsTrigger>
              <TabsTrigger value="payments" className="flex items-center gap-2">
                <Wallet className="h-4 w-4" />
                <span className="hidden sm:inline">Payments</span>
              </TabsTrigger>
              <TabsTrigger value="wishlist" className="flex items-center gap-2">
                <Heart className="h-4 w-4" />
                <span className="hidden sm:inline">Wishlist</span>
              </TabsTrigger>
              <TabsTrigger value="comparisons" className="flex items-center gap-2">
                <GitCompareArrows className="h-4 w-4" />
                <span className="hidden sm:inline">Shortlists</span>
              </TabsTrigger>
              <TabsTrigger value="profile" className="flex items-center gap-2">
                <User className="h-4 w-4" />
                <span className="hidden sm:inline">Profile</span>
              </TabsTrigger>
              <TabsTrigger value="blog" className="flex items-center gap-2">
                <PenLine className="h-4 w-4" />
                <span className="hidden sm:inline">Write Blog</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="bookings">
              <BookingHistory />
            </TabsContent>

            <TabsContent value="payments">
              <PaymentDashboard />
            </TabsContent>

            <TabsContent value="wishlist">
              <WishlistManagement />
            </TabsContent>

            <TabsContent value="comparisons">
              <SavedComparisons />
            </TabsContent>

            <TabsContent value="profile">
              <ProfileSettings />
            </TabsContent>

             <TabsContent value="blog">
               <BlogSubmitForm />
             </TabsContent>
          </Tabs>
        </div>
      </div>
    </Layout>
  );
}
