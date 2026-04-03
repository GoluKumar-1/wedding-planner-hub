import { useState, useEffect } from 'react';
import {
  Crown, Star, Zap, CheckCircle, ArrowRight, Sparkles, Shield, TrendingUp,
  Image as ImageIcon, Package, Eye, MessageSquare, BarChart3
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface PlanUpgradeProps {
  vendorId: string;
}

export interface PlanConfig {
  id: string;
  name: string;
  price: number;
  period: string;
  features: string[];
  limits: {
    galleryImages: number;
    packages: number;
    featuredBadge: boolean;
    prioritySearch: boolean;
    analytics: boolean;
    socialPromo: boolean;
    dedicatedManager: boolean;
    homepageFeature: boolean;
  };
  highlighted: boolean;
  icon: typeof Zap;
}

export const PLANS: PlanConfig[] = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    period: 'forever',
    features: [
      'Basic listing',
      '5 gallery images',
      '2 packages',
      'Community support',
    ],
    limits: {
      galleryImages: 5,
      packages: 2,
      featuredBadge: false,
      prioritySearch: false,
      analytics: false,
      socialPromo: false,
      dedicatedManager: false,
      homepageFeature: false,
    },
    highlighted: false,
    icon: Zap,
  },
  {
    id: 'basic',
    name: 'Basic',
    price: 999,
    period: 'month',
    features: [
      'Enhanced listing',
      '15 gallery images',
      '5 packages',
      'Standard support',
      'Basic analytics',
    ],
    limits: {
      galleryImages: 15,
      packages: 5,
      featuredBadge: false,
      prioritySearch: false,
      analytics: true,
      socialPromo: false,
      dedicatedManager: false,
      homepageFeature: false,
    },
    highlighted: false,
    icon: Zap,
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 2499,
    period: 'month',
    features: [
      'Featured listing badge',
      'Priority search ranking',
      '50 gallery images',
      '10 packages',
      'Lead analytics dashboard',
      'Priority support',
    ],
    limits: {
      galleryImages: 50,
      packages: 10,
      featuredBadge: true,
      prioritySearch: true,
      analytics: true,
      socialPromo: false,
      dedicatedManager: false,
      homepageFeature: false,
    },
    highlighted: true,
    icon: Star,
  },
  {
    id: 'elite',
    name: 'Elite',
    price: 4999,
    period: 'month',
    features: [
      'Homepage feature',
      'Top search ranking',
      'Unlimited gallery',
      'Unlimited packages',
      'Advanced analytics',
      'Dedicated account manager',
      'Social media promotion',
    ],
    limits: {
      galleryImages: 999,
      packages: 999,
      featuredBadge: true,
      prioritySearch: true,
      analytics: true,
      socialPromo: true,
      dedicatedManager: true,
      homepageFeature: true,
    },
    highlighted: false,
    icon: Crown,
  },
];

