 import { useState } from 'react';
 import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
 import { Users, Plus, Pencil, Trash2, GripVertical, Loader2 } from 'lucide-react';
 import { useForm } from 'react-hook-form';
 import { zodResolver } from '@hookform/resolvers/zod';
 import { z } from 'zod';
 import { Button } from '@/components/ui/button';
 import { Input } from '@/components/ui/input';
 import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
 import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
 import { Skeleton } from '@/components/ui/skeleton';
 import {
   Dialog,
   DialogContent,
   DialogDescription,
   DialogHeader,
   DialogTitle,
   DialogFooter,
 } from '@/components/ui/dialog';
 import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
 import { Switch } from '@/components/ui/switch';
 import { supabase } from '@/integrations/supabase/client';
 import { useToast } from '@/hooks/use-toast';
 
 const teamMemberSchema = z.object({
   name: z.string().min(2, 'Name must be at least 2 characters'),
   position: z.string().min(2, 'Position must be at least 2 characters'),
   photo_url: z.string().url('Please enter a valid URL').optional().or(z.literal('')),
   display_order: z.number().min(0),
   is_active: z.boolean(),
 });
 
 type TeamMemberFormData = z.infer<typeof teamMemberSchema>;
 
 interface TeamMember {
   id: string;
   name: string;
   position: string;
   photo_url: string | null;
   display_order: number | null;
   is_active: boolean | null;
 }
 
 export function TeamManagement() {
   const [isDialogOpen, setIsDialogOpen] = useState(false);
   const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
   const { toast } = useToast();
   const queryClient = useQueryClient();
 
   const form = useForm<TeamMemberFormData>({
     resolver: zodResolver(teamMemberSchema),
     defaultValues: {
       name: '',
       position: '',
       photo_url: '',
       display_order: 0,
       is_active: true,
     },
   });
 
   const { data: members, isLoading } = useQuery({
     queryKey: ['team-members'],
     queryFn: async () => {
       const { data, error } = await supabase
         .from('team_members')
         .select('*')
         .order('display_order', { ascending: true });
 
       if (error) throw error;
       return data as TeamMember[];
     },
   });
 
   const createMutation = useMutation({
     mutationFn: async (data: TeamMemberFormData) => {
       const { error } = await supabase.from('team_members').insert({
         name: data.name,
         position: data.position,
         photo_url: data.photo_url || null,
         display_order: data.display_order,
         is_active: data.is_active,
       });
       if (error) throw error;
     },
     onSuccess: () => {
       queryClient.invalidateQueries({ queryKey: ['team-members'] });
       toast({ title: 'Team member added!' });
       handleCloseDialog();
     },
     onError: () => {
       toast({ variant: 'destructive', title: 'Failed to add team member' });
     },
   });
 
   const updateMutation = useMutation({
     mutationFn: async ({ id, data }: { id: string; data: TeamMemberFormData }) => {
       const { error } = await supabase
         .from('team_members')
         .update({
           name: data.name,
           position: data.position,
           photo_url: data.photo_url || null,
           display_order: data.display_order,
           is_active: data.is_active,
         })
         .eq('id', id);
       if (error) throw error;
     },
     onSuccess: () => {
       queryClient.invalidateQueries({ queryKey: ['team-members'] });
       toast({ title: 'Team member updated!' });
       handleCloseDialog();
     },
     onError: () => {
       toast({ variant: 'destructive', title: 'Failed to update team member' });
     },
   });
 
   const deleteMutation = useMutation({
     mutationFn: async (id: string) => {
       const { error } = await supabase.from('team_members').delete().eq('id', id);
       if (error) throw error;
     },
     onSuccess: () => {
       queryClient.invalidateQueries({ queryKey: ['team-members'] });
       toast({ title: 'Team member removed' });
     },
     onError: () => {
       toast({ variant: 'destructive', title: 'Failed to delete team member' });
     },
   });
 
   const handleCloseDialog = () => {
     setIsDialogOpen(false);
     setEditingMember(null);
     form.reset({
       name: '',
       position: '',
       photo_url: '',
       display_order: (members?.length || 0) + 1,
       is_active: true,
     });
   };
 
   const handleEdit = (member: TeamMember) => {
     setEditingMember(member);
     form.reset({
       name: member.name,
       position: member.position,
       photo_url: member.photo_url || '',
       display_order: member.display_order || 0,
       is_active: member.is_active ?? true,
     });
     setIsDialogOpen(true);
   };
 
   const onSubmit = (data: TeamMemberFormData) => {
     if (editingMember) {
       updateMutation.mutate({ id: editingMember.id, data });
     } else {
       createMutation.mutate(data);
     }
   };
 
   const getInitials = (name: string) => {
     return name
       .split(' ')
       .map((n) => n.charAt(0))
       .join('')
       .toUpperCase()
       .slice(0, 2);
   };
 
   if (isLoading) {
     return (
       <Card>
         <CardContent className="p-6">
           <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
             {[1, 2, 3].map((i) => (
               <Skeleton key={i} className="h-32" />
             ))}
           </div>
         </CardContent>
       </Card>
     );
   }
 
   return (
     <div className="space-y-6">
       <Card>
         <CardHeader className="flex flex-row items-center justify-between">
           <div>
             <CardTitle className="flex items-center gap-2">
               <Users className="h-5 w-5" />
               Team Members
             </CardTitle>
             <CardDescription>Manage your team displayed on the About page</CardDescription>
           </div>
           <Button onClick={() => {
             form.reset({
               name: '',
               position: '',
               photo_url: '',
               display_order: (members?.length || 0) + 1,
               is_active: true,
             });
             setIsDialogOpen(true);
           }}>
             <Plus className="h-4 w-4 mr-2" />
             Add Member
           </Button>
         </CardHeader>
         <CardContent>
           {!members || members.length === 0 ? (
             <div className="text-center py-12">
               <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
               <p className="text-muted-foreground">No team members yet. Add your first team member!</p>
             </div>
           ) : (
             <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
               {members.map((member) => (
                 <Card key={member.id} className={`relative group ${!member.is_active ? 'opacity-60' : ''}`}>
                   <CardContent className="p-4">
                     <div className="flex items-center gap-4">
                       <Avatar className="h-16 w-16">
                         <AvatarImage src={member.photo_url || undefined} />
                         <AvatarFallback className="bg-primary text-primary-foreground">
                           {getInitials(member.name)}
                         </AvatarFallback>
                       </Avatar>
                       <div className="flex-1 min-w-0">
                         <h4 className="font-semibold truncate">{member.name}</h4>
                         <p className="text-sm text-muted-foreground truncate">{member.position}</p>
                         {!member.is_active && (
                           <span className="text-xs text-destructive">Inactive</span>
                         )}
                       </div>
                     </div>
                     <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                       <Button size="icon" variant="ghost" onClick={() => handleEdit(member)}>
                         <Pencil className="h-4 w-4" />
                       </Button>
                       <Button
                         size="icon"
                         variant="ghost"
                         className="text-destructive hover:text-destructive"
                         onClick={() => deleteMutation.mutate(member.id)}
                       >
                         <Trash2 className="h-4 w-4" />
                       </Button>
                     </div>
                   </CardContent>
                 </Card>
               ))}
             </div>
           )}
         </CardContent>
       </Card>
 
       {/* Add/Edit Dialog */}
       <Dialog open={isDialogOpen} onOpenChange={handleCloseDialog}>
         <DialogContent>
           <DialogHeader>
             <DialogTitle>{editingMember ? 'Edit Team Member' : 'Add Team Member'}</DialogTitle>
             <DialogDescription>
               {editingMember ? 'Update team member details' : 'Add a new team member to display on the About page'}
             </DialogDescription>
           </DialogHeader>
           <Form {...form}>
             <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
               <FormField
                 control={form.control}
                 name="name"
                 render={({ field }) => (
                   <FormItem>
                     <FormLabel>Name</FormLabel>
                     <FormControl>
                       <Input placeholder="John Doe" {...field} />
                     </FormControl>
                     <FormMessage />
                   </FormItem>
                 )}
               />
               <FormField
                 control={form.control}
                 name="position"
                 render={({ field }) => (
                   <FormItem>
                     <FormLabel>Position</FormLabel>
                     <FormControl>
                       <Input placeholder="CEO & Founder" {...field} />
                     </FormControl>
                     <FormMessage />
                   </FormItem>
                 )}
               />
               <FormField
                 control={form.control}
                 name="photo_url"
                 render={({ field }) => (
                   <FormItem>
                     <FormLabel>Photo URL</FormLabel>
                     <FormControl>
                       <Input placeholder="https://example.com/photo.jpg" {...field} />
                     </FormControl>
                     <FormMessage />
                   </FormItem>
                 )}
               />
               <FormField
                 control={form.control}
                 name="display_order"
                 render={({ field }) => (
                   <FormItem>
                     <FormLabel>Display Order</FormLabel>
                     <FormControl>
                       <Input
                         type="number"
                         {...field}
                         onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                       />
                     </FormControl>
                     <FormMessage />
                   </FormItem>
                 )}
               />
               <FormField
                 control={form.control}
                 name="is_active"
                 render={({ field }) => (
                   <FormItem className="flex items-center justify-between rounded-lg border p-3">
                     <div className="space-y-0.5">
                       <FormLabel>Active</FormLabel>
                       <p className="text-sm text-muted-foreground">Show this member on the website</p>
                     </div>
                     <FormControl>
                       <Switch checked={field.value} onCheckedChange={field.onChange} />
                     </FormControl>
                   </FormItem>
                 )}
               />
               <DialogFooter>
                 <Button type="button" variant="outline" onClick={handleCloseDialog}>
                   Cancel
                 </Button>
                 <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                   {(createMutation.isPending || updateMutation.isPending) && (
                     <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                   )}
                   {editingMember ? 'Update' : 'Add Member'}
                 </Button>
               </DialogFooter>
             </form>
           </Form>
         </DialogContent>
       </Dialog>
     </div>
   );
 }