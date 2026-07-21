CREATE TABLE public.webhook_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  provider TEXT NOT NULL DEFAULT 'razorpay',
  event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'received',
  error_message TEXT,
  booking_id UUID,
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (provider, event_id)
);

GRANT ALL ON public.webhook_events TO service_role;

ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view webhook events"
  ON public.webhook_events FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_webhook_events_order ON public.webhook_events (razorpay_order_id);
CREATE INDEX idx_webhook_events_booking ON public.webhook_events (booking_id);
CREATE INDEX idx_webhook_events_status ON public.webhook_events (status);

CREATE TRIGGER update_webhook_events_updated_at
  BEFORE UPDATE ON public.webhook_events
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Ensure payment_transactions.razorpay_order_id lookups are fast for reconciliation
CREATE INDEX IF NOT EXISTS idx_payment_transactions_order
  ON public.payment_transactions (razorpay_order_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_payment
  ON public.payment_transactions (razorpay_payment_id);