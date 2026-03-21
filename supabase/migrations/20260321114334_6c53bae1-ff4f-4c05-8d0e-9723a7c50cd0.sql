
-- Payment transactions table
CREATE TABLE public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE NOT NULL,
  customer_id UUID NOT NULL,
  vendor_id UUID NOT NULL,
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  razorpay_signature TEXT,
  payment_method TEXT NOT NULL DEFAULT 'razorpay',
  amount NUMERIC NOT NULL DEFAULT 0,
  platform_fee NUMERIC NOT NULL DEFAULT 0,
  gst_fee NUMERIC NOT NULL DEFAULT 0,
  vendor_commission NUMERIC NOT NULL DEFAULT 0,
  markup_amount NUMERIC NOT NULL DEFAULT 0,
  cancellation_fee NUMERIC NOT NULL DEFAULT 0,
  late_penalty NUMERIC NOT NULL DEFAULT 0,
  net_vendor_amount NUMERIC NOT NULL DEFAULT 0,
  admin_earnings NUMERIC NOT NULL DEFAULT 0,
  payment_type TEXT NOT NULL DEFAULT 'advance',
  status TEXT NOT NULL DEFAULT 'pending',
  is_refunded BOOLEAN DEFAULT false,
  refund_amount NUMERIC DEFAULT 0,
  refund_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Vendor wallet table
CREATE TABLE public.vendor_wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID REFERENCES public.vendors(id) ON DELETE CASCADE NOT NULL UNIQUE,
  balance NUMERIC NOT NULL DEFAULT 0,
  total_earned NUMERIC NOT NULL DEFAULT 0,
  total_withdrawn NUMERIC NOT NULL DEFAULT 0,
  held_amount NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Wallet transactions
CREATE TABLE public.wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID REFERENCES public.vendors(id) ON DELETE CASCADE NOT NULL,
  booking_id UUID REFERENCES public.bookings(id),
  type TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Vendor bank details
CREATE TABLE public.vendor_bank_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID REFERENCES public.vendors(id) ON DELETE CASCADE NOT NULL UNIQUE,
  account_holder_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  ifsc_code TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  upi_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Payout requests
CREATE TABLE public.payout_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID REFERENCES public.vendors(id) ON DELETE CASCADE NOT NULL,
  amount NUMERIC NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  admin_notes TEXT,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Platform settings for fees
CREATE TABLE public.platform_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  value TEXT NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Insert default platform fee settings
INSERT INTO public.platform_settings (key, value, description) VALUES
  ('platform_fee_percent', '4', 'Platform fee charged to customers (%)'),
  ('gst_percent', '4', 'GST charged on services (%)'),
  ('vendor_commission_percent', '5', 'Commission deducted from vendor per booking (%)'),
  ('markup_percent', '5', 'Markup on vendor actual price (%)'),
  ('cancellation_fee_percent', '2', 'Cancellation fee charged to customer (%)'),
  ('late_payment_penalty_percent', '10', 'Late payment penalty (%)'),
  ('min_advance_percent', '50', 'Minimum advance payment required (%)'),
  ('ad_promotion_fee', '999', 'Vendor ad/promotion fee (INR)');

-- RLS policies
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_bank_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payout_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- Platform settings: viewable by all, manageable by admin
CREATE POLICY "Platform settings viewable by all" ON public.platform_settings FOR SELECT TO public USING (true);
CREATE POLICY "Admins can manage platform settings" ON public.platform_settings FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'));

-- Payment transactions
CREATE POLICY "Customers can view own payments" ON public.payment_transactions FOR SELECT TO authenticated USING (auth.uid() = customer_id);
CREATE POLICY "Vendors can view their payments" ON public.payment_transactions FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM vendors WHERE vendors.id = payment_transactions.vendor_id AND vendors.user_id = auth.uid()));
CREATE POLICY "Admins can manage all payments" ON public.payment_transactions FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'));
CREATE POLICY "Customers can insert payments" ON public.payment_transactions FOR INSERT TO authenticated WITH CHECK (auth.uid() = customer_id);

-- Vendor wallets
CREATE POLICY "Vendors can view own wallet" ON public.vendor_wallets FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM vendors WHERE vendors.id = vendor_wallets.vendor_id AND vendors.user_id = auth.uid()));
CREATE POLICY "Admins can manage wallets" ON public.vendor_wallets FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'));

-- Wallet transactions
CREATE POLICY "Vendors can view own transactions" ON public.wallet_transactions FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM vendors WHERE vendors.id = wallet_transactions.vendor_id AND vendors.user_id = auth.uid()));
CREATE POLICY "Admins can manage wallet transactions" ON public.wallet_transactions FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'));

-- Vendor bank details
CREATE POLICY "Vendors can manage own bank details" ON public.vendor_bank_details FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM vendors WHERE vendors.id = vendor_bank_details.vendor_id AND vendors.user_id = auth.uid()));
CREATE POLICY "Admins can view bank details" ON public.vendor_bank_details FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'));

-- Payout requests
CREATE POLICY "Vendors can manage own payouts" ON public.payout_requests FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM vendors WHERE vendors.id = payout_requests.vendor_id AND vendors.user_id = auth.uid()));
CREATE POLICY "Admins can manage all payouts" ON public.payout_requests FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'));
