import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Star, Navigation, Loader2, X, GitCompareArrows, Check } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useCompare } from '@/hooks/useCompare';

interface Vendor {
  id: string;
  business_name: string;
  slug: string;
  cover_image_url: string | null;
  logo_url: string | null;
  rating: number | null;
  review_count: number | null;
  min_price: number | null;
  max_price: number | null;
  is_verified: boolean | null;
  category: { name: string } | null;
  city: { name: string } | null;
}

const DISMISS_KEY = 'nearby-vendors-dismissed';
const CITY_KEY = 'detected-city';

export function NearbyVendors() {
  const [status, setStatus] = useState<'idle' | 'detecting' | 'detected' | 'denied' | 'unavailable'>('idle');
  const [cityName, setCityName] = useState<string>('');
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [dismissed, setDismissed] = useState(false);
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
        rating: vendor.rating || 0,
        review_count: vendor.review_count || 0,
        min_price: vendor.min_price,
        max_price: vendor.max_price,
        is_verified: !!vendor.is_verified,
        category: vendor.category,
        city: vendor.city,
      });
    }
  };

  useEffect(() => {
    if (sessionStorage.getItem(DISMISS_KEY)) {
      setDismissed(true);
      return;
    }
    const cached = sessionStorage.getItem(CITY_KEY);
    if (cached) {
      setCityName(cached);
      setStatus('detected');
      fetchVendorsByCity(cached);
    } else {
      detectLocation();
    }
  }, []);

  const detectLocation = () => {
    if (!('geolocation' in navigator)) {
      setStatus('unavailable');
      return;
    }
    setStatus('detecting');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&zoom=10`
          );
          const data = await res.json();
          const city =
            data.address?.city ||
            data.address?.town ||
            data.address?.village ||
            data.address?.state_district ||
            data.address?.state ||
            '';
          if (city) {
            sessionStorage.setItem(CITY_KEY, city);
            setCityName(city);
            setStatus('detected');
            fetchVendorsByCity(city);
          } else {
            setStatus('unavailable');
          }
        } catch {
          setStatus('unavailable');
        }
      },
      () => setStatus('denied'),
      { timeout: 8000, maximumAge: 600000 }
    );
  };

  const fetchVendorsByCity = async (city: string) => {
    // Try exact city match first
    const { data: cityRow } = await supabase
      .from('cities')
      .select('id')
      .ilike('name', city)
      .maybeSingle();

    let query = supabase
      .from('vendors')
      .select('id, business_name, slug, cover_image_url, logo_url, rating, review_count, min_price, max_price, is_verified, category:categories(name), city:cities(name)')
      .eq('is_active', true)
      .eq('is_approved', true)
      .order('rating', { ascending: false })
      .limit(8);

    if (cityRow?.id) query = query.eq('city_id', cityRow.id);

    const { data } = await query;
    if (data) setVendors(data as unknown as Vendor[]);
  };

  const handleDismiss = () => {
    sessionStorage.setItem(DISMISS_KEY, '1');
    setDismissed(true);
  };

  if (dismissed) return null;
  if (status === 'idle' || status === 'denied' || status === 'unavailable') return null;
  if (status === 'detected' && vendors.length === 0) return null;

  return (
    <section className="py-16 bg-gradient-to-b from-muted/30 to-background">
      <div className="container mx-auto px-4">
        <div className="flex items-start justify-between mb-8 gap-4 flex-wrap">
          <div>
            <div className="inline-flex items-center gap-2 bg-accent/15 text-accent-foreground px-4 py-1.5 rounded-full text-sm font-medium mb-3">
              <Navigation className="h-4 w-4" />
              {status === 'detecting' ? 'Detecting your location...' : `Near ${cityName}`}
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-foreground">
              Vendors Near You
            </h2>
            <p className="text-muted-foreground mt-2 max-w-xl">
              {status === 'detected'
                ? `Top-rated wedding vendors in ${cityName} ready to make your day special`
                : 'Finding the best vendors in your area...'}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={handleDismiss} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {status === 'detecting' ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin mr-2" /> Locating you...
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {vendors.map(vendor => (
              <Link key={vendor.id} to={`/vendor/${vendor.slug}`} className="group">
                <Card className="overflow-hidden h-full hover:shadow-xl transition-all duration-300 group-hover:-translate-y-1">
                  <div className="relative h-44 bg-muted overflow-hidden">
                    <img
                      src={vendor.cover_image_url || vendor.logo_url || '/placeholder.svg'}
                      alt={vendor.business_name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                    {vendor.rating && vendor.rating >= 4 && (
                      <div className="absolute top-3 right-3 bg-background/90 backdrop-blur-sm rounded-full px-2 py-1 flex items-center gap-1 text-sm font-semibold">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {vendor.rating.toFixed(1)}
                      </div>
                    )}
                    <button
                      onClick={(e) => toggleCompare(e, vendor)}
                      className={`absolute top-3 left-3 p-2 rounded-full transition-all hover:scale-110 ${has(vendor.id) ? 'bg-primary text-primary-foreground' : 'bg-background/90 hover:bg-background text-primary'}`}
                      aria-label={has(vendor.id) ? 'Remove from compare' : 'Add to compare'}
                    >
                      {has(vendor.id) ? <Check className="h-3.5 w-3.5" /> : <GitCompareArrows className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <CardContent className="p-4 space-y-2">
                    <h3 className="font-semibold line-clamp-1 group-hover:text-primary transition-colors">
                      {vendor.business_name}
                    </h3>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {vendor.category && <Badge variant="secondary" className="text-xs">{vendor.category.name}</Badge>}
                      {vendor.city && (
                        <span className="flex items-center gap-0.5">
                          <MapPin className="h-3 w-3" />{vendor.city.name}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      {vendor.min_price ? (
                        <span className="text-sm font-semibold text-primary">
                          From ₹{vendor.min_price.toLocaleString('en-IN')}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Contact for price</span>
                      )}
                      <span className="text-xs text-muted-foreground">{vendor.review_count || 0} reviews</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
