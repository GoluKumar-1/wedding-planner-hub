
CREATE TABLE public.customer_bank_details (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  account_holder_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  ifsc_code TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  upi_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.customer_bank_details ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX customer_bank_details_user_id_idx ON public.customer_bank_details(user_id);

CREATE POLICY "Users can manage own bank details" ON public.customer_bank_details FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view customer bank details" ON public.customer_bank_details FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
