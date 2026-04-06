import { useState, useEffect, useRef } from 'react';
import { Upload, Trash2, Image as ImageIcon, Plus, Crown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { PLANS } from './PlanUpgrade';

interface GalleryManagementProps {
  vendorId: string;
}

interface GalleryImage {
  id: string;
  image_url: string;
  caption: string | null;
  display_order: number | null;
}

export function GalleryManagement({ vendorId }: GalleryManagementProps) {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleteImage, setDeleteImage] = useState<GalleryImage | null>(null);
  const [editCaption, setEditCaption] = useState<{ id: string; caption: string } | null>(null);
  const [currentPlan, setCurrentPlan] = useState('free');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const planConfig = PLANS.find(p => p.id === currentPlan) || PLANS[0];
  const imageLimit = planConfig.limits.galleryImages;
  const isAtLimit = images.length >= imageLimit;

  useEffect(() => {
    fetchGallery();
    fetchPlan();
  }, [vendorId]);

  const fetchGallery = async () => {
    try {
      const { data, error } = await supabase
        .from('vendor_gallery')
        .select('*')
        .eq('vendor_id', vendorId)
        .order('display_order', { ascending: true });

      if (error) throw error;
      setImages(data || []);
    } catch (error) {
      console.error('Error fetching gallery:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPlan = async () => {
    const { data } = await supabase
      .from('vendor_subscriptions')
      .select('plan, status, expires_at')
      .eq('vendor_id', vendorId)
      .maybeSingle();
    if (data && data.status === 'active' && (!data.expires_at || new Date(data.expires_at) > new Date())) {
      setCurrentPlan(data.plan);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (images.length + files.length > imageLimit) {
      toast({
        variant: 'destructive',
        title: 'Plan Limit Reached',
        description: `Your ${planConfig.name} plan allows ${imageLimit === 999 ? 'unlimited' : imageLimit} gallery images. Please upgrade your plan.`,
      });
      return;
    }

    setUploading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileExt = file.name.split('.').pop();
        const fileName = `${user.id}/${vendorId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

        // Upload to Supabase Storage
        const { error: uploadError } = await supabase.storage
          .from('vendor-gallery')
          .upload(fileName, file);

        if (uploadError) throw uploadError;

        // Get public URL
        const { data: { publicUrl } } = supabase.storage
          .from('vendor-gallery')
          .getPublicUrl(fileName);

        // Add to gallery table
        const { error } = await supabase.from('vendor_gallery').insert({
          vendor_id: vendorId,
          image_url: publicUrl,
          display_order: images.length + i,
        });

        if (error) throw error;
      }

      toast({
        title: 'Upload Successful',
        description: `${files.length} image(s) uploaded successfully.`,
      });

      fetchGallery();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Upload Failed',
        description: error.message || 'Failed to upload images.',
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDelete = async () => {
    if (!deleteImage) return;

    try {
      const { error } = await supabase
        .from('vendor_gallery')
        .delete()
        .eq('id', deleteImage.id);

      if (error) throw error;

      toast({
        title: 'Image Deleted',
        description: 'The image has been removed from your gallery.',
      });

      fetchGallery();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Delete Failed',
        description: error.message || 'Failed to delete image.',
      });
    } finally {
      setDeleteImage(null);
    }
  };

  const handleCaptionUpdate = async () => {
    if (!editCaption) return;

    try {
      const { error } = await supabase
        .from('vendor_gallery')
        .update({ caption: editCaption.caption })
        .eq('id', editCaption.id);

      if (error) throw error;

      toast({
        title: 'Caption Updated',
        description: 'The image caption has been updated.',
      });

      fetchGallery();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: error.message || 'Failed to update caption.',
      });
    } finally {
      setEditCaption(null);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="aspect-square bg-muted rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold">Gallery Management</h2>
          <p className="text-muted-foreground">
            Upload and manage your portfolio images ({images.length}/{imageLimit === 999 ? '∞' : imageLimit} images)
          </p>
          {isAtLimit && (
            <p className="text-sm text-destructive flex items-center gap-1 mt-1">
              <Crown className="h-3 w-3" />
              Limit reached — upgrade your plan for more images
            </p>
          )}
        </div>

        <div>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept="image/*"
            multiple
            className="hidden"
          />
          <Button onClick={() => fileInputRef.current?.click()} disabled={uploading}>
            {uploading ? (
              <>Uploading...</>
            ) : (
              <>
                <Upload className="h-4 w-4 mr-2" />
                Upload Images
              </>
            )}
          </Button>
        </div>
      </div>

      {images.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <ImageIcon className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h3 className="font-semibold text-lg mb-2">No Images Yet</h3>
            <p className="text-muted-foreground mb-4">
              Upload photos of your work to showcase your portfolio to potential customers.
            </p>
            <Button onClick={() => fileInputRef.current?.click()}>
              <Plus className="h-4 w-4 mr-2" />
              Add Your First Image
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {images.map((image) => (
            <Card key={image.id} className="group overflow-hidden">
              <div className="relative aspect-square">
                <img
                  src={image.image_url}
                  alt={image.caption || 'Gallery image'}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setEditCaption({ id: image.id, caption: image.caption || '' })}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => setDeleteImage(image)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              {image.caption && (
                <CardContent className="p-2">
                  <p className="text-sm text-muted-foreground truncate">{image.caption}</p>
                </CardContent>
              )}
            </Card>
          ))}

          <Card
            className="aspect-square flex items-center justify-center cursor-pointer hover:bg-muted/50 transition-colors border-dashed"
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="text-center">
              <Plus className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">Add More</p>
            </div>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Tips for a Great Gallery</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>• Upload high-resolution images (at least 1200x800 pixels)</li>
            <li>• Showcase different aspects of your work</li>
            <li>• Include before/after shots if applicable</li>
            <li>• Add captions to describe each image</li>
            <li>• Keep your gallery updated with recent work</li>
          </ul>
        </CardContent>
      </Card>

      <Dialog open={!!deleteImage} onOpenChange={() => setDeleteImage(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Image</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this image? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteImage(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editCaption} onOpenChange={() => setEditCaption(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Caption</DialogTitle>
            <DialogDescription>Add a caption to describe this image.</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Input
              placeholder="Enter caption..."
              value={editCaption?.caption || ''}
              onChange={(e) =>
                setEditCaption((prev) => prev ? { ...prev, caption: e.target.value } : null)
              }
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditCaption(null)}>Cancel</Button>
            <Button onClick={handleCaptionUpdate}>Save Caption</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
