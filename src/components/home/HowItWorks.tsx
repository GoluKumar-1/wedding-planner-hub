import { Search, CalendarCheck, Heart, PartyPopper } from 'lucide-react';
import { useStaggerReveal, useScrollReveal } from '@/hooks/useScrollReveal';

const steps = [
  {
    icon: Search,
    title: 'Search & Discover',
    description: 'Browse through our curated list of verified wedding vendors in your city.',
  },
  {
    icon: Heart,
    title: 'Compare & Shortlist',
    description: 'View portfolios, read reviews, and add your favorites to wishlist.',
  },
  {
    icon: CalendarCheck,
    title: 'Book & Confirm',
    description: 'Send inquiries, discuss details, and confirm your bookings.',
  },
  {
    icon: PartyPopper,
    title: 'Celebrate',
    description: 'Enjoy your perfect wedding day with trusted professionals.',
  },
];

export function HowItWorks() {
  const { ref: headerRef, isVisible: headerVisible } = useScrollReveal();
  const { ref: stepsRef, getDelay } = useStaggerReveal(steps.length);

  return (
    <section className="py-20 bg-gradient-to-b from-background to-secondary/30">
      <div className="container">
        <div
          ref={headerRef}
          className="text-center max-w-2xl mx-auto mb-16"
          style={{
            opacity: headerVisible ? 1 : 0,
            transform: headerVisible ? 'translateY(0)' : 'translateY(30px)',
            transition: 'all 0.7s ease-out',
          }}
        >
          <p className="text-primary font-medium tracking-wider uppercase text-sm mb-2">
            Simple & Easy
          </p>
          <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-4">
            How It Works
          </h2>
          <p className="text-muted-foreground">
            Planning your dream wedding has never been easier. Follow these simple steps 
            to find and book the perfect vendors.
          </p>
        </div>

        <div ref={stepsRef} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {steps.map((step, index) => (
            <div
              key={step.title}
              className="relative text-center group"
              style={getDelay(index)}
            >
              {index < steps.length - 1 && (
                <div className="hidden lg:block absolute top-12 left-[60%] w-[80%] h-0.5 bg-gradient-to-r from-primary/30 to-primary/10" />
              )}
              
              <div className="relative inline-flex mb-6">
                <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-all group-hover:scale-110 duration-300">
                  <step.icon className="h-10 w-10 text-primary" />
                </div>
                <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full gold-gradient flex items-center justify-center text-sm font-bold text-primary-foreground animate-bounce-subtle">
                  {index + 1}
                </div>
              </div>
              
              <h3 className="font-display text-xl font-semibold text-foreground mb-2">
                {step.title}
              </h3>
              <p className="text-muted-foreground text-sm">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
