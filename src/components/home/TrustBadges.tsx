import { Shield, Clock, Award, Headphones } from 'lucide-react';
import { useStaggerReveal } from '@/hooks/useScrollReveal';

const badges = [
  { icon: Shield, title: 'Verified Vendors', desc: 'Background-checked & reviewed' },
  { icon: Clock, title: 'Quick Response', desc: 'Average reply in under 2 hours' },
  { icon: Award, title: 'Best Price Guarantee', desc: 'Competitive rates assured' },
  { icon: Headphones, title: '24/7 Support', desc: 'Dedicated wedding experts' },
];

export function TrustBadges() {
  const { ref, getDelay } = useStaggerReveal(badges.length);

  return (
    <section className="py-12 border-y border-border/50 bg-card/50">
      <div ref={ref} className="container">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {badges.map((badge, i) => (
            <div
              key={badge.title}
              className="flex items-center gap-3 group cursor-default"
              style={getDelay(i)}
            >
              <div className="p-3 rounded-xl bg-primary/10 group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
                <badge.icon className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-sm text-foreground">{badge.title}</p>
                <p className="text-xs text-muted-foreground">{badge.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
