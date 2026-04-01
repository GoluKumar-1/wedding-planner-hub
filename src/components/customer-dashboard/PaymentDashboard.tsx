import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { IndianRupee, TrendingUp, Clock, CheckCircle, Wallet } from 'lucide-react';
import { format } from 'date-fns';

export function PaymentDashboard() {
  const { user } = useAuth();

  const { data: transactions, isLoading } = useQuery({
    queryKey: ['customer-payments', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payment_transactions')
        .select(`
          *,
          vendor:vendors(business_name),
          booking:bookings(event_date, event_type, total_amount, status)
        `)
        .eq('customer_id', user?.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  const { data: bookings } = useQuery({
    queryKey: ['customer-booking-payments', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('bookings')
        .select(`
          id, event_date, event_type, total_amount, status, payment_status,
          vendor:vendors(business_name)
        `)
        .eq('customer_id', user?.id)
        .in('status', ['confirmed', 'completed'])
        .order('event_date', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  const fmt = (n: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

  const totalPaid = transactions?.filter((t: any) => t.status === 'completed').reduce((s: number, t: any) => s + (t.amount || 0), 0) || 0;
  const totalBookingValue = bookings?.reduce((s: number, b: any) => s + (b.total_amount || 0), 0) || 0;
  const totalRemaining = totalBookingValue - totalPaid;

  if (isLoading) {
    return <div className="space-y-4">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>;
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-1">
              <Wallet className="h-5 w-5 text-primary" />
              <span className="text-sm text-muted-foreground">Total Booking Value</span>
            </div>
            <p className="text-2xl font-bold">{fmt(totalBookingValue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle className="h-5 w-5 text-green-600" />
              <span className="text-sm text-muted-foreground">Total Paid</span>
            </div>
            <p className="text-2xl font-bold text-green-600">{fmt(totalPaid)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-1">
              <Clock className="h-5 w-5 text-amber-600" />
              <span className="text-sm text-muted-foreground">Remaining</span>
            </div>
            <p className="text-2xl font-bold text-amber-600">{fmt(Math.max(0, totalRemaining))}</p>
          </CardContent>
        </Card>
      </div>

      {/* Per Booking Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Payment Breakdown by Booking</CardTitle>
          <CardDescription>Track payments for each of your bookings</CardDescription>
        </CardHeader>
        <CardContent>
          {bookings && bookings.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Event Date</TableHead>
                  <TableHead>Total Amount</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Remaining</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bookings.map((booking: any) => {
                  const paidForBooking = transactions
                    ?.filter((t: any) => t.booking_id === booking.id && t.status === 'completed')
                    .reduce((s: number, t: any) => s + (t.amount || 0), 0) || 0;
                  const remaining = (booking.total_amount || 0) - paidForBooking;

                  return (
                    <TableRow key={booking.id}>
                      <TableCell className="font-medium">
                        {(booking.vendor as any)?.business_name || 'N/A'}
                      </TableCell>
                      <TableCell>{format(new Date(booking.event_date), 'dd MMM yyyy')}</TableCell>
                      <TableCell>{fmt(booking.total_amount || 0)}</TableCell>
                      <TableCell className="text-green-600 font-medium">{fmt(paidForBooking)}</TableCell>
                      <TableCell className={remaining > 0 ? 'text-amber-600 font-medium' : 'text-green-600 font-medium'}>
                        {fmt(Math.max(0, remaining))}
                      </TableCell>
                      <TableCell>
                        <Badge variant={booking.payment_status === 'paid' ? 'default' : booking.payment_status === 'partial' ? 'outline' : 'secondary'} className="capitalize">
                          {booking.payment_status || 'unpaid'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <p className="text-center py-8 text-muted-foreground">No payment records yet.</p>
          )}
        </CardContent>
      </Card>

      {/* Transaction History */}
      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
          <CardDescription>All your payment transactions</CardDescription>
        </CardHeader>
        <CardContent>
          {transactions && transactions.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((t: any) => (
                  <TableRow key={t.id}>
                    <TableCell>{format(new Date(t.created_at), 'dd MMM yyyy')}</TableCell>
                    <TableCell>{(t.vendor as any)?.business_name || 'N/A'}</TableCell>
                    <TableCell className="font-medium">{fmt(t.amount)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">{t.payment_method}</Badge>
                    </TableCell>
                    <TableCell className="capitalize">{t.payment_type}</TableCell>
                    <TableCell>
                      <Badge variant={t.status === 'completed' ? 'default' : t.status === 'refunded' ? 'destructive' : 'secondary'} className="capitalize">
                        {t.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-center py-8 text-muted-foreground">No transactions yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
