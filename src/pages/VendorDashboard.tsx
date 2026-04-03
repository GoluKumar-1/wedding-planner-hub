import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Calendar, 
  Images, 
  Package, 
  Settings, 
  Menu,
  X,
  ChevronRight,
  CalendarDays,
  Wallet,
  PenLine,
  TrendingUp,
  Crown,
  Camera
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { DashboardOverview } from '@/components/vendor-dashboard/DashboardOverview';
import { BookingManagement } from '@/components/vendor-dashboard/BookingManagement';
import { GalleryManagement } from '@/components/vendor-dashboard/GalleryManagement';
import { PackageManagement } from '@/components/vendor-dashboard/PackageManagement';
import { VendorSettings } from '@/components/vendor-dashboard/VendorSettings';
import { AvailabilityCalendar } from '@/components/vendor-dashboard/AvailabilityCalendar';
import { BlogSubmitForm } from '@/components/blog/BlogSubmitForm';
import { EarningsOverview } from '@/components/vendor-dashboard/EarningsOverview';
import { VendorWallet } from '@/components/vendor-dashboard/VendorWallet';
import { PlanUpgrade } from '@/components/vendor-dashboard/PlanUpgrade';
import { VendorImageUpload } from '@/components/vendor-dashboard/VendorImageUpload';
import { cn } from '@/lib/utils';

interface Vendor {
  id: string;
  business_name: string;
  is_approved: boolean;
  is_active: boolean;
  logo_url: string | null;
  cover_image_url: string | null;
}

const menuItems = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'upgrade', label: 'Upgrade Plan', icon: Crown },
  { id: 'earnings', label: 'Earnings', icon: TrendingUp },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
  { id: 'bookings', label: 'Bookings', icon: Calendar },
  { id: 'availability', label: 'Availability', icon: CalendarDays },
  { id: 'gallery', label: 'Gallery', icon: Images },
  { id: 'images', label: 'Brand Images', icon: Camera },
  { id: 'packages', label: 'Packages', icon: Package },
  { id: 'blog', label: 'Write Blog', icon: PenLine },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function VendorDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [loading, setLoading] = useState(true);
  const { user, userRole, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
      return;
    }

    if (!authLoading && userRole && userRole !== 'vendor' && userRole !== 'admin') {
      navigate('/become-vendor');
      return;
    }

    if (user) {
      fetchVendorProfile();
    }
  }, [user, userRole, authLoading, navigate]);

  const fetchVendorProfile = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('vendors')
      .select('id, business_name, is_approved, is_active, logo_url, cover_image_url')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      console.error('Error fetching vendor:', error);
    }

    setVendor(data as Vendor | null);
    setLoading(false);
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!vendor) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">No Vendor Profile Found</h2>
          <p className="text-muted-foreground mb-4">
            You haven't registered as a vendor yet.
          </p>
          <Button onClick={() => navigate('/become-vendor')}>
            Register as Vendor
          </Button>
        </div>
      </div>
    );
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return <DashboardOverview vendorId={vendor.id} />;
      case 'upgrade':
        return <PlanUpgrade vendorId={vendor.id} />;
      case 'earnings':
        return <EarningsOverview vendorId={vendor.id} />;
      case 'wallet':
        return <VendorWallet vendorId={vendor.id} />;
      case 'bookings':
        return <BookingManagement vendorId={vendor.id} />;
      case 'availability':
        return <AvailabilityCalendar vendorId={vendor.id} />;
      case 'gallery':
        return <GalleryManagement vendorId={vendor.id} />;
      case 'images':
        return <VendorImageUpload vendorId={vendor.id} currentLogo={vendor.logo_url} currentCover={vendor.cover_image_url} onUpdate={fetchVendorProfile} />;
      case 'packages':
        return <PackageManagement vendorId={vendor.id} />;
      case 'settings':
        return <VendorSettings vendorId={vendor.id} />;
      case 'blog':
        return <BlogSubmitForm />;
      default:
        return <DashboardOverview vendorId={vendor.id} />;
    }
  };

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Mobile Header */}
      <div className="lg:hidden flex items-center justify-between p-4 bg-background border-b">
        <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(true)}>
          <Menu className="h-6 w-6" />
        </Button>
        <h1 className="font-display text-xl font-bold">{vendor.business_name}</h1>
        <div className="w-10" />
      </div>

      <div className="flex">
        {/* Sidebar - Desktop */}
        <aside className="hidden lg:flex flex-col w-64 min-h-screen bg-background border-r">
          <div className="p-6 border-b">
            <h1 className="font-display text-xl font-bold text-primary truncate">
              {vendor.business_name}
            </h1>
            {!vendor.is_approved && (
              <span className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded-full mt-2 inline-block">
                Pending Approval
              </span>
            )}
          </div>

          <nav className="flex-1 p-4">
            <ul className="space-y-1">
              {menuItems.map((item) => (
                <li key={item.id}>
                  <button
                    onClick={() => setActiveTab(item.id)}
                    className={cn(
                      'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors',
                      activeTab === item.id
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    )}
                  >
                    <item.icon className="h-5 w-5" />
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="p-4 border-t">
            <Button 
              variant="outline" 
              className="w-full"
              onClick={() => navigate('/')}
            >
              Back to Website
            </Button>
          </div>
        </aside>

        {/* Sidebar - Mobile */}
        {sidebarOpen && (
          <div className="lg:hidden fixed inset-0 z-50">
            <div 
              className="absolute inset-0 bg-black/50" 
              onClick={() => setSidebarOpen(false)}
            />
            <aside className="absolute left-0 top-0 bottom-0 w-64 bg-background">
              <div className="flex items-center justify-between p-4 border-b">
                <h1 className="font-display text-lg font-bold text-primary truncate">
                  {vendor.business_name}
                </h1>
                <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)}>
                  <X className="h-5 w-5" />
                </Button>
              </div>

              <nav className="p-4">
                <ul className="space-y-1">
                  {menuItems.map((item) => (
                    <li key={item.id}>
                      <button
                        onClick={() => {
                          setActiveTab(item.id);
                          setSidebarOpen(false);
                        }}
                        className={cn(
                          'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors',
                          activeTab === item.id
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                        )}
                      >
                        <item.icon className="h-5 w-5" />
                        {item.label}
                        <ChevronRight className="h-4 w-4 ml-auto" />
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="absolute bottom-0 left-0 right-0 p-4 border-t bg-background">
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => navigate('/')}
                >
                  Back to Website
                </Button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 p-4 lg:p-8">
          {!vendor.is_approved && (
            <div className="mb-6 bg-amber-50 border border-amber-200 rounded-lg p-4">
              <h3 className="font-semibold text-amber-800">Account Pending Approval</h3>
              <p className="text-sm text-amber-700 mt-1">
                Your vendor account is currently under review. You can still set up your profile, 
                but it won't be visible to customers until approved.
              </p>
            </div>
          )}
          
          {renderContent()}
        </main>
      </div>
    </div>
  );
}
