import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp, Search } from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';

interface FAQ {
  id: string;
  question: string;
  answer: string;
  category: string | null;
}

export default function FAQPage() {
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [loading, setLoading] = useState(true);
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchFaqs();
  }, []);

  const fetchFaqs = async () => {
    const { data, error } = await supabase
      .from('faqs')
      .select('*')
      .eq('is_active', true)
      .order('display_order');

    if (!error && data) {
      setFaqs(data);
    }
    setLoading(false);
  };

  const filteredFaqs = faqs.filter(faq => 
    faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
    faq.answer.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const categories = [...new Set(faqs.map(f => f.category).filter(Boolean))];

  const groupedFaqs = categories.reduce((acc, category) => {
    acc[category!] = filteredFaqs.filter(f => f.category === category);
    return acc;
  }, {} as Record<string, FAQ[]>);

  const uncategorized = filteredFaqs.filter(f => !f.category);

  return (
    <Layout>
      {/* Hero */}
      <section className="py-16 bg-gradient-to-b from-secondary/50 to-background">
        <div className="container text-center">
          <h1 className="font-display text-4xl md:text-5xl font-bold text-foreground mb-4">
            Frequently Asked Questions
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-8">
            Find answers to common questions about wedding planning with Sadi Wallah.
          </p>
          
          {/* Search */}
          <div className="max-w-md mx-auto relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search FAQs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="py-16">
        <div className="container max-w-3xl">
          {loading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="py-6">
                    <div className="h-4 bg-muted rounded w-3/4" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : filteredFaqs.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground mb-4">No FAQs found matching your search.</p>
              <Button onClick={() => setSearchQuery('')}>Clear Search</Button>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Categorized FAQs */}
              {Object.entries(groupedFaqs).map(([category, categoryFaqs]) => (
                categoryFaqs.length > 0 && (
                  <div key={category}>
                    <h2 className="font-display text-xl font-semibold text-primary mb-4">
                      {category}
                    </h2>
                    <div className="space-y-3">
                      {categoryFaqs.map((faq) => (
                        <Card key={faq.id} className="overflow-hidden">
                          <button
                            className="w-full text-left p-4 flex items-center justify-between hover:bg-muted/50 transition-colors"
                            onClick={() => setOpenFaq(openFaq === faq.id ? null : faq.id)}
                          >
                            <span className="font-medium pr-4">{faq.question}</span>
                            {openFaq === faq.id ? (
                              <ChevronUp className="h-5 w-5 shrink-0 text-muted-foreground" />
                            ) : (
                              <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground" />
                            )}
                          </button>
                          {openFaq === faq.id && (
                            <div className="px-4 pb-4 text-muted-foreground">
                              {faq.answer}
                            </div>
                          )}
                        </Card>
                      ))}
                    </div>
                  </div>
                )
              ))}

              {/* Uncategorized FAQs */}
              {uncategorized.length > 0 && (
                <div>
                  {categories.length > 0 && (
                    <h2 className="font-display text-xl font-semibold text-primary mb-4">
                      General
                    </h2>
                  )}
                  <div className="space-y-3">
                    {uncategorized.map((faq) => (
                      <Card key={faq.id} className="overflow-hidden">
                        <button
                          className="w-full text-left p-4 flex items-center justify-between hover:bg-muted/50 transition-colors"
                          onClick={() => setOpenFaq(openFaq === faq.id ? null : faq.id)}
                        >
                          <span className="font-medium pr-4">{faq.question}</span>
                          {openFaq === faq.id ? (
                            <ChevronUp className="h-5 w-5 shrink-0 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground" />
                          )}
                        </button>
                        {openFaq === faq.id && (
                          <div className="px-4 pb-4 text-muted-foreground">
                            {faq.answer}
                          </div>
                        )}
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Still have questions */}
          <Card className="mt-12 bg-primary/5 border-primary/20">
            <CardContent className="py-8 text-center">
              <h3 className="font-display text-xl font-semibold mb-2">Still have questions?</h3>
              <p className="text-muted-foreground mb-4">
                Can't find the answer you're looking for? Our team is here to help.
              </p>
              <Button asChild>
                <Link to="/contact">Contact Us</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>
    </Layout>
  );
}
