import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { CheckCircle2, Clock, XCircle, RefreshCw, CreditCard, Receipt, ShieldAlert } from 'lucide-react';

interface Props {
  transaction: any | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  customerName?: string;
}

const fmt = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

export function TransactionDetailDrawer({ transaction, open, onOpenChange, customerName }: Props) {
  const t = transaction;
  const { userRole } = useAuth();
  const isAdmin = userRole === 'admin';

  const { data: webhooks } = useQuery({
    queryKey: ['webhooks-for-tx', t?.razorpay_payment_id, t?.razorpay_order_id],
    enabled: isAdmin && !!t && (!!t.razorpay_payment_id || !!t.razorpay_order_id),
    queryFn: async () => {
      const { data } = await supabase
        .from('webhook_events')
        .select('*')
        .or(
          [
            t.razorpay_payment_id ? `payment_id.eq.${t.razorpay_payment_id}` : null,
            t.razorpay_order_id ? `order_id.eq.${t.razorpay_order_id}` : null,
          ].filter(Boolean).join(',')
        )
        .order('created_at', { ascending: true });
      return data || [];
    },
  });

  const { data: booking } = useQuery({
    queryKey: ['booking-detail-tx', t?.booking_id],
    enabled: isAdmin && !!t?.booking_id,
    queryFn: async () => {
      const { data } = await supabase.from('bookings').select('*').eq('id', t.booking_id).maybeSingle();
      return data;
    },
  });

  if (!t) return null;

  if (!isAdmin) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-destructive" /> Access restricted
            </SheetTitle>
            <SheetDescription>Only administrators can view transaction details.</SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    );
  }

  const timeline: Array<{ label: string; date?: string; state: 'done' | 'pending' | 'failed'; icon: any }> = [
    { label: 'Booking Requested', date: booking?.created_at, state: 'done', icon: Clock },
    { label: 'Order Created (Razorpay)', date: t.created_at, state: t.razorpay_order_id ? 'done' : 'pending', icon: Receipt },
    {
      label: 'Payment Captured',
      date: t.status === 'completed' ? t.updated_at : undefined,
      state: t.status === 'completed' ? 'done' : t.status === 'failed' ? 'failed' : 'pending',
      icon: CreditCard,
    },
    ...(t.is_refunded ? [{ label: 'Refunded', date: t.updated_at, state: 'done' as const, icon: RefreshCw }] : []),
  ];

  const stateIcon = (s: string) => s === 'done' ? CheckCircle2 : s === 'failed' ? XCircle : Clock;
  const stateColor = (s: string) => s === 'done' ? 'text-green-600' : s === 'failed' ? 'text-red-600' : 'text-muted-foreground';

  const lineItems = [
    { label: 'Gross Amount', value: t.amount },
    { label: 'Platform Fee', value: t.platform_fee },
    { label: 'GST', value: t.gst_fee },
    { label: 'Vendor Commission', value: t.vendor_commission },
    { label: 'Markup', value: t.markup_amount },
    { label: 'Cancellation Fee', value: t.cancellation_fee },
    { label: 'Late Penalty', value: t.late_penalty },
    { label: 'Net Vendor Amount', value: t.net_vendor_amount, highlight: 'text-blue-600' },
    { label: 'Admin Earnings', value: t.admin_earnings, highlight: 'text-green-600 font-semibold' },
    ...(t.is_refunded ? [{ label: 'Refund Amount', value: t.refund_amount, highlight: 'text-red-600' }] : []),
  ].filter(i => i.value !== null && i.value !== undefined);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-hidden flex flex-col p-0">
        <SheetHeader className="p-6 pb-3">
          <SheetTitle className="flex items-center gap-2">
            Transaction Details
            <Badge variant={t.status === 'completed' ? 'default' : t.status === 'refunded' ? 'destructive' : 'secondary'} className="capitalize">
              {t.status}
            </Badge>
          </SheetTitle>
          <SheetDescription className="font-mono text-xs">{t.id}</SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1 px-6 pb-6">
          <div className="space-y-6">
            {/* Basic info */}
            <section className="grid grid-cols-2 gap-3 text-sm">
              <div><p className="text-muted-foreground text-xs">Customer</p><p>{customerName || '—'}</p></div>
              <div><p className="text-muted-foreground text-xs">Vendor</p><p>{(t.vendor as any)?.business_name || '—'}</p></div>
              <div><p className="text-muted-foreground text-xs">Booking ID</p><p className="font-mono text-xs break-all">{t.booking_id}</p></div>
              <div><p className="text-muted-foreground text-xs">Payment Type</p><p className="capitalize">{t.payment_type}</p></div>
              <div><p className="text-muted-foreground text-xs">Razorpay Order</p><p className="font-mono text-xs break-all">{t.razorpay_order_id || '—'}</p></div>
              <div><p className="text-muted-foreground text-xs">Razorpay Payment</p><p className="font-mono text-xs break-all">{t.razorpay_payment_id || '—'}</p></div>
              <div><p className="text-muted-foreground text-xs">Method</p><p className="capitalize">{t.payment_method || '—'}</p></div>
              <div><p className="text-muted-foreground text-xs">Created</p><p>{new Date(t.created_at).toLocaleString('en-IN')}</p></div>
            </section>

            <Separator />

            {/* Timeline */}
            <section>
              <h3 className="text-sm font-semibold mb-3">Payment Timeline</h3>
              <div className="space-y-3">
                {timeline.map((step, i) => {
                  const Icon = stateIcon(step.state);
                  return (
                    <div key={i} className="flex items-start gap-3">
                      <Icon className={`h-5 w-5 mt-0.5 ${stateColor(step.state)}`} />
                      <div className="flex-1">
                        <p className="text-sm font-medium">{step.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {step.date ? new Date(step.date).toLocaleString('en-IN') : 'Pending'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <Separator />

            {/* Line items */}
            <section>
              <h3 className="text-sm font-semibold mb-3">Line Items</h3>
              <div className="space-y-1.5 text-sm">
                {lineItems.map(li => (
                  <div key={li.label} className="flex justify-between">
                    <span className="text-muted-foreground">{li.label}</span>
                    <span className={(li as any).highlight || ''}>{fmt(Number(li.value))}</span>
                  </div>
                ))}
              </div>
            </section>

            <Separator />

            {/* Webhook events */}
            <section>
              <h3 className="text-sm font-semibold mb-3">Webhook Events ({webhooks?.length || 0})</h3>
              {webhooks && webhooks.length > 0 ? (
                <div className="space-y-2">
                  {webhooks.map((w: any) => (
                    <details key={w.id} className="rounded border border-border p-2 bg-muted/30">
                      <summary className="cursor-pointer text-xs flex items-center justify-between gap-2">
                        <span className="font-medium">{w.event_type}</span>
                        <Badge variant="outline" className="text-[10px]">{w.status}</Badge>
                        <span className="text-muted-foreground">{new Date(w.created_at).toLocaleString('en-IN')}</span>
                      </summary>
                      <pre className="mt-2 text-[10px] overflow-x-auto whitespace-pre-wrap break-all max-h-64">
                        {JSON.stringify(w.payload, null, 2)}
                      </pre>
                    </details>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No webhook events recorded for this transaction.</p>
              )}
            </section>

            {/* Raw payload */}
            <Separator />
            <section>
              <h3 className="text-sm font-semibold mb-3">Raw Transaction</h3>
              <pre className="text-[10px] bg-muted/30 border border-border rounded p-3 overflow-x-auto whitespace-pre-wrap break-all max-h-72">
                {JSON.stringify(t, null, 2)}
              </pre>
            </section>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
