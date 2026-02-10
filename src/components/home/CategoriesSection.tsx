import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Building2, UtensilsCrossed, Camera, Sparkles, Palette, 
  Hand, Music, Calendar, Car, Mail, ArrowRight 
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useScrollReveal, useStaggerReveal } from '@/hooks/useScrollReveal';

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Building2, UtensilsCrossed, Camera, Sparkles, Palette,
  Hand, Music, Calendar, Car, Mail,
};

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  image_url: string | null;
}

export function CategoriesSection() {
  const [categories, setCategories] = useState<Category[]>([]);
  const { ref: headerRef, isVisible: headerVisible } = useScrollReveal();
  const { ref: gridRef, getDelay } = useStaggerReveal(10);

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('display_order');

    if (!error && data) {
      setCategories(data);
    }
  };

  const getCategoryImage = (slug: string) => {
    const images: Record<string, string> = {
      venues: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=600',
      catering: 'https://images.unsplash.com/photo-1555244162-803834f70033?w=600',
      photography: 'https://images.unsplash.com/photo-1606800052052-a08af7148866?w=600',
      decoration: 'https://images.unsplash.com/photo-1478146059778-acfa8d8b5fdb?w=600',
      makeup: 'https://images.unsplash.com/photo-1487412912498-0447578fcca8?w=600',
      mehendi: 'https://images.unsplash.com/photo-1595524231368-fa8c0e1ff58c?w=600',
      'dj-band': 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=600',
      'event-planners': 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=600',
      'car-rentals': 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=600',
      invitations: 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?w=600',
    };
    return images[slug] || 'https://images.unsplash.com/photo-1519741497674-611481863552?w=600';
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  };

  return (
    <section className="py-20 bg-secondary/50">
      <div className="container">
        <div
          ref={headerRef}
          className="text-center max-w-2xl mx-auto mb-12"
          style={{
            opacity: headerVisible ? 1 : 0,
            transform: headerVisible ? 'translateY(0)' : 'translateY(30px)',
            transition: 'all 0.7s ease-out',
          }}
        >
          <p className="text-primary font-medium tracking-wider uppercase text-sm mb-2">
            Our Services
          </p>
          <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-4 text-gradient animated-underline">
            Explore Wedding Categories
          </h2>
          <p className="text-muted-foreground">
            From stunning venues to exquisite catering, find everything you need to create 
            your perfect wedding day.
          </p>
        </div>

        <div ref={gridRef} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 md:gap-6">
          {categories.map((category, index) => {
            const IconComponent = iconMap[category.icon || 'Calendar'] || Calendar;
            return (
              <Link key={category.id} to={`/vendors?category=${category.slug}`}>
                <Card
                  className="group overflow-hidden card-hover border-0 shadow-md tilt-card spotlight-card"
                  style={getDelay(index)}
                  onMouseMove={handleMouseMove}
                >
                  <div className="relative h-32 md:h-40">
                    <img
                      src={category.image_url || getCategoryImage(category.slug)}
                      alt={category.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-primary/80 to-transparent" />
                    <div className="absolute bottom-0 left-0 right-0 p-4">
                      <div className="flex items-center gap-2 text-white">
                        <div className="p-1.5 rounded-full bg-accent/20 backdrop-blur-sm group-hover:scale-125 transition-transform duration-300">
                          <IconComponent className="h-4 w-4 text-accent" />
                        </div>
                        <span className="font-medium text-sm">{category.name}</span>
                      </div>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>

        <div className="text-center mt-8">
          <Link
            to="/categories"
            className="inline-flex items-center gap-2 text-primary font-medium hover:gap-3 transition-all animated-underline"
          >
            View All Categories
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
