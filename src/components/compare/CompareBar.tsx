import { Link } from 'react-router-dom';
import { X, GitCompareArrows, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCompare } from '@/hooks/useCompare';

export function CompareBar() {
  const { items, remove, clear } = useCompare();

  if (items.length === 0) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-md border-t shadow-2xl animate-slide-up">
      <div className="container py-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <GitCompareArrows className="h-4 w-4 text-primary" />
            Compare ({items.length})
          </div>

          <div className="flex items-center gap-2 flex-1 overflow-x-auto">
            {items.map(v => (
              <div
                key={v.id}
                className="relative flex items-center gap-2 bg-secondary/60 rounded-lg px-2 py-1.5 shrink-0"
              >
                <img
                  src={v.logo_url || v.cover_image_url || '/placeholder.svg'}
                  alt={v.business_name}
                  className="w-8 h-8 rounded object-cover"
                />
                <span className="text-xs font-medium max-w-[120px] truncate">{v.business_name}</span>
                <button
                  onClick={() => remove(v.id)}
                  className="text-muted-foreground hover:text-destructive p-0.5"
                  aria-label={`Remove ${v.business_name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-2 ml-auto">
            <Button variant="ghost" size="sm" onClick={clear}>
              <Trash2 className="h-4 w-4 mr-1" /> Clear
            </Button>
            <Button asChild size="sm" disabled={items.length < 2}>
              <Link to="/compare">Compare {items.length >= 2 ? 'Now' : `(min 2)`}</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
