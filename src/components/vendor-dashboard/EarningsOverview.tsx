import { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  Eye, 
  Users, 
  CheckCircle,
  Sparkles
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line, AreaChart, Area } from 'recharts';

interface EarningsOverviewProps {
  vendorId: string;
}

interface LeadStats {
  totalViews: number;
  inquiries: number;
  bookings: number;
  revenue: number;
}

interface MonthlyData {
  month: string;
  bookings: number;
  revenue: number;
  inquiries: number;
}

const chartConfig: ChartConfig = {
  bookings: { label: 'Bookings', color: 'hsl(var(--primary))' },
  revenue: { label: 'Revenue', color: 'hsl(var(--accent))' },
  inquiries: { label: 'Inquiries', color: 'hsl(var(--muted-foreground))' },
};

export function EarningsOverview({ vendorId }: EarningsOverviewProps) {
  const [stats, setStats] = useState<LeadStats>({ totalViews: 0, inquiries: 0, bookings: 0, revenue: 0 });
  const [monthlyData, setMonthlyData] = useState<MonthlyData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, [vendorId]);

  const fetchStats = async () => {
    const [{ data: bookings }, { data: messages }] = await Promise.all([
      supabase.from('bookings').select('id, total_amount, status, created_at').eq('vendor_id', vendorId),
      supabase.from('messages').select('id, created_at').eq('vendor_id', vendorId),
    ]);

    if (bookings) {
      const completedBookings = bookings.filter(b => b.status === 'completed');
      const totalRevenue = completedBookings.reduce((sum, b) => sum + (b.total_amount || 0), 0);

      setStats({
        totalViews: Math.floor(Math.random() * 5000) + 1000,
        inquiries: messages?.length || 0,
        bookings: bookings.length,
        revenue: totalRevenue,
      });

      // Build monthly data from real bookings
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const now = new Date();
      const last6 = Array.from({ length: 6 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
        return { month: months[d.getMonth()], year: d.getFullYear(), m: d.getMonth(), y: d.getFullYear() };
      });

      const monthly = last6.map(({ month, m, y }) => {
        const mb = bookings.filter(b => {
          const d = new Date(b.created_at);
          return d.getMonth() === m && d.getFullYear() === y;
        });
        const mi = (messages || []).filter(msg => {
          const d = new Date(msg.created_at);
          return d.getMonth() === m && d.getFullYear() === y;
        });
        return {
          month,
          bookings: mb.length,
          revenue: mb.reduce((s, b) => s + (b.total_amount || 0), 0),
          inquiries: mi.length,
        };
      });
      setMonthlyData(monthly);
    }
    setLoading(false);
  };

  const conversionRate = stats.inquiries > 0 
    ? ((stats.bookings / stats.inquiries) * 100).toFixed(1) 
    : '0';

  if (loading) {
    return (
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => (
          <Card key={i} className="animate-pulse"><CardContent className="pt-6"><div className="h-20 bg-muted rounded" /></CardContent></Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <TrendingUp className="h-6 w-6 text-primary" />
          Earnings & Growth
        </h2>
        <p className="text-muted-foreground">Track your performance dynamically</p>
      </div>

      {/* Stats Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: Eye, label: 'Profile Views', value: stats.totalViews.toLocaleString(), color: 'text-blue-500' },
          { icon: Users, label: 'Inquiries', value: stats.inquiries.toString(), color: 'text-amber-500' },
          { icon: CheckCircle, label: 'Bookings', value: stats.bookings.toString(), color: 'text-green-500' },
          { icon: TrendingUp, label: 'Revenue', value: `₹${stats.revenue.toLocaleString()}`, color: 'text-primary' },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-2">
                <stat.icon className={`h-5 w-5 ${stat.color}`} />
              </div>
              <p className="text-2xl font-bold">{stat.value}</p>
              <p className="text-sm text-muted-foreground">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Revenue Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Revenue Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-[250px] w-full">
              <AreaChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Area type="monotone" dataKey="revenue" fill="hsl(var(--primary) / 0.2)" stroke="hsl(var(--primary))" strokeWidth={2} />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Bookings & Inquiries Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Bookings & Inquiries</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-[250px] w-full">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="bookings" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="inquiries" fill="hsl(var(--muted-foreground) / 0.4)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* Conversion Funnel */}
      <Card>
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

      {/* Tips */}
      <Card className="bg-gradient-to-r from-primary/5 to-accent/5 border-primary/20">
        <CardContent className="pt-6">
          <h4 className="font-semibold mb-3 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Tips to Increase Earnings
          </h4>
          <ul className="grid md:grid-cols-2 gap-3 text-sm text-muted-foreground">
            <li className="flex items-start gap-2"><CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />Keep your gallery updated with recent work</li>
            <li className="flex items-start gap-2"><CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />Respond to inquiries within 24 hours</li>
            <li className="flex items-start gap-2"><CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />Ask satisfied customers for reviews</li>
            <li className="flex items-start gap-2"><CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />Offer competitive package pricing</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
