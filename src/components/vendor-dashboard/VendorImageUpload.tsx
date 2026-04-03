import { useState, useRef } from 'react';
import { Upload, Camera, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface VendorImageUploadProps {
  vendorId: string;
  currentLogo?: string | null;
  currentCover?: string | null;
  onUpdate?: () => void;
}

export function VendorImageUpload({ vendorId, currentLogo, currentCover, onUpdate }: VendorImageUploadProps) {
  const [logoUrl, setLogoUrl] = useState(currentLogo || '');
  const [coverUrl, setCoverUrl] = useState(currentCover || '');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const logoRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const uploadImage = async (file: File, type: 'logo' | 'cover') => {
    const setUploading = type === 'logo' ? setUploadingLogo : setUploadingCover;
    setUploading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${vendorId}/${type}-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('vendor-gallery')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('vendor-gallery')
        .getPublicUrl(fileName);

      // Update vendor profile
      const updateData = type === 'logo'
        ? { logo_url: publicUrl }
        : { cover_image_url: publicUrl };

      const { error } = await supabase
        .from('vendors')
        .update(updateData)
        .eq('id', vendorId);

      if (error) throw error;

      if (type === 'logo') setLogoUrl(publicUrl);
      else setCoverUrl(publicUrl);

      toast({
        title: `${type === 'logo' ? 'Logo' : 'Cover Image'} Updated`,
        description: 'Your image has been uploaded successfully.',
      });

      onUpdate?.();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Upload Failed',
        description: error.message,
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Camera className="h-5 w-5 text-primary" />
          Business Images
        </CardTitle>
        <CardDescription>
          Upload your business logo and cover image. These appear on your public profile and vendor listings.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Logo Upload */}
        <div className="flex flex-col sm:flex-row items-start gap-4">
          <div className="w-24 h-24 rounded-xl border-2 border-dashed border-muted-foreground/30 flex items-center justify-center overflow-hidden bg-muted/50 flex-shrink-0">
            {logoUrl ? (
              <img src={logoUrl} alt="Business Logo" className="w-full h-full object-cover" />
            ) : (
              <Building2 className="h-8 w-8 text-muted-foreground" />
            )}
          </div>
          <div className="flex-1">
            <h4 className="font-medium mb-1">Business Logo</h4>
            <p className="text-sm text-muted-foreground mb-3">
              Recommended: 400x400px, square format. This shows on vendor cards.
            </p>
            <input
              type="file"
              ref={logoRef}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadImage(file, 'logo');
                e.target.value = '';
              }}
              accept="image/*"
              className="hidden"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => logoRef.current?.click()}
              disabled={uploadingLogo}
            >
              {uploadingLogo ? 'Uploading...' : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  {logoUrl ? 'Change Logo' : 'Upload Logo'}
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Cover Image Upload */}
        <div className="space-y-3">
          <div className="w-full h-40 rounded-xl border-2 border-dashed border-muted-foreground/30 flex items-center justify-center overflow-hidden bg-muted/50">
            {coverUrl ? (
              <img src={coverUrl} alt="Cover Image" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center">
                <Camera className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No cover image</p>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-medium">Cover Image</h4>
              <p className="text-sm text-muted-foreground">
                Recommended: 1200x600px, landscape format. Shows on your profile page.
              </p>
            </div>
            <input
              type="file"
              ref={coverRef}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadImage(file, 'cover');
                e.target.value = '';
              }}
              accept="image/*"
              className="hidden"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => coverRef.current?.click()}
              disabled={uploadingCover}
            >
              {uploadingCover ? 'Uploading...' : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  {coverUrl ? 'Change' : 'Upload'}
                </>
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
