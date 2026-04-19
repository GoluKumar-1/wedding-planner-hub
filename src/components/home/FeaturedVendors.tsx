import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, MapPin, Heart, GitCompareArrows, Check } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useScrollReveal, useStaggerReveal } from '@/hooks/useScrollReveal';
import { useCompare } from '@/hooks/useCompare';

interface Vendor {
  id: string;
  business_name: string;
  slug: string;
  description: string | null;
  cover_image_url: string | null;
  logo_url: string | null;
  rating: number;
  review_count: number;
  min_price: number | null;
  max_price: number | null;
  is_verified: boolean;
  category: { name: string; slug: string } | null;
  city: { name: string } | null;
}

export function FeaturedVendors() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const { ref: headerRef, isVisible: headerVisible } = useScrollReveal();
  const { ref: gridRef, getDelay } = useStaggerReveal(8);
  const { add, remove, has } = useCompare();

  const toggleCompare = (e: React.MouseEvent, vendor: Vendor) => {
    e.preventDefault();
    e.stopPropagation();
    if (has(vendor.id)) {
      remove(vendor.id);
    } else {
      add({
        id: vendor.id,
        business_name: vendor.business_name,
        slug: vendor.slug,
        cover_image_url: vendor.cover_image_url,
        logo_url: vendor.logo_url,
        rating: vendor.rating,
        review_count: vendor.review_count,
        min_price: vendor.min_price,
        max_price: vendor.max_price,
        is_verified: vendor.is_verified,
        category: vendor.category,
        city: vendor.city,
      });
    }
  };

  useEffect(() => {
    fetchFeaturedVendors();
  }, []);

  const fetchFeaturedVendors = async () => {
    // First try featured vendors
    let { data, error } = await supabase
      .from('vendors')
      .select(`
        id, business_name, slug, description, cover_image_url, logo_url,
        rating, review_count, min_price, max_price, is_verified,
        category:categories(name, slug),
        city:cities(name)
      `)
      .eq('is_active', true)
      .eq('is_approved', true)
      .eq('is_featured', true)
      .order('rating', { ascending: false })
      .limit(8);

    // If no featured vendors, show top-rated vendors
    if (!error && (!data || data.length === 0)) {
      ({ data, error } = await supabase
        .from('vendors')
        .select(`
          id, business_name, slug, description, cover_image_url, logo_url,
          rating, review_count, min_price, max_price, is_verified,
          category:categories(name, slug),
          city:cities(name)
        `)
        .eq('is_active', true)
        .eq('is_approved', true)
        .order('rating', { ascending: false })
        .limit(8));
    }

    if (!error && data) setVendors(data as Vendor[]);
    setLoading(false);
  };

  const formatPrice = (min: number | null, max: number | null) => {
    if (!min && !max) return 'Contact for price';
    if (min && max) return `₹${(min / 1000).toFixed(0)}K - ₹${(max / 1000).toFixed(0)}K`;
    if (min) return `From ₹${(min / 1000).toFixed(0)}K`;
    return `Up to ₹${(max! / 1000).toFixed(0)}K`;
  };

  const getVendorImage = (vendor: Vendor) => {
    if (vendor.cover_image_url) return vendor.cover_image_url;
    if (vendor.logo_url) return vendor.logo_url;
    const images = [
      'https://images.unsplash.com/photo-1519741497674-611481863552?w=600',
      'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=600',
      'https://images.unsplash.com/photo-1606800052052-a08af7148866?w=600',
    ];
    return images[Math.floor(Math.random() * images.length)];
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  };

  if (loading) {
    return (
      <section className="py-20">
        <div className="container">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <Card key={i} className="overflow-hidden shimmer-loading">
                <div className="h-48 bg-muted" />
                <CardContent className="p-4 space-y-3">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (vendors.length === 0) {
    return (
      <section className="py-20">
        <div className="container">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-primary font-medium tracking-wider uppercase text-sm mb-2">Top Rated</p>
            <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-4">Featured Vendors</h2>
            <p className="text-muted-foreground">Handpicked wedding professionals trusted by thousands of happy couples.</p>
          </div>
          <div className="text-center py-12">
            <p className="text-muted-foreground">Featured vendors coming soon!</p>
            <Button asChild className="mt-4"><Link to="/become-vendor">Become a Vendor</Link></Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-20">
      <div className="container">
        <div
          ref={headerRef}
          className="text-center max-w-2xl mx-auto mb-12"
          style={{
            opacity: headerVisible ? 1 : 0,
            transform: headerVisible ? 'translateY(0)' : 'translateY(30px)',
            transition: 'all 0.7s ease-out',
          }}
        >
          <p className="text-primary font-medium tracking-wider uppercase text-sm mb-2">Top Rated</p>
          <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-4 text-gradient">Featured Vendors</h2>
          <p className="text-muted-foreground">Handpicked wedding professionals trusted by thousands of happy couples.</p>
        </div>

        <div ref={gridRef} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {vendors.map((vendor, index) => (
            <Link key={vendor.id} to={`/vendor/${vendor.slug}`}>
              <Card
                className="group overflow-hidden card-hover h-full tilt-card spotlight-card"
                style={getDelay(index)}
                onMouseMove={handleMouseMove}
              >
                <div className="relative h-48 overflow-hidden">
                  <img
                    src={getVendorImage(vendor)}
                    alt={vendor.business_name}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                  <div className="absolute top-3 left-3 flex gap-2">
                    {vendor.is_verified && <Badge className="bg-accent text-accent-foreground">Verified</Badge>}
                    {vendor.category && <Badge variant="secondary">{vendor.category.name}</Badge>}
                  </div>
                  <button
                    onClick={(e) => toggleCompare(e, vendor)}
                    className={`absolute top-3 right-3 p-2 rounded-full transition-all hover:scale-110 ${has(vendor.id) ? 'bg-primary text-primary-foreground' : 'bg-white/90 hover:bg-white text-primary'}`}
                    aria-label={has(vendor.id) ? 'Remove from compare' : 'Add to compare'}
                  >
                    {has(vendor.id) ? <Check className="h-4 w-4" /> : <GitCompareArrows className="h-4 w-4" />}
                  </button>
                  <div className="absolute bottom-3 right-3">
                    <Badge className="bg-white/90 text-foreground font-semibold">{formatPrice(vendor.min_price, vendor.max_price)}</Badge>
                  </div>
                </div>
                <CardContent className="p-4">
                  <h3 className="font-display text-lg font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                    {vendor.business_name}
                  </h3>
                  {vendor.city && (
                    <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
                      <MapPin className="h-3 w-3" /><span>{vendor.city.name}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 mt-3">
                    <div className="flex items-center gap-1 px-2 py-1 bg-accent/10 rounded-full">
                      <Star className="h-3 w-3 fill-accent text-accent" />
                      <span className="text-sm font-medium">{vendor.rating.toFixed(1)}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">({vendor.review_count} reviews)</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

      </div>
    </section>
  );
}
