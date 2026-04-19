import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Trash2, GitCompareArrows, Star, MapPin, Plus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useSavedComparisons } from '@/hooks/useSavedComparisons';
import { useCompare, CompareVendor } from '@/hooks/useCompare';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface VendorMini {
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

export function SavedComparisons() {
  const { items, loading, remove } = useSavedComparisons();
  const { clear, add } = useCompare();
  const [vendorMap, setVendorMap] = useState<Record<string, VendorMini>>({});
  const [loadingVendors, setLoadingVendors] = useState(false);

  useEffect(() => {
    const allIds = Array.from(new Set(items.flatMap(i => i.vendor_ids)));
    if (allIds.length === 0) {
      setVendorMap({});
      return;
    }
    setLoadingVendors(true);
    supabase
      .from('vendors')
      .select('id, business_name, slug, cover_image_url, logo_url, rating, review_count, min_price, max_price, is_verified, category:categories(name), city:cities(name)')
      .in('id', allIds)
      .then(({ data }) => {
        const map: Record<string, VendorMini> = {};
        (data as unknown as VendorMini[] || []).forEach(v => { map[v.id] = v; });
        setVendorMap(map);
        setLoadingVendors(false);
      });
  }, [items]);

  const loadIntoCompareBar = (vendorIds: string[], name: string) => {
    clear();
    let loaded = 0;
    vendorIds.forEach(id => {
      const v = vendorMap[id];
      if (v) {
        add({
          id: v.id,
          business_name: v.business_name,
          slug: v.slug,
          cover_image_url: v.cover_image_url,
          logo_url: v.logo_url,
          rating: v.rating || 0,
          review_count: v.review_count || 0,
          min_price: v.min_price,
          max_price: v.max_price,
          is_verified: !!v.is_verified,
          category: v.category,
          city: v.city,
        });
        loaded++;
      }
    });
    if (loaded > 0) {
      toast.success(`Loaded "${name}" into compare bar`);
    } else {
      toast.error('These vendors are no longer available');
    }
  };

  if (loading || loadingVendors) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-16 text-center">
          <GitCompareArrows className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
          <h3 className="font-semibold text-foreground mb-1">No saved comparisons yet</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Shortlist vendors and save them here to revisit later.
          </p>
          <Button asChild>
            <Link to="/vendors"><Plus className="h-4 w-4 mr-1" /> Browse Vendors</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {items.map((cmp) => {
        const validVendors = cmp.vendor_ids.map(id => vendorMap[id]).filter(Boolean);
        return (
          <Card key={cmp.id}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <CardTitle className="text-lg">{cmp.name}</CardTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Saved {new Date(cmp.created_at).toLocaleDateString()} · {cmp.vendor_ids.length} vendors
                  </p>
                  {cmp.notes && (
                    <p className="text-sm text-muted-foreground mt-2 italic">"{cmp.notes}"</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => loadIntoCompareBar(cmp.vendor_ids, cmp.name)}
                    disabled={validVendors.length < 2}
                    asChild={validVendors.length >= 2}
                  >
                    {validVendors.length >= 2 ? (
                      <Link
                        to="/compare"
                        onClick={() => loadIntoCompareBar(cmp.vendor_ids, cmp.name)}
                      >
                        <GitCompareArrows className="h-4 w-4 mr-1" /> Open
                      </Link>
                    ) : (
                      <span><GitCompareArrows className="h-4 w-4 mr-1" /> Open</span>
                    )}
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete "{cmp.name}"?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This shortlist will be removed permanently.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => remove(cmp.id)}>Delete</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {validVendors.map(v => (
                  <Link
                    key={v.id}
                    to={`/vendor/${v.slug}`}
                    className="group rounded-lg border border-border overflow-hidden hover:shadow-md transition-shadow bg-card"
                  >
                    <div className="aspect-video bg-muted overflow-hidden">
                      <img
                        src={v.cover_image_url || v.logo_url || '/placeholder.svg'}
                        alt={v.business_name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        loading="lazy"
                      />
                    </div>
                    <div className="p-2">
                      <p className="text-sm font-medium line-clamp-1 group-hover:text-primary transition-colors">
                        {v.business_name}
                      </p>
                      <div className="flex items-center justify-between text-xs text-muted-foreground mt-1">
                        <span className="flex items-center gap-0.5">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {v.rating?.toFixed(1) || '—'}
                        </span>
                        {v.city && (
                          <span className="flex items-center gap-0.5 truncate">
                            <MapPin className="h-3 w-3" /> {v.city.name}
                          </span>
                        )}
                      </div>
                      {v.min_price && (
                        <p className="text-xs font-semibold text-primary mt-1">
                          ₹{v.min_price.toLocaleString('en-IN')}
                        </p>
                      )}
                    </div>
                  </Link>
                ))}
                {cmp.vendor_ids.length > validVendors.length && (
                  <div className="flex items-center justify-center text-xs text-muted-foreground rounded-lg border border-dashed border-border p-3">
                    {cmp.vendor_ids.length - validVendors.length} unavailable
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
