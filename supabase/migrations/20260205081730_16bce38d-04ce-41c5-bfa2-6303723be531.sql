-- Create team_members table for admin to manage "Our Team" section
CREATE TABLE public.team_members (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    position TEXT NOT NULL,
    photo_url TEXT,
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

-- Team members are viewable by everyone
CREATE POLICY "Team members viewable by everyone"
ON public.team_members
FOR SELECT
USING (is_active = true);

-- Only admins can manage team members
CREATE POLICY "Admins can manage team members"
ON public.team_members
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Add trigger for updated_at
CREATE TRIGGER update_team_members_updated_at
    BEFORE UPDATE ON public.team_members
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Update blog_posts table to support user submissions
ALTER TABLE public.blog_posts 
ADD COLUMN IF NOT EXISTS submitted_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS submission_status TEXT DEFAULT 'draft' CHECK (submission_status IN ('draft', 'pending', 'approved', 'rejected'));

-- Drop existing policies to recreate with new functionality
DROP POLICY IF EXISTS "Admins can manage all posts" ON public.blog_posts;
DROP POLICY IF EXISTS "Published posts viewable by everyone" ON public.blog_posts;

-- Users can submit their own blog posts
CREATE POLICY "Users can submit blog posts"
ON public.blog_posts
FOR INSERT
WITH CHECK (auth.uid() = submitted_by);

-- Users can view and edit their own posts
CREATE POLICY "Users can manage own posts"
ON public.blog_posts
FOR ALL
USING (auth.uid() = submitted_by);

-- Published posts viewable by everyone
CREATE POLICY "Published posts viewable by everyone"
ON public.blog_posts
FOR SELECT
USING (is_published = true);

-- Admins can manage all posts
CREATE POLICY "Admins can manage all posts"
ON public.blog_posts
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));