export function PlanUpgrade({ vendorId }: PlanUpgradeProps) {
  const [currentPlan, setCurrentPlan] = useState<string>('free');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchSubscription();
  }, [vendorId]);

  const fetchSubscription = async () => {
    const { data } = await supabase
      .from('vendor_subscriptions')
      .select('plan, status, expires_at')
      .eq('vendor_id', vendorId)
      .maybeSingle();

    if (data && data.status === 'active') {
      // Check expiry
      if (data.expires_at && new Date(data.expires_at) < new Date()) {
        setCurrentPlan('free');
      } else {
        setCurrentPlan(data.plan);
      }
    }
    setLoading(false);
  };

  const handleUpgrade = async (plan: PlanConfig) => {
    if (plan.id === 'free' || plan.id === currentPlan) return;

    setProcessing(plan.id);

    try {
      // Create Razorpay order via edge function
      const { data: orderData, error: orderError } = await supabase.functions.invoke('razorpay-payment', {
        body: {
          action: 'create-subscription-order',
          vendorId,
          planId: plan.id,
          amount: plan.price,
        },
      });

      if (orderError) throw new Error(orderError.message);

      // Open Razorpay checkout
      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: 'INR',
        name: 'Sadi Wallah',
        description: `${plan.name} Plan Subscription`,
        order_id: orderData.orderId,
        handler: async (response: any) => {
          try {
            const { error: verifyError } = await supabase.functions.invoke('razorpay-payment', {
              body: {
                action: 'verify-subscription',
                vendorId,
                planId: plan.id,
                amount: plan.price,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              },
            });

            if (verifyError) throw verifyError;

            toast({
              title: '🎉 Plan Upgraded!',
              description: `You're now on the ${plan.name} plan. Enjoy your new features!`,
            });

            setCurrentPlan(plan.id);
            // Update vendor featured status
            if (plan.limits.featuredBadge) {
              await supabase.from('vendors').update({ is_featured: true }).eq('id', vendorId);
            }
          } catch (err: any) {
            toast({ variant: 'destructive', title: 'Verification Failed', description: err.message });
          }
        },
        prefill: {},
        theme: { color: '#dc2626' },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.open();
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Payment Failed', description: err.message });
    } finally {
      setProcessing(null);
    }
  };

  const currentPlanConfig = PLANS.find(p => p.id === currentPlan) || PLANS[0];
  const currentPlanIndex = PLANS.findIndex(p => p.id === currentPlan);

  if (loading) {
    return <div className="animate-pulse h-96 bg-muted rounded-lg" />;
  }

  return (
    <div className="space-y-8">
      {/* Current Plan Banner */}
      <Card className="bg-gradient-to-r from-primary/10 to-accent/10 border-primary/20">
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <currentPlanConfig.icon className="h-5 w-5 text-primary" />
                <h3 className="font-bold text-lg">Current Plan: {currentPlanConfig.name}</h3>
              </div>
              <p className="text-sm text-muted-foreground">
                {currentPlan === 'free'
                  ? 'Upgrade to unlock more features and grow your business'
                  : `You have access to ${currentPlanConfig.limits.galleryImages === 999 ? 'unlimited' : currentPlanConfig.limits.galleryImages} gallery images and ${currentPlanConfig.limits.packages === 999 ? 'unlimited' : currentPlanConfig.limits.packages} packages`}
              </p>
            </div>
            <Badge variant="secondary" className="self-start gap-1 text-sm px-3 py-1">
              <Sparkles className="h-3 w-3" />
              {currentPlanConfig.name} Plan
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Feature Comparison */}
      <div>
        <h3 className="text-xl font-bold mb-2 flex items-center gap-2">
          <Crown className="h-5 w-5 text-accent" />
          Upgrade Your Listing
        </h3>
        <p className="text-muted-foreground mb-6">
          Get more visibility and leads with our premium plans
        </p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        {PLANS.map((plan, i) => {
          const isCurrent = plan.id === currentPlan;
          const isDowngrade = i < currentPlanIndex;

          return (
            <Card
              key={plan.id}
              className={`relative overflow-hidden transition-all hover:shadow-lg ${
                plan.highlighted ? 'border-primary shadow-lg ring-2 ring-primary/20' : ''
              } ${isCurrent ? 'ring-2 ring-green-500/30 border-green-500' : ''}`}
            >
              {plan.highlighted && !isCurrent && (
                <div className="absolute top-0 right-0 bg-primary text-primary-foreground text-xs px-3 py-1 rounded-bl-lg font-medium">
                  Most Popular
                </div>
              )}
              {isCurrent && (
                <div className="absolute top-0 right-0 bg-green-600 text-white text-xs px-3 py-1 rounded-bl-lg font-medium">
                  Current Plan
                </div>
              )}
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <plan.icon className={`h-5 w-5 ${isCurrent ? 'text-green-600' : 'text-primary'}`} />
                  {plan.name}
                </CardTitle>
                <div className="mt-2">
                  {plan.price === 0 ? (
                    <span className="text-2xl font-bold">Free</span>
                  ) : (
                    <>
                      <span className="text-2xl font-bold">₹{plan.price.toLocaleString()}</span>
                      <span className="text-muted-foreground text-sm">/{plan.period}</span>
                    </>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 mb-6">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm">
                      <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full gap-2"
                  variant={isCurrent ? 'outline' : plan.highlighted ? 'default' : 'outline'}
                  disabled={isCurrent || isDowngrade || !!processing}
                  onClick={() => handleUpgrade(plan)}
                >
                  {processing === plan.id ? (
                    'Processing...'
                  ) : isCurrent ? (
                    'Current Plan'
                  ) : isDowngrade ? (
                    'Included'
                  ) : (
                    <>
                      Upgrade Now
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Plan Limits Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            Feature Comparison
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 pr-4 font-medium">Feature</th>
                  {PLANS.map(p => (
                    <th key={p.id} className={`text-center py-3 px-2 font-medium ${p.id === currentPlan ? 'text-primary' : ''}`}>
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { label: 'Gallery Images', key: 'galleryImages', format: (v: number) => v === 999 ? '∞' : v },
                  { label: 'Packages', key: 'packages', format: (v: number) => v === 999 ? '∞' : v },
                  { label: 'Featured Badge', key: 'featuredBadge', format: (v: boolean) => v ? '✓' : '—' },
                  { label: 'Priority Search', key: 'prioritySearch', format: (v: boolean) => v ? '✓' : '—' },
                  { label: 'Analytics', key: 'analytics', format: (v: boolean) => v ? '✓' : '—' },
                  { label: 'Social Promotion', key: 'socialPromo', format: (v: boolean) => v ? '✓' : '—' },
                  { label: 'Dedicated Manager', key: 'dedicatedManager', format: (v: boolean) => v ? '✓' : '—' },
                  { label: 'Homepage Feature', key: 'homepageFeature', format: (v: boolean) => v ? '✓' : '—' },
                ].map(row => (
                  <tr key={row.key} className="border-b last:border-0">
                    <td className="py-3 pr-4 text-muted-foreground">{row.label}</td>
                    {PLANS.map(p => (
                      <td key={p.id} className={`text-center py-3 px-2 ${p.id === currentPlan ? 'font-semibold text-primary' : ''}`}>
                        {row.format((p.limits as any)[row.key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Tips */}
      <Card className="bg-gradient-to-r from-primary/5 to-accent/5 border-primary/20">
        <CardContent className="pt-6">
          <h4 className="font-semibold mb-3 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Why Upgrade?
          </h4>
          <div className="grid md:grid-cols-2 gap-3 text-sm text-muted-foreground">
            <div className="flex items-start gap-2">
              <Eye className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              Premium vendors get 3x more profile views
            </div>
            <div className="flex items-start gap-2">
              <MessageSquare className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              Featured listings receive 5x more inquiries
            </div>
            <div className="flex items-start gap-2">
              <TrendingUp className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              Elite vendors see 40% higher booking conversion
            </div>
            <div className="flex items-start gap-2">
              <Shield className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              Priority support means faster issue resolution
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
