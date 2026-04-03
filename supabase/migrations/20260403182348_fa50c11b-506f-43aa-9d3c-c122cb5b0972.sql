
-- Vendor subscriptions table
CREATE TABLE public.vendor_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
  plan text NOT NULL DEFAULT 'free',
  status text NOT NULL DEFAULT 'active',
  razorpay_payment_id text,
  razorpay_order_id text,
  amount numeric NOT NULL DEFAULT 0,
  started_at timestamp with time zone NOT NULL DEFAULT now(),
  expires_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(vendor_id)
);

ALTER TABLE public.vendor_subscriptions ENABLE ROW LEVEL SECURITY;

-- Vendors can view own subscription
CREATE POLICY "Vendors can view own subscription" ON public.vendor_subscriptions
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM vendors WHERE vendors.id = vendor_subscriptions.vendor_id AND vendors.user_id = auth.uid()));

-- Vendors can insert own subscription
CREATE POLICY "Vendors can insert own subscription" ON public.vendor_subscriptions
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM vendors WHERE vendors.id = vendor_subscriptions.vendor_id AND vendors.user_id = auth.uid()));

-- Vendors can update own subscription
CREATE POLICY "Vendors can update own subscription" ON public.vendor_subscriptions
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM vendors WHERE vendors.id = vendor_subscriptions.vendor_id AND vendors.user_id = auth.uid()));

-- Admins can manage all subscriptions
CREATE POLICY "Admins can manage all subscriptions" ON public.vendor_subscriptions
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Add trigger for updated_at
CREATE TRIGGER update_vendor_subscriptions_updated_at
  BEFORE UPDATE ON public.vendor_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
