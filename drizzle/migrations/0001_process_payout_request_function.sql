CREATE OR REPLACE FUNCTION public.process_payout_request(p_payout_id uuid, p_status text, p_notes text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  p RECORD;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Only admins can process payout requests';
  END IF;
  IF p_status NOT IN ('completed', 'rejected') THEN
    RAISE EXCEPTION 'Invalid payout status';
  END IF;

  SELECT * INTO p FROM public.payout_requests WHERE id = p_payout_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payout request not found'; END IF;
  IF p.status <> 'pending' THEN RAISE EXCEPTION 'Payout request already processed'; END IF;

  UPDATE public.payout_requests
  SET status = p_status, admin_notes = p_notes, processed_at = now()
  WHERE id = p_payout_id;

  -- On rejection, return the amount to the vendor's available balance
  IF p_status = 'rejected' THEN
    UPDATE public.vendor_wallets
    SET balance = balance + p.amount,
        total_withdrawn = GREATEST(0, total_withdrawn - p.amount),
        updated_at = now()
    WHERE vendor_id = p.vendor_id;

    INSERT INTO public.wallet_transactions (vendor_id, type, amount, description, status)
    VALUES (p.vendor_id, 'refund', p.amount, 'Payout request rejected - amount returned to wallet', 'completed');
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.process_payout_request(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_payout_request(uuid, text, text) TO authenticated;