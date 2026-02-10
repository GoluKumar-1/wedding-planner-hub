import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useScrollReveal } from '@/hooks/useScrollReveal';

export function CTASection() {
  const { ref, isVisible } = useScrollReveal();

  return (
    <section className="py-20 relative overflow-hidden">
      <div className="absolute inset-0 burgundy-gradient" />
      <div className="absolute inset-0 hero-pattern opacity-30" />

      {/* Floating orbs */}
      <div className="absolute top-10 left-[10%] w-32 h-32 bg-accent/10 rounded-full blur-3xl animate-float" />
      <div className="absolute bottom-10 right-[15%] w-24 h-24 bg-white/5 rounded-full blur-2xl animate-float-delayed" />

      <div className="container relative z-10">
        <div
          ref={ref}
          className="max-w-3xl mx-auto text-center"
          style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translateY(0) scale(1)' : 'translateY(40px) scale(0.95)',
            transition: 'all 0.8s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 rounded-full text-white/90 text-sm mb-6 animate-bounce-subtle">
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
              className="gold-gradient hover:opacity-90 text-primary-foreground font-semibold gap-2 hover:scale-105 transition-transform duration-300"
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
              className="border-white/30 text-white hover:bg-white/10 hover:scale-105 transition-transform duration-300"
            >
              <Link to="/become-vendor">Become a Vendor</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
