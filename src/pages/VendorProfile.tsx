import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  MapPin, Star, Heart, Share2, Mail, 
  Calendar, Check, ChevronLeft, ChevronRight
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
import { VendorReviews } from '@/components/reviews/VendorReviews';
import { BookingDialog } from '@/components/booking/BookingDialog';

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
  const navigate = useNavigate();
  const [vendor, setVendor] = useState<VendorDetails | null>(null);
  const [gallery, setGallery] = useState<GalleryImage[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isInWishlist, setIsInWishlist] = useState(false);
  const [bookingDialogOpen, setBookingDialogOpen] = useState(false);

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

  const handleContactAdmin = () => {
    navigate('/contact');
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
                <VendorReviews vendorId={vendor.id} />
              </TabsContent>
            </Tabs>
          </div>

          {/* Right Sidebar */}
          <div className="space-y-6">
            {/* Contact Card */}
            <Card className="sticky top-24">
              <CardHeader>
                <CardTitle>Interested in this Vendor?</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-center p-4 bg-secondary rounded-lg">
                  <p className="text-sm text-muted-foreground">Starting from</p>
                  <p className="text-3xl font-bold text-primary">
                    {vendor.min_price ? `₹${vendor.min_price.toLocaleString()}` : 'Contact for price'}
                  </p>
                </div>

                <div className="p-3 bg-muted/50 rounded-lg text-center">
                  <p className="text-sm text-muted-foreground">
                    To enquire about this vendor, please contact our team. We'll connect you with the right vendor for your needs.
                  </p>
                </div>

                <Button className="w-full gap-2" size="lg" onClick={handleContactAdmin}>
                  <Mail className="h-4 w-4" />
                  Contact Sadiwallah Team
                </Button>

                <Button 
                  variant="outline" 
                  className="w-full gap-2 bg-green-50 border-green-200 text-green-700 hover:bg-green-100 hover:text-green-800" 
                  size="lg"
                  onClick={() => {
                    const message = encodeURIComponent(`Hi Sadiwallah Team! I'm interested in the vendor "${vendor.business_name}". Please help me connect with them.`);
                    window.open(`https://wa.me/917667940998?text=${message}`, '_blank');
                  }}
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                  Chat on WhatsApp
                </Button>

                <Button 
                  variant="outline" 
                  className="w-full gap-2" 
                  size="lg"
                  onClick={() => setBookingDialogOpen(true)}
                >
                  <Calendar className="h-4 w-4" />
                  Book Now
                </Button>

                {vendor.address && (
                  <div className="pt-4 border-t">
                    <p className="flex items-start gap-3 text-sm text-muted-foreground">
                      <MapPin className="h-4 w-4 shrink-0 mt-0.5" />
                      {vendor.address}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Booking Dialog */}
      <BookingDialog
        open={bookingDialogOpen}
        onOpenChange={setBookingDialogOpen}
        vendorId={vendor.id}
        vendorName={vendor.business_name}
        packages={packages}
        minPrice={vendor.min_price}
      />
    </Layout>
  );
}
