
-- Coupon codes table
CREATE TABLE public.coupon_codes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  discount_type TEXT NOT NULL DEFAULT 'percentage' CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC NOT NULL DEFAULT 0,
  min_order_amount NUMERIC DEFAULT 0,
  max_discount_amount NUMERIC,
  usage_limit INTEGER,
  used_count INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  valid_from TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  valid_until TIMESTAMP WITH TIME ZONE,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Track which users used which coupons
CREATE TABLE public.coupon_usage (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  coupon_id UUID NOT NULL REFERENCES public.coupon_codes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  booking_id UUID REFERENCES public.bookings(id),
  discount_amount NUMERIC NOT NULL DEFAULT 0,
  used_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.coupon_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_usage ENABLE ROW LEVEL SECURITY;

-- Admins can manage coupons
CREATE POLICY "Admins can manage coupons" ON public.coupon_codes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Everyone can view active coupons
CREATE POLICY "Active coupons viewable by authenticated" ON public.coupon_codes FOR SELECT TO authenticated
  USING (is_active = true);

-- Admins can manage coupon usage
CREATE POLICY "Admins can manage coupon usage" ON public.coupon_usage FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Users can view own usage
CREATE POLICY "Users can view own coupon usage" ON public.coupon_usage FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Users can insert own usage
CREATE POLICY "Users can insert coupon usage" ON public.coupon_usage FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
