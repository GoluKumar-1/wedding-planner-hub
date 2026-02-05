import { Link } from 'react-router-dom';
 import { Heart, Users, Star, Award, ArrowRight, Loader2 } from 'lucide-react';
 import { useQuery } from '@tanstack/react-query';
import { Layout } from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
 import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
 import { supabase } from '@/integrations/supabase/client';

const stats = [
  { icon: Users, value: '10,000+', label: 'Happy Couples' },
  { icon: Star, value: '5,000+', label: 'Verified Vendors' },
  { icon: Heart, value: '50+', label: 'Cities Covered' },
  { icon: Award, value: '4.8', label: 'Average Rating' },
];

const values = [
  {
    title: 'Trust & Transparency',
    description: 'We verify every vendor to ensure you work with trusted professionals.',
  },
  {
    title: 'Customer First',
    description: 'Your dream wedding is our priority. We\'re here to support you every step of the way.',
  },
  {
    title: 'Quality Assurance',
    description: 'We maintain high standards for all vendors on our platform.',
  },
  {
    title: 'Innovation',
    description: 'We continuously improve our platform to make wedding planning easier.',
  },
];

export default function About() {
   const { data: teamMembers, isLoading: loadingTeam } = useQuery({
     queryKey: ['public-team-members'],
     queryFn: async () => {
       const { data, error } = await supabase
         .from('team_members')
         .select('*')
         .eq('is_active', true)
         .order('display_order', { ascending: true });

       if (error) throw error;
       return data;
     },
   });

   const getInitials = (name: string) => {
     return name
       .split(' ')
       .map((n) => n.charAt(0))
       .join('')
       .toUpperCase()
       .slice(0, 2);
   };

  return (
    <Layout>
      {/* Hero */}
       <section className="relative py-20 overflow-hidden animate-fade-in">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/90 to-primary/70" />
        <div
          className="absolute inset-0 bg-cover bg-center opacity-20"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1519741497674-611481863552?w=1920')`,
          }}
        />
        <div className="container relative z-10 text-white">
          <div className="max-w-3xl">
            <h1 className="font-display text-4xl md:text-5xl lg:text-6xl font-bold mb-6">
              Making Wedding Dreams Come True
            </h1>
            <p className="text-lg md:text-xl text-white/90 mb-8">
              Sadi Wallah is India's premier wedding planning platform, connecting couples 
              with the best vendors to create unforgettable celebrations.
            </p>
            <Button asChild size="lg" className="gold-gradient hover:opacity-90 text-primary-foreground">
              <Link to="/vendors" className="gap-2">
                Explore Vendors <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Stats */}
       <section className="py-16 bg-secondary/50 animate-fade-in">
        <div className="container">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat) => (
               <div key={stat.label} className="text-center hover-scale">
                <div className="inline-flex p-3 rounded-full bg-primary/10 mb-4">
                  <stat.icon className="h-8 w-8 text-primary" />
                </div>
                <p className="font-display text-3xl md:text-4xl font-bold text-primary">
                  {stat.value}
                </p>
                <p className="text-muted-foreground">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Our Story */}
      <section className="py-20">
        <div className="container">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <p className="text-primary font-medium tracking-wider uppercase text-sm mb-2">
                Our Story
              </p>
              <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-6">
                Born from a Passion for Perfect Weddings
              </h2>
              <div className="space-y-4 text-muted-foreground">
                <p>
                  Sadi Wallah was founded in 2020 with a simple mission: to make wedding 
                  planning stress-free and enjoyable for every couple in India.
                </p>
                <p>
                  We noticed how difficult it was for couples to find reliable vendors, 
                  compare prices, and coordinate their dream wedding. Traditional methods 
                  were time-consuming and often frustrating.
                </p>
                <p>
                  That's why we created a comprehensive platform that brings together the 
                  best wedding vendors, verified and vetted, all in one place. From intimate 
                  ceremonies to grand celebrations, we're here to help you create the 
                  wedding you've always dreamed of.
                </p>
              </div>
            </div>
            <div className="relative">
              <img
                src="https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=800"
                alt="Wedding celebration"
                className="rounded-2xl shadow-2xl"
              />
              <div className="absolute -bottom-6 -left-6 bg-white rounded-xl shadow-lg p-6">
                <p className="font-display text-3xl font-bold text-primary">5+ Years</p>
                <p className="text-muted-foreground">of Excellence</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Our Values */}
       <section className="py-20 bg-secondary/30 animate-fade-in">
        <div className="container">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-primary font-medium tracking-wider uppercase text-sm mb-2">
              Our Values
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground">
              What We Stand For
            </h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((value) => (
              <Card key={value.title} className="text-center card-hover">
                <CardContent className="pt-6">
                  <div className="w-12 h-12 rounded-full gold-gradient mx-auto mb-4 flex items-center justify-center">
                    <Heart className="h-6 w-6 text-primary-foreground" />
                  </div>
                  <h3 className="font-display text-lg font-semibold mb-2">{value.title}</h3>
                  <p className="text-sm text-muted-foreground">{value.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Team */}
       <section className="py-20 animate-fade-in">
        <div className="container">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-primary font-medium tracking-wider uppercase text-sm mb-2">
              Our Team
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-4">
              Meet the People Behind Sadi Wallah
            </h2>
            <p className="text-muted-foreground">
              A passionate team dedicated to making your wedding planning journey 
              as smooth and enjoyable as possible.
            </p>
          </div>
           {loadingTeam ? (
             <div className="flex justify-center py-12">
               <Loader2 className="h-8 w-8 animate-spin text-primary" />
             </div>
           ) : teamMembers && teamMembers.length > 0 ? (
             <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
               {teamMembers.map((member) => (
                 <Card key={member.id} className="overflow-hidden card-hover text-center group">
                   <div className="aspect-square overflow-hidden bg-muted">
                     {member.photo_url ? (
                       <img
                         src={member.photo_url}
                         alt={member.name}
                         className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                       />
                     ) : (
                       <div className="w-full h-full flex items-center justify-center">
                         <Avatar className="h-32 w-32">
                           <AvatarFallback className="text-4xl bg-primary text-primary-foreground">
                             {getInitials(member.name)}
                           </AvatarFallback>
                         </Avatar>
                       </div>
                     )}
                   </div>
                   <CardContent className="pt-4">
                     <h3 className="font-display text-lg font-semibold">{member.name}</h3>
                     <p className="text-sm text-muted-foreground">{member.position}</p>
                   </CardContent>
                 </Card>
               ))}
             </div>
           ) : (
             <div className="text-center py-12">
               <p className="text-muted-foreground">Team members coming soon!</p>
             </div>
           )}
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 burgundy-gradient text-white">
        <div className="container text-center">
          <h2 className="font-display text-3xl md:text-4xl font-bold mb-4">
            Ready to Start Planning?
          </h2>
          <p className="text-white/90 mb-8 max-w-2xl mx-auto">
            Join thousands of happy couples who found their perfect wedding vendors on Sadi Wallah.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button asChild size="lg" className="gold-gradient hover:opacity-90 text-primary-foreground">
              <Link to="/vendors">Find Vendors</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-white/30 text-white hover:bg-white/10">
              <Link to="/contact">Contact Us</Link>
            </Button>
          </div>
        </div>
      </section>
    </Layout>
  );
}
