import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import {
  Wallet, IndianRupee, ArrowUpRight, ArrowDownLeft, Clock, Building2, CreditCard, Send
} from 'lucide-react';

interface VendorWalletProps {
  vendorId: string;
}

export function VendorWallet({ vendorId }: VendorWalletProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [bankForm, setBankForm] = useState({
    account_holder_name: '', account_number: '', ifsc_code: '', bank_name: '', upi_id: '',
  });

  const { data: wallet, isLoading: walletLoading } = useQuery({
    queryKey: ['vendor-wallet', vendorId],
    queryFn: async () => {
      const { data } = await supabase.from('vendor_wallets').select('*').eq('vendor_id', vendorId).maybeSingle();
      return data;
    },
  });

  const { data: transactions } = useQuery({
    queryKey: ['wallet-transactions', vendorId],
    queryFn: async () => {
      const { data } = await supabase.from('wallet_transactions').select('*').eq('vendor_id', vendorId).order('created_at', { ascending: false });
      return data || [];
    },
  });

  const { data: bankDetails } = useQuery({
    queryKey: ['vendor-bank', vendorId],
    queryFn: async () => {
      const { data } = await supabase.from('vendor_bank_details').select('*').eq('vendor_id', vendorId).maybeSingle();
      return data;
    },
  });

  const { data: payouts } = useQuery({
    queryKey: ['vendor-payouts', vendorId],
    queryFn: async () => {
      const { data } = await supabase.from('payout_requests').select('*').eq('vendor_id', vendorId).order('created_at', { ascending: false });
      return data || [];
    },
  });

  // Live wallet / payout updates
  useEffect(() => {
    const ch = supabase
      .channel(`vendor-wallet-${vendorId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vendor_wallets', filter: `vendor_id=eq.${vendorId}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['vendor-wallet', vendorId] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payout_requests', filter: `vendor_id=eq.${vendorId}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['vendor-payouts', vendorId] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wallet_transactions', filter: `vendor_id=eq.${vendorId}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['wallet-transactions', vendorId] });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [vendorId, queryClient]);

  useEffect(() => {
    if (bankDetails) {
      setBankForm({
        account_holder_name: bankDetails.account_holder_name || '',
        account_number: bankDetails.account_number || '',
        ifsc_code: bankDetails.ifsc_code || '',
        bank_name: bankDetails.bank_name || '',
        upi_id: bankDetails.upi_id || '',
      });
    }
  }, [bankDetails]);

  const saveBankDetails = useMutation({
    mutationFn: async () => {
      if (bankDetails) {
        await supabase.from('vendor_bank_details').update(bankForm).eq('vendor_id', vendorId);
      } else {
        await supabase.from('vendor_bank_details').insert({ ...bankForm, vendor_id: vendorId });
      }
    },
    onSuccess: () => {
      toast({ title: 'Bank details saved!' });
      queryClient.invalidateQueries({ queryKey: ['vendor-bank'] });
    },
  });

  const requestWithdrawal = useMutation({
    mutationFn: async () => {
      const amount = parseFloat(withdrawAmount);
      if (!amount || amount <= 0) throw new Error('Enter a valid amount');
      if (amount > (wallet?.balance || 0)) throw new Error('Insufficient wallet balance');
      if (!bankDetails) throw new Error('Add bank details first');
      await supabase.from('payout_requests').insert({ vendor_id: vendorId, amount });
      // Deduct from balance
      await supabase.from('vendor_wallets').update({
        balance: (wallet?.balance || 0) - amount,
        total_withdrawn: (wallet?.total_withdrawn || 0) + amount,
      }).eq('vendor_id', vendorId);
      await supabase.from('wallet_transactions').insert({
        vendor_id: vendorId, type: 'withdrawal', amount: -amount, description: 'Withdrawal request',
      });
    },
    onSuccess: () => {
      toast({ title: 'Withdrawal requested!' });
      setWithdrawAmount('');
      queryClient.invalidateQueries({ queryKey: ['vendor-wallet'] });
      queryClient.invalidateQueries({ queryKey: ['wallet-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['vendor-payouts'] });
    },
    onError: (e: any) => toast({ variant: 'destructive', title: e.message }),
  });

  const fmt = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

  if (walletLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>;

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold flex items-center gap-2">
        <Wallet className="h-6 w-6 text-primary" /> My Wallet
      </h2>

      {/* Balance Cards */}
      <div className="grid sm:grid-cols-4 gap-4">
        {[
          { label: 'Available Balance', value: wallet?.balance || 0, icon: IndianRupee, color: 'text-green-600' },
          { label: 'Held Amount', value: wallet?.held_amount || 0, icon: Clock, color: 'text-amber-600' },
          { label: 'Total Earned', value: wallet?.total_earned || 0, icon: ArrowDownLeft, color: 'text-blue-600' },
          { label: 'Total Withdrawn', value: wallet?.total_withdrawn || 0, icon: ArrowUpRight, color: 'text-purple-600' },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="pt-4">
              <item.icon className={`h-5 w-5 ${item.color} mb-2`} />
              <p className="text-2xl font-bold">{fmt(item.value)}</p>
              <p className="text-xs text-muted-foreground">{item.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="transactions">
        <TabsList>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
          <TabsTrigger value="withdraw">Withdraw</TabsTrigger>
          <TabsTrigger value="bank">Bank Details</TabsTrigger>
          <TabsTrigger value="payouts">Payout History</TabsTrigger>
        </TabsList>

        <TabsContent value="transactions">
          <Card>
            <CardContent className="pt-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions?.map((t: any) => (
                    <TableRow key={t.id}>
                      <TableCell>{new Date(t.created_at).toLocaleDateString('en-IN')}</TableCell>
                      <TableCell>
                        <Badge variant={t.amount > 0 ? 'default' : 'destructive'} className="capitalize">
                          {t.type}
                        </Badge>
                      </TableCell>
                      <TableCell>{t.description}</TableCell>
                      <TableCell className={`text-right font-medium ${t.amount > 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {t.amount > 0 ? '+' : ''}{fmt(t.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {(!transactions || transactions.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No transactions yet</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="withdraw">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2"><Send className="h-5 w-5" /> Request Withdrawal</CardTitle>
              <CardDescription>Available balance: {fmt(wallet?.balance || 0)}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!bankDetails && (
                <p className="text-sm text-destructive">Please add your bank details first.</p>
              )}
              <div className="flex gap-3">
                <Input
                  type="number"
                  placeholder="Enter amount"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  max={wallet?.balance || 0}
                />
                <Button
                  onClick={() => requestWithdrawal.mutate()}
                  disabled={!bankDetails || requestWithdrawal.isPending}
                >
                  {requestWithdrawal.isPending ? 'Processing...' : 'Withdraw'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bank">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2"><Building2 className="h-5 w-5" /> Bank Account Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Account Holder Name</Label>
                  <Input value={bankForm.account_holder_name} onChange={e => setBankForm(f => ({ ...f, account_holder_name: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Account Number</Label>
                  <Input value={bankForm.account_number} onChange={e => setBankForm(f => ({ ...f, account_number: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>IFSC Code</Label>
                  <Input value={bankForm.ifsc_code} onChange={e => setBankForm(f => ({ ...f, ifsc_code: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Bank Name</Label>
                  <Input value={bankForm.bank_name} onChange={e => setBankForm(f => ({ ...f, bank_name: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>UPI ID (Optional)</Label>
                  <Input value={bankForm.upi_id} onChange={e => setBankForm(f => ({ ...f, upi_id: e.target.value }))} placeholder="yourname@upi" />
                </div>
              </div>
              <Button onClick={() => saveBankDetails.mutate()} disabled={saveBankDetails.isPending}>
                {saveBankDetails.isPending ? 'Saving...' : bankDetails ? 'Update Details' : 'Save Details'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payouts">
          <Card>
            <CardContent className="pt-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payouts?.map((p: any) => (
                    <TableRow key={p.id}>
                      <TableCell>{new Date(p.created_at).toLocaleDateString('en-IN')}</TableCell>
                      <TableCell className="font-medium">{fmt(p.amount)}</TableCell>
                      <TableCell>
                        <Badge variant={p.status === 'completed' ? 'default' : p.status === 'rejected' ? 'destructive' : 'secondary'} className="capitalize">
                          {p.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{p.admin_notes || '-'}</TableCell>
                    </TableRow>
                  ))}
                  {(!payouts || payouts.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No payout requests</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
