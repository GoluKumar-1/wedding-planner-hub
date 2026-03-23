import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Landmark, Save, Loader2, ShieldCheck } from 'lucide-react';

export function CustomerBankDetails() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    account_holder_name: '',
    account_number: '',
    ifsc_code: '',
    bank_name: '',
    upi_id: '',
  });

  const { data: bankDetails, isLoading } = useQuery({
    queryKey: ['customer-bank-details', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('customer_bank_details')
        .select('*')
        .eq('user_id', user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  useEffect(() => {
    if (bankDetails) {
      setFormData({
        account_holder_name: bankDetails.account_holder_name || '',
        account_number: bankDetails.account_number || '',
        ifsc_code: bankDetails.ifsc_code || '',
        bank_name: bankDetails.bank_name || '',
        upi_id: bankDetails.upi_id || '',
      });
    }
  }, [bankDetails]);

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (bankDetails) {
        const { error } = await supabase
          .from('customer_bank_details')
          .update({ ...data, updated_at: new Date().toISOString() })
          .eq('user_id', user!.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('customer_bank_details')
          .insert({ ...data, user_id: user!.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-bank-details'] });
      toast({ title: 'Bank Details Saved', description: 'Your refund account details have been saved.' });
    },
    onError: () => {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to save bank details.' });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.account_holder_name || !formData.account_number || !formData.ifsc_code || !formData.bank_name) {
      toast({ variant: 'destructive', title: 'Missing Fields', description: 'Please fill all required fields.' });
      return;
    }
    saveMutation.mutate(formData);
  };

  if (isLoading) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Landmark className="h-5 w-5 text-primary" />
          Refund Account Details
        </CardTitle>
        <CardDescription>
          Add your bank details for refund processing in case of booking cancellations
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="account_holder_name">Account Holder Name *</Label>
              <Input
                id="account_holder_name"
                value={formData.account_holder_name}
                onChange={(e) => setFormData({ ...formData, account_holder_name: e.target.value })}
                placeholder="Enter account holder name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank_name">Bank Name *</Label>
              <Input
                id="bank_name"
                value={formData.bank_name}
                onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                placeholder="e.g. State Bank of India"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="account_number">Account Number *</Label>
              <Input
                id="account_number"
                value={formData.account_number}
                onChange={(e) => setFormData({ ...formData, account_number: e.target.value })}
                placeholder="Enter account number"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ifsc_code">IFSC Code *</Label>
              <Input
                id="ifsc_code"
                value={formData.ifsc_code}
                onChange={(e) => setFormData({ ...formData, ifsc_code: e.target.value.toUpperCase() })}
                placeholder="e.g. SBIN0001234"
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="upi_id">UPI ID (Optional)</Label>
              <Input
                id="upi_id"
                value={formData.upi_id}
                onChange={(e) => setFormData({ ...formData, upi_id: e.target.value })}
                placeholder="e.g. yourname@upi"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted rounded-lg p-3">
            <ShieldCheck className="h-4 w-4 flex-shrink-0" />
            <span>Your bank details are securely stored and only used for processing refunds.</span>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              {bankDetails ? 'Update Details' : 'Save Details'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
