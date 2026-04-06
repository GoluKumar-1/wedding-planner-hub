import { useState, useEffect } from 'react';
import { Crown, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';

interface Subscription {
  id: string;
  vendor_id: string;
  plan: string;
  status: string;
  amount: number;
  started_at: string;
  expires_at: string | null;
  razorpay_payment_id: string | null;
  vendors?: { business_name: string; email: string | null } | null;
}

export function SubscriptionManagement() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const fetchSubscriptions = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('vendor_subscriptions')
      .select('*, vendors(business_name, email)')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setSubscriptions(data as any);
    }
    setLoading(false);
  };

  const planColor = (plan: string) => {
    switch (plan) {
      case 'elite': return 'bg-yellow-100 text-yellow-800';
      case 'premium': return 'bg-purple-100 text-purple-800';
      case 'basic': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const statusColor = (status: string) => {
    return status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800';
  };

  const stats = {
    total: subscriptions.length,
    active: subscriptions.filter(s => s.status === 'active').length,
    revenue: subscriptions.reduce((sum, s) => sum + s.amount, 0),
  };

  if (loading) {
    return <div className="animate-pulse h-96 bg-muted rounded-lg" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Crown className="h-6 w-6 text-primary" />
          Vendor Subscriptions
        </h2>
        <Button variant="outline" size="sm" onClick={fetchSubscriptions}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Total Subscriptions</p>
            <p className="text-3xl font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Active Subscriptions</p>
            <p className="text-3xl font-bold text-green-600">{stats.active}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Total Revenue</p>
            <p className="text-3xl font-bold">₹{stats.revenue.toLocaleString()}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Subscriptions</CardTitle>
        </CardHeader>
        <CardContent>
          {subscriptions.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No subscriptions yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2">Vendor</th>
                    <th className="text-left py-3 px-2">Plan</th>
                    <th className="text-left py-3 px-2">Status</th>
                    <th className="text-left py-3 px-2">Amount</th>
                    <th className="text-left py-3 px-2">Started</th>
                    <th className="text-left py-3 px-2">Expires</th>
                    <th className="text-left py-3 px-2">Payment ID</th>
                  </tr>
                </thead>
                <tbody>
                  {subscriptions.map((sub) => (
                    <tr key={sub.id} className="border-b last:border-0">
                      <td className="py-3 px-2 font-medium">
                        {(sub.vendors as any)?.business_name || 'Unknown'}
                      </td>
                      <td className="py-3 px-2">
                        <Badge className={planColor(sub.plan)}>{sub.plan.charAt(0).toUpperCase() + sub.plan.slice(1)}</Badge>
                      </td>
                      <td className="py-3 px-2">
                        <Badge className={statusColor(sub.status)}>{sub.status}</Badge>
                      </td>
                      <td className="py-3 px-2">₹{sub.amount.toLocaleString()}</td>
                      <td className="py-3 px-2">{format(new Date(sub.started_at), 'dd MMM yyyy')}</td>
                      <td className="py-3 px-2">
                        {sub.expires_at ? format(new Date(sub.expires_at), 'dd MMM yyyy') : '—'}
                      </td>
                      <td className="py-3 px-2 text-xs text-muted-foreground">
                        {sub.razorpay_payment_id || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
