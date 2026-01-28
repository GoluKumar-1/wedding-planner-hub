import { useState, useEffect } from 'react';
import { Calendar, Clock, MapPin, User, Phone, Mail, Check, X, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface BookingManagementProps {
  vendorId: string;
}

interface Booking {
  id: string;
  customer_id: string;
  event_date: string;
  event_type: string | null;
  guest_count: number | null;
  total_amount: number | null;
  status: string | null;
  payment_status: string | null;
  special_requests: string | null;
  venue_address: string | null;
  created_at: string;
  customer_profile?: {
    full_name: string | null;
    phone: string | null;
  } | null;
}

export function BookingManagement({ vendorId }: BookingManagementProps) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [actionType, setActionType] = useState<'confirm' | 'cancel' | null>(null);
  const [note, setNote] = useState('');
  const [processing, setProcessing] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchBookings();
  }, [vendorId]);

  const fetchBookings = async () => {
    try {
      // Fetch bookings first
      const { data: bookingsData, error } = await supabase
        .from('bookings')
        .select('*')
        .eq('vendor_id', vendorId)
        .order('event_date', { ascending: true });

      if (error) throw error;

      // Fetch customer profiles separately
      const customerIds = [...new Set((bookingsData || []).map(b => b.customer_id))];
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('user_id, full_name, phone')
        .in('user_id', customerIds);

      // Map profiles to bookings
      const profilesMap = new Map(profilesData?.map(p => [p.user_id, p]) || []);
      const data = (bookingsData || []).map(booking => ({
        ...booking,
        customer_profile: profilesMap.get(booking.customer_id) || null,
      }));

      setBookings(data);
    } catch (error) {
      console.error('Error fetching bookings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async () => {
    if (!selectedBooking || !actionType) return;

    setProcessing(true);
    try {
      const newStatus = actionType === 'confirm' ? 'confirmed' : 'cancelled';
      
      const { error } = await supabase
        .from('bookings')
        .update({ status: newStatus })
        .eq('id', selectedBooking.id);

      if (error) throw error;

      toast({
        title: `Booking ${actionType === 'confirm' ? 'Confirmed' : 'Cancelled'}`,
        description: `The booking has been ${newStatus}.`,
      });

      fetchBookings();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to update booking status.',
      });
    } finally {
      setProcessing(false);
      setSelectedBooking(null);
      setActionType(null);
      setNote('');
    }
  };

  const getStatusColor = (status: string | null) => {
    switch (status) {
      case 'confirmed':
        return 'bg-green-100 text-green-800';
      case 'pending':
        return 'bg-amber-100 text-amber-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      case 'completed':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const filterBookings = (status: string) => {
    if (status === 'all') return bookings;
    return bookings.filter((b) => b.status === status);
  };

  const BookingCard = ({ booking }: { booking: Booking }) => (
    <Card className="mb-4">
      <CardContent className="p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Badge className={getStatusColor(booking.status)}>
                {booking.status || 'pending'}
              </Badge>
              <Badge variant="outline">
                {booking.payment_status || 'unpaid'}
              </Badge>
            </div>

            <h3 className="font-semibold text-lg">
              {booking.event_type || 'Wedding Event'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                {new Date(booking.event_date).toLocaleDateString('en-IN', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </div>
              <div className="flex items-center gap-2">
                <User className="h-4 w-4" />
                {booking.customer_profile?.full_name || 'Customer'}
              </div>
              {booking.guest_count && (
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  {booking.guest_count} guests
                </div>
              )}
              {booking.venue_address && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  {booking.venue_address}
                </div>
              )}
            </div>

            {booking.special_requests && (
              <div className="bg-muted/50 rounded-lg p-3 text-sm">
                <p className="font-medium mb-1">Special Requests:</p>
                <p className="text-muted-foreground">{booking.special_requests}</p>
              </div>
            )}
          </div>

          <div className="flex flex-col items-end gap-3">
            <p className="text-2xl font-bold text-primary">
              ₹{(booking.total_amount || 0).toLocaleString()}
            </p>

            {booking.status === 'pending' && (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() => {
                    setSelectedBooking(booking);
                    setActionType('confirm');
                  }}
                >
                  <Check className="h-4 w-4 mr-1" />
                  Confirm
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedBooking(booking);
                    setActionType('cancel');
                  }}
                >
                  <X className="h-4 w-4 mr-1" />
                  Decline
                </Button>
              </div>
            )}

            <Button size="sm" variant="ghost">
              <MessageSquare className="h-4 w-4 mr-1" />
              Message Customer
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-6">
              <div className="h-32 bg-muted rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display font-bold">Booking Management</h2>
        <p className="text-muted-foreground">View and manage all your booking requests</p>
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">
            All ({bookings.length})
          </TabsTrigger>
          <TabsTrigger value="pending">
            Pending ({filterBookings('pending').length})
          </TabsTrigger>
          <TabsTrigger value="confirmed">
            Confirmed ({filterBookings('confirmed').length})
          </TabsTrigger>
          <TabsTrigger value="completed">
            Completed ({filterBookings('completed').length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-6">
          {bookings.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="font-semibold text-lg mb-2">No Bookings Yet</h3>
                <p className="text-muted-foreground">
                  When customers book your services, they'll appear here.
                </p>
              </CardContent>
            </Card>
          ) : (
            bookings.map((booking) => (
              <BookingCard key={booking.id} booking={booking} />
            ))
          )}
        </TabsContent>

        <TabsContent value="pending" className="mt-6">
          {filterBookings('pending').length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <p className="text-muted-foreground">No pending bookings</p>
              </CardContent>
            </Card>
          ) : (
            filterBookings('pending').map((booking) => (
              <BookingCard key={booking.id} booking={booking} />
            ))
          )}
        </TabsContent>

        <TabsContent value="confirmed" className="mt-6">
          {filterBookings('confirmed').length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <p className="text-muted-foreground">No confirmed bookings</p>
              </CardContent>
            </Card>
          ) : (
            filterBookings('confirmed').map((booking) => (
              <BookingCard key={booking.id} booking={booking} />
            ))
          )}
        </TabsContent>

        <TabsContent value="completed" className="mt-6">
          {filterBookings('completed').length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <p className="text-muted-foreground">No completed bookings</p>
              </CardContent>
            </Card>
          ) : (
            filterBookings('completed').map((booking) => (
              <BookingCard key={booking.id} booking={booking} />
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* Confirmation Dialog */}
      <Dialog open={!!selectedBooking} onOpenChange={() => setSelectedBooking(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionType === 'confirm' ? 'Confirm Booking' : 'Decline Booking'}
            </DialogTitle>
            <DialogDescription>
              {actionType === 'confirm'
                ? 'Are you sure you want to confirm this booking? The customer will be notified.'
                : 'Are you sure you want to decline this booking? This action cannot be undone.'}
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            <label className="text-sm font-medium">
              Add a note (optional)
            </label>
            <Textarea
              placeholder="Any message for the customer..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-2"
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedBooking(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleStatusUpdate}
              disabled={processing}
              variant={actionType === 'cancel' ? 'destructive' : 'default'}
            >
              {processing ? 'Processing...' : actionType === 'confirm' ? 'Confirm' : 'Decline'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
