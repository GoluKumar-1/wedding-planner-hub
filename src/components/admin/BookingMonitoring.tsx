import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useState } from 'react';
import { Search, AlertTriangle } from 'lucide-react';

interface BookingDetail {
  id: string;
  event_date: string;
  event_type: string | null;
  status: string | null;
  payment_status: string | null;
  total_amount: number | null;
  guest_count: number | null;
  special_requests: string | null;
  created_at: string;
  customer_id: string;
  vendor: { business_name: string } | null;
  package: { name: string; price: number } | null;
}

const statusColors: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  confirmed: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
  cancelled: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
};

export function BookingMonitoring() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const { data: bookings, isLoading } = useQuery({
    queryKey: ['admin-booking-monitoring'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('bookings')
        .select(`
          id, event_date, event_type, status, payment_status, total_amount, 
          guest_count, special_requests, created_at, customer_id,
          vendor:vendors(business_name),
          package:vendor_packages(name, price)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as unknown as BookingDetail[];
    },
  });

  const { data: customerProfiles } = useQuery({
    queryKey: ['admin-customer-profiles'],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('user_id, full_name');
      return data || [];
    },
  });

  const getCustomerName = (customerId: string) => {
    return customerProfiles?.find(p => p.user_id === customerId)?.full_name || 'Unknown';
  };

  const filtered = bookings?.filter(b => {
    const matchesSearch = !search ||
      getCustomerName(b.customer_id).toLowerCase().includes(search.toLowerCase()) ||
      (b.vendor as any)?.business_name?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || b.status === statusFilter;
    return matchesSearch && matchesStatus;
  }) || [];

  const fmt = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

  if (isLoading) {
    return <div className="space-y-4">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>;
  }

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {(['pending', 'confirmed', 'completed', 'cancelled'] as const).map(status => {
          const count = bookings?.filter(b => b.status === status).length || 0;
          const amount = bookings?.filter(b => b.status === status).reduce((s, b) => s + (Number(b.total_amount) || 0), 0) || 0;
          return (
            <Card key={status}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground capitalize">{status}</p>
                <p className="text-2xl font-bold">{count}</p>
                <p className="text-xs text-muted-foreground">{fmt(amount)}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by customer or vendor..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="confirmed">Confirmed</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" /> All Bookings ({filtered.length})
          </CardTitle>
          <CardDescription>Monitor all booking activities across the platform</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Vendor</TableHead>
                <TableHead>Service</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(booking => (
                <TableRow key={booking.id}>
                  <TableCell className="font-medium">{getCustomerName(booking.customer_id)}</TableCell>
                  <TableCell>{(booking.vendor as any)?.business_name || 'N/A'}</TableCell>
                  <TableCell>{(booking.package as any)?.name || booking.event_type || 'N/A'}</TableCell>
                  <TableCell>{new Date(booking.event_date).toLocaleDateString('en-IN')}</TableCell>
                  <TableCell>{booking.total_amount ? fmt(Number(booking.total_amount)) : 'TBD'}</TableCell>
                  <TableCell>
                    <Badge className={statusColors[booking.status || 'pending']}>
                      {booking.status || 'pending'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">{booking.payment_status || 'unpaid'}</Badge>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No bookings found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
