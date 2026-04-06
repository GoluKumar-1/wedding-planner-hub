import { useState } from 'react';
import { Ticket, Check, X, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface CouponInputProps {
  orderAmount: number;
  userId: string;
  onApply: (discount: number, couponId: string, code: string) => void;
  onRemove: () => void;
  appliedCode?: string;
  appliedDiscount?: number;
}

export function CouponInput({ orderAmount, userId, onApply, onRemove, appliedCode, appliedDiscount }: CouponInputProps) {
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const { toast } = useToast();

  const handleApply = async () => {
    if (!code.trim()) return;
    setChecking(true);

    try {
      const { data: coupon, error } = await supabase
        .from('coupon_codes')
        .select('*')
        .eq('code', code.toUpperCase().trim())
        .eq('is_active', true)
        .maybeSingle();

      if (error || !coupon) {
        toast({ variant: 'destructive', title: 'Invalid Coupon', description: 'This coupon code is invalid or expired.' });
        setChecking(false);
        return;
      }

      // Check expiry
      if (coupon.valid_until && new Date(coupon.valid_until) < new Date()) {
        toast({ variant: 'destructive', title: 'Expired', description: 'This coupon has expired.' });
        setChecking(false);
        return;
      }

      // Check usage limit
      if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) {
        toast({ variant: 'destructive', title: 'Limit Reached', description: 'This coupon has been fully used.' });
        setChecking(false);
        return;
      }

      // Check min order
      if (coupon.min_order_amount && orderAmount < coupon.min_order_amount) {
        toast({ variant: 'destructive', title: 'Min Order', description: `Minimum order of ₹${coupon.min_order_amount} required.` });
        setChecking(false);
        return;
      }

      // Check if user already used this
      const { data: existing } = await supabase
        .from('coupon_usage')
        .select('id')
        .eq('coupon_id', coupon.id)
        .eq('user_id', userId)
        .maybeSingle();

      if (existing) {
        toast({ variant: 'destructive', title: 'Already Used', description: 'You have already used this coupon.' });
        setChecking(false);
        return;
      }

      // Calculate discount
      let discount = coupon.discount_type === 'percentage'
        ? (orderAmount * coupon.discount_value) / 100
        : coupon.discount_value;

      if (coupon.max_discount_amount && discount > coupon.max_discount_amount) {
        discount = coupon.max_discount_amount;
      }

      onApply(discount, coupon.id, coupon.code);
      toast({ title: 'Coupon Applied!', description: `You saved ₹${Math.round(discount).toLocaleString()}` });
    } catch {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to validate coupon.' });
    }
    setChecking(false);
  };

  if (appliedCode) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-800 p-3">
        <div className="flex items-center gap-2">
          <Check className="h-4 w-4 text-green-600" />
          <span className="text-sm font-medium">
            <code className="font-mono">{appliedCode}</code> applied
          </span>
          <Badge variant="secondary" className="text-green-700">-₹{Math.round(appliedDiscount || 0).toLocaleString()}</Badge>
        </div>
        <Button size="sm" variant="ghost" onClick={onRemove}><X className="h-4 w-4" /></Button>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <Ticket className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Enter coupon code"
          className="pl-9 uppercase"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleApply()}
        />
      </div>
      <Button variant="outline" onClick={handleApply} disabled={checking || !code.trim()}>
        {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Apply'}
      </Button>
    </div>
  );
}
