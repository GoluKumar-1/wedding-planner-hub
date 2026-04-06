import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { CreditCard, Banknote, Loader2, Shield, Info } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { CouponInput } from './CouponInput';

interface PaymentStepProps {
  bookingId: string;
  serviceAmount: number;
  customerId: string;
  vendorId: string;
  vendorName: string;
  onSuccess: () => void;
  onCancel: () => void;
}

interface FeeBreakdown {
  serviceAmount: number;
  markupAmount: number;
  displayPrice: number;
  platformFee: number;
  gstFee: number;
  totalAmount: number;
  advanceAmount: number;
  minAdvancePercent: number;
  payNow: number;
  remainingAmount: number;
}

declare global {
  interface Window {
    Razorpay: any;
  }
}

export function PaymentStep({
  bookingId, serviceAmount, customerId, vendorId, vendorName, onSuccess, onCancel,
}: PaymentStepProps) {
  const { toast } = useToast();
  const [paymentType, setPaymentType] = useState<'advance' | 'full'>('advance');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [fees, setFees] = useState<FeeBreakdown | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponId, setCouponId] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState<string | null>(null);

  useEffect(() => {
    calculateFees();
  }, [paymentType]);

  useEffect(() => {
    // Load Razorpay script
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);
    return () => { document.body.removeChild(script); };
  }, []);

  const calculateFees = async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke('razorpay-payment', {
      body: { action: 'calculate-fees', serviceAmount, paymentType },
    });
    if (!error && data) setFees(data);
    setLoading(false);
  };

  const handlePayment = async () => {
    if (!fees) return;
    setProcessing(true);

    try {
      if (paymentMethod === 'cod') {
        // COD: just record the transaction
        const { error } = await supabase.functions.invoke('razorpay-payment', {
          body: {
            action: 'verify-payment',
            razorpayOrderId: `cod_${bookingId}`,
            razorpayPaymentId: `cod_${Date.now()}`,
            razorpaySignature: 'cod',
            bookingId, customerId, vendorId,
            totalServiceAmount: serviceAmount,
            paymentType, paymentMethod: 'cod',
          },
        });
        if (error) throw error;
        // COD notifications
        await supabase.from('notifications').insert([
          {
            user_id: customerId,
            title: 'Booking Confirmed (COD)',
            message: `Your booking with ${vendorName} is confirmed. Payment of ₹${serviceAmount.toLocaleString()} will be collected on the event day.`,
            type: 'payment',
            booking_id: bookingId,
          },
          {
            user_id: vendorId,
            title: 'New COD Booking!',
            message: `A customer has booked your service with Cash on Delivery. Payment will be collected on the event day.`,
            type: 'payment',
            booking_id: bookingId,
          },
        ]);
        // Record coupon usage
        if (couponId) {
          await supabase.from('coupon_usage').insert({
            coupon_id: couponId, user_id: customerId, booking_id: bookingId, discount_amount: couponDiscount,
          });
          await supabase.from('coupon_codes').update({ used_count: 0 }).eq('id', 'noop').then(() => {});
          // Increment used_count via direct update
          const { data: couponData } = await supabase.from('coupon_codes').select('used_count').eq('id', couponId).single();
          if (couponData) {
            await supabase.from('coupon_codes').update({ used_count: (couponData.used_count || 0) + 1 }).eq('id', couponId);
          }
        }
        toast({ title: 'Booking Confirmed!', description: 'Cash on delivery selected. Pay on the event day.' });
        onSuccess();
        return;
      }

      // Razorpay online payment
      const { data: order, error: orderError } = await supabase.functions.invoke('razorpay-payment', {
        body: { action: 'create-order', bookingId, amount: fees.payNow, customerId, vendorId, paymentType },
      });
      if (orderError || order?.error) throw new Error(order?.error || 'Failed to create order');

      const options = {
        key: order.keyId,
        amount: order.amount,
        currency: 'INR',
        name: 'Wedding Planner',
        description: `Booking with ${vendorName}`,
        order_id: order.orderId,
        handler: async (response: any) => {
          const { error } = await supabase.functions.invoke('razorpay-payment', {
            body: {
              action: 'verify-payment',
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              bookingId, customerId, vendorId,
              totalServiceAmount: serviceAmount,
              paymentType, paymentMethod: 'razorpay',
            },
          });
        if (error) {
            toast({ variant: 'destructive', title: 'Verification failed' });
            // Insert failure notification
            await supabase.from('notifications').insert({
              user_id: customerId,
              title: 'Payment Failed',
              message: `Your payment of ${fmt(fees.payNow)} for booking with ${vendorName} could not be verified. Please try again.`,
              type: 'payment',
              booking_id: bookingId,
            });
          } else {
            toast({ title: 'Payment Successful!', description: 'Your booking is confirmed.' });
            // Insert success notifications for customer and vendor
            await supabase.from('notifications').insert([
              {
                user_id: customerId,
                title: 'Payment Successful!',
                message: `Your payment of ${fmt(fees.payNow)} for booking with ${vendorName} was successful. Your booking is confirmed!`,
                type: 'payment',
                booking_id: bookingId,
              },
              {
                user_id: vendorId,
                title: 'Payment Received!',
                message: `A customer has completed payment of ${fmt(fees.payNow)} for a booking. The funds will be released after event completion.`,
                type: 'payment',
                booking_id: bookingId,
              },
            ]);
            // Record coupon usage for Razorpay payments
            if (couponId) {
              await supabase.from('coupon_usage').insert({
                coupon_id: couponId, user_id: customerId, booking_id: bookingId, discount_amount: couponDiscount,
              });
              const { data: cd } = await supabase.from('coupon_codes').select('used_count').eq('id', couponId).single();
              if (cd) await supabase.from('coupon_codes').update({ used_count: (cd.used_count || 0) + 1 }).eq('id', couponId);
            }
            onSuccess();
          }
        },
        prefill: {},
        theme: { color: '#7a1f3d' },
        modal: {
          ondismiss: () => setProcessing(false),
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err: any) {
        toast({ variant: 'destructive', title: 'Payment Error', description: err.message });
        // Insert failure notification
        await supabase.from('notifications').insert({
          user_id: customerId,
          title: 'Payment Failed',
          message: `Payment failed: ${err.message}. Please try again.`,
          type: 'payment',
          booking_id: bookingId,
        });
    } finally {
      setProcessing(false);
    }
  };

  const fmt = (n: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

  if (loading || !fees) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Payment Type */}
      <div className="space-y-3">
        <Label className="text-base font-semibold">Payment Option</Label>
        <RadioGroup value={paymentType} onValueChange={(v) => setPaymentType(v as any)}>
          <div className="grid grid-cols-2 gap-3">
            <Label
              htmlFor="advance"
              className={`flex flex-col items-center gap-2 rounded-lg border-2 p-4 cursor-pointer transition-colors ${
                paymentType === 'advance' ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted'
              }`}
            >
              <RadioGroupItem value="advance" id="advance" className="sr-only" />
              <span className="font-medium">Advance ({fees.minAdvancePercent}%)</span>
              <span className="text-2xl font-bold text-primary">{fmt(fees.advanceAmount)}</span>
              <span className="text-xs text-muted-foreground">Pay rest before event</span>
            </Label>
            <Label
              htmlFor="full"
              className={`flex flex-col items-center gap-2 rounded-lg border-2 p-4 cursor-pointer transition-colors ${
                paymentType === 'full' ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted'
              }`}
            >
              <RadioGroupItem value="full" id="full" className="sr-only" />
              <span className="font-medium">Full Payment</span>
              <span className="text-2xl font-bold text-primary">{fmt(fees.totalAmount)}</span>
              <span className="text-xs text-muted-foreground">Pay everything now</span>
            </Label>
          </div>
        </RadioGroup>
      </div>

      {/* Fee Breakdown */}
      <Card>
        <CardContent className="pt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span>Service Amount</span>
            <span>{fmt(fees.serviceAmount)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span className="flex items-center gap-1"><Info className="h-3 w-3" />Service Fee</span>
            <span>+{fmt(fees.markupAmount)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Platform Fee (4%)</span>
            <span>+{fmt(fees.platformFee)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>GST (4%)</span>
            <span>+{fmt(fees.gstFee)}</span>
          </div>
          {couponDiscount > 0 && (
            <div className="flex justify-between text-green-600 font-medium">
              <span>Coupon Discount</span>
              <span>-{fmt(couponDiscount)}</span>
            </div>
          )}
          <Separator />
          <div className="flex justify-between font-semibold">
            <span>Total</span>
            <span>{fmt(Math.max(0, fees.totalAmount - couponDiscount))}</span>
          </div>
          {paymentType === 'advance' && (
            <>
              <div className="flex justify-between text-primary font-bold">
                <span>Pay Now ({fees.minAdvancePercent}%)</span>
                <span>{fmt(Math.max(0, fees.payNow - couponDiscount))}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Remaining (due before event)</span>
                <span>{fmt(fees.remainingAmount)}</span>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Coupon Code */}
      <div className="space-y-2">
        <Label className="text-base font-semibold">Have a Promo Code?</Label>
        <CouponInput
          orderAmount={fees.totalAmount}
          userId={customerId}
          onApply={(discount, id, code) => {
            setCouponDiscount(discount);
            setCouponId(id);
            setCouponCode(code);
          }}
          onRemove={() => {
            setCouponDiscount(0);
            setCouponId(null);
            setCouponCode(null);
          }}
          appliedCode={couponCode || undefined}
          appliedDiscount={couponDiscount}
        />
      </div>

      {/* Payment Method */}
      <div className="space-y-3">
        <Label className="text-base font-semibold">Payment Method</Label>
        <RadioGroup value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as any)}>
          <div className="grid grid-cols-2 gap-3">
            <Label
              htmlFor="razorpay"
              className={`flex items-center gap-3 rounded-lg border-2 p-4 cursor-pointer transition-colors ${
                paymentMethod === 'razorpay' ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted'
              }`}
            >
              <RadioGroupItem value="razorpay" id="razorpay" className="sr-only" />
              <CreditCard className="h-5 w-5 text-primary" />
              <div>
                <span className="font-medium block">Online Payment</span>
                <span className="text-xs text-muted-foreground">UPI / Card / Netbanking</span>
              </div>
            </Label>
            <Label
              htmlFor="cod"
              className={`flex items-center gap-3 rounded-lg border-2 p-4 cursor-pointer transition-colors ${
                paymentMethod === 'cod' ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted'
              }`}
            >
              <RadioGroupItem value="cod" id="cod" className="sr-only" />
              <Banknote className="h-5 w-5 text-primary" />
              <div>
                <span className="font-medium block">Cash on Delivery</span>
                <span className="text-xs text-muted-foreground">Pay on event day</span>
              </div>
            </Label>
          </div>
        </RadioGroup>
      </div>

      {/* Security badge */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted rounded-lg p-3">
        <Shield className="h-4 w-4" />
        <span>Your payment is secured. Funds are held until event completion.</span>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <Button variant="outline" className="flex-1" onClick={onCancel}>Cancel</Button>
        <Button className="flex-1" onClick={handlePayment} disabled={processing}>
          {processing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
          {paymentMethod === 'cod' ? 'Confirm Booking (COD)' : `Pay ${fmt(fees.payNow)}`}
        </Button>
      </div>
    </div>
  );
}
