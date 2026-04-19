-- Create saved_comparisons table for users to persist named vendor shortlists
CREATE TABLE public.saved_comparisons (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  vendor_ids UUID[] NOT NULL DEFAULT '{}',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.saved_comparisons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own saved comparisons"
ON public.saved_comparisons FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own saved comparisons"
ON public.saved_comparisons FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own saved comparisons"
ON public.saved_comparisons FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own saved comparisons"
ON public.saved_comparisons FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage all saved comparisons"
ON public.saved_comparisons FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_saved_comparisons_updated_at
BEFORE UPDATE ON public.saved_comparisons
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_saved_comparisons_user_id ON public.saved_comparisons(user_id);