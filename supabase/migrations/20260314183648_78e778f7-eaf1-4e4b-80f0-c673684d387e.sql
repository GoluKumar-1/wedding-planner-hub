
-- Storage bucket for vendor gallery images
INSERT INTO storage.buckets (id, name, public) VALUES ('vendor-gallery', 'vendor-gallery', true);

-- Storage bucket for category images
INSERT INTO storage.buckets (id, name, public) VALUES ('category-images', 'category-images', true);

-- Storage bucket for hero slides
INSERT INTO storage.buckets (id, name, public) VALUES ('hero-slides', 'hero-slides', true);

-- Storage policies for vendor-gallery
CREATE POLICY "Anyone can view vendor gallery images" ON storage.objects FOR SELECT USING (bucket_id = 'vendor-gallery');
CREATE POLICY "Authenticated users can upload vendor gallery images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'vendor-gallery');
CREATE POLICY "Users can delete own vendor gallery images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'vendor-gallery' AND (auth.uid())::text = (storage.foldername(name))[1]);

-- Storage policies for category-images
CREATE POLICY "Anyone can view category images" ON storage.objects FOR SELECT USING (bucket_id = 'category-images');
CREATE POLICY "Admins can upload category images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'category-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete category images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'category-images' AND public.has_role(auth.uid(), 'admin'));

-- Storage policies for hero-slides
CREATE POLICY "Anyone can view hero slides" ON storage.objects FOR SELECT USING (bucket_id = 'hero-slides');
CREATE POLICY "Admins can upload hero slides" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'hero-slides' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete hero slides" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'hero-slides' AND public.has_role(auth.uid(), 'admin'));

-- Areas table for local areas within cities
CREATE TABLE public.areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id UUID NOT NULL REFERENCES public.cities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.areas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Areas viewable by everyone" ON public.areas FOR SELECT USING (true);
CREATE POLICY "Admins can manage areas" ON public.areas FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Hero slides table
CREATE TABLE public.hero_slides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  image_url TEXT NOT NULL,
  title TEXT,
  subtitle TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.hero_slides ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Hero slides viewable by everyone" ON public.hero_slides FOR SELECT USING (is_active = true);
CREATE POLICY "Admins can manage hero slides" ON public.hero_slides FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Add meal_preference to guests table
ALTER TABLE public.guests ADD COLUMN IF NOT EXISTS meal_preference TEXT DEFAULT 'no_preference';
