-- Drop existing policies that prevent role updates
DROP POLICY IF EXISTS "Users can update own role to vendor" ON public.user_roles;

-- Create a policy that allows customers to update their own role to vendor only
CREATE POLICY "Users can update own role to vendor" 
ON public.user_roles 
FOR UPDATE 
USING (
  auth.uid() = user_id 
  AND role = 'customer'::app_role
)
WITH CHECK (
  auth.uid() = user_id 
  AND role = 'vendor'::app_role
);

-- Also add a SELECT policy for users to see their roles (if not already exists)
DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;
CREATE POLICY "Users can view own roles" 
ON public.user_roles 
FOR SELECT 
USING (auth.uid() = user_id);