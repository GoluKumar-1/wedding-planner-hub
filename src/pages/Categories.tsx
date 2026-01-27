import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Building2, UtensilsCrossed, Camera, Sparkles, Palette, 
  Hand, Music, Calendar, Car, Mail, ArrowRight 
} from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';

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

export default function Categories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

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
    setLoading(false);
  };

  const getCategoryImage = (slug: string) => {
    const images: Record<string, string> = {
      venues: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=800',
      catering: 'https://images.unsplash.com/photo-1555244162-803834f70033?w=800',
      photography: 'https://images.unsplash.com/photo-1606800052052-a08af7148866?w=800',
      decoration: 'https://images.unsplash.com/photo-1478146059778-acfa8d8b5fdb?w=800',
      makeup: 'https://images.unsplash.com/photo-1487412912498-0447578fcca8?w=800',
      mehendi: 'https://images.unsplash.com/photo-1595524231368-fa8c0e1ff58c?w=800',
      'dj-band': 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800',
      'event-planners': 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=800',
      'car-rentals': 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=800',
      invitations: 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?w=800',
    };
    return images[slug] || 'https://images.unsplash.com/photo-1519741497674-611481863552?w=800';
  };

  return (
    <Layout>
      {/* Hero */}
      <section className="py-16 bg-gradient-to-b from-secondary/50 to-background">
        <div className="container text-center">
          <h1 className="font-display text-4xl md:text-5xl font-bold text-foreground mb-4">
            Wedding Categories
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Explore our comprehensive range of wedding services. From stunning venues 
            to exquisite catering, find everything you need for your perfect day.
          </p>
        </div>
      </section>

      {/* Categories Grid */}
      <section className="py-16">
        <div className="container">
          {loading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <Card key={i} className="animate-pulse">
                  <div className="h-48 bg-muted" />
                  <CardContent className="pt-4">
                    <div className="h-4 bg-muted rounded w-1/2 mb-2" />
                    <div className="h-3 bg-muted rounded w-3/4" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {categories.map((category) => {
                const IconComponent = iconMap[category.icon || 'Calendar'] || Calendar;
                return (
                  <Link key={category.id} to={`/vendors?category=${category.slug}`}>
                    <Card className="group overflow-hidden card-hover h-full">
                      <div className="relative h-48 overflow-hidden">
                        <img
                          src={category.image_url || getCategoryImage(category.slug)}
                          alt={category.name}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
                        <div className="absolute bottom-4 left-4 right-4">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-full bg-white/20 backdrop-blur-sm">
                              <IconComponent className="h-5 w-5 text-white" />
                            </div>
                            <h3 className="font-display text-xl font-semibold text-white">
                              {category.name}
                            </h3>
                          </div>
                        </div>
                      </div>
                      <CardContent className="pt-4">
                        <p className="text-muted-foreground text-sm line-clamp-2 mb-3">
                          {category.description || `Find the best ${category.name.toLowerCase()} vendors for your wedding.`}
                        </p>
                        <div className="flex items-center text-primary font-medium text-sm group-hover:gap-2 transition-all">
                          Explore Vendors <ArrowRight className="h-4 w-4 ml-1" />
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-secondary/50">
        <div className="container text-center">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-4">
            Can't Find What You're Looking For?
          </h2>
          <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
            We're constantly adding new categories and vendors. Let us know what you need!
          </p>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 text-primary font-medium hover:underline"
          >
            Contact Us <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </Layout>
  );
}
