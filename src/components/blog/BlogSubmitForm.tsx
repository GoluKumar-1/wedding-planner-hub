 import { useState } from 'react';
 import { useNavigate } from 'react-router-dom';
 import { PenLine, Image, Send, Loader2 } from 'lucide-react';
 import { useForm } from 'react-hook-form';
 import { zodResolver } from '@hookform/resolvers/zod';
 import { z } from 'zod';
 import { Button } from '@/components/ui/button';
 import { Input } from '@/components/ui/input';
 import { Textarea } from '@/components/ui/textarea';
 import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
 import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
 import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
 import { supabase } from '@/integrations/supabase/client';
 import { useAuth } from '@/hooks/useAuth';
 import { useToast } from '@/hooks/use-toast';
 
 const blogSchema = z.object({
   title: z.string().min(10, 'Title must be at least 10 characters').max(200),
   excerpt: z.string().min(50, 'Excerpt must be at least 50 characters').max(500),
   content: z.string().min(200, 'Content must be at least 200 characters'),
   category: z.string().min(1, 'Please select a category'),
   featured_image: z.string().url('Please enter a valid image URL').optional().or(z.literal('')),
 });
 
 type BlogFormData = z.infer<typeof blogSchema>;
 
 const categories = [
   'Wedding Planning',
   'Venue Ideas',
   'Photography',
   'Decoration',
   'Catering',
   'Fashion & Beauty',
   'Budget Tips',
   'Real Weddings',
 ];
 
 export function BlogSubmitForm() {
   const [isSubmitting, setIsSubmitting] = useState(false);
   const { user } = useAuth();
   const { toast } = useToast();
   const navigate = useNavigate();
 
   const form = useForm<BlogFormData>({
     resolver: zodResolver(blogSchema),
     defaultValues: {
       title: '',
       excerpt: '',
       content: '',
       category: '',
       featured_image: '',
     },
   });
 
   const generateSlug = (title: string) => {
     return title
       .toLowerCase()
       .replace(/[^a-z0-9]+/g, '-')
       .replace(/(^-|-$)/g, '')
       + '-' + Date.now();
   };
 
   const onSubmit = async (data: BlogFormData) => {
     if (!user) {
       toast({
         variant: 'destructive',
         title: 'Not Authenticated',
         description: 'Please sign in to submit a blog post.',
       });
       return;
     }
 
     setIsSubmitting(true);
     try {
       const { error } = await supabase.from('blog_posts').insert({
         title: data.title,
         slug: generateSlug(data.title),
         excerpt: data.excerpt,
         content: data.content,
         category: data.category,
         featured_image: data.featured_image || null,
         submitted_by: user.id,
         submission_status: 'pending',
         is_published: false,
       });
 
       if (error) throw error;
 
       toast({
         title: 'Blog Submitted!',
         description: 'Your blog post has been submitted for review. You will be notified once it\'s approved.',
       });
 
       form.reset();
       navigate('/dashboard');
     } catch (error: any) {
       toast({
         variant: 'destructive',
         title: 'Submission Failed',
         description: error.message || 'Failed to submit blog post.',
       });
     } finally {
       setIsSubmitting(false);
     }
   };
 
   return (
     <Card className="animate-fade-in">
       <CardHeader>
         <div className="flex items-center gap-3">
           <div className="p-2 rounded-lg bg-primary/10">
             <PenLine className="h-5 w-5 text-primary" />
           </div>
           <div>
             <CardTitle>Write a Blog Post</CardTitle>
             <CardDescription>Share your wedding stories, tips, or inspiration</CardDescription>
           </div>
         </div>
       </CardHeader>
       <CardContent>
         <Form {...form}>
           <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
             <FormField
               control={form.control}
               name="title"
               render={({ field }) => (
                 <FormItem>
                   <FormLabel>Title</FormLabel>
                   <FormControl>
                     <Input placeholder="Enter an engaging title..." {...field} />
                   </FormControl>
                   <FormMessage />
                 </FormItem>
               )}
             />
 
             <FormField
               control={form.control}
               name="category"
               render={({ field }) => (
                 <FormItem>
                   <FormLabel>Category</FormLabel>
                   <Select onValueChange={field.onChange} defaultValue={field.value}>
                     <FormControl>
                       <SelectTrigger>
                         <SelectValue placeholder="Select a category" />
                       </SelectTrigger>
                     </FormControl>
                     <SelectContent>
                       {categories.map((cat) => (
                         <SelectItem key={cat} value={cat}>
                           {cat}
                         </SelectItem>
                       ))}
                     </SelectContent>
                   </Select>
                   <FormMessage />
                 </FormItem>
               )}
             />
 
             <FormField
               control={form.control}
               name="featured_image"
               render={({ field }) => (
                 <FormItem>
                   <FormLabel className="flex items-center gap-2">
                     <Image className="h-4 w-4" />
                     Featured Image URL (optional)
                   </FormLabel>
                   <FormControl>
                     <Input placeholder="https://example.com/image.jpg" {...field} />
                   </FormControl>
                   <FormMessage />
                 </FormItem>
               )}
             />
 
             <FormField
               control={form.control}
               name="excerpt"
               render={({ field }) => (
                 <FormItem>
                   <FormLabel>Excerpt / Summary</FormLabel>
                   <FormControl>
                     <Textarea
                       placeholder="Write a brief summary of your blog post..."
                       className="h-24"
                       {...field}
                     />
                   </FormControl>
                   <FormMessage />
                 </FormItem>
               )}
             />
 
             <FormField
               control={form.control}
               name="content"
               render={({ field }) => (
                 <FormItem>
                   <FormLabel>Content</FormLabel>
                   <FormControl>
                     <Textarea
                       placeholder="Write your full blog post here..."
                       className="min-h-[300px]"
                       {...field}
                     />
                   </FormControl>
                   <FormMessage />
                 </FormItem>
               )}
             />
 
             <Button type="submit" disabled={isSubmitting} className="w-full">
               {isSubmitting ? (
                 <>
                   <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                   Submitting...
                 </>
               ) : (
                 <>
                   <Send className="mr-2 h-4 w-4" />
                   Submit for Review
                 </>
               )}
             </Button>
           </form>
         </Form>
       </CardContent>
     </Card>
   );
 }