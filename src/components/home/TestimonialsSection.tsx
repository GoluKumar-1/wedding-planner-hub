import { useState } from 'react';
import { Star, ChevronLeft, ChevronRight, Quote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useScrollReveal } from '@/hooks/useScrollReveal';

const testimonials = [
  {
    id: 1,
    name: 'Priya & Rahul',
    location: 'Mumbai',
    date: 'December 2024',
    rating: 5,
    image: 'https://images.unsplash.com/photo-1591604466107-ec97de577aff?w=200',
    content: 'Sadi Wallah made our wedding planning so seamless! We found the perfect venue and photographer through their platform. The vendor quality is outstanding.',
  },
  {
    id: 2,
    name: 'Anjali & Vikram',
    location: 'Delhi',
    date: 'November 2024',
    rating: 5,
    image: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?w=200',
    content: 'From catering to decoration, every vendor we booked through Sadi Wallah exceeded our expectations. Our guests are still talking about the food!',
  },
  {
    id: 3,
    name: 'Neha & Arjun',
    location: 'Jaipur',
    date: 'October 2024',
    rating: 5,
    image: 'https://images.unsplash.com/photo-1604608672516-f1b9b1b5b0f0?w=200',
    content: 'The real-time chat feature helped us coordinate with multiple vendors efficiently. Highly recommend for anyone planning their wedding!',
  },
  {
    id: 4,
    name: 'Meera & Karthik',
    location: 'Bangalore',
    date: 'September 2024',
    rating: 5,
    image: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=200',
    content: 'We had a destination wedding in Udaipur and found amazing local vendors through Sadi Wallah. The platform made remote planning possible!',
  },
];

export function TestimonialsSection() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const { ref, isVisible } = useScrollReveal();

  const next = () => setCurrentIndex((prev) => (prev + 1) % testimonials.length);
  const prev = () => setCurrentIndex((prev) => (prev - 1 + testimonials.length) % testimonials.length);

  return (
    <section className="py-20 bg-primary/5">
      <div className="container">
        <div
          ref={ref}
          className="text-center max-w-2xl mx-auto mb-12"
          style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translateY(0)' : 'translateY(30px)',
            transition: 'all 0.7s ease-out',
          }}
        >
          <p className="text-primary font-medium tracking-wider uppercase text-sm mb-2">
            Testimonials
          </p>
          <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-4">
            Love Stories We've Helped Create
          </h2>
          <p className="text-muted-foreground">
            Hear from couples who found their perfect wedding vendors through Sadi Wallah.
          </p>
        </div>

        <div className="relative max-w-4xl mx-auto">
          <Button
            variant="outline"
            size="icon"
            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-4 z-10 rounded-full shadow-lg hidden md:flex hover:scale-110 transition-transform"
            onClick={prev}
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-4 z-10 rounded-full shadow-lg hidden md:flex hover:scale-110 transition-transform"
            onClick={next}
          >
            <ChevronRight className="h-5 w-5" />
          </Button>

          <Card className="overflow-hidden shadow-xl hover-glow transition-all duration-500">
            <CardContent className="p-8 md:p-12">
              <div
                key={currentIndex}
                className="flex flex-col md:flex-row gap-8 items-center"
                style={{
                  animation: 'slideUp 0.5s ease-out both',
                }}
              >
                <div className="relative shrink-0">
                  <div className="w-32 h-32 md:w-40 md:h-40 rounded-full overflow-hidden ring-4 ring-accent/30 hover:ring-accent/60 transition-all duration-300">
                    <img
                      src={testimonials[currentIndex].image}
                      alt={testimonials[currentIndex].name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="absolute -bottom-2 -right-2 p-2 rounded-full bg-accent text-accent-foreground animate-bounce-subtle">
                    <Quote className="h-5 w-5" />
                  </div>
                </div>

                <div className="flex-1 text-center md:text-left">
                  <div className="flex justify-center md:justify-start gap-1 mb-4">
                    {[...Array(testimonials[currentIndex].rating)].map((_, i) => (
                      <Star
                        key={i}
                        className="h-5 w-5 fill-accent text-accent"
                        style={{ animation: `scale-in 0.3s ease-out ${i * 80}ms both` }}
                      />
                    ))}
                  </div>

                  <p className="text-lg md:text-xl text-foreground/90 italic leading-relaxed mb-6">
                    "{testimonials[currentIndex].content}"
                  </p>

                  <div>
                    <p className="font-display text-xl font-semibold text-primary">
                      {testimonials[currentIndex].name}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {testimonials[currentIndex].location} • {testimonials[currentIndex].date}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-center gap-2 mt-6">
            {testimonials.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentIndex(index)}
                className={`h-2 rounded-full transition-all duration-300 ${
                  index === currentIndex
                    ? 'w-8 bg-primary'
                    : 'w-2 bg-primary/30 hover:bg-primary/50'
                }`}
              />
            ))}
          </div>

          <div className="flex justify-center gap-4 mt-4 md:hidden">
            <Button variant="outline" size="sm" onClick={prev}>
              <ChevronLeft className="h-4 w-4 mr-1" /> Previous
            </Button>
            <Button variant="outline" size="sm" onClick={next}>
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
