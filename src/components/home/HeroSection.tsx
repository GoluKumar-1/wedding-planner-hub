import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MapPin, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';

interface City {
  id: string;
  name: string;
  state: string | null;
}

export function HeroSection() {
  const [cities, setCities] = useState<City[]>([]);
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [scrollY, setScrollY] = useState(0);
  const heroRef = useRef<HTMLElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchCities();
    
    const handleScroll = () => {
      if (heroRef.current) {
        const rect = heroRef.current.getBoundingClientRect();
        if (rect.bottom > 0) {
          setScrollY(window.scrollY);
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const fetchCities = async () => {
    const { data, error } = await supabase
      .from('cities')
      .select('id, name, state')
      .eq('is_active', true)
      .order('name');

    if (!error && data) {
      setCities(data);
    }
  };

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (selectedCity) params.set('city', selectedCity);
    if (searchQuery) params.set('q', searchQuery);
    navigate(`/vendors?${params.toString()}`);
  };

  return (
    <section ref={heroRef} className="relative min-h-[80vh] flex items-center justify-center overflow-hidden">
      {/* Parallax Background */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat will-change-transform"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1519741497674-611481863552?w=1920&q=80')`,
          transform: `translateY(${scrollY * 0.5}px) scale(${1 + scrollY * 0.0005})`,
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-primary/60 via-primary/40 to-primary/70" />
        <div className="absolute inset-0 hero-pattern" />
      </div>

      {/* Floating Decorative Elements */}
      <div 
        className="absolute top-20 left-10 w-20 h-20 bg-accent/20 rounded-full blur-2xl animate-float"
        style={{ transform: `translateY(${scrollY * -0.2}px)` }}
      />
      <div 
        className="absolute bottom-40 right-20 w-32 h-32 bg-primary/20 rounded-full blur-3xl animate-float-delayed"
        style={{ transform: `translateY(${scrollY * -0.3}px)` }}
      />
      <div 
        className="absolute top-1/3 right-1/4 w-16 h-16 bg-accent/30 rounded-full blur-xl animate-pulse-slow"
        style={{ transform: `translateY(${scrollY * -0.15}px)` }}
      />

      {/* Content */}
      <div 
        className="relative z-10 container px-4 text-center"
        style={{ transform: `translateY(${scrollY * 0.2}px)` }}
      >
        <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
          {/* Heading */}
          <div className="space-y-4">
            <p className="text-accent font-medium tracking-wider uppercase text-sm md:text-base animate-slide-down">
              India's Premier Wedding Planning Platform
            </p>
            <h1 className="font-display text-4xl md:text-6xl lg:text-7xl font-bold text-white leading-tight">
              <span className="inline-block animate-slide-up stagger-1">Plan Your Dream</span>
              <span className="block text-gold-gradient animate-scale-in stagger-2">Wedding</span>
            </h1>
            <p className="text-lg md:text-xl text-white/90 max-w-2xl mx-auto animate-fade-in stagger-3">
              Discover trusted vendors, create unforgettable moments, and celebrate love 
              with India's most comprehensive wedding planning platform.
            </p>
          </div>

          {/* Search Bar */}
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl p-4 md:p-6 shadow-2xl max-w-3xl mx-auto animate-slide-up stagger-4 hover:shadow-accent/20 hover:shadow-3xl transition-shadow duration-500">
            <div className="flex flex-col md:flex-row gap-4">
              {/* City Selector */}
              <div className="flex-1">
                <Select value={selectedCity} onValueChange={setSelectedCity}>
                  <SelectTrigger className="h-12 text-left">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-primary" />
                      <SelectValue placeholder="Select City" />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    {cities.map((city) => (
                      <SelectItem key={city.id} value={city.id}>
                        {city.name}{city.state && `, ${city.state}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Search Input */}
              <div className="flex-[2] relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Search vendors, venues, services..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-12 pl-10"
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                />
              </div>

              {/* Search Button */}
              <Button
                size="lg"
                className="h-12 px-8 gold-gradient hover:opacity-90 text-primary-foreground font-semibold group"
                onClick={handleSearch}
              >
                <span className="group-hover:scale-110 transition-transform inline-block">Search</span>
              </Button>
            </div>

            {/* Popular Searches */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
              <span className="text-muted-foreground">Popular:</span>
              {['Wedding Venues', 'Photographers', 'Caterers', 'Makeup Artists'].map((term, i) => (
                <button
                  key={term}
                  onClick={() => {
                    setSearchQuery(term);
                    handleSearch();
                  }}
                  className="px-3 py-1 bg-secondary rounded-full hover:bg-primary hover:text-primary-foreground transition-all duration-300 hover:scale-105 hover:shadow-md"
                  style={{ animationDelay: `${i * 100}ms` }}
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          {/* Stats */}
          <div className="flex flex-wrap justify-center gap-8 md:gap-16 text-white pt-8">
            {[
              { value: '5000+', label: 'Verified Vendors' },
              { value: '10000+', label: 'Happy Couples' },
              { value: '50+', label: 'Cities' },
              { value: '4.8★', label: 'Average Rating' },
            ].map((stat, index) => (
              <div 
                key={stat.label} 
                className="text-center hover-scale group"
                style={{ 
                  animation: `slideUp 0.6s ease-out ${0.5 + index * 0.1}s both`,
                  transform: `translateY(${scrollY * (0.1 + index * 0.02)}px)` 
                }}
              >
                <p className="font-display text-3xl md:text-4xl font-bold text-accent group-hover:scale-110 transition-transform">{stat.value}</p>
                <p className="text-sm text-white/80">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Scroll Indicator */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce">
        <ChevronDown className="h-8 w-8 text-white/60" />
      </div>
    </section>
  );
}
