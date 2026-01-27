import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function CTASection() {
  return (
    <section className="py-20 relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 burgundy-gradient" />
      <div className="absolute inset-0 hero-pattern opacity-30" />

      {/* Content */}
      <div className="container relative z-10">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 rounded-full text-white/90 text-sm mb-6">
            <Sparkles className="h-4 w-4" />
            <span>Join thousands of happy couples</span>
          </div>

          <h2 className="font-display text-3xl md:text-5xl font-bold text-white mb-6">
            Ready to Start Planning Your Dream Wedding?
          </h2>

          <p className="text-lg text-white/80 mb-8 max-w-2xl mx-auto">
            Create your free account today and connect with verified wedding vendors 
            in your city. Your perfect wedding is just a few clicks away.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              asChild
              size="lg"
              className="gold-gradient hover:opacity-90 text-primary-foreground font-semibold gap-2"
            >
              <Link to="/auth?tab=signup">
                Get Started Free
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/30 text-white hover:bg-white/10"
            >
              <Link to="/become-vendor">Become a Vendor</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
