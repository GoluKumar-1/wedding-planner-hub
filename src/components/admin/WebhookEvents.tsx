import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { format } from 'date-fns';
import { CheckCircle2, XCircle, Clock, Copy, RefreshCw, Webhook } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface WebhookEvent {
  id: string;
  provider: string;
  event_id: string;
  event_type: string;
  status: string;
  error_message: string | null;
  booking_id: string | null;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  processed_at: string | null;
  created_at: string;
  payload: any;
}

export function WebhookEvents() {
  const { toast } = useToast();
  const [selected, setSelected] = useState<WebhookEvent | null>(null);
  const [reconciling, setReconciling] = useState(false);

  const { data: events, isLoading, refetch } = useQuery({
    queryKey: ['webhook-events'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('webhook_events')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data as WebhookEvent[];
    },
  });

  // Live updates
  useEffect(() => {
    const channel = supabase
      .channel('webhook-events-admin')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'webhook_events' }, () => refetch())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [refetch]);

  const runReconcile = async () => {
    setReconciling(true);
    try {
      const { data, error } = await supabase.functions.invoke('razorpay-payment', {
        body: { action: 'reconcile-stuck' },
      });
      if (error) throw error;
      toast({
        title: 'Reconciliation complete',
        description: `Scanned ${data?.scanned || 0} bookings, updated ${data?.updated || 0}.`,
      });
      refetch();
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Reconciliation failed', description: e.message });
    } finally {
      setReconciling(false);
    }
  };

  const copy = (v: string | null) => {
    if (!v) return;
    navigator.clipboard.writeText(v);
    toast({ title: 'Copied', description: v.slice(0, 40) });
  };

  const statusBadge = (s: string) => {
    const map: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: any }> = {
      processed: { variant: 'default', icon: CheckCircle2 },
      failed: { variant: 'destructive', icon: XCircle },
      received: { variant: 'secondary', icon: Clock },
    };
    const cfg = map[s] || map.received;
    const Icon = cfg.icon;
    return <Badge variant={cfg.variant} className="gap-1"><Icon className="h-3 w-3" />{s}</Badge>;
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><Webhook className="h-5 w-5" /> Razorpay Webhook Events</CardTitle>
            <CardDescription>
              Idempotency and reconciliation log. Duplicates are rejected by the unique event id — each row represents a real, processed event.
            </CardDescription>
          </div>
          <Button onClick={runReconcile} disabled={reconciling} variant="outline" className="gap-2">
            <RefreshCw className={`h-4 w-4 ${reconciling ? 'animate-spin' : ''}`} />
            {reconciling ? 'Reconciling…' : 'Run reconciliation now'}
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">{[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : !events || events.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No webhook events received yet. Configure the Razorpay webhook to
              <code className="mx-1 px-2 py-0.5 rounded bg-muted">/functions/v1/razorpay-webhook</code>
              to start seeing events here.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Received</TableHead>
                    <TableHead>Event</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Booking</TableHead>
                    <TableHead>Razorpay IDs</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.map(ev => (
                    <TableRow key={ev.id}>
                      <TableCell className="text-xs whitespace-nowrap">
                        {format(new Date(ev.created_at), 'dd MMM HH:mm:ss')}
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-xs">{ev.event_type}</span>
                      </TableCell>
                      <TableCell>{statusBadge(ev.status)}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {ev.booking_id ? ev.booking_id.slice(0, 8) : '—'}
                      </TableCell>
                      <TableCell className="text-xs space-y-1">
                        {ev.razorpay_order_id && (
                          <button onClick={() => copy(ev.razorpay_order_id)} className="flex items-center gap-1 hover:text-primary">
                            <Copy className="h-3 w-3" />{ev.razorpay_order_id.slice(0, 14)}
                          </button>
                        )}
                        {ev.razorpay_payment_id && (
                          <button onClick={() => copy(ev.razorpay_payment_id)} className="flex items-center gap-1 hover:text-primary">
                            <Copy className="h-3 w-3" />{ev.razorpay_payment_id.slice(0, 14)}
                          </button>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => setSelected(ev)}>View</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selected?.event_type}</DialogTitle>
            <DialogDescription>
              Event ID: <span className="font-mono">{selected?.event_id}</span>
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-muted-foreground">Status:</span> {statusBadge(selected.status)}</div>
                <div><span className="text-muted-foreground">Processed at:</span> {selected.processed_at ? format(new Date(selected.processed_at), 'dd MMM yyyy HH:mm:ss') : '—'}</div>
                <div><span className="text-muted-foreground">Booking:</span> <span className="font-mono">{selected.booking_id || '—'}</span></div>
                <div><span className="text-muted-foreground">Order:</span> <span className="font-mono">{selected.razorpay_order_id || '—'}</span></div>
                <div className="col-span-2"><span className="text-muted-foreground">Payment:</span> <span className="font-mono">{selected.razorpay_payment_id || '—'}</span></div>
              </div>
              {selected.error_message && (
                <div className="p-3 rounded bg-destructive/10 border border-destructive/30 text-destructive text-xs">
                  {selected.error_message}
                </div>
              )}
              <div>
                <div className="text-muted-foreground text-xs mb-1">Payload</div>
                <pre className="bg-muted p-3 rounded text-xs overflow-x-auto max-h-96">{JSON.stringify(selected.payload, null, 2)}</pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
