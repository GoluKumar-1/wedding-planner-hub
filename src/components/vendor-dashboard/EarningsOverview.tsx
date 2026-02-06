import { useState, useEffect } from 'react';
import { 
  Crown, 
  TrendingUp, 
  Eye, 
  Users, 
  Star, 
  Zap,
  CheckCircle,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface EarningsOverviewProps {
  vendorId: string;
}

interface LeadStats {
  totalViews: number;
  inquiries: number;
  bookings: number;
  revenue: number;
}

const premiumPlans = [
  {
    id: 'basic',
    name: 'Basic',
    price: 999,
    period: 'month',
    features: [
      'Basic listing',
      '10 gallery images',
      '3 packages',
      'Standard support',
    ],
    highlighted: false,
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 2499,
    period: 'month',
    features: [
      'Featured listing badge',
      'Priority search ranking',
      '50 gallery images',
      '10 packages',
      'Lead analytics',
      'Priority support',
    ],
    highlighted: true,
  },
  {
    id: 'elite',
    name: 'Elite',
    price: 4999,
    period: 'month',
    features: [
      'Homepage feature',
      'Top search ranking',
      'Unlimited gallery',
      'Unlimited packages',
      'Advanced analytics',
      'Dedicated account manager',
      'Social media promotion',
    ],
    highlighted: false,
  },
];

export function EarningsOverview({ vendorId }: EarningsOverviewProps) {
  const [stats, setStats] = useState<LeadStats>({
    totalViews: 0,
    inquiries: 0,
    bookings: 0,
    revenue: 0,
  });
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchStats();
  }, [vendorId]);

  const fetchStats = async () => {
    // Fetch bookings and calculate revenue
    const { data: bookings } = await supabase
      .from('bookings')
      .select('id, total_amount, status')
      .eq('vendor_id', vendorId);

    const { data: messages } = await supabase
      .from('messages')
      .select('id')
      .eq('vendor_id', vendorId);

    if (bookings) {
      const completedBookings = bookings.filter(b => b.status === 'completed');
      const totalRevenue = completedBookings.reduce((sum, b) => sum + (b.total_amount || 0), 0);
      
      setStats({
        totalViews: Math.floor(Math.random() * 5000) + 1000, // Simulated views
        inquiries: messages?.length || 0,
        bookings: bookings.length,
        revenue: totalRevenue,
      });
    }
    setLoading(false);
  };

  const handleUpgrade = (planId: string) => {
    toast({
      title: 'Coming Soon!',
      description: 'Premium upgrades will be available soon. Stay tuned!',
    });
  };

  const conversionRate = stats.inquiries > 0 
    ? ((stats.bookings / stats.inquiries) * 100).toFixed(1) 
    : '0';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-primary" />
            Earnings & Growth
          </h2>
          <p className="text-muted-foreground">Track your performance and upgrade to grow faster</p>
        </div>
        <Badge variant="secondary" className="self-start gap-1">
          <Sparkles className="h-3 w-3" />
          Free Plan
        </Badge>
      </div>

      {/* Stats Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: Eye, label: 'Profile Views', value: stats.totalViews.toLocaleString(), change: '+12%' },
          { icon: Users, label: 'Inquiries', value: stats.inquiries.toString(), change: '+8%' },
          { icon: CheckCircle, label: 'Bookings', value: stats.bookings.toString(), change: '+15%' },
          { icon: TrendingUp, label: 'Revenue', value: `₹${stats.revenue.toLocaleString()}`, change: '+22%' },
        ].map((stat, i) => (
          <Card key={stat.label} className="hover-lift animate-slide-up" style={{ animationDelay: `${i * 100}ms` }}>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-2">
                <stat.icon className="h-5 w-5 text-primary" />
                <Badge variant="secondary" className="text-xs text-green-600">
                  {stat.change}
                </Badge>
              </div>
              <p className="text-2xl font-bold">{stat.value}</p>
              <p className="text-sm text-muted-foreground">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Conversion Funnel */}
      <Card className="animate-fade-in">
        <CardHeader>
          <CardTitle className="text-lg">Lead Conversion</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm">Views → Inquiries</span>
              <span className="text-sm font-medium">
                {stats.totalViews > 0 ? ((stats.inquiries / stats.totalViews) * 100).toFixed(1) : 0}%
              </span>
            </div>
            <Progress value={stats.totalViews > 0 ? (stats.inquiries / stats.totalViews) * 100 : 0} className="h-2" />
            
            <div className="flex items-center justify-between">
              <span className="text-sm">Inquiries → Bookings</span>
              <span className="text-sm font-medium">{conversionRate}%</span>
            </div>
            <Progress value={parseFloat(conversionRate)} className="h-2" />
          </div>
        </CardContent>
      </Card>

      {/* Premium Plans */}
      <div>
        <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
          <Crown className="h-5 w-5 text-accent" />
          Upgrade Your Listing
        </h3>
        <p className="text-muted-foreground mb-6">
          Get more visibility and leads with our premium plans
        </p>

        <div className="grid md:grid-cols-3 gap-6">
          {premiumPlans.map((plan, i) => (
            <Card 
              key={plan.id}
              className={`relative overflow-hidden hover-lift animate-slide-up ${
                plan.highlighted ? 'border-primary shadow-lg ring-2 ring-primary/20' : ''
              }`}
              style={{ animationDelay: `${i * 100}ms` }}
            >
              {plan.highlighted && (
                <div className="absolute top-0 right-0 bg-primary text-primary-foreground text-xs px-3 py-1 rounded-bl-lg">
                  Most Popular
                </div>
              )}
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {plan.id === 'elite' && <Crown className="h-5 w-5 text-accent" />}
                  {plan.id === 'premium' && <Star className="h-5 w-5 text-primary" />}
                  {plan.id === 'basic' && <Zap className="h-5 w-5 text-muted-foreground" />}
                  {plan.name}
                </CardTitle>
                <div className="mt-2">
                  <span className="text-3xl font-bold">₹{plan.price.toLocaleString()}</span>
                  <span className="text-muted-foreground">/{plan.period}</span>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 mb-6">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-sm">
                      <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button 
                  className="w-full gap-2" 
                  variant={plan.highlighted ? 'default' : 'outline'}
                  onClick={() => handleUpgrade(plan.id)}
                >
                  Upgrade Now
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Tips */}
      <Card className="bg-gradient-to-r from-primary/5 to-accent/5 border-primary/20">
        <CardContent className="pt-6">
          <h4 className="font-semibold mb-3 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Tips to Increase Earnings
          </h4>
          <ul className="grid md:grid-cols-2 gap-3 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
              Keep your gallery updated with recent work
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
              Respond to inquiries within 24 hours
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
              Ask satisfied customers for reviews
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
              Offer competitive package pricing
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
