import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
 import { Heart, Star, MapPin, Trash2, Share2, MessageCircle, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';

interface WishlistItem {
  id: string;
  created_at: string;
  vendor: {
    id: string;
    business_name: string;
    slug: string;
    logo_url: string | null;
    cover_image_url: string | null;
    description: string | null;
    rating: number | null;
    review_count: number | null;
    min_price: number | null;
    max_price: number | null;
    category: {
      name: string;
    } | null;
    city: {
      name: string;
    } | null;
  };
}

export function WishlistManagement() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: wishlistItems, isLoading } = useQuery({
    queryKey: ['customer-wishlist', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('wishlists')
        .select(`
          id,
          created_at,
          vendor:vendors(
            id,
            business_name,
            slug,
            logo_url,
            cover_image_url,
            description,
            rating,
            review_count,
            min_price,
            max_price,
            category:categories(name),
            city:cities(name)
          )
        `)
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as WishlistItem[];
    },
    enabled: !!user?.id,
  });

  const removeMutation = useMutation({
    mutationFn: async (wishlistId: string) => {
      const { error } = await supabase
        .from('wishlists')
        .delete()
        .eq('id', wishlistId)
        .eq('user_id', user?.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-wishlist'] });
      toast({
        title: 'Removed from Wishlist',
        description: 'Vendor has been removed from your wishlist.',
      });
    },
    onError: () => {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to remove from wishlist. Please try again.',
      });
    },
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <Skeleton className="h-40 w-full" />
            <CardContent className="p-4">
              <Skeleton className="h-6 w-3/4 mb-2" />
              <Skeleton className="h-4 w-1/2" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!wishlistItems || wishlistItems.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Heart className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">Your Wishlist is Empty</h3>
          <p className="text-muted-foreground text-center max-w-md">
            Save your favorite vendors to easily find them later when planning your event.
          </p>
          <Button className="mt-4" asChild>
            <Link to="/vendors">Explore Vendors</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
     <div className="space-y-4 animate-fade-in">
      <Card>
        <CardHeader>
           <CardTitle className="flex items-center gap-2">
             <Heart className="h-5 w-5 text-primary" />
             My Wishlist
           </CardTitle>
          <CardDescription>
            {wishlistItems.length} saved vendor{wishlistItems.length !== 1 ? 's' : ''}
          </CardDescription>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {wishlistItems.map((item) => (
           <Card key={item.id} className="overflow-hidden group hover-lift">
            <div className="relative h-40 bg-muted">
              {item.vendor.cover_image_url ? (
                <img
                  src={item.vendor.cover_image_url}
                  alt={item.vendor.business_name}
                   className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
                  <span className="text-4xl font-bold text-primary/30">
                    {item.vendor.business_name.charAt(0)}
                  </span>
                </div>
              )}
              <Button
                variant="destructive"
                size="icon"
                 className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-all duration-300"
                onClick={() => removeMutation.mutate(item.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              {item.vendor.category && (
                <Badge className="absolute bottom-2 left-2">
                  {item.vendor.category.name}
                </Badge>
              )}
            </div>
            <CardContent className="p-4 space-y-3">
              <div>
                <h3 className="font-semibold text-lg line-clamp-1">
                  {item.vendor.business_name}
                </h3>
                {item.vendor.city && (
                  <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
                    <MapPin className="h-3 w-3" />
                    <span>{item.vendor.city.name}</span>
                  </div>
                )}
              </div>

              {item.vendor.description && (
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {item.vendor.description}
                </p>
              )}

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                  <span className="font-medium">
                    {item.vendor.rating?.toFixed(1) || '0.0'}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    ({item.vendor.review_count || 0})
                  </span>
                </div>
                {item.vendor.min_price && (
                  <span className="text-sm font-medium">
                    From ₹{item.vendor.min_price.toLocaleString()}
                  </span>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <Button variant="outline" size="sm" className="flex-1" asChild>
                   <Link to={`/vendor/${item.vendor.slug}`}>
                     <ExternalLink className="h-3 w-3 mr-1" />
                     View
                   </Link>
                </Button>
                <Button size="sm" className="flex-1" asChild>
                   <Link to={`/vendor/${item.vendor.slug}#contact`}>
                     <MessageCircle className="h-3 w-3 mr-1" />
                     Contact
                   </Link>
                </Button>
              </div>
               <Button
                 variant="ghost"
                 size="sm"
                 className="w-full mt-2"
                 onClick={() => {
                   navigator.share?.({
                     title: item.vendor.business_name,
                     url: `${window.location.origin}/vendor/${item.vendor.slug}`,
                   }).catch(() => {
                     navigator.clipboard.writeText(`${window.location.origin}/vendor/${item.vendor.slug}`);
                   });
                 }}
               >
                 <Share2 className="h-3 w-3 mr-1" />
                 Share
               </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
