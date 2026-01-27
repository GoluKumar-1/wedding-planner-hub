-- Fix function search path issue
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
    INSERT INTO public.profiles (user_id, full_name)
    VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name');
    
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'customer');
    
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_vendor_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.vendors
    SET 
        rating = (SELECT COALESCE(AVG(rating), 0) FROM public.reviews WHERE vendor_id = COALESCE(NEW.vendor_id, OLD.vendor_id)),
        review_count = (SELECT COUNT(*) FROM public.reviews WHERE vendor_id = COALESCE(NEW.vendor_id, OLD.vendor_id))
    WHERE id = COALESCE(NEW.vendor_id, OLD.vendor_id);
    
    RETURN COALESCE(NEW, OLD);
END;
$$;

-- Fix overly permissive contact inquiries INSERT policy
DROP POLICY IF EXISTS "Anyone can submit inquiries" ON public.contact_inquiries;

CREATE POLICY "Anyone can submit contact inquiries" ON public.contact_inquiries
    FOR INSERT WITH CHECK (
        name IS NOT NULL AND 
        email IS NOT NULL AND 
        message IS NOT NULL AND
        length(name) > 0 AND
        length(email) > 0 AND
        length(message) > 0
    );