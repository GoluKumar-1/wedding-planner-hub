import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  MapPin, Star, Heart, Share2, Phone, Mail, Globe, 
  Calendar, Check, ChevronLeft, ChevronRight, MessageCircle
} from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';

interface VendorDetails {
  id: string;
  user_id: string;
  business_name: string;
  slug: string;
  description: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  logo_url: string | null;
  cover_image_url: string | null;
  rating: number;
  review_count: number;
  min_price: number | null;
  max_price: number | null;
  is_verified: boolean;
  category: { name: string; slug: string } | null;
  city: { name: string; state: string | null } | null;
}

interface GalleryImage {
  id: string;
  image_url: string;
  caption: string | null;
}

interface Package {
  id: string;
  name: string;
  description: string | null;
  price: number;
  features: string[];
  is_popular: boolean;
}

interface Review {
  id: string;
  rating: number;
  title: string | null;
  content: string | null;
  created_at: string;
  user: { full_name: string | null; avatar_url: string | null } | null;
}

export default function VendorProfile() {
  const { slug } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const [vendor, setVendor] = useState<VendorDetails | null>(null);
  const [gallery, setGallery] = useState<GalleryImage[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isInWishlist, setIsInWishlist] = useState(false);

  useEffect(() => {
    if (slug) {
      fetchVendorDetails();
    }
  }, [slug]);

  useEffect(() => {
    if (vendor && user) {
      checkWishlist();
    }
  }, [vendor, user]);

  const fetchVendorDetails = async () => {
    setLoading(true);

    // Fetch vendor
    const { data: vendorData, error } = await supabase
      .from('vendors')
      .select(`
        *,
        category:categories(name, slug),
        city:cities(name, state)
      `)
      .eq('slug', slug)
      .single();

    if (error || !vendorData) {
      setLoading(false);
      return;
    }

    setVendor(vendorData as VendorDetails);

    // Fetch gallery
    const { data: galleryData } = await supabase
      .from('vendor_gallery')
      .select('*')
      .eq('vendor_id', vendorData.id)
      .order('display_order');

    if (galleryData) setGallery(galleryData);

    // Fetch packages
    const { data: packagesData } = await supabase
      .from('vendor_packages')
      .select('*')
      .eq('vendor_id', vendorData.id)
      .eq('is_active', true);

    if (packagesData) {
      setPackages(packagesData.map(p => ({
        ...p,
        features: Array.isArray(p.features) ? (p.features as string[]) : []
      })));
    }

    // Fetch reviews
    const { data: reviewsData } = await supabase
      .from('reviews')
      .select('id, rating, title, content, created_at, user_id')
      .eq('vendor_id', vendorData.id)
      .order('created_at', { ascending: false })
      .limit(10);

    if (reviewsData) {
      setReviews(reviewsData.map(r => ({ ...r, user: null })) as Review[]);
    }

    setLoading(false);
  };

  const checkWishlist = async () => {
    if (!user || !vendor) return;
    const { data } = await supabase
      .from('wishlists')
      .select('id')
      .eq('user_id', user.id)
      .eq('vendor_id', vendor.id)
      .single();
    setIsInWishlist(!!data);
  };

  const toggleWishlist = async () => {
    if (!user) {
      toast({ title: 'Please sign in to add to wishlist' });
      return;
    }
    if (!vendor) return;

    if (isInWishlist) {
      await supabase
        .from('wishlists')
        .delete()
        .eq('user_id', user.id)
        .eq('vendor_id', vendor.id);
      setIsInWishlist(false);
      toast({ title: 'Removed from wishlist' });
    } else {
      await supabase
        .from('wishlists')
        .insert({ user_id: user.id, vendor_id: vendor.id });
      setIsInWishlist(true);
      toast({ title: 'Added to wishlist' });
    }
  };

  const allImages = vendor?.cover_image_url
    ? [{ id: 'cover', image_url: vendor.cover_image_url, caption: null }, ...gallery]
    : gallery.length > 0
    ? gallery
    : [{ id: 'placeholder', image_url: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=1200', caption: null }];

  if (loading) {
    return (
      <Layout>
        <div className="container py-8 animate-pulse">
          <div className="h-96 bg-muted rounded-lg mb-8" />
          <div className="h-8 bg-muted rounded w-1/3 mb-4" />
          <div className="h-4 bg-muted rounded w-1/2" />
        </div>
      </Layout>
    );
  }

  if (!vendor) {
    return (
      <Layout>
        <div className="container py-16 text-center">
          <h1 className="font-display text-2xl font-bold mb-4">Vendor Not Found</h1>
          <p className="text-muted-foreground mb-6">The vendor you're looking for doesn't exist or has been removed.</p>
          <Button asChild>
            <Link to="/vendors">Browse Vendors</Link>
          </Button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      {/* Gallery Section */}
      <div className="relative h-[50vh] md:h-[60vh] bg-muted">
        <img
          src={allImages[currentImageIndex]?.image_url}
          alt={vendor.business_name}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />
        
        {/* Gallery Navigation */}
        {allImages.length > 1 && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white"
              onClick={() => setCurrentImageIndex((prev) => (prev - 1 + allImages.length) % allImages.length)}
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white"
              onClick={() => setCurrentImageIndex((prev) => (prev + 1) % allImages.length)}
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
              {allImages.map((_, idx) => (
                <button
                  key={idx}
                  className={`w-2 h-2 rounded-full transition-all ${
                    idx === currentImageIndex ? 'w-8 bg-white' : 'bg-white/50'
                  }`}
                  onClick={() => setCurrentImageIndex(idx)}
                />
              ))}
            </div>
          </>
        )}

        {/* Action Buttons */}
        <div className="absolute top-4 right-4 flex gap-2">
          <Button variant="secondary" size="icon" onClick={toggleWishlist}>
            <Heart className={`h-5 w-5 ${isInWishlist ? 'fill-red-500 text-red-500' : ''}`} />
          </Button>
          <Button variant="secondary" size="icon">
            <Share2 className="h-5 w-5" />
          </Button>
        </div>

        {/* Vendor Info Overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
          <div className="container">
            <div className="flex items-start gap-4">
              {vendor.logo_url && (
                <img
                  src={vendor.logo_url}
                  alt={vendor.business_name}
                  className="w-20 h-20 rounded-lg object-cover border-2 border-white"
                />
              )}
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <h1 className="font-display text-3xl md:text-4xl font-bold">
                    {vendor.business_name}
                  </h1>
                  {vendor.is_verified && (
                    <Badge className="bg-accent text-accent-foreground">Verified</Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-4 text-white/90">
                  {vendor.category && (
                    <Badge variant="secondary">{vendor.category.name}</Badge>
                  )}
                  {vendor.city && (
                    <span className="flex items-center gap-1">
                      <MapPin className="h-4 w-4" />
                      {vendor.city.name}, {vendor.city.state}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Star className="h-4 w-4 fill-accent text-accent" />
                    {vendor.rating.toFixed(1)} ({vendor.review_count} reviews)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container py-8">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left Content */}
          <div className="lg:col-span-2">
            <Tabs defaultValue="about" className="space-y-6">
              <TabsList>
                <TabsTrigger value="about">About</TabsTrigger>
                <TabsTrigger value="packages">Packages</TabsTrigger>
                <TabsTrigger value="gallery">Gallery</TabsTrigger>
                <TabsTrigger value="reviews">Reviews</TabsTrigger>
              </TabsList>

              <TabsContent value="about" className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>About {vendor.business_name}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground whitespace-pre-line">
                      {vendor.description || 'No description available.'}
                    </p>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="packages" className="space-y-6">
                {packages.length === 0 ? (
                  <Card>
                    <CardContent className="py-8 text-center text-muted-foreground">
                      No packages available. Contact the vendor for custom pricing.
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid md:grid-cols-2 gap-4">
                    {packages.map((pkg) => (
                      <Card key={pkg.id} className={pkg.is_popular ? 'border-accent ring-2 ring-accent' : ''}>
                        <CardHeader>
                          <div className="flex justify-between items-start">
                            <div>
                              <CardTitle className="text-xl">{pkg.name}</CardTitle>
                              {pkg.is_popular && (
                                <Badge className="mt-2 bg-accent text-accent-foreground">Most Popular</Badge>
                              )}
                            </div>
                            <div className="text-right">
                              <p className="text-2xl font-bold text-primary">
                                ₹{pkg.price.toLocaleString()}
                              </p>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent>
                          {pkg.description && (
                            <p className="text-muted-foreground mb-4">{pkg.description}</p>
                          )}
                          {pkg.features.length > 0 && (
                            <ul className="space-y-2">
                              {pkg.features.map((feature, idx) => (
                                <li key={idx} className="flex items-center gap-2 text-sm">
                                  <Check className="h-4 w-4 text-green-500" />
                                  {feature}
                                </li>
                              ))}
                            </ul>
                          )}
                          <Button className="w-full mt-4">Select Package</Button>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="gallery" className="space-y-6">
                {gallery.length === 0 ? (
                  <Card>
                    <CardContent className="py-8 text-center text-muted-foreground">
                      No gallery images available.
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {gallery.map((img) => (
                      <div key={img.id} className="relative aspect-square rounded-lg overflow-hidden group">
                        <img
                          src={img.image_url}
                          alt={img.caption || 'Gallery image'}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform"
                        />
                        {img.caption && (
                          <div className="absolute inset-x-0 bottom-0 p-2 bg-black/50 text-white text-sm">
                            {img.caption}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="reviews" className="space-y-6">
                {reviews.length === 0 ? (
                  <Card>
                    <CardContent className="py-8 text-center text-muted-foreground">
                      No reviews yet. Be the first to review!
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-4">
                    {reviews.map((review) => (
                      <Card key={review.id}>
                        <CardContent className="pt-6">
                          <div className="flex items-start gap-4">
                            <Avatar>
                              <AvatarImage src={review.user?.avatar_url || undefined} />
                              <AvatarFallback>
                                {review.user?.full_name?.charAt(0) || 'U'}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1">
                              <div className="flex items-center justify-between">
                                <p className="font-medium">{review.user?.full_name || 'Anonymous'}</p>
                                <div className="flex items-center gap-1">
                                  {[...Array(5)].map((_, i) => (
                                    <Star
                                      key={i}
                                      className={`h-4 w-4 ${
                                        i < review.rating
                                          ? 'fill-accent text-accent'
                                          : 'text-muted'
                                      }`}
                                    />
                                  ))}
                                </div>
                              </div>
                              {review.title && (
                                <p className="font-medium mt-1">{review.title}</p>
                              )}
                              {review.content && (
                                <p className="text-muted-foreground mt-2">{review.content}</p>
                              )}
                              <p className="text-xs text-muted-foreground mt-2">
                                {new Date(review.created_at).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>

          {/* Right Sidebar */}
          <div className="space-y-6">
            {/* Contact Card */}
            <Card className="sticky top-24">
              <CardHeader>
                <CardTitle>Contact Vendor</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-center p-4 bg-secondary rounded-lg">
                  <p className="text-sm text-muted-foreground">Starting from</p>
                  <p className="text-3xl font-bold text-primary">
                    {vendor.min_price ? `₹${vendor.min_price.toLocaleString()}` : 'Contact for price'}
                  </p>
                </div>

                <Button className="w-full gap-2" size="lg">
                  <MessageCircle className="h-4 w-4" />
                  Send Message
                </Button>

                <Button variant="outline" className="w-full gap-2" size="lg" asChild>
                  <Link to={`/book/${vendor.slug}`}>
                    <Calendar className="h-4 w-4" />
                    Check Availability
                  </Link>
                </Button>

                <div className="pt-4 space-y-3 border-t">
                  {vendor.phone && (
                    <a href={`tel:${vendor.phone}`} className="flex items-center gap-3 text-sm hover:text-primary">
                      <Phone className="h-4 w-4" />
                      {vendor.phone}
                    </a>
                  )}
                  {vendor.email && (
                    <a href={`mailto:${vendor.email}`} className="flex items-center gap-3 text-sm hover:text-primary">
                      <Mail className="h-4 w-4" />
                      {vendor.email}
                    </a>
                  )}
                  {vendor.website && (
                    <a href={vendor.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-sm hover:text-primary">
                      <Globe className="h-4 w-4" />
                      Visit Website
                    </a>
                  )}
                  {vendor.address && (
                    <p className="flex items-start gap-3 text-sm">
                      <MapPin className="h-4 w-4 shrink-0 mt-0.5" />
                      {vendor.address}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}
