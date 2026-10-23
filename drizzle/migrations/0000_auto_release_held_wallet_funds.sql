CREATE OR REPLACE FUNCTION public.release_held_wallet_funds()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  b RECORD;
  v_held numeric;
  v_credited numeric;
  v_release numeric;
  v_released integer := 0;
BEGIN
  FOR b IN
    SELECT id, vendor_id
    FROM public.bookings
    WHERE status = 'confirmed'
      AND payment_status IN ('paid', 'partial')
      AND event_date < CURRENT_DATE
  LOOP
    SELECT COALESCE(SUM(net_vendor_amount), 0) INTO v_held
    FROM public.payment_transactions
    WHERE booking_id = b.id AND status = 'completed';

    SELECT COALESCE(SUM(amount), 0) INTO v_credited
    FROM public.wallet_transactions
    WHERE booking_id = b.id AND type = 'credit';

    v_release := v_held - v_credited;

    IF v_release > 0 THEN
      UPDATE public.vendor_wallets
      SET balance = balance + v_release,
          total_earned = total_earned + v_release,
          held_amount = GREATEST(0, held_amount - v_release),
          updated_at = now()
      WHERE vendor_id = b.vendor_id;

      IF NOT FOUND THEN
        INSERT INTO public.vendor_wallets (vendor_id, balance, total_earned)
        VALUES (b.vendor_id, v_release, v_release);
      END IF;

      INSERT INTO public.wallet_transactions (vendor_id, booking_id, type, amount, description, status)
      VALUES (b.vendor_id, b.id, 'credit', v_release,
              'Payment released after event completion', 'completed');
    END IF;

    UPDATE public.bookings SET status = 'completed', updated_at = now() WHERE id = b.id;
    v_released := v_released + 1;
  END LOOP;

  RETURN v_released;
END;
$$;

REVOKE ALL ON FUNCTION public.release_held_wallet_funds() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_held_wallet_funds() TO service_role;

SELECT cron.schedule('release-held-wallet-funds', '0 * * * *', $$SELECT public.release_held_wallet_funds();$$);