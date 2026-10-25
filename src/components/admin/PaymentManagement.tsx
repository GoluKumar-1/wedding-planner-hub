import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { ShieldAlert } from 'lucide-react';
import { IndianRupee, TrendingUp, AlertTriangle, CheckCircle, XCircle, RefreshCw, Search, ArrowUpDown, CalendarIcon, X } from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { TransactionDetailDrawer } from './TransactionDetailDrawer';
import { format } from 'date-fns';
import type { DateRange } from 'react-day-picker';

const PAGE_SIZE = 25;

export function PaymentManagement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { userRole, loading: authLoading } = useAuth();
  const isAdmin = userRole === 'admin';

  // Filters / sort / drawer state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [vendorFilter, setVendorFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const [sortKey, setSortKey] = useState<string>('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedTx, setSelectedTx] = useState<any | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [page, setPage] = useState(0);

  // Reset to first page whenever filters/sort change
  useEffect(() => { setPage(0); }, [search, statusFilter, vendorFilter, dateRange, sortKey, sortDir]);

  // Server-side paginated transactions
  const { data: txPage, isLoading, isFetching } = useQuery({
    queryKey: ['admin-payments', { search, statusFilter, vendorFilter, dateRange, sortKey, sortDir, page }],
    enabled: isAdmin,
    placeholderData: (prev) => prev,
    queryFn: async () => {
      let q = supabase
        .from('payment_transactions')
        .select(`*, vendor:vendors(id, business_name), booking:bookings(event_date, event_type)`, { count: 'exact' });

      const term = search.trim();
      if (term) {
        const esc = term.replace(/[%,()]/g, '');
        q = q.or(
          [
            `razorpay_order_id.ilike.%${esc}%`,
            `razorpay_payment_id.ilike.%${esc}%`,
            `payment_method.ilike.%${esc}%`,
          ].join(',')
        );
      }
      if (statusFilter !== 'all') q = q.eq('status', statusFilter);
      if (vendorFilter !== 'all') q = q.eq('vendor_id', vendorFilter);
      if (dateRange?.from) {
        q = q.gte('created_at', new Date(dateRange.from.setHours(0, 0, 0, 0)).toISOString());
        const to = new Date(dateRange.to || dateRange.from);
        to.setHours(23, 59, 59, 999);
        q = q.lte('created_at', to.toISOString());
      }

      const from = page * PAGE_SIZE;
      const { data, count } = await q
        .order(sortKey, { ascending: sortDir === 'asc' })
        .range(from, from + PAGE_SIZE - 1);

      return { rows: data || [], count: count || 0 };
    },
  });

  const transactions = txPage?.rows || [];
  const totalCount = txPage?.count || 0;
  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  // Lightweight aggregate query for summary cards (all rows, minimal columns)
  const { data: totals } = useQuery({
    queryKey: ['admin-payments-totals'],
    enabled: isAdmin,
    queryFn: async () => {
      const { data } = await supabase
        .from('payment_transactions')
        .select('amount, admin_earnings, status, is_refunded, refund_amount');
      return data || [];
    },
  });

  const { data: allVendors } = useQuery({
    queryKey: ['admin-vendor-options'],
    enabled: isAdmin,
    queryFn: async () => {
      const { data } = await supabase.from('vendors').select('id, business_name').order('business_name');
      return data || [];
    },
  });


  const { data: payouts } = useQuery({
    queryKey: ['admin-payouts'],
    enabled: isAdmin,
    queryFn: async () => {
      const { data } = await supabase.from('payout_requests').select(`*, vendor:vendors(business_name)`).order('created_at', { ascending: false });
      return data || [];
    },
  });

  const { data: profiles } = useQuery({
    queryKey: ['admin-profiles-for-payments'],
    enabled: isAdmin,
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('user_id, full_name');
      return data || [];
    },
  });

  const { data: settings } = useQuery({
    queryKey: ['platform-settings'],
    enabled: isAdmin,
    queryFn: async () => {
      const { data } = await supabase.from('platform_settings').select('*');
      return data || [];
    },
  });

  useEffect(() => {
    const ch = supabase
      .channel('admin-payments-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payment_transactions' }, () => {
        queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
        queryClient.invalidateQueries({ queryKey: ['admin-payments-totals'] });
        toast({ title: 'Payment updated', description: 'Transactions refreshed live.' });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payout_requests' }, (payload) => {
        queryClient.invalidateQueries({ queryKey: ['admin-payouts'] });
        if (payload.eventType === 'INSERT') {
          toast({ title: 'New payout request', description: 'A vendor requested a payout.' });
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [queryClient, toast]);

  const getCustomerName = (id: string) => profiles?.find((p: any) => p.user_id === id)?.full_name || 'Unknown';

  // Vendor filter options (all vendors, not just the current page)
  const vendorOptions = useMemo(
    () => (allVendors || []).map((v: any) => ({ id: v.id, name: v.business_name || 'Vendor' })),
    [allVendors]
  );

  // Rows are already filtered/sorted/paginated server-side
  const filteredTransactions = transactions;


  const toggleSort = (key: string) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  const totalRevenue = totals?.reduce((s: number, t: any) => s + (t.admin_earnings || 0), 0) || 0;
  const totalCollected = totals?.filter((t: any) => t.status === 'completed').reduce((s: number, t: any) => s + (t.amount || 0), 0) || 0;
  const pendingPayouts = payouts?.filter((p: any) => p.status === 'pending').reduce((s: number, p: any) => s + (p.amount || 0), 0) || 0;
  const totalRefunded = totals?.filter((t: any) => t.is_refunded).reduce((s: number, t: any) => s + (t.refund_amount || 0), 0) || 0;

  const processRefund = useMutation({
    mutationFn: async ({ bookingId, percent, reason }: { bookingId: string; percent: number; reason: string }) => {
      const { data, error } = await supabase.functions.invoke('razorpay-payment', {
        body: { action: 'process-refund', bookingId, refundPercent: percent, reason },
      });
      if (error || data?.error) throw new Error(data?.error || 'Refund failed');
    },
    onSuccess: () => {
      toast({ title: 'Refund processed' });
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
    },
  });

  const releasePayment = useMutation({
    mutationFn: async (bookingId: string) => {
      const { data, error } = await supabase.functions.invoke('razorpay-payment', {
        body: { action: 'release-payment', bookingId },
      });
      if (error || data?.error) throw new Error(data?.error || 'Release failed');
    },
    onSuccess: () => {
      toast({ title: 'Payment released to vendor' });
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
    },
  });

  // Vendor bank details so admin knows where to send approved payouts
  const { data: bankDetails } = useQuery({
    queryKey: ['admin-vendor-bank-details'],
    enabled: isAdmin,
    queryFn: async () => {
      const { data } = await supabase.from('vendor_bank_details').select('*');
      return data || [];
    },
  });
  const bankByVendor = new Map((bankDetails || []).map((b: any) => [b.vendor_id, b]));

  const approvePayout = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes?: string }) => {
      const { data, error } = await supabase.functions.invoke('process-payout', {
        body: {
          payoutId: id,
          action: status === 'completed' ? 'approve' : 'reject',
          notes,
        },
      });
      if (error || data?.error) throw new Error(data?.error || 'Payout update failed');
      return data;
    },
    onSuccess: (data, vars) => {
      toast({
        title: vars.status === 'completed' ? 'Payout sent to vendor bank' : 'Payout rejected',
        description: vars.status === 'completed'
          ? `Transfer initiated (Ref: ${data?.razorpayPayoutId || 'pending'})`
          : 'Amount returned to vendor wallet.',
      });
      queryClient.invalidateQueries({ queryKey: ['admin-payouts'] });
    },
    onError: (e: any) => toast({ variant: 'destructive', title: 'Payout update failed', description: e.message }),
  });

  const fmt = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

  // Role-based authorization: payments data + drawer are admin-only
  if (authLoading) return <div className="space-y-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>;
  if (!isAdmin) {
    return (
      <Card>
        <CardContent className="py-12 flex flex-col items-center text-center gap-2">
          <ShieldAlert className="h-8 w-8 text-destructive" />
          <p className="font-semibold">Access restricted</p>
          <p className="text-sm text-muted-foreground">Only administrators can view payment transactions and details.</p>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) return <div className="space-y-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>;

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Admin Earnings', value: totalRevenue, icon: TrendingUp, color: 'text-green-600' },
          { label: 'Total Collected', value: totalCollected, icon: IndianRupee, color: 'text-blue-600' },
          { label: 'Pending Payouts', value: pendingPayouts, icon: AlertTriangle, color: 'text-amber-600' },
          { label: 'Total Refunded', value: totalRefunded, icon: RefreshCw, color: 'text-red-600' },
        ].map(item => (
          <Card key={item.label}>
            <CardContent className="pt-4">
              <item.icon className={`h-5 w-5 ${item.color} mb-1`} />
              <p className="text-2xl font-bold">{fmt(item.value)}</p>
              <p className="text-xs text-muted-foreground">{item.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="transactions">
        <TabsList>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
          <TabsTrigger value="payouts">Payout Requests</TabsTrigger>
          <TabsTrigger value="settings">Fee Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="transactions">
          <Card>
            <CardHeader>
              <CardTitle>All Transactions</CardTitle>
              <CardDescription>
                {totalCount === 0 ? 'No transactions' : `Showing ${page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, totalCount)} of ${totalCount}`}
                {isFetching && ' · updating…'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Filters bar */}
              <div className="flex flex-wrap gap-2 items-center">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search booking / order / payment ID, customer, vendor..."
                    className="pl-8"
                  />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-[150px]"><SelectValue placeholder="Status" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="processing">Processing</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                    <SelectItem value="refunded">Refunded</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={vendorFilter} onValueChange={setVendorFilter}>
                  <SelectTrigger className="w-[180px]"><SelectValue placeholder="Vendor" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All vendors</SelectItem>
                    {vendorOptions.map(v => (
                      <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn('justify-start text-left font-normal', !dateRange && 'text-muted-foreground')}>
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {dateRange?.from ? (
                        dateRange.to
                          ? `${format(dateRange.from, 'dd MMM')} – ${format(dateRange.to, 'dd MMM yyyy')}`
                          : format(dateRange.from, 'dd MMM yyyy')
                      ) : 'Date range'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="range" selected={dateRange} onSelect={setDateRange} numberOfMonths={2} className={cn('p-3 pointer-events-auto')} />
                  </PopoverContent>
                </Popover>
                {(search || statusFilter !== 'all' || vendorFilter !== 'all' || dateRange) && (
                  <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setStatusFilter('all'); setVendorFilter('all'); setDateRange(undefined); }}>
                    <X className="h-4 w-4 mr-1" /> Clear
                  </Button>
                )}
              </div>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {[
                        { key: 'created_at', label: 'Date' },
                        { key: 'customer_id', label: 'Customer' },
                        { key: 'vendor_id', label: 'Vendor' },
                        { key: 'amount', label: 'Amount' },
                        { key: 'admin_earnings', label: 'Admin Earn' },
                        { key: 'payment_method', label: 'Method' },
                        { key: 'razorpay_order_id', label: 'Order ID' },
                        { key: 'razorpay_payment_id', label: 'Payment ID' },
                        { key: 'status', label: 'Status' },
                      ].map(col => (
                        <TableHead key={col.key}>
                          <button className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => toggleSort(col.key)}>
                            {col.label}
                            <ArrowUpDown className={`h-3 w-3 ${sortKey === col.key ? 'text-primary' : 'opacity-50'}`} />
                          </button>
                        </TableHead>
                      ))}
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTransactions.map((t: any) => (
                      <TableRow
                        key={t.id}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => { setSelectedTx(t); setDrawerOpen(true); }}
                      >
                        <TableCell>{new Date(t.created_at).toLocaleDateString('en-IN')}</TableCell>
                        <TableCell>{getCustomerName(t.customer_id)}</TableCell>
                        <TableCell>{(t.vendor as any)?.business_name || 'N/A'}</TableCell>
                        <TableCell className="font-medium">{fmt(t.amount)}</TableCell>
                        <TableCell className="text-green-600 font-medium">{fmt(t.admin_earnings)}</TableCell>
                        <TableCell><Badge variant="outline" className="capitalize">{t.payment_method || '-'}</Badge></TableCell>
                        <TableCell className="text-xs font-mono max-w-[140px] truncate">{t.razorpay_order_id || '-'}</TableCell>
                        <TableCell className="text-xs font-mono max-w-[140px] truncate">{t.razorpay_payment_id || '-'}</TableCell>
                        <TableCell>
                          <Badge variant={t.status === 'completed' ? 'default' : t.status === 'refunded' ? 'destructive' : 'secondary'} className="capitalize">
                            {t.status}
                          </Badge>
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <div className="flex gap-1">
                            {t.status === 'completed' && !t.is_refunded && (
                              <>
                                <Button size="sm" variant="outline" onClick={() => releasePayment.mutate(t.booking_id)}>
                                  <CheckCircle className="h-3 w-3 mr-1" />Release
                                </Button>
                                <Button size="sm" variant="destructive" onClick={() => processRefund.mutate({ bookingId: t.booking_id, percent: 100, reason: 'Admin refund' })}>
                                  <XCircle className="h-3 w-3 mr-1" />Refund
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredTransactions.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={10} className="text-center py-8 text-muted-foreground">No transactions match your filters</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Server-side pagination */}
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-muted-foreground">Page {page + 1} of {pageCount}</p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page === 0 || isFetching} onClick={() => setPage(p => Math.max(0, p - 1))}>Previous</Button>
                  <Button variant="outline" size="sm" disabled={page + 1 >= pageCount || isFetching} onClick={() => setPage(p => p + 1)}>Next</Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <TransactionDetailDrawer
            transaction={selectedTx}
            open={drawerOpen}
            onOpenChange={setDrawerOpen}
            customerName={selectedTx ? getCustomerName(selectedTx.customer_id) : undefined}
          />
        </TabsContent>

        <TabsContent value="payouts">
          <Card>
            <CardHeader>
              <CardTitle>Vendor Payout Requests</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payouts?.map((p: any) => (
                    <TableRow key={p.id}>
                      <TableCell>{new Date(p.created_at).toLocaleDateString('en-IN')}</TableCell>
                      <TableCell>
                        <div className="font-medium">{(p.vendor as any)?.business_name}</div>
                        {(() => {
                          const bank = bankByVendor.get(p.vendor_id) as any;
                          if (!bank) return <div className="text-xs text-destructive">No bank details on file</div>;
                          return (
                            <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
                              <div>{bank.account_holder_name} · {bank.bank_name}</div>
                              <div>A/C {bank.account_number} · IFSC {bank.ifsc_code}</div>
                              {bank.upi_id && <div>UPI: {bank.upi_id}</div>}
                            </div>
                          );
                        })()}
                      </TableCell>
                      <TableCell className="font-medium">{fmt(p.amount)}</TableCell>
                      <TableCell>
                        <Badge variant={p.status === 'completed' ? 'default' : p.status === 'rejected' ? 'destructive' : 'secondary'} className="capitalize">
                          {p.status}
                        </Badge>
                        {p.razorpay_payout_id && (
                          <div className="text-xs text-muted-foreground mt-1">Ref: {p.razorpay_payout_id}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        {p.status === 'pending' && (
                          <div className="flex gap-1">
                            <Button size="sm" onClick={() => approvePayout.mutate({ id: p.id, status: 'completed', notes: 'Processed' })}>
                              Approve
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => approvePayout.mutate({ id: p.id, status: 'rejected', notes: 'Rejected' })}>
                              Reject
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {(!payouts || payouts.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No payout requests</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <CardTitle>Platform Fee Configuration</CardTitle>
              <CardDescription>Manage all platform fees and charges</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid sm:grid-cols-2 gap-4">
                {settings?.map((s: any) => (
                  <div key={s.id} className="space-y-1">
                    <label className="text-sm font-medium">{s.description}</label>
                    <div className="flex gap-2">
                      <Input defaultValue={s.value} id={`setting-${s.key}`} />
                      <Button size="sm" onClick={async () => {
                        const val = (document.getElementById(`setting-${s.key}`) as HTMLInputElement).value;
                        await supabase.from('platform_settings').update({ value: val }).eq('key', s.key);
                        toast({ title: 'Setting updated' });
                        queryClient.invalidateQueries({ queryKey: ['platform-settings'] });
                      }}>Save</Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
