import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Star, CheckCircle, MessageSquare } from 'lucide-react';
import { format } from 'date-fns';

interface Review {
  id: string;
  rating: number;
  title: string | null;
  content: string | null;
  is_verified: boolean | null;
  created_at: string;
  profile: {
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

interface VendorReviewsProps {
  vendorId: string;
}

export function VendorReviews({ vendorId }: VendorReviewsProps) {
  const { data: reviews, isLoading } = useQuery({
    queryKey: ['vendor-reviews', vendorId],
    queryFn: async () => {
      // Fetch reviews
      const { data: reviewsData, error } = await supabase
        .from('reviews')
        .select('id, rating, title, content, is_verified, created_at, user_id')
        .eq('vendor_id', vendorId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch profiles for review authors
      const userIds = reviewsData.map((r) => r.user_id);
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('user_id, full_name, avatar_url')
        .in('user_id', userIds);

      const profileMap = new Map(
        profilesData?.map((p) => [p.user_id, { full_name: p.full_name, avatar_url: p.avatar_url }]) || []
      );

      return reviewsData.map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title,
        content: r.content,
        is_verified: r.is_verified,
        created_at: r.created_at,
        profile: profileMap.get(r.user_id) || null,
      })) as Review[];
    },
    enabled: !!vendorId,
  });

  const { data: stats } = useQuery({
    queryKey: ['vendor-review-stats', vendorId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reviews')
        .select('rating')
        .eq('vendor_id', vendorId);

      if (error) throw error;

      const total = data.length;
      const average = total > 0 
        ? data.reduce((sum, r) => sum + r.rating, 0) / total 
        : 0;
      
      const distribution = [5, 4, 3, 2, 1].map((star) => ({
        star,
        count: data.filter((r) => r.rating === star).length,
        percentage: total > 0 
          ? (data.filter((r) => r.rating === star).length / total) * 100 
          : 0,
      }));

      return { total, average, distribution };
    },
    enabled: !!vendorId,
  });

  const renderStars = (rating: number) => {
    return (
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`h-4 w-4 ${
              star <= rating
                ? 'fill-yellow-400 text-yellow-400'
                : 'text-muted-foreground'
            }`}
          />
        ))}
      </div>
    );
  };

  const getInitials = (name: string | null) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map((n) => n.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  return (
     <div className="space-y-6 animate-fade-in">
      {/* Rating Summary */}
      {stats && stats.total > 0 && (
         <Card className="hover-lift">
          <CardHeader>
             <CardTitle className="flex items-center gap-2">
               <Star className="h-5 w-5 text-accent fill-accent" />
               Customer Reviews
             </CardTitle>
            <CardDescription>
              Based on {stats.total} review{stats.total !== 1 ? 's' : ''}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row gap-8">
              {/* Overall Rating */}
               <div className="flex flex-col items-center justify-center p-6 bg-gradient-to-br from-accent/10 to-accent/5 rounded-xl">
                 <div className="text-5xl font-bold text-gradient">{stats.average.toFixed(1)}</div>
                <div className="flex gap-1 mt-2">
                  {renderStars(Math.round(stats.average))}
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  {stats.total} review{stats.total !== 1 ? 's' : ''}
                </p>
              </div>

              {/* Rating Distribution */}
              <div className="flex-1 space-y-2">
                {stats.distribution.map(({ star, count, percentage }) => (
                  <div key={star} className="flex items-center gap-2">
                    <span className="text-sm w-8">{star} ★</span>
                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-yellow-400 rounded-full transition-all"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <span className="text-sm text-muted-foreground w-8">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Reviews List */}
      {!reviews || reviews.length === 0 ? (
         <Card className="animate-slide-up">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <MessageSquare className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Reviews Yet</h3>
            <p className="text-muted-foreground text-center">
              Be the first to share your experience with this vendor.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
           {reviews.map((review, index) => (
             <Card key={review.id} className={`hover-lift animate-slide-up stagger-${(index % 5) + 1}`}>
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="bg-primary/10 text-primary">
                      {getInitials(review.profile?.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                      <span className="font-medium">
                        {review.profile?.full_name || 'Anonymous'}
                      </span>
                      <div className="flex items-center gap-2">
                        {renderStars(review.rating)}
                        {review.is_verified && (
                          <Badge variant="secondary" className="text-xs gap-1">
                            <CheckCircle className="h-3 w-3" />
                            Verified Booking
                          </Badge>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {format(new Date(review.created_at), 'MMMM d, yyyy')}
                    </p>
                    {review.title && (
                      <h4 className="font-medium mt-3">{review.title}</h4>
                    )}
                    {review.content && (
                      <p className="text-muted-foreground mt-1">{review.content}</p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
