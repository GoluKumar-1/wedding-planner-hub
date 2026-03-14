import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MapPin, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';

interface City {
  id: string;
  name: string;
  state: string | null;
}

interface Area {
  id: string;
  city_id: string;
  name: string;
}

interface HeroSlide {
  id: string;
  image_url: string;
  title: string | null;
  subtitle: string | null;
}

export function HeroSection() {
  const [cities, setCities] = useState<City[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedArea, setSelectedArea] = useState('');
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scrollY, setScrollY] = useState(0);
  const heroRef = useRef<HTMLElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const defaultImage = 'https://images.unsplash.com/photo-1519741497674-611481863552?w=1920&q=80';

  useEffect(() => {
    fetchCities();
    fetchAreas();
    fetchSlides();

    const handleScroll = () => {
      if (heroRef.current) {
        const rect = heroRef.current.getBoundingClientRect();
        if (rect.bottom > 0) setScrollY(window.scrollY);
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCityDropdownOpen(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Auto-slide
  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const fetchCities = async () => {
    const { data } = await supabase.from('cities').select('id, name, state').eq('is_active', true).order('name');
    if (data) setCities(data);
  };

  const fetchAreas = async () => {
    const { data } = await (supabase.from('areas' as any).select('id, city_id, name').eq('is_active', true).order('name') as any);
    if (data) setAreas(data as Area[]);
  };

  const fetchSlides = async () => {
    const { data } = await (supabase.from('hero_slides' as any).select('*').eq('is_active', true).order('display_order') as any);
    if (data && data.length > 0) setSlides(data as HeroSlide[]);
  };

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (selectedCity) params.set('city', selectedCity);
    if (searchQuery) params.set('q', searchQuery);
    navigate(`/vendors?${params.toString()}`);
  };

  const selectedCityObj = cities.find(c => c.id === selectedCity);
  const cityAreas = areas.filter(a => a.city_id === selectedCity);
  const bgImage = slides.length > 0 ? slides[currentSlide]?.image_url : defaultImage;

  return (
    <section ref={heroRef} className="relative min-h-[80vh] flex items-center justify-center overflow-hidden">
      {/* Parallax Background with slide transition */}
      {slides.length > 0 ? (
        slides.map((slide, idx) => (
          <div
            key={slide.id}
            className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-opacity duration-1000"
            style={{
              backgroundImage: `url('${slide.image_url}')`,
              opacity: idx === currentSlide ? 1 : 0,
              transform: `translateY(${scrollY * 0.5}px) scale(${1 + scrollY * 0.0005})`,
            }}
          />
        ))
      ) : (
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat will-change-transform"
          style={{
            backgroundImage: `url('${defaultImage}')`,
            transform: `translateY(${scrollY * 0.5}px) scale(${1 + scrollY * 0.0005})`,
          }}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-primary/60 via-primary/40 to-primary/70" />
      <div className="absolute inset-0 hero-pattern" />

      {/* Floating Decorative Elements */}
      <div className="absolute top-20 left-10 w-20 h-20 bg-accent/20 rounded-full blur-2xl animate-float" style={{ transform: `translateY(${scrollY * -0.2}px)` }} />
      <div className="absolute bottom-40 right-20 w-32 h-32 bg-primary/20 rounded-full blur-3xl animate-float-delayed" style={{ transform: `translateY(${scrollY * -0.3}px)` }} />

      {/* Slide indicators */}
      {slides.length > 1 && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 flex gap-2 z-20">
          {slides.map((_, idx) => (
            <button
              key={idx}
              className={`w-2 h-2 rounded-full transition-all ${idx === currentSlide ? 'w-8 bg-white' : 'bg-white/50'}`}
              onClick={() => setCurrentSlide(idx)}
            />
          ))}
        </div>
      )}

      {/* Content */}
      <div className="relative z-10 container px-4 text-center" style={{ transform: `translateY(${scrollY * 0.2}px)` }}>
        <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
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
              {/* Nested City/Area Selector */}
              <div className="flex-1 relative" ref={dropdownRef}>
                <button
                  type="button"
                  className="flex items-center gap-2 w-full h-12 px-3 border rounded-md bg-background text-left text-sm"
                  onClick={() => setCityDropdownOpen(!cityDropdownOpen)}
                >
                  <MapPin className="h-4 w-4 text-primary shrink-0" />
                  <span className={selectedCityObj ? 'text-foreground' : 'text-muted-foreground'}>
                    {selectedCityObj
                      ? `${selectedCityObj.name}${selectedArea ? ` → ${areas.find(a => a.id === selectedArea)?.name}` : ''}`
                      : 'Select City & Area'}
                  </span>
                  <ChevronDown className="h-4 w-4 ml-auto text-muted-foreground" />
                </button>

                {cityDropdownOpen && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-popover border rounded-md shadow-lg z-50 max-h-64 overflow-auto">
                    <button
                      className="w-full text-left px-3 py-2 text-sm hover:bg-muted"
                      onClick={() => { setSelectedCity(''); setSelectedArea(''); setCityDropdownOpen(false); }}
                    >
                      All Cities
                    </button>
                    {cities.map(city => {
                      const cAreas = areas.filter(a => a.city_id === city.id);
                      return (
                        <div key={city.id}>
                          <button
                            className={`w-full text-left px-3 py-2 text-sm font-medium hover:bg-muted flex items-center justify-between ${selectedCity === city.id ? 'bg-primary/10 text-primary' : ''}`}
                            onClick={() => {
                              setSelectedCity(city.id);
                              setSelectedArea('');
                              if (cAreas.length === 0) setCityDropdownOpen(false);
                            }}
                          >
                            {city.name}{city.state && `, ${city.state}`}
                            {cAreas.length > 0 && <ChevronDown className="h-3 w-3" />}
                          </button>
                          {selectedCity === city.id && cAreas.length > 0 && (
                            <div className="bg-muted/30">
                              {cAreas.map(area => (
                                <button
                                  key={area.id}
                                  className={`w-full text-left pl-8 pr-3 py-1.5 text-sm hover:bg-muted ${selectedArea === area.id ? 'text-primary font-medium' : ''}`}
                                  onClick={() => { setSelectedArea(area.id); setCityDropdownOpen(false); }}
                                >
                                  {area.name}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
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

              <Button
                size="lg"
                className="h-12 px-8 gold-gradient hover:opacity-90 text-primary-foreground font-semibold group"
                onClick={handleSearch}
              >
                <span className="group-hover:scale-110 transition-transform inline-block">Search</span>
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
              <span className="text-muted-foreground">Popular:</span>
              {['Wedding Venues', 'Photographers', 'Caterers', 'Makeup Artists'].map((term, i) => (
                <button
                  key={term}
                  onClick={() => { setSearchQuery(term); handleSearch(); }}
                  className="px-3 py-1 bg-secondary rounded-full hover:bg-primary hover:text-primary-foreground transition-all duration-300 hover:scale-105"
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
              <div key={stat.label} className="text-center hover-scale group" style={{ animation: `slideUp 0.6s ease-out ${0.5 + index * 0.1}s both` }}>
                <p className="font-display text-3xl md:text-4xl font-bold text-accent group-hover:scale-110 transition-transform">{stat.value}</p>
                <p className="text-sm text-white/80">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce">
        <ChevronDown className="h-8 w-8 text-white/60" />
      </div>
    </section>
  );
}
