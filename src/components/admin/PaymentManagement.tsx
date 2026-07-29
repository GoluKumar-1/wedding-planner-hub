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
    queryFn: async () => {
      const { data } = await supabase.from('payout_requests').select(`*, vendor:vendors(business_name)`).order('created_at', { ascending: false });
      return data || [];
    },
  });

  const { data: profiles } = useQuery({
    queryKey: ['admin-profiles-for-payments'],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('user_id, full_name');
      return data || [];
    },
  });

  const { data: settings } = useQuery({
    queryKey: ['platform-settings'],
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

  // Unique vendors for filter
  const vendorOptions = useMemo(() => {
    const map = new Map<string, string>();
    transactions?.forEach((t: any) => {
      const v = t.vendor;
      if (v?.id) map.set(v.id, v.business_name || 'Vendor');
    });
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [transactions]);

  // Filter + sort
  const filteredTransactions = useMemo(() => {
    let list = transactions || [];
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((t: any) =>
        t.booking_id?.toLowerCase().includes(q) ||
        t.razorpay_order_id?.toLowerCase().includes(q) ||
        t.razorpay_payment_id?.toLowerCase().includes(q) ||
        t.id?.toLowerCase().includes(q) ||
        getCustomerName(t.customer_id)?.toLowerCase().includes(q) ||
        (t.vendor as any)?.business_name?.toLowerCase().includes(q)
      );
    }
    if (statusFilter !== 'all') list = list.filter((t: any) => t.status === statusFilter);
    if (vendorFilter !== 'all') list = list.filter((t: any) => (t.vendor as any)?.id === vendorFilter);
    if (dateRange?.from) {
      const from = dateRange.from.getTime();
      const to = (dateRange.to || dateRange.from).getTime() + 24 * 60 * 60 * 1000 - 1;
      list = list.filter((t: any) => {
        const c = new Date(t.created_at).getTime();
        return c >= from && c <= to;
      });
    }
    const sorted = [...list].sort((a: any, b: any) => {
      const av = a[sortKey]; const bv = b[sortKey];
      if (av == null) return 1; if (bv == null) return -1;
      const cmp = typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv));
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return sorted;
  }, [transactions, search, statusFilter, vendorFilter, dateRange, sortKey, sortDir, profiles]);

  const toggleSort = (key: string) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  const totalRevenue = transactions?.reduce((s: number, t: any) => s + (t.admin_earnings || 0), 0) || 0;
  const totalCollected = transactions?.filter((t: any) => t.status === 'completed').reduce((s: number, t: any) => s + (t.amount || 0), 0) || 0;
  const pendingPayouts = payouts?.filter((p: any) => p.status === 'pending').reduce((s: number, p: any) => s + (p.amount || 0), 0) || 0;
  const totalRefunded = transactions?.filter((t: any) => t.is_refunded).reduce((s: number, t: any) => s + (t.refund_amount || 0), 0) || 0;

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

  const approvePayout = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes?: string }) => {
      await supabase.from('payout_requests').update({
        status, admin_notes: notes, processed_at: new Date().toISOString(),
      }).eq('id', id);
    },
    onSuccess: () => {
      toast({ title: 'Payout updated' });
      queryClient.invalidateQueries({ queryKey: ['admin-payouts'] });
    },
  });

  const fmt = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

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
              <CardDescription>{filteredTransactions.length} of {transactions?.length || 0} shown</CardDescription>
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
                      <TableCell>{(p.vendor as any)?.business_name}</TableCell>
                      <TableCell className="font-medium">{fmt(p.amount)}</TableCell>
                      <TableCell>
                        <Badge variant={p.status === 'completed' ? 'default' : p.status === 'rejected' ? 'destructive' : 'secondary'} className="capitalize">
                          {p.status}
                        </Badge>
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
