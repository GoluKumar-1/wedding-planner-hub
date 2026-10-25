ALTER TABLE public.payout_requests ADD COLUMN IF NOT EXISTS razorpay_contact_id text;
ALTER TABLE public.payout_requests ADD COLUMN IF NOT EXISTS razorpay_fund_account_id text;
ALTER TABLE public.payout_requests ADD COLUMN IF NOT EXISTS razorpay_payout_id text;

COMMENT ON COLUMN public.payout_requests.razorpay_payout_id IS 'RazorpayX payout ID once the transfer is created';