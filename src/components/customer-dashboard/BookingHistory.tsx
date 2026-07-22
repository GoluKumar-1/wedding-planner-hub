import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Calendar, MapPin, Users, Package, Clock, XCircle, Star, CreditCard } from 'lucide-react';
import { format } from 'date-fns';
import { ReviewForm } from '@/components/reviews/ReviewForm';
import { PaymentStep } from '@/components/booking/PaymentStep';
import { PaymentStatusTracker } from '@/components/booking/PaymentStatusTracker';

interface Booking {
  id: string;
  event_date: string;
  event_type: string | null;
  guest_count: number | null;
  venue_address: string | null;
  total_amount: number | null;
  status: string | null;
  payment_status: string | null;
  special_requests: string | null;
  created_at: string;
  vendor_id: string;
  vendor: {
    id: string;
    business_name: string;
    slug: string;
  } | null;
  package: {
    id: string;
    name: string;
    price: number;
  } | null;
  has_review?: boolean;
  last_payment_failed?: boolean;
}

interface ReviewTarget {
  bookingId: string;
  vendorId: string;
  vendorName: string;
}

export function BookingHistory() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [cancelBookingId, setCancelBookingId] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);
  const [paymentBooking, setPaymentBooking] = useState<Booking | null>(null);

  const { data: bookings, isLoading } = useQuery({
    queryKey: ['customer-bookings', user?.id],
    queryFn: async () => {
      const { data: bookingsData, error } = await supabase
        .from('bookings')
        .select(`
          *,
          vendor:vendors(id, business_name, slug),
          package:vendor_packages(id, name, price)
        `)
        .eq('customer_id', user?.id)
        .order('event_date', { ascending: false });

      if (error) throw error;

      const bookingIds = bookingsData.map((b) => b.id);
      const { data: reviewsData } = await supabase
        .from('reviews')
        .select('booking_id')
        .in('booking_id', bookingIds);

      const { data: txData } = await supabase
        .from('payment_transactions')
        .select('booking_id, status, created_at')
        .in('booking_id', bookingIds)
        .order('created_at', { ascending: false });

      const reviewedBookingIds = new Set(reviewsData?.map((r) => r.booking_id) || []);
      const latestTxByBooking = new Map<string, string>();
      (txData || []).forEach((t) => {
        if (!latestTxByBooking.has(t.booking_id)) latestTxByBooking.set(t.booking_id, t.status);
      });

      return bookingsData.map((booking) => ({
        ...booking,
        has_review: reviewedBookingIds.has(booking.id),
        last_payment_failed: latestTxByBooking.get(booking.id) === 'failed',
      })) as Booking[];
    },
    enabled: !!user?.id,
  });

  // Real-time: refresh booking cards the moment webhook reconciliation
  // updates the booking or a new payment_transaction row lands.
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`customer-bookings-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `customer_id=eq.${user.id}` },
        () => queryClient.invalidateQueries({ queryKey: ['customer-bookings', user.id] }),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'payment_transactions', filter: `customer_id=eq.${user.id}` },
        () => queryClient.invalidateQueries({ queryKey: ['customer-bookings', user.id] }),
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user?.id, queryClient]);

  const cancelMutation = useMutation({
    mutationFn: async (bookingId: string) => {
      const { error } = await supabase
        .from('bookings')
        .update({ status: 'cancelled' })
        .eq('id', bookingId)
        .eq('customer_id', user?.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-bookings'] });
      toast({ title: 'Booking Cancelled', description: 'Your booking has been cancelled successfully.' });
      setCancelBookingId(null);
    },
    onError: () => {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to cancel booking. Please try again.' });
    },
  });

  const getStatusBadge = (status: string | null) => {
    const statusConfig: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
      pending: { variant: 'secondary', label: 'Pending Confirmation' },
      confirmed: { variant: 'default', label: 'Confirmed - Pay Now' },
      completed: { variant: 'outline', label: 'Completed' },
      cancelled: { variant: 'destructive', label: 'Cancelled' },
    };
    const config = statusConfig[status || 'pending'] || statusConfig.pending;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const getPaymentBadge = (status: string | null) => {
    const statusConfig: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
      unpaid: { variant: 'secondary', label: 'Unpaid' },
      partial: { variant: 'outline', label: 'Partial' },
      paid: { variant: 'default', label: 'Paid' },
    };
    const config = statusConfig[status || 'unpaid'] || statusConfig.unpaid;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardHeader><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-32" /></CardHeader>
            <CardContent><Skeleton className="h-20 w-full" /></CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!bookings || bookings.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Calendar className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">No Bookings Yet</h3>
          <p className="text-muted-foreground text-center max-w-md">
            You haven't made any bookings yet. Browse our vendors to find the perfect service for your event.
          </p>
          <Button className="mt-4" asChild><a href="/vendors">Browse Vendors</a></Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Booking History</CardTitle>
          <CardDescription>View and manage all your bookings</CardDescription>
        </CardHeader>
      </Card>

      {bookings.map((booking) => (
        <Card key={booking.id} className="overflow-hidden">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="text-lg">
                  {booking.vendor?.business_name || 'Unknown Vendor'}
                </CardTitle>
                <CardDescription>
                  Booked on {format(new Date(booking.created_at), 'PPP')}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {getStatusBadge(booking.status)}
                {getPaymentBadge(booking.payment_status)}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <PaymentStatusTracker
              bookingStatus={booking.status}
              paymentStatus={booking.payment_status}
              lastPaymentFailed={booking.last_payment_failed}
              onRetry={() => setPaymentBooking(booking)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span>{format(new Date(booking.event_date), 'PPP')}</span>
              </div>
              {booking.event_type && (
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span>{booking.event_type}</span>
                </div>
              )}
              {booking.guest_count && (
                <div className="flex items-center gap-2 text-sm">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span>{booking.guest_count} guests</span>
                </div>
              )}
              {booking.package && (
                <div className="flex items-center gap-2 text-sm">
                  <Package className="h-4 w-4 text-muted-foreground" />
                  <span>{booking.package.name}</span>
                </div>
              )}
            </div>

            {booking.venue_address && (
              <div className="flex items-start gap-2 text-sm">
                <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                <span>{booking.venue_address}</span>
              </div>
            )}

            {booking.special_requests && (
              <div className="p-3 bg-muted rounded-md">
                <p className="text-sm text-muted-foreground">
                  <strong>Special Requests:</strong> {booking.special_requests}
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2 border-t">
              <div className="text-lg font-semibold">
                ₹{booking.total_amount?.toLocaleString() || booking.package?.price?.toLocaleString() || '0'}
              </div>
              <div className="flex flex-wrap gap-2">
                {booking.vendor?.slug && (
                  <Button variant="outline" size="sm" asChild>
                    <a href={`/vendor/${booking.vendor.slug}`}>View Vendor</a>
                  </Button>
                )}
                
                {/* Pay Now button - shows when vendor confirmed and payment is unpaid */}
                {booking.status === 'confirmed' && booking.payment_status === 'unpaid' && (
                  <Button
                    size="sm"
                    onClick={() => setPaymentBooking(booking)}
                  >
                    <CreditCard className="h-4 w-4 mr-1" />
                    Pay Now
                  </Button>
                )}

                {booking.status === 'completed' && booking.vendor && !booking.has_review && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setReviewTarget({
                      bookingId: booking.id,
                      vendorId: booking.vendor!.id,
                      vendorName: booking.vendor!.business_name,
                    })}
                  >
                    <Star className="h-4 w-4 mr-1" />
                    Leave Review
                  </Button>
                )}
                {booking.status === 'completed' && booking.has_review && (
                  <Badge variant="outline" className="text-green-600">
                    <Star className="h-3 w-3 mr-1 fill-current" />
                    Reviewed
                  </Badge>
                )}
                {booking.status === 'pending' && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setCancelBookingId(booking.id)}
                  >
                    <XCircle className="h-4 w-4 mr-1" />
                    Cancel
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}

      {/* Payment Dialog */}
      <Dialog open={!!paymentBooking} onOpenChange={() => setPaymentBooking(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Complete Payment</DialogTitle>
            <DialogDescription>
              Your booking with {paymentBooking?.vendor?.business_name} has been confirmed. Please complete the payment.
            </DialogDescription>
          </DialogHeader>
          {paymentBooking && user && (
            <PaymentStep
              bookingId={paymentBooking.id}
              serviceAmount={paymentBooking.total_amount || 0}
              customerId={user.id}
              vendorId={paymentBooking.vendor_id}
              vendorName={paymentBooking.vendor?.business_name || 'Vendor'}
              onSuccess={() => {
                setPaymentBooking(null);
                queryClient.invalidateQueries({ queryKey: ['customer-bookings'] });
                toast({ title: 'Payment Successful!', description: 'Your booking is confirmed and paid.' });
              }}
              onCancel={() => setPaymentBooking(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!cancelBookingId} onOpenChange={() => setCancelBookingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Booking?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel this booking? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Booking</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => cancelBookingId && cancelMutation.mutate(cancelBookingId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Cancel Booking
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {reviewTarget && (
        <ReviewForm
          isOpen={!!reviewTarget}
          onClose={() => setReviewTarget(null)}
          vendorId={reviewTarget.vendorId}
          vendorName={reviewTarget.vendorName}
          bookingId={reviewTarget.bookingId}
        />
      )}
    </div>
  );
}
