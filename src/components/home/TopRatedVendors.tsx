import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, Crown, ArrowRight, MapPin } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useScrollReveal, useStaggerReveal } from '@/hooks/useScrollReveal';

interface Vendor {
  id: string;
  business_name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  cover_image_url: string | null;
  rating: number | null;
  review_count: number | null;
  min_price: number | null;
  is_featured: boolean | null;
  category: { name: string } | null;
  city: { name: string } | null;
}

export function TopRatedVendors() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const { ref: headerRef, isVisible: headerVisible } = useScrollReveal();
  const { ref: gridRef, getDelay } = useStaggerReveal(8);

  useEffect(() => {
    const fetchVendors = async () => {
      const { data } = await supabase
        .from('vendors')
        .select('id, business_name, slug, description, logo_url, cover_image_url, rating, review_count, min_price, is_featured, category:categories(name), city:cities(name)')
        .eq('is_active', true)
        .eq('is_approved', true)
        .order('rating', { ascending: false })
        .limit(8);

      if (data) {
        // Sort: featured first, then by rating
        const sorted = (data as unknown as Vendor[]).sort((a, b) => {
          if (a.is_featured && !b.is_featured) return -1;
          if (!a.is_featured && b.is_featured) return 1;
          return (b.rating || 0) - (a.rating || 0);
        });
        setVendors(sorted);
      }
    };
    fetchVendors();
  }, []);

  if (vendors.length === 0) return null;

  return (
    <section className="py-16 bg-gradient-to-b from-background to-muted/30">
      <div className="container mx-auto px-4">
        <div
          ref={headerRef}
          className={`text-center mb-12 transition-all duration-700 ${headerVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
        >
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-1.5 rounded-full text-sm font-medium mb-4">
            <Star className="h-4 w-4 fill-primary" />
            Top Rated & Premium Vendors
          </div>
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-3">
            Most Loved by Our Couples
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Discover our highest-rated and premium quality vendors trusted by thousands of happy couples
          </p>
        </div>

        <div ref={gridRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {vendors.map((vendor, i) => (
            <Link
              key={vendor.id}
              to={`/vendor/${vendor.slug}`}
              className="group"
              style={{ animationDelay: `${getDelay(i)}ms` }}
            >
              <Card className="overflow-hidden h-full hover:shadow-xl transition-all duration-300 group-hover:-translate-y-1 border-border/50">
                <div className="relative h-44 overflow-hidden bg-muted">
                  <img
                    src={vendor.cover_image_url || vendor.logo_url || '/placeholder.svg'}
                    alt={vendor.business_name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />
                  {vendor.is_featured && (
                    <Badge className="absolute top-3 left-3 bg-amber-500 hover:bg-amber-600 text-white gap-1">
                      <Crown className="h-3 w-3" /> Premium
                    </Badge>
                  )}
                  {vendor.rating && vendor.rating >= 4 && (
                    <div className="absolute top-3 right-3 bg-background/90 backdrop-blur-sm rounded-full px-2 py-1 flex items-center gap-1 text-sm font-semibold">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {vendor.rating.toFixed(1)}
                    </div>
                  )}
                </div>
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                      {vendor.business_name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {vendor.category && (
                      <Badge variant="secondary" className="text-xs font-normal">
                        {vendor.category.name}
                      </Badge>
                    )}
                    {vendor.city && (
                      <span className="flex items-center gap-0.5">
                        <MapPin className="h-3 w-3" />
                        {vendor.city.name}
                      </span>
                    )}
                  </div>
                  {vendor.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2">{vendor.description}</p>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    {vendor.min_price ? (
                      <span className="text-sm font-semibold text-primary">
                        From ₹{vendor.min_price.toLocaleString('en-IN')}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Contact for price</span>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {vendor.review_count || 0} reviews
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        <div className="text-center mt-10">
          <Button asChild variant="outline" size="lg" className="gap-2">
            <Link to="/vendors">
              View All Vendors <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
