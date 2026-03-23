import { useState } from 'react';
import { Layout } from '@/components/layout/Layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Loader2, Sparkles, Palette, Flower2, Shirt, ImageIcon } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface Theme {
  name: string;
  description: string;
  color_palette: string[];
  decoration_ideas: string[];
  outfit_suggestions: string;
  estimated_budget: string;
  best_season: string;
  image_url?: string | null;
}

export default function WeddingThemes() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [style, setStyle] = useState('');
  const [season, setSeason] = useState('');
  const [budget, setBudget] = useState('');
  const [preferences, setPreferences] = useState('');

  const generateThemes = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-theme-suggest', {
        body: { style, season, budget, preferences },
      });
      if (error) throw error;
      setThemes(data?.themes || []);
      if (!data?.themes?.length) {
        toast({ title: 'No themes generated', description: 'Try adjusting your preferences.' });
      }
    } catch (e) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to generate themes.' });
    }
    setLoading(false);
  };

  return (
    <Layout>
      <div className="min-h-screen bg-muted/30">
        <div className="bg-gradient-to-r from-primary to-primary/80 text-primary-foreground py-10">
          <div className="container mx-auto px-4">
            <h1 className="text-3xl md:text-4xl font-bold flex items-center gap-3">
              <Sparkles className="h-8 w-8" /> AI Wedding Theme Suggestions
            </h1>
            <p className="text-primary-foreground/80 mt-2 max-w-xl">
              Let AI inspire you with unique wedding themes, color palettes, decoration ideas, and AI-generated theme images
            </p>
          </div>
        </div>

        <div className="container mx-auto px-4 py-8 space-y-8">
          {/* Preferences Form */}
          <Card>
            <CardHeader>
              <CardTitle>Tell us your preferences</CardTitle>
              <CardDescription>The more details you share, the better our suggestions will be</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Wedding Style</Label>
                  <Select value={style} onValueChange={setStyle}>
                    <SelectTrigger><SelectValue placeholder="Select style" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="traditional">Traditional Indian</SelectItem>
                      <SelectItem value="modern">Modern & Minimalist</SelectItem>
                      <SelectItem value="royal">Royal & Grand</SelectItem>
                      <SelectItem value="rustic">Rustic & Natural</SelectItem>
                      <SelectItem value="destination">Destination Wedding</SelectItem>
                      <SelectItem value="fusion">Indo-Western Fusion</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Season</Label>
                  <Select value={season} onValueChange={setSeason}>
                    <SelectTrigger><SelectValue placeholder="Select season" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="winter">Winter (Nov-Feb)</SelectItem>
                      <SelectItem value="spring">Spring (Mar-May)</SelectItem>
                      <SelectItem value="monsoon">Monsoon (Jun-Aug)</SelectItem>
                      <SelectItem value="autumn">Autumn (Sep-Oct)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Budget Range</Label>
                  <Select value={budget} onValueChange={setBudget}>
                    <SelectTrigger><SelectValue placeholder="Select budget" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="under-5l">Under ₹5 Lakh</SelectItem>
                      <SelectItem value="5-15l">₹5-15 Lakh</SelectItem>
                      <SelectItem value="15-30l">₹15-30 Lakh</SelectItem>
                      <SelectItem value="30-50l">₹30-50 Lakh</SelectItem>
                      <SelectItem value="50l+">₹50 Lakh+</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Additional Preferences</Label>
                  <Input
                    value={preferences}
                    onChange={e => setPreferences(e.target.value)}
                    placeholder="e.g. floral, pastel colors, outdoor..."
                  />
                </div>
              </div>
              <Button onClick={generateThemes} disabled={loading} className="mt-6 gap-2">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {loading ? 'Generating themes & images...' : 'Generate Theme Ideas with AI Images'}
              </Button>
            </CardContent>
          </Card>

          {/* Results */}
          {themes.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {themes.map((theme, i) => (
                <Card key={i} className="overflow-hidden hover:shadow-lg transition-shadow">
                  {/* AI Generated Image */}
                  {theme.image_url ? (
                    <div className="relative w-full aspect-video overflow-hidden">
                      <img
                        src={theme.image_url}
                        alt={`${theme.name} wedding theme`}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 right-2">
                        <Badge className="bg-primary/90 text-primary-foreground text-xs gap-1">
                          <ImageIcon className="h-3 w-3" /> AI Generated
                        </Badge>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full aspect-video bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center">
                      <div className="text-center text-muted-foreground">
                        <ImageIcon className="h-10 w-10 mx-auto mb-2 opacity-40" />
                        <p className="text-xs">Image not available</p>
                      </div>
                    </div>
                  )}

                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2">
                      <Palette className="h-5 w-5 text-primary" />
                      {theme.name}
                    </CardTitle>
                    <CardDescription>{theme.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4 pt-0">
                    {/* Color Palette */}
                    <div>
                      <h4 className="text-sm font-medium mb-2 flex items-center gap-1">
                        <Palette className="h-3 w-3" /> Color Palette
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {theme.color_palette.map((color, j) => (
                          <Badge key={j} variant="outline" className="text-xs">{color}</Badge>
                        ))}
                      </div>
                    </div>

                    {/* Decoration Ideas */}
                    <div>
                      <h4 className="text-sm font-medium mb-2 flex items-center gap-1">
                        <Flower2 className="h-3 w-3" /> Decoration Ideas
                      </h4>
                      <ul className="text-sm text-muted-foreground space-y-1">
                        {theme.decoration_ideas.map((idea, j) => (
                          <li key={j} className="flex items-start gap-2">
                            <span className="text-accent mt-1">•</span> {idea}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Outfit */}
                    <div>
                      <h4 className="text-sm font-medium mb-1 flex items-center gap-1">
                        <Shirt className="h-3 w-3" /> Outfit Suggestions
                      </h4>
                      <p className="text-sm text-muted-foreground">{theme.outfit_suggestions}</p>
                    </div>

                    <div className="flex justify-between text-xs text-muted-foreground pt-2 border-t">
                      <span>💰 {theme.estimated_budget}</span>
                      <span>🌿 Best in: {theme.best_season}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
