import { useState, useEffect } from 'react';
import { Calendar, Heart, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useScrollReveal } from '@/hooks/useScrollReveal';

export function WeddingCountdown() {
  const [weddingDate, setWeddingDate] = useState('');
  const [countdown, setCountdown] = useState<{ days: number; hours: number; minutes: number; seconds: number } | null>(null);
  const { ref, isVisible } = useScrollReveal();

  useEffect(() => {
    const saved = localStorage.getItem('weddingDate');
    if (saved) {
      setWeddingDate(saved);
    }
  }, []);

  useEffect(() => {
    if (!weddingDate) {
      setCountdown(null);
      return;
    }
    localStorage.setItem('weddingDate', weddingDate);

    const tick = () => {
      const diff = new Date(weddingDate).getTime() - Date.now();
      if (diff <= 0) { setCountdown(null); return; }
      setCountdown({
        days: Math.floor(diff / 86400000),
        hours: Math.floor((diff % 86400000) / 3600000),
        minutes: Math.floor((diff % 3600000) / 60000),
        seconds: Math.floor((diff % 60000) / 1000),
      });
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [weddingDate]);

  return (
    <section className="py-16 bg-gradient-to-r from-primary/5 via-accent/5 to-primary/5 overflow-hidden">
      <div
        ref={ref}
        className="container max-w-4xl mx-auto text-center"
        style={{
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translateY(0) scale(1)' : 'translateY(40px) scale(0.95)',
          transition: 'all 0.8s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-accent/10 rounded-full text-accent text-sm mb-4">
          <Sparkles className="h-4 w-4" />
          <span className="font-medium">Wedding Countdown</span>
        </div>

        <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-3">
          Counting Down to Your <span className="text-gold-gradient">Big Day</span>
        </h2>
        <p className="text-muted-foreground mb-8 max-w-lg mx-auto">
          Set your wedding date and watch the excitement build!
        </p>

        {!countdown ? (
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-center max-w-md mx-auto">
            <div className="relative flex-1 w-full">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="date"
                value={weddingDate}
                onChange={(e) => setWeddingDate(e.target.value)}
                className="pl-10"
                min={new Date().toISOString().split('T')[0]}
              />
            </div>
            <Button className="gold-gradient text-primary-foreground gap-2 shrink-0">
              <Heart className="h-4 w-4" /> Set Date
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex justify-center gap-4 md:gap-8">
              {[
                { value: countdown.days, label: 'Days' },
                { value: countdown.hours, label: 'Hours' },
                { value: countdown.minutes, label: 'Minutes' },
                { value: countdown.seconds, label: 'Seconds' },
              ].map((item, i) => (
                <div
                  key={item.label}
                  className="text-center group"
                  style={{
                    animationDelay: `${i * 100}ms`,
                    animation: 'slideUp 0.5s ease-out both',
                  }}
                >
                  <div className="w-16 h-16 md:w-24 md:h-24 rounded-2xl bg-card shadow-lg border border-border flex items-center justify-center group-hover:shadow-xl group-hover:scale-105 transition-all duration-300">
                    <span className="font-display text-2xl md:text-4xl font-bold text-primary">
                      {item.value}
                    </span>
                  </div>
                  <p className="text-xs md:text-sm text-muted-foreground mt-2 font-medium">{item.label}</p>
                </div>
              ))}
            </div>
            <button
              onClick={() => { setWeddingDate(''); localStorage.removeItem('weddingDate'); }}
              className="text-sm text-muted-foreground hover:text-primary transition-colors underline"
            >
              Change date
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
