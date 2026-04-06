import { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Ticket, Copy, Check } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription,
} from '@/components/ui/form';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

const couponSchema = z.object({
  code: z.string().min(3).max(20),
  description: z.string().optional(),
  discount_type: z.enum(['percentage', 'fixed']),
  discount_value: z.string().min(1),
  min_order_amount: z.string().optional(),
  max_discount_amount: z.string().optional(),
  usage_limit: z.string().optional(),
  is_active: z.boolean(),
  valid_until: z.string().optional(),
});

type CouponFormData = z.infer<typeof couponSchema>;

export function CouponManagement() {
  const [coupons, setCoupons] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const { toast } = useToast();

  const form = useForm<CouponFormData>({
    resolver: zodResolver(couponSchema),
    defaultValues: { code: '', description: '', discount_type: 'percentage', discount_value: '', min_order_amount: '', max_discount_amount: '', usage_limit: '', is_active: true, valid_until: '' },
  });

  useEffect(() => { fetchCoupons(); }, []);

  useEffect(() => {
    if (editing) {
      form.reset({
        code: editing.code,
        description: editing.description || '',
        discount_type: editing.discount_type,
        discount_value: String(editing.discount_value),
        min_order_amount: String(editing.min_order_amount || ''),
        max_discount_amount: editing.max_discount_amount ? String(editing.max_discount_amount) : '',
        usage_limit: editing.usage_limit ? String(editing.usage_limit) : '',
        is_active: editing.is_active,
        valid_until: editing.valid_until ? new Date(editing.valid_until).toISOString().slice(0, 16) : '',
      });
    } else {
      form.reset({ code: '', description: '', discount_type: 'percentage', discount_value: '', min_order_amount: '', max_discount_amount: '', usage_limit: '', is_active: true, valid_until: '' });
    }
  }, [editing]);

  const fetchCoupons = async () => {
    const { data } = await supabase.from('coupon_codes').select('*').order('created_at', { ascending: false });
    setCoupons(data || []);
    setLoading(false);
  };

  const handleSubmit = async (data: CouponFormData) => {
    setSaving(true);
    const payload: any = {
      code: data.code.toUpperCase(),
      description: data.description || null,
      discount_type: data.discount_type,
      discount_value: parseFloat(data.discount_value),
      min_order_amount: data.min_order_amount ? parseFloat(data.min_order_amount) : 0,
      max_discount_amount: data.max_discount_amount ? parseFloat(data.max_discount_amount) : null,
      usage_limit: data.usage_limit ? parseInt(data.usage_limit) : null,
      is_active: data.is_active,
      valid_until: data.valid_until ? new Date(data.valid_until).toISOString() : null,
    };

    let error;
    if (editing) {
      ({ error } = await supabase.from('coupon_codes').update(payload).eq('id', editing.id));
    } else {
      ({ error } = await supabase.from('coupon_codes').insert(payload));
    }

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } else {
      toast({ title: editing ? 'Coupon Updated' : 'Coupon Created' });
      setDialogOpen(false);
      setEditing(null);
      fetchCoupons();
    }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    await supabase.from('coupon_codes').delete().eq('id', id);
    toast({ title: 'Coupon Deleted' });
    fetchCoupons();
  };

  const copyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2"><Ticket className="h-6 w-6 text-primary" />Coupon Management</h2>
          <p className="text-muted-foreground">Create and manage promotional coupon codes</p>
        </div>
        <Button onClick={() => { setEditing(null); setDialogOpen(true); }}><Plus className="h-4 w-4 mr-2" />Create Coupon</Button>
      </div>

      {/* Stats */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Card><CardContent className="pt-6"><p className="text-2xl font-bold">{coupons.length}</p><p className="text-sm text-muted-foreground">Total Coupons</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-2xl font-bold">{coupons.filter(c => c.is_active).length}</p><p className="text-sm text-muted-foreground">Active</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-2xl font-bold">{coupons.reduce((s, c) => s + c.used_count, 0)}</p><p className="text-sm text-muted-foreground">Total Uses</p></CardContent></Card>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Discount</TableHead>
                <TableHead>Usage</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {coupons.map(c => (
                <TableRow key={c.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <code className="font-mono font-bold">{c.code}</code>
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => copyCode(c.code, c.id)}>
                        {copiedId === c.id ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell>
                    {c.discount_type === 'percentage' ? `${c.discount_value}%` : `₹${c.discount_value}`}
                    {c.max_discount_amount && <span className="text-xs text-muted-foreground block">Max ₹{c.max_discount_amount}</span>}
                  </TableCell>
                  <TableCell>{c.used_count}{c.usage_limit ? `/${c.usage_limit}` : ''}</TableCell>
                  <TableCell><Badge variant={c.is_active ? 'default' : 'secondary'}>{c.is_active ? 'Active' : 'Inactive'}</Badge></TableCell>
                  <TableCell>{c.valid_until ? new Date(c.valid_until).toLocaleDateString() : 'No expiry'}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" onClick={() => { setEditing(c); setDialogOpen(true); }}><Edit className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" onClick={() => handleDelete(c.id)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {coupons.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No coupons yet</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Coupon' : 'Create Coupon'}</DialogTitle>
            <DialogDescription>Set up a promotional coupon code for customers</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField control={form.control} name="code" render={({ field }) => (
                <FormItem><FormLabel>Coupon Code</FormLabel><FormControl><Input placeholder="WEDDING20" className="uppercase" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem><FormLabel>Description</FormLabel><FormControl><Input placeholder="20% off on all bookings" {...field} /></FormControl></FormItem>
              )} />
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="discount_type" render={({ field }) => (
                  <FormItem><FormLabel>Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent><SelectItem value="percentage">Percentage (%)</SelectItem><SelectItem value="fixed">Fixed (₹)</SelectItem></SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="discount_value" render={({ field }) => (
                  <FormItem><FormLabel>Value</FormLabel><FormControl><Input type="number" placeholder="20" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="min_order_amount" render={({ field }) => (
                  <FormItem><FormLabel>Min Order (₹)</FormLabel><FormControl><Input type="number" placeholder="0" {...field} /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="max_discount_amount" render={({ field }) => (
                  <FormItem><FormLabel>Max Discount (₹)</FormLabel><FormControl><Input type="number" placeholder="5000" {...field} /></FormControl></FormItem>
                )} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="usage_limit" render={({ field }) => (
                  <FormItem><FormLabel>Usage Limit</FormLabel><FormControl><Input type="number" placeholder="Unlimited" {...field} /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="valid_until" render={({ field }) => (
                  <FormItem><FormLabel>Valid Until</FormLabel><FormControl><Input type="datetime-local" {...field} /></FormControl></FormItem>
                )} />
              </div>
              <FormField control={form.control} name="is_active" render={({ field }) => (
                <FormItem className="flex items-center gap-2"><FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl><FormLabel className="!mt-0">Active</FormLabel></FormItem>
              )} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={saving}>{saving ? 'Saving...' : editing ? 'Update' : 'Create'}</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
