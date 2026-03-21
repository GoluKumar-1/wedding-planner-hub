import { useState, useEffect } from 'react';
import { format, isSameDay } from 'date-fns';
import { Calendar as CalendarIcon, Users, MapPin, FileText, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { PaymentStep } from './PaymentStep';

interface Package {
  id: string;
  name: string;
  description: string | null;
  price: number;
  features: string[];
  is_popular: boolean;
}

interface BookingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vendorId: string;
  vendorName: string;
  packages: Package[];
  minPrice: number | null;
}

export function BookingDialog({
  open,
  onOpenChange,
  vendorId,
  vendorName,
  packages,
  minPrice,
}: BookingDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const [step, setStep] = useState<'details' | 'payment'>('details');
  const [bookingId, setBookingId] = useState<string>('');
  const [date, setDate] = useState<Date>();
  const [selectedPackage, setSelectedPackage] = useState<string>('');
  const [guestCount, setGuestCount] = useState('');
  const [eventType, setEventType] = useState('');
  const [venueAddress, setVenueAddress] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [blockedDates, setBlockedDates] = useState<Date[]>([]);

  const selectedPkg = packages.find(p => p.id === selectedPackage);
  const totalAmount = selectedPkg?.price || minPrice || 0;

  useEffect(() => {
    if (open) fetchBlockedDates();
  }, [open, vendorId]);

  const fetchBlockedDates = async () => {
    const { data } = await supabase
      .from('vendor_availability')
      .select('date')
      .eq('vendor_id', vendorId)
      .eq('is_available', false);
    if (data) setBlockedDates(data.map(d => new Date(d.date)));
  };

  const isDateBlocked = (dateToCheck: Date) =>
    blockedDates.some(blocked => isSameDay(blocked, dateToCheck));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!user) {
      toast({ title: 'Please sign in to make a booking' });
      navigate('/auth');
      return;
    }

    if (!date) {
      toast({ variant: 'destructive', title: 'Please select an event date' });
      return;
    }

    setIsSubmitting(true);
    const newBookingId = crypto.randomUUID();

    const { error } = await supabase.from('bookings').insert({
      id: newBookingId,
      customer_id: user.id,
      vendor_id: vendorId,
      package_id: selectedPackage || null,
      event_date: format(date, 'yyyy-MM-dd'),
      event_type: eventType || null,
      guest_count: guestCount ? parseInt(guestCount) : null,
      venue_address: venueAddress || null,
      special_requests: specialRequests || null,
      total_amount: totalAmount,
      status: 'pending',
      payment_status: 'unpaid',
    });

    setIsSubmitting(false);

    if (error) {
      toast({ variant: 'destructive', title: 'Booking failed', description: error.message });
      return;
    }

    setBookingId(newBookingId);
    setStep('payment');
  };

  const resetForm = () => {
    setStep('details');
    setBookingId('');
    setDate(undefined);
    setSelectedPackage('');
    setGuestCount('');
    setEventType('');
    setVenueAddress('');
    setSpecialRequests('');
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      if (!isOpen) resetForm();
      onOpenChange(isOpen);
    }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{step === 'payment' ? 'Complete Payment' : `Book ${vendorName}`}</DialogTitle>
          <DialogDescription>
            {step === 'payment'
              ? 'Choose your payment option and complete the booking.'
              : 'Fill in the details below to send a booking request.'}
          </DialogDescription>
        </DialogHeader>

        {step === 'payment' && bookingId ? (
          <PaymentStep
            bookingId={bookingId}
            serviceAmount={totalAmount}
            customerId={user!.id}
            vendorId={vendorId}
            vendorName={vendorName}
            onSuccess={() => {
              onOpenChange(false);
              resetForm();
              navigate('/dashboard');
            }}
            onCancel={() => setStep('details')}
          />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6 mt-4">
            {/* Date Selection */}
            <div className="space-y-2">
              <Label>Event Date *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'w-full justify-start text-left font-normal',
                      !date && 'text-muted-foreground'
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {date ? format(date, 'PPP') : 'Pick a date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={setDate}
                    disabled={(d) => d < new Date() || isDateBlocked(d)}
                    modifiers={{ blocked: blockedDates }}
                    modifiersClassNames={{ blocked: 'line-through text-muted-foreground opacity-50' }}
                    initialFocus
                    className="p-3 pointer-events-auto"
                  />
                  {blockedDates.length > 0 && (
                    <div className="px-4 pb-3 pt-0">
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />
                        Crossed dates are unavailable
                      </p>
                    </div>
                  )}
                </PopoverContent>
              </Popover>
            </div>

            {/* Package Selection */}
            {packages.length > 0 && (
              <div className="space-y-2">
                <Label>Select Package</Label>
                <RadioGroup value={selectedPackage} onValueChange={setSelectedPackage}>
                  {packages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className={cn(
                        'flex items-center space-x-3 rounded-lg border p-4 cursor-pointer transition-colors',
                        selectedPackage === pkg.id
                          ? 'border-primary bg-primary/5'
                          : 'hover:bg-muted'
                      )}
                      onClick={() => setSelectedPackage(pkg.id)}
                    >
                      <RadioGroupItem value={pkg.id} id={pkg.id} />
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <Label htmlFor={pkg.id} className="cursor-pointer font-medium">
                            {pkg.name}
                            {pkg.is_popular && (
                              <span className="ml-2 text-xs bg-accent text-accent-foreground px-2 py-0.5 rounded">
                                Popular
                              </span>
                            )}
                          </Label>
                          <span className="font-bold text-primary">
                            ₹{pkg.price.toLocaleString()}
                          </span>
                        </div>
                        {pkg.description && (
                          <p className="text-sm text-muted-foreground mt-1">{pkg.description}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </RadioGroup>
              </div>
            )}

            {/* Event Type */}
            <div className="space-y-2">
              <Label htmlFor="eventType">Event Type</Label>
              <Input id="eventType" placeholder="e.g., Wedding, Birthday" value={eventType} onChange={(e) => setEventType(e.target.value)} />
            </div>

            {/* Guest Count */}
            <div className="space-y-2">
              <Label htmlFor="guestCount"><Users className="inline h-4 w-4 mr-1" />Number of Guests</Label>
              <Input id="guestCount" type="number" min="1" placeholder="Enter guest count" value={guestCount} onChange={(e) => setGuestCount(e.target.value)} />
            </div>

            {/* Venue Address */}
            <div className="space-y-2">
              <Label htmlFor="venueAddress"><MapPin className="inline h-4 w-4 mr-1" />Venue Address</Label>
              <Textarea id="venueAddress" placeholder="Enter the event venue address" value={venueAddress} onChange={(e) => setVenueAddress(e.target.value)} rows={2} />
            </div>

            {/* Special Requests */}
            <div className="space-y-2">
              <Label htmlFor="specialRequests"><FileText className="inline h-4 w-4 mr-1" />Special Requests</Label>
              <Textarea id="specialRequests" placeholder="Any special requirements..." value={specialRequests} onChange={(e) => setSpecialRequests(e.target.value)} rows={3} />
            </div>

            {/* Price Summary */}
            <div className="rounded-lg bg-secondary p-4">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Base Service Price</span>
                <span className="text-2xl font-bold text-primary">₹{totalAmount.toLocaleString()}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Platform fees & GST will be shown in the next step
              </p>
            </div>

            {/* Submit */}
            <div className="flex gap-3">
              <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" className="flex-1" disabled={isSubmitting}>
                {isSubmitting ? 'Creating...' : 'Proceed to Payment'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
