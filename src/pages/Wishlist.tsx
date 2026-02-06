import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Trash2, Share2, MapPin, Star, MessageCircle } from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface WishlistItem {
  id: string;
  vendor_id: string;
  created_at: string;
  vendor: {
    id: string;
    business_name: string;
    slug: string;
    cover_image_url: string | null;
    logo_url: string | null;
    rating: number | null;
    review_count: number | null;
    min_price: number | null;
    max_price: number | null;
    category: { name: string } | null;
    city: { name: string } | null;
  };
}

export default function Wishlist() {
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
      return;
    }
    if (user) {
      fetchWishlist();
    }
  }, [user, authLoading]);

  const fetchWishlist = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('wishlists')
      .select(`
        id,
        vendor_id,
        created_at,
        vendor:vendors(
          id,
          business_name,
          slug,
          cover_image_url,
          logo_url,
          rating,
          review_count,
          min_price,
          max_price,
          category:categories(name),
          city:cities(name)
        )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setWishlistItems(data as unknown as WishlistItem[]);
    }
    setLoading(false);
  };

  const removeFromWishlist = async (wishlistId: string) => {
    const { error } = await supabase
      .from('wishlists')
      .delete()
      .eq('id', wishlistId);

    if (!error) {
      setWishlistItems(prev => prev.filter(item => item.id !== wishlistId));
      toast({
        title: 'Removed from wishlist',
        description: 'Vendor has been removed from your wishlist.',
      });
    }
  };

  const shareWishlist = async () => {
    const wishlistText = wishlistItems
      .map(item => `${item.vendor.business_name} - ${window.location.origin}/vendor/${item.vendor.slug}`)
      .join('\n');
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'My Wedding Vendor Wishlist',
          text: wishlistText,
        });
      } catch (err) {
        // User cancelled
      }
    } else {
      navigator.clipboard.writeText(wishlistText);
      toast({
        title: 'Copied to clipboard!',
        description: 'Your wishlist has been copied.',
      });
    }
  };

  const formatPrice = (min: number | null, max: number | null) => {
    if (!min && !max) return 'Price on request';
    if (min && max) return `₹${min.toLocaleString()} - ₹${max.toLocaleString()}`;
    if (min) return `From ₹${min.toLocaleString()}`;
    return `Up to ₹${max?.toLocaleString()}`;
  };

  if (authLoading || loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      {/* Hero */}
      <section className="py-16 bg-gradient-to-b from-secondary/50 to-background">
        <div className="container">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="font-display text-4xl md:text-5xl font-bold text-foreground mb-2 animate-slide-up">
                My Wishlist
              </h1>
              <p className="text-muted-foreground animate-fade-in stagger-1">
                {wishlistItems.length} vendor{wishlistItems.length !== 1 ? 's' : ''} saved
              </p>
            </div>
            {wishlistItems.length > 0 && (
              <Button onClick={shareWishlist} variant="outline" className="gap-2 animate-fade-in stagger-2">
                <Share2 className="h-4 w-4" />
                Share Wishlist
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Wishlist Items */}
      <section className="py-12">
        <div className="container">
          {wishlistItems.length === 0 ? (
            <div className="text-center py-16 animate-fade-in">
              <div className="w-24 h-24 bg-secondary rounded-full flex items-center justify-center mx-auto mb-6">
                <Heart className="h-12 w-12 text-muted-foreground" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Your wishlist is empty</h2>
              <p className="text-muted-foreground mb-6">
                Start exploring vendors and save your favorites here!
              </p>
              <Link to="/vendors">
                <Button size="lg">Browse Vendors</Button>
              </Link>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {wishlistItems.map((item, index) => (
                <Card 
                  key={item.id} 
                  className="group overflow-hidden hover-lift animate-slide-up"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className="relative h-48 overflow-hidden">
                    <img
                      src={item.vendor.cover_image_url || 'https://images.unsplash.com/photo-1519741497674-611481863552?w=600'}
                      alt={item.vendor.business_name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                    <div className="absolute top-3 right-3 flex gap-2">
                      <Button
                        size="icon"
                        variant="secondary"
                        className="h-8 w-8 bg-white/90 hover:bg-white"
                        onClick={(e) => {
                          e.preventDefault();
                          removeFromWishlist(item.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    {item.vendor.category && (
                      <Badge className="absolute bottom-3 left-3 bg-primary">
                        {item.vendor.category.name}
                      </Badge>
                    )}
                  </div>
                  
                  <CardContent className="p-4">
                    <Link to={`/vendor/${item.vendor.slug}`}>
                      <h3 className="font-display text-lg font-semibold text-foreground group-hover:text-primary transition-colors mb-2">
                        {item.vendor.business_name}
                      </h3>
                    </Link>
                    
                    <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
                      {item.vendor.city && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {item.vendor.city.name}
                        </span>
                      )}
                      {item.vendor.rating && (
                        <span className="flex items-center gap-1">
                          <Star className="h-3 w-3 fill-accent text-accent" />
                          {item.vendor.rating.toFixed(1)}
                          <span className="text-xs">({item.vendor.review_count || 0})</span>
                        </span>
                      )}
                    </div>
                    
                    <p className="text-sm font-medium text-primary mb-4">
                      {formatPrice(item.vendor.min_price, item.vendor.max_price)}
                    </p>
                    
                    <div className="flex gap-2">
                      <Link to={`/vendor/${item.vendor.slug}`} className="flex-1">
                        <Button variant="outline" className="w-full" size="sm">
                          View Details
                        </Button>
                      </Link>
                      <Link to={`/messages?vendor=${item.vendor.id}`}>
                        <Button size="sm" variant="secondary" className="gap-1">
                          <MessageCircle className="h-4 w-4" />
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>
    </Layout>
  );
}
