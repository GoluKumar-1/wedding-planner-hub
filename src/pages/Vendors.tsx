import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Filter, Search, MapPin, Star, Heart, Grid, List, SlidersHorizontal, GitCompareArrows, Check } from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Slider } from '@/components/ui/slider';
import { supabase } from '@/integrations/supabase/client';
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

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface City {
  id: string;
  name: string;
}

export default function Vendors() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const { add, remove, has } = useCompare();
  
  // Filters
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || '');
  const [selectedCity, setSelectedCity] = useState(searchParams.get('city') || '');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 1000000]);
  const [minRating, setMinRating] = useState(0);
  const [sortBy, setSortBy] = useState('rating');

  useEffect(() => {
    fetchCategories();
    fetchCities();
  }, []);

  useEffect(() => {
    fetchVendors();
  }, [selectedCategory, selectedCity, sortBy, minRating]);

  const fetchCategories = async () => {
    const { data } = await supabase.from('categories').select('id, name, slug').eq('is_active', true);
    if (data) setCategories(data);
  };

  const fetchCities = async () => {
    const { data } = await supabase.from('cities').select('id, name').eq('is_active', true);
    if (data) setCities(data);
  };

  const fetchVendors = async () => {
    setLoading(true);
    let query = supabase
      .from('vendors')
      .select(`
        id, business_name, slug, description, cover_image_url, logo_url,
        rating, review_count, min_price, max_price, is_verified,
        category:categories(name, slug),
        city:cities(name)
      `)
      .eq('is_active', true)
      .eq('is_approved', true);

    if (selectedCategory) {
      const cat = categories.find(c => c.slug === selectedCategory);
      if (cat) query = query.eq('category_id', cat.id);
    }

    if (selectedCity) {
      query = query.eq('city_id', selectedCity);
    }

    if (minRating > 0) {
      query = query.gte('rating', minRating);
    }

    if (sortBy === 'rating') {
      query = query.order('rating', { ascending: false });
    } else if (sortBy === 'reviews') {
      query = query.order('review_count', { ascending: false });
    } else if (sortBy === 'price-low') {
      query = query.order('min_price', { ascending: true });
    } else if (sortBy === 'price-high') {
      query = query.order('min_price', { ascending: false });
    }

    const { data, error } = await query;
    if (!error && data) {
      setVendors(data as Vendor[]);
    }
    setLoading(false);
  };

  const filteredVendors = vendors.filter(vendor => {
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        vendor.business_name.toLowerCase().includes(query) ||
        vendor.description?.toLowerCase().includes(query) ||
        vendor.category?.name.toLowerCase().includes(query)
      );
    }
    return true;
  });

  const formatPrice = (min: number | null, max: number | null) => {
    if (!min && !max) return 'Contact for price';
    if (min && max) return `₹${(min / 1000).toFixed(0)}K - ₹${(max / 1000).toFixed(0)}K`;
    if (min) return `From ₹${(min / 1000).toFixed(0)}K`;
    return `Up to ₹${(max! / 1000).toFixed(0)}K`;
  };

  const FiltersContent = () => (
    <div className="space-y-6">
      {/* Categories */}
      <div>
        <h4 className="font-medium mb-3">Categories</h4>
        <div className="space-y-2">
          {categories.map((cat) => (
            <div key={cat.id} className="flex items-center gap-2">
              <Checkbox
                id={cat.slug}
                checked={selectedCategory === cat.slug}
                onCheckedChange={(checked) => setSelectedCategory(checked ? cat.slug : '')}
              />
              <label htmlFor={cat.slug} className="text-sm cursor-pointer">
                {cat.name}
              </label>
            </div>
          ))}
        </div>
      </div>

      {/* Cities */}
      <div>
        <h4 className="font-medium mb-3">City</h4>
        <Select value={selectedCity || "all"} onValueChange={(val) => setSelectedCity(val === "all" ? "" : val)}>
          <SelectTrigger>
            <SelectValue placeholder="All Cities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Cities</SelectItem>
            {cities.map((city) => (
              <SelectItem key={city.id} value={city.id}>
                {city.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Rating */}
      <div>
        <h4 className="font-medium mb-3">Minimum Rating</h4>
        <div className="flex gap-2">
          {[0, 3, 3.5, 4, 4.5].map((rating) => (
            <Button
              key={rating}
              variant={minRating === rating ? 'default' : 'outline'}
              size="sm"
              onClick={() => setMinRating(rating)}
            >
              {rating === 0 ? 'All' : `${rating}+`}
            </Button>
          ))}
        </div>
      </div>

      {/* Clear Filters */}
      <Button
        variant="outline"
        className="w-full"
        onClick={() => {
          setSelectedCategory('');
          setSelectedCity('');
          setMinRating(0);
          setSearchQuery('');
        }}
      >
        Clear All Filters
      </Button>
    </div>
  );

  return (
    <Layout>
       <div className="bg-secondary/30 py-8 animate-fade-in">
        <div className="container">
           <h1 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-2 text-gradient">
            Find Wedding Vendors
          </h1>
          <p className="text-muted-foreground">
            Discover trusted wedding professionals for your special day
          </p>
        </div>
      </div>

      <div className="container py-8">
        <div className="flex gap-8">
          {/* Desktop Filters Sidebar */}
           <aside className="hidden lg:block w-64 shrink-0 animate-slide-in">
            <div className="sticky top-24 space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold flex items-center gap-2">
                  <Filter className="h-4 w-4" /> Filters
                </h3>
              </div>
              <FiltersContent />
            </div>
          </aside>

          {/* Main Content */}
          <div className="flex-1">
            {/* Search & Sort Bar */}
            <div className="flex flex-col sm:flex-row gap-4 mb-6">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Search vendors..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              <div className="flex gap-2">
                {/* Mobile Filters */}
                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="outline" className="lg:hidden">
                      <SlidersHorizontal className="h-4 w-4 mr-2" />
                      Filters
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left">
                    <SheetHeader>
                      <SheetTitle>Filters</SheetTitle>
                    </SheetHeader>
                    <div className="mt-6">
                      <FiltersContent />
                    </div>
                  </SheetContent>
                </Sheet>

                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="rating">Top Rated</SelectItem>
                    <SelectItem value="reviews">Most Reviews</SelectItem>
                    <SelectItem value="price-low">Price: Low to High</SelectItem>
                    <SelectItem value="price-high">Price: High to Low</SelectItem>
                  </SelectContent>
                </Select>

                <div className="hidden sm:flex border rounded-md">
                  <Button
                    variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                    size="icon"
                    onClick={() => setViewMode('grid')}
                  >
                    <Grid className="h-4 w-4" />
                  </Button>
                  <Button
                    variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                    size="icon"
                    onClick={() => setViewMode('list')}
                  >
                    <List className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Results Count */}
            <p className="text-sm text-muted-foreground mb-4">
              Showing {filteredVendors.length} vendors
            </p>

            {/* Vendors Grid/List */}
            {loading ? (
              <div className={`grid gap-6 ${viewMode === 'grid' ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3' : ''}`}>
                {[...Array(6)].map((_, i) => (
                   <Card key={i} className="animate-pulse shimmer">
                    <div className="h-48 bg-muted" />
                    <CardContent className="p-4 space-y-2">
                      <div className="h-4 bg-muted rounded w-3/4" />
                      <div className="h-3 bg-muted rounded w-1/2" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : filteredVendors.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground mb-4">No vendors found matching your criteria.</p>
                <Button onClick={() => {
                  setSelectedCategory('');
                  setSelectedCity('');
                  setSearchQuery('');
                }}>
                  Clear Filters
                </Button>
              </div>
            ) : (
              <div className={viewMode === 'grid' 
                ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6'
                : 'space-y-4'
              }>
                 {filteredVendors.map((vendor, index) => {
                  const inCompare = has(vendor.id);
                  return (
                  <div key={vendor.id} className="relative">
                    <Link to={`/vendor/${vendor.slug}`}>
                       <Card className={`group overflow-hidden card-hover hover-lift animate-slide-up ${viewMode === 'list' ? 'flex' : ''} stagger-${(index % 6) + 1}`}>
                        <div className={`relative overflow-hidden ${viewMode === 'list' ? 'w-48 shrink-0' : 'h-48'}`}>
                          <img
                            src={vendor.cover_image_url || vendor.logo_url || 'https://images.unsplash.com/photo-1519741497674-611481863552?w=600'}
                            alt={vendor.business_name}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                          <div className="absolute top-3 left-3 flex gap-2">
                            {vendor.is_verified && (
                              <Badge className="bg-accent text-accent-foreground">Verified</Badge>
                            )}
                          </div>
                          <button className="absolute top-3 right-3 p-2 rounded-full bg-white/90 hover:bg-white">
                            <Heart className="h-4 w-4 text-primary" />
                          </button>
                        </div>
                        <CardContent className="p-4 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-display text-lg font-semibold group-hover:text-primary transition-colors line-clamp-1">
                                {vendor.business_name}
                              </h3>
                              {vendor.category && (
                                <Badge variant="secondary" className="mt-1">{vendor.category.name}</Badge>
                              )}
                            </div>
                            <Badge className="bg-white/90 text-foreground font-semibold shrink-0">
                              {formatPrice(vendor.min_price, vendor.max_price)}
                            </Badge>
                          </div>
                          {vendor.city && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground mt-2">
                              <MapPin className="h-3 w-3" />
                              <span>{vendor.city.name}</span>
                            </div>
                          )}
                          {viewMode === 'list' && vendor.description && (
                            <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                              {vendor.description}
                            </p>
                          )}
                          <div className="flex items-center gap-2 mt-3">
                            <div className="flex items-center gap-1 px-2 py-1 bg-accent/10 rounded-full">
                              <Star className="h-3 w-3 fill-accent text-accent" />
                              <span className="text-sm font-medium">{vendor.rating.toFixed(1)}</span>
                            </div>
                            <span className="text-xs text-muted-foreground">
                              ({vendor.review_count} reviews)
                            </span>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                    <Button
                      type="button"
                      size="sm"
                      variant={inCompare ? 'default' : 'secondary'}
                      className="absolute bottom-3 right-3 h-8 gap-1 shadow-md z-10"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (inCompare) {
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
                      }}
                    >
                      {inCompare ? <><Check className="h-3.5 w-3.5" /> Comparing</> : <><GitCompareArrows className="h-3.5 w-3.5" /> Compare</>}
                    </Button>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
