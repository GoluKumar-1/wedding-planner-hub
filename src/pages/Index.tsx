import { Layout } from '@/components/layout/Layout';
import { HeroSection } from '@/components/home/HeroSection';
import { TrustBadges } from '@/components/home/TrustBadges';
import { CategoriesSection } from '@/components/home/CategoriesSection';
import { TopRatedVendors } from '@/components/home/TopRatedVendors';
import { FeaturedVendors } from '@/components/home/FeaturedVendors';
import { HowItWorks } from '@/components/home/HowItWorks';
import { WeddingCountdown } from '@/components/home/WeddingCountdown';
import { TestimonialsSection } from '@/components/home/TestimonialsSection';
import { CTASection } from '@/components/home/CTASection';

const Index = () => {
  return (
    <Layout>
      <HeroSection />
      <TrustBadges />
      <CategoriesSection />
      <TopRatedVendors />
      <FeaturedVendors />
      <HowItWorks />
      <WeddingCountdown />
      <TestimonialsSection />
      <CTASection />
    </Layout>
  );
};

export default Index;
