import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Edit2, Upload, Image as ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface HeroSlide {
  id: string;
  image_url: string;
  title: string | null;
  subtitle: string | null;
  display_order: number;
  is_active: boolean | null;
}

export function HeroSlideManagement() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<HeroSlide | null>(null);
  const [form, setForm] = useState({ title: '', subtitle: '', display_order: 0, is_active: true });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: slides = [], isLoading } = useQuery({
    queryKey: ['admin-hero-slides'],
    queryFn: async () => {
      const { data, error } = await (supabase.from('hero_slides' as any).select('*').order('display_order') as any);
      if (error) throw error;
      return (data || []) as HeroSlide[];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      setUploading(true);
      let imageUrl = editing?.image_url || '';

      if (imageFile) {
        const ext = imageFile.name.split('.').pop();
        const path = `slide-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from('hero-slides').upload(path, imageFile);
        if (upErr) throw upErr;
        const { data: { publicUrl } } = supabase.storage.from('hero-slides').getPublicUrl(path);
        imageUrl = publicUrl;
      }

      if (!imageUrl) throw new Error('Please upload an image');

      const payload = {
        image_url: imageUrl,
        title: form.title || null,
        subtitle: form.subtitle || null,
        display_order: form.display_order,
        is_active: form.is_active,
      };

      if (editing) {
        const { error } = await (supabase.from('hero_slides' as any).update(payload as any).eq('id', editing.id) as any);
        if (error) throw error;
      } else {
        const { error } = await (supabase.from('hero_slides' as any).insert(payload as any) as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-hero-slides'] });
      toast({ title: editing ? 'Slide updated' : 'Slide added' });
      setDialogOpen(false);
      setUploading(false);
      setImageFile(null);
    },
    onError: (err: any) => {
      toast({ variant: 'destructive', title: 'Error', description: err.message });
      setUploading(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase.from('hero_slides' as any).delete().eq('id', id) as any);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-hero-slides'] });
      toast({ title: 'Slide deleted' });
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ title: '', subtitle: '', display_order: slides.length, is_active: true });
    setImageFile(null);
    setDialogOpen(true);
  };

  const openEdit = (slide: HeroSlide) => {
    setEditing(slide);
    setForm({
      title: slide.title || '',
      subtitle: slide.subtitle || '',
      display_order: slide.display_order,
      is_active: slide.is_active ?? true,
    });
    setImageFile(null);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Hero Slides</h2>
        <Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" /> Add Slide</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {slides.map(slide => (
          <Card key={slide.id} className="overflow-hidden">
            <div className="relative h-40">
              <img src={slide.image_url} alt={slide.title || 'Slide'} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              <div className="absolute bottom-2 left-3 text-white">
                {slide.title && <p className="font-semibold text-sm">{slide.title}</p>}
                {slide.subtitle && <p className="text-xs opacity-80">{slide.subtitle}</p>}
              </div>
              {!slide.is_active && (
                <div className="absolute top-2 left-2 bg-destructive text-destructive-foreground text-xs px-2 py-0.5 rounded">Inactive</div>
              )}
            </div>
            <CardContent className="p-3 flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Order: {slide.display_order}</span>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" onClick={() => openEdit(slide)}><Edit2 className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" onClick={() => deleteMutation.mutate(slide.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit Slide' : 'Add Slide'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Image</Label>
              <input type="file" ref={fileInputRef} accept="image/*" className="hidden" onChange={e => setImageFile(e.target.files?.[0] || null)} />
              <Button variant="outline" className="w-full mt-1" onClick={() => fileInputRef.current?.click()}>
                <Upload className="h-4 w-4 mr-2" />
                {imageFile ? imageFile.name : editing ? 'Change Image' : 'Choose Image'}
              </Button>
            </div>
            <div><Label>Title (optional)</Label><Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></div>
            <div><Label>Subtitle (optional)</Label><Input value={form.subtitle} onChange={e => setForm(f => ({ ...f, subtitle: e.target.value }))} /></div>
            <div><Label>Display Order</Label><Input type="number" value={form.display_order} onChange={e => setForm(f => ({ ...f, display_order: parseInt(e.target.value) || 0 }))} /></div>
            <div className="flex items-center gap-2">
              <Switch checked={form.is_active} onCheckedChange={v => setForm(f => ({ ...f, is_active: v }))} />
              <Label>Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => saveMutation.mutate()} disabled={uploading || (!editing && !imageFile)}>
              {uploading ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
