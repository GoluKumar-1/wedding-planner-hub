 import { useState } from 'react';
 import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
 import { FileText, Check, X, Eye, Calendar, User } from 'lucide-react';
 import { Button } from '@/components/ui/button';
 import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
 import { Badge } from '@/components/ui/badge';
 import { Skeleton } from '@/components/ui/skeleton';
 import {
   Dialog,
   DialogContent,
   DialogDescription,
   DialogHeader,
   DialogTitle,
 } from '@/components/ui/dialog';
 import { ScrollArea } from '@/components/ui/scroll-area';
 import { supabase } from '@/integrations/supabase/client';
 import { useToast } from '@/hooks/use-toast';
 
 interface BlogPost {
   id: string;
   title: string;
   slug: string;
   excerpt: string | null;
   content: string | null;
   category: string | null;
   featured_image: string | null;
   submission_status: string | null;
   submitted_by: string | null;
   created_at: string;
 }
 
 export function BlogApprovals() {
   const [selectedPost, setSelectedPost] = useState<BlogPost | null>(null);
   const { toast } = useToast();
   const queryClient = useQueryClient();
 
   const { data: posts, isLoading } = useQuery({
     queryKey: ['admin-blog-posts'],
     queryFn: async () => {
       const { data, error } = await supabase
         .from('blog_posts')
         .select('*')
         .in('submission_status', ['pending', 'approved', 'rejected'])
         .order('created_at', { ascending: false });
 
       if (error) throw error;
       return data as BlogPost[];
     },
   });
 
   const updateMutation = useMutation({
     mutationFn: async ({ id, status, publish }: { id: string; status: string; publish: boolean }) => {
       const updateData: any = { 
         submission_status: status,
         is_published: publish,
       };
       if (publish) {
         updateData.published_at = new Date().toISOString();
       }
 
       const { error } = await supabase
         .from('blog_posts')
         .update(updateData)
         .eq('id', id);
 
       if (error) throw error;
     },
     onSuccess: (_, variables) => {
       queryClient.invalidateQueries({ queryKey: ['admin-blog-posts'] });
       toast({
         title: variables.status === 'approved' ? 'Blog Approved!' : 'Blog Rejected',
         description: variables.status === 'approved' 
           ? 'The blog post is now published and visible to everyone.'
           : 'The blog post has been rejected.',
       });
       setSelectedPost(null);
     },
     onError: () => {
       toast({
         variant: 'destructive',
         title: 'Error',
         description: 'Failed to update blog post.',
       });
     },
   });
 
   const getStatusBadge = (status: string | null) => {
     switch (status) {
       case 'pending':
         return <Badge variant="secondary">Pending Review</Badge>;
       case 'approved':
         return <Badge variant="default">Approved</Badge>;
       case 'rejected':
         return <Badge variant="destructive">Rejected</Badge>;
       default:
         return <Badge variant="outline">Draft</Badge>;
     }
   };
 
   if (isLoading) {
     return (
       <div className="space-y-4">
         {[1, 2, 3].map((i) => (
           <Card key={i}>
             <CardContent className="p-6">
               <Skeleton className="h-24 w-full" />
             </CardContent>
           </Card>
         ))}
       </div>
     );
   }
 
   const pendingPosts = posts?.filter(p => p.submission_status === 'pending') || [];
   const approvedPosts = posts?.filter(p => p.submission_status === 'approved') || [];
   const rejectedPosts = posts?.filter(p => p.submission_status === 'rejected') || [];
 
   return (
     <div className="space-y-6">
       {/* Pending Posts */}
       <Card>
         <CardHeader>
           <CardTitle className="flex items-center gap-2">
             <FileText className="h-5 w-5" />
             Pending Submissions ({pendingPosts.length})
           </CardTitle>
           <CardDescription>Blog posts awaiting your review</CardDescription>
         </CardHeader>
         <CardContent>
           {pendingPosts.length === 0 ? (
             <p className="text-muted-foreground text-center py-8">No pending submissions</p>
           ) : (
             <div className="space-y-4">
               {pendingPosts.map((post) => (
                 <div
                   key={post.id}
                   className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                 >
                   <div className="flex-1 min-w-0">
                     <h4 className="font-semibold truncate">{post.title}</h4>
                     <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                       {post.category && <span>{post.category}</span>}
                       <span className="flex items-center gap-1">
                         <Calendar className="h-3 w-3" />
                         {new Date(post.created_at).toLocaleDateString()}
                       </span>
                     </div>
                   </div>
                   <div className="flex items-center gap-2">
                     <Button size="sm" variant="outline" onClick={() => setSelectedPost(post)}>
                       <Eye className="h-4 w-4 mr-1" />
                       Review
                     </Button>
                     <Button
                       size="sm"
                       onClick={() => updateMutation.mutate({ id: post.id, status: 'approved', publish: true })}
                       disabled={updateMutation.isPending}
                     >
                       <Check className="h-4 w-4 mr-1" />
                       Approve
                     </Button>
                     <Button
                       size="sm"
                       variant="destructive"
                       onClick={() => updateMutation.mutate({ id: post.id, status: 'rejected', publish: false })}
                       disabled={updateMutation.isPending}
                     >
                       <X className="h-4 w-4 mr-1" />
                       Reject
                     </Button>
                   </div>
                 </div>
               ))}
             </div>
           )}
         </CardContent>
       </Card>
 
       {/* Approved/Rejected Summary */}
       <div className="grid md:grid-cols-2 gap-4">
         <Card>
           <CardHeader className="pb-2">
             <CardTitle className="text-lg">Approved Posts</CardTitle>
           </CardHeader>
           <CardContent>
             <p className="text-3xl font-bold text-primary">{approvedPosts.length}</p>
           </CardContent>
         </Card>
         <Card>
           <CardHeader className="pb-2">
             <CardTitle className="text-lg">Rejected Posts</CardTitle>
           </CardHeader>
           <CardContent>
             <p className="text-3xl font-bold text-destructive">{rejectedPosts.length}</p>
           </CardContent>
         </Card>
       </div>
 
       {/* Preview Dialog */}
       <Dialog open={!!selectedPost} onOpenChange={() => setSelectedPost(null)}>
         <DialogContent className="max-w-3xl max-h-[80vh]">
           <DialogHeader>
             <DialogTitle>{selectedPost?.title}</DialogTitle>
             <DialogDescription className="flex items-center gap-2">
               {selectedPost?.category && <Badge variant="secondary">{selectedPost.category}</Badge>}
               {getStatusBadge(selectedPost?.submission_status || null)}
             </DialogDescription>
           </DialogHeader>
           <ScrollArea className="max-h-[50vh]">
             <div className="space-y-4 pr-4">
               {selectedPost?.featured_image && (
                 <img
                   src={selectedPost.featured_image}
                   alt={selectedPost.title}
                   className="w-full h-48 object-cover rounded-lg"
                 />
               )}
               {selectedPost?.excerpt && (
                 <div>
                   <h4 className="font-medium mb-1">Excerpt</h4>
                   <p className="text-muted-foreground">{selectedPost.excerpt}</p>
                 </div>
               )}
               <div>
                 <h4 className="font-medium mb-1">Content</h4>
                 <div className="prose prose-sm max-w-none text-muted-foreground whitespace-pre-wrap">
                   {selectedPost?.content}
                 </div>
               </div>
             </div>
           </ScrollArea>
           <div className="flex justify-end gap-2 pt-4">
             <Button variant="outline" onClick={() => setSelectedPost(null)}>
               Close
             </Button>
             {selectedPost?.submission_status === 'pending' && (
               <>
                 <Button
                   variant="destructive"
                   onClick={() => updateMutation.mutate({ id: selectedPost.id, status: 'rejected', publish: false })}
                   disabled={updateMutation.isPending}
                 >
                   Reject
                 </Button>
                 <Button
                   onClick={() => updateMutation.mutate({ id: selectedPost.id, status: 'approved', publish: true })}
                   disabled={updateMutation.isPending}
                 >
                   Approve & Publish
                 </Button>
               </>
             )}
           </div>
         </DialogContent>
       </Dialog>
     </div>
   );
 }