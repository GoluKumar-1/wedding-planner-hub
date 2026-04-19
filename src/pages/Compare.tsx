import { Link } from 'react-router-dom';
import { ArrowLeft, Star, MapPin, Check, X, Trash2, BadgeCheck } from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useCompare } from '@/hooks/useCompare';
import { SaveComparisonDialog } from '@/components/compare/SaveComparisonDialog';

export default function Compare() {
  const { items, remove, clear } = useCompare();

  const formatPrice = (min: number | null, max: number | null) => {
    if (!min && !max) return 'Contact for price';
    if (min && max) return `₹${min.toLocaleString('en-IN')} - ₹${max.toLocaleString('en-IN')}`;
    if (min) return `From ₹${min.toLocaleString('en-IN')}`;
    return `Up to ₹${max!.toLocaleString('en-IN')}`;
  };

  const bestRating = Math.max(...items.map(v => v.rating || 0), 0);
  const bestPrice = Math.min(...items.filter(v => v.min_price).map(v => v.min_price!), Infinity);
  const mostReviews = Math.max(...items.map(v => v.review_count || 0), 0);

  return (
    <Layout>
      <div className="bg-secondary/30 py-8">
        <div className="container">
          <Button asChild variant="ghost" size="sm" className="mb-3">
            <Link to="/vendors"><ArrowLeft className="h-4 w-4 mr-1" /> Back to Vendors</Link>
          </Button>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="font-display text-3xl md:text-4xl font-bold text-foreground text-gradient">
                Compare Vendors
              </h1>
              <p className="text-muted-foreground mt-1">
                Side-by-side comparison of prices, ratings & features
              </p>
            </div>
            {items.length > 0 && (
              <div className="flex gap-2">
                <SaveComparisonDialog vendorIds={items.map(v => v.id)} />
                <Button variant="outline" onClick={clear}>
                  <Trash2 className="h-4 w-4 mr-1" /> Clear All
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="container py-8">
        {items.length === 0 ? (
          <Card className="p-12 text-center">
            <p className="text-muted-foreground mb-4">No vendors selected for comparison.</p>
            <Button asChild><Link to="/vendors">Browse Vendors</Link></Button>
          </Card>
        ) : items.length === 1 ? (
          <Card className="p-12 text-center">
            <p className="text-muted-foreground mb-4">Add at least one more vendor to start comparing.</p>
            <Button asChild><Link to="/vendors">Browse Vendors</Link></Button>
          </Card>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[700px]">
              <div
                className="grid gap-4"
                style={{ gridTemplateColumns: `180px repeat(${items.length}, minmax(220px, 1fr))` }}
              >
                {/* Header row */}
                <div />
                {items.map(v => (
                  <Card key={v.id} className="overflow-hidden relative">
                    <button
                      onClick={() => remove(v.id)}
                      className="absolute top-2 right-2 z-10 bg-background/80 backdrop-blur rounded-full p-1 hover:bg-destructive hover:text-destructive-foreground transition-colors"
                      aria-label="Remove"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    <div className="h-32 bg-muted overflow-hidden">
                      <img
                        src={v.cover_image_url || v.logo_url || '/placeholder.svg'}
                        alt={v.business_name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-3 space-y-1">
                      <h3 className="font-semibold line-clamp-1">{v.business_name}</h3>
                      {v.category && <Badge variant="secondary" className="text-xs">{v.category.name}</Badge>}
                      <Button asChild size="sm" variant="outline" className="w-full mt-2">
                        <Link to={`/vendor/${v.slug}`}>View Details</Link>
                      </Button>
                    </div>
                  </Card>
                ))}

                {/* Rating row */}
                <div className="font-semibold text-sm py-3 border-b flex items-center">Rating</div>
                {items.map(v => (
                  <div key={v.id} className="py-3 border-b flex items-center gap-1.5">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    <span className={`font-semibold ${v.rating === bestRating && bestRating > 0 ? 'text-primary' : ''}`}>
                      {v.rating?.toFixed(1) || '—'}
                    </span>
                    {v.rating === bestRating && bestRating > 0 && (
                      <Badge className="ml-1 text-xs bg-primary/10 text-primary hover:bg-primary/20">Best</Badge>
                    )}
                  </div>
                ))}

                {/* Reviews */}
                <div className="font-semibold text-sm py-3 border-b flex items-center">Reviews</div>
                {items.map(v => (
                  <div key={v.id} className="py-3 border-b flex items-center gap-2">
                    <span className={v.review_count === mostReviews && mostReviews > 0 ? 'font-semibold text-primary' : ''}>
                      {v.review_count || 0}
                    </span>
                    {v.review_count === mostReviews && mostReviews > 0 && (
                      <Badge className="text-xs bg-primary/10 text-primary hover:bg-primary/20">Most</Badge>
                    )}
                  </div>
                ))}

                {/* Starting Price */}
                <div className="font-semibold text-sm py-3 border-b flex items-center">Starting Price</div>
                {items.map(v => (
                  <div key={v.id} className="py-3 border-b flex items-center gap-2">
                    <span className={v.min_price === bestPrice && bestPrice !== Infinity ? 'font-semibold text-primary' : ''}>
                      {v.min_price ? `₹${v.min_price.toLocaleString('en-IN')}` : '—'}
                    </span>
                    {v.min_price === bestPrice && bestPrice !== Infinity && (
                      <Badge className="text-xs bg-primary/10 text-primary hover:bg-primary/20">Lowest</Badge>
                    )}
                  </div>
                ))}

                {/* Price Range */}
                <div className="font-semibold text-sm py-3 border-b flex items-center">Price Range</div>
                {items.map(v => (
                  <div key={v.id} className="py-3 border-b text-sm">
                    {formatPrice(v.min_price, v.max_price)}
                  </div>
                ))}

                {/* City */}
                <div className="font-semibold text-sm py-3 border-b flex items-center">Location</div>
                {items.map(v => (
                  <div key={v.id} className="py-3 border-b text-sm flex items-center gap-1">
                    {v.city ? (<><MapPin className="h-3.5 w-3.5 text-muted-foreground" />{v.city.name}</>) : '—'}
                  </div>
                ))}

                {/* Category */}
                <div className="font-semibold text-sm py-3 border-b flex items-center">Category</div>
                {items.map(v => (
                  <div key={v.id} className="py-3 border-b text-sm">
                    {v.category?.name || '—'}
                  </div>
                ))}

                {/* Verified */}
                <div className="font-semibold text-sm py-3 border-b flex items-center">Verified</div>
                {items.map(v => (
                  <div key={v.id} className="py-3 border-b">
                    {v.is_verified ? (
                      <Badge className="bg-green-500/10 text-green-600 hover:bg-green-500/20 gap-1">
                        <BadgeCheck className="h-3.5 w-3.5" /> Verified
                      </Badge>
                    ) : (
                      <X className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
