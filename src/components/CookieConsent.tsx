import { useEffect, useState } from 'react';
import { Cookie, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

const STORAGE_KEY = 'cookie-consent-v1';

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const choice = localStorage.getItem(STORAGE_KEY);
    if (!choice) {
      const t = setTimeout(() => setVisible(true), 800);
      return () => clearTimeout(t);
    }
  }, []);

  const accept = () => {
    localStorage.setItem(STORAGE_KEY, 'accepted');
    setVisible(false);
  };

  const decline = () => {
    localStorage.setItem(STORAGE_KEY, 'declined');
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md z-50 animate-fade-in">
      <div className="bg-card border border-border rounded-xl shadow-2xl p-4 backdrop-blur-md">
        <div className="flex items-start gap-3">
          <div className="bg-primary/10 p-2 rounded-lg shrink-0">
            <Cookie className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-foreground text-sm mb-1">
              Cookies & Sessions
            </h3>
            <p className="text-xs text-muted-foreground mb-3">
              We use secure session storage to keep you signed in and remember your preferences (wishlist, comparisons). No third-party tracking.
            </p>
            <div className="flex gap-2">
              <Button size="sm" onClick={accept} className="flex-1">
                Accept
              </Button>
              <Button size="sm" variant="outline" onClick={decline} className="flex-1">
                Essential only
              </Button>
            </div>
          </div>
          <button
            onClick={decline}
            aria-label="Close"
            className="text-muted-foreground hover:text-foreground p-1"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
