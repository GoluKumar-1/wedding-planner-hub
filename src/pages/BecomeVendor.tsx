import { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, Mail, Phone, MapPin, Globe, FileText, ArrowRight, ArrowLeft, Check, Upload, Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Layout } from '@/components/layout/Layout';

const vendorSchema = z.object({
  businessName: z.string().min(2, 'Business name must be at least 2 characters').max(100),
  email: z.string().email('Please enter a valid email'),
  phone: z.string().min(10, 'Please enter a valid phone number'),
  categoryId: z.string().min(1, 'Please select a category'),
  cityId: z.string().min(1, 'Please select a city'),
  description: z.string().min(50, 'Description must be at least 50 characters').max(1000),
  address: z.string().min(10, 'Please enter your full address'),
  website: z.string().url('Please enter a valid URL').optional().or(z.literal('')),
  minPrice: z.string().min(1, 'Please enter minimum price'),
  maxPrice: z.string().min(1, 'Please enter maximum price'),
});

type VendorFormData = z.infer<typeof vendorSchema>;

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface City {
  id: string;
  name: string;
  state: string | null;
}

export default function BecomeVendor() {
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string>('');
  const logoRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const { user, userRole } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const form = useForm<VendorFormData>({
    resolver: zodResolver(vendorSchema),
    defaultValues: {
      businessName: '',
      email: '',
      phone: '',
      categoryId: '',
      cityId: '',
      description: '',
      address: '',
      website: '',
      minPrice: '',
      maxPrice: '',
    },
  });

  useEffect(() => {
    fetchCategories();
    fetchCities();
  }, []);

  useEffect(() => {
    if (userRole === 'vendor') {
      navigate('/vendor/dashboard');
    }
  }, [userRole, navigate]);

  const fetchCategories = async () => {
    const { data } = await supabase
      .from('categories')
      .select('id, name, slug')
      .eq('is_active', true)
      .order('display_order');
    if (data) setCategories(data);
  };

  const fetchCities = async () => {
    const { data } = await supabase
      .from('cities')
      .select('id, name, state')
      .eq('is_active', true)
      .order('name');
    if (data) setCities(data);
  };

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      + '-' + Date.now().toString(36);
  };

  const handleSubmit = async (data: VendorFormData) => {
    if (!user) {
      toast({
        variant: 'destructive',
        title: 'Authentication Required',
        description: 'Please sign in to register as a vendor.',
      });
      navigate('/auth?tab=signup');
      return;
    }

    setIsLoading(true);

    try {
      // Upload images if provided
      let logoUrl: string | null = null;
      let coverUrl: string | null = null;

      if (logoFile) {
        const fileExt = logoFile.name.split('.').pop();
        const fileName = `${user.id}/logo-${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('vendor-gallery').upload(fileName, logoFile);
        if (!uploadError) {
          const { data: { publicUrl } } = supabase.storage.from('vendor-gallery').getPublicUrl(fileName);
          logoUrl = publicUrl;
        }
      }

      if (coverFile) {
        const fileExt = coverFile.name.split('.').pop();
        const fileName = `${user.id}/cover-${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('vendor-gallery').upload(fileName, coverFile);
        if (!uploadError) {
          const { data: { publicUrl } } = supabase.storage.from('vendor-gallery').getPublicUrl(fileName);
          coverUrl = publicUrl;
        }
      }

      // Create vendor profile
      const { error: vendorError } = await supabase.from('vendors').insert({
        user_id: user.id,
        business_name: data.businessName,
        slug: generateSlug(data.businessName),
        email: data.email,
        phone: data.phone,
        category_id: data.categoryId,
        city_id: data.cityId,
        description: data.description,
        address: data.address,
        website: data.website || null,
        min_price: parseFloat(data.minPrice),
        max_price: parseFloat(data.maxPrice),
        price_range: `₹${parseInt(data.minPrice).toLocaleString()} - ₹${parseInt(data.maxPrice).toLocaleString()}`,
        logo_url: logoUrl,
        cover_image_url: coverUrl,
        is_active: true,
        is_approved: false,
      });

      if (vendorError) throw vendorError;

      // Update user role to vendor
      const { error: roleError } = await supabase
        .from('user_roles')
        .update({ role: 'vendor' })
        .eq('user_id', user.id);

      if (roleError) throw roleError;

      toast({
        title: 'Registration Submitted!',
        description: 'Your vendor application is under review. We will notify you once approved.',
      });

      navigate('/vendor/dashboard');
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Registration Failed',
        description: error.message || 'Something went wrong. Please try again.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const nextStep = async () => {
    const fieldsToValidate = step === 1 
      ? ['businessName', 'email', 'phone', 'categoryId', 'cityId'] as const
      : ['description', 'address', 'minPrice', 'maxPrice'] as const;
    
    const isValid = await form.trigger(fieldsToValidate);
    if (isValid) setStep(step + 1);
  };

  const steps = [
    { number: 1, title: 'Business Info', description: 'Basic details about your business' },
    { number: 2, title: 'Service Details', description: 'Description and pricing' },
    { number: 3, title: 'Review', description: 'Confirm your information' },
  ];

  return (
    <Layout>
      <div className="min-h-screen bg-muted/30 py-12">
        <div className="container max-w-4xl">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="font-display text-4xl font-bold text-foreground mb-2">
              Become a Vendor
            </h1>
            <p className="text-muted-foreground">
              Join India's premier wedding planning platform and grow your business
            </p>
          </div>

          {/* Progress Steps */}
          <div className="flex justify-center mb-8">
            <div className="flex items-center gap-4">
              {steps.map((s, index) => (
                <div key={s.number} className="flex items-center">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                        step > s.number
                          ? 'bg-primary text-primary-foreground'
                          : step === s.number
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {step > s.number ? <Check className="h-5 w-5" /> : s.number}
                    </div>
                    <span className="text-xs mt-1 text-muted-foreground hidden sm:block">
                      {s.title}
                    </span>
                  </div>
                  {index < steps.length - 1 && (
                    <div
                      className={`w-16 h-0.5 mx-2 ${
                        step > s.number ? 'bg-primary' : 'bg-muted'
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>{steps[step - 1].title}</CardTitle>
              <CardDescription>{steps[step - 1].description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
                  {/* Step 1: Business Info */}
                  {step === 1 && (
                    <div className="space-y-4">
                      <FormField
                        control={form.control}
                        name="businessName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Business Name</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input placeholder="Your business name" className="pl-10" {...field} />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="email"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Business Email</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                  <Input type="email" placeholder="business@example.com" className="pl-10" {...field} />
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="phone"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Phone Number</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                  <Input placeholder="+91 9876543210" className="pl-10" {...field} />
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="categoryId"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Service Category</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select category" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {categories.map((cat) => (
                                    <SelectItem key={cat.id} value={cat.id}>
                                      {cat.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="cityId"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>City</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select city" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {cities.map((city) => (
                                    <SelectItem key={city.id} value={city.id}>
                                      {city.name}{city.state ? `, ${city.state}` : ''}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  )}

                  {/* Step 2: Service Details */}
                  {step === 2 && (
                    <div className="space-y-4">
                      <FormField
                        control={form.control}
                        name="description"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Business Description</FormLabel>
                            <FormControl>
                              <Textarea
                                placeholder="Tell couples about your services, experience, and what makes you unique..."
                                className="min-h-32"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="address"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Business Address</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                <Textarea placeholder="Full business address" className="pl-10 min-h-20" {...field} />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="website"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Website (Optional)</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input placeholder="https://yourwebsite.com" className="pl-10" {...field} />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="minPrice"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Minimum Price (₹)</FormLabel>
                              <FormControl>
                                <Input type="number" placeholder="50000" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="maxPrice"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Maximum Price (₹)</FormLabel>
                              <FormControl>
                                <Input type="number" placeholder="500000" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      {/* Image Uploads */}
                      <div className="space-y-4 pt-2">
                        <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">Business Images</h4>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Logo Upload */}
                          <div className="space-y-2">
                            <label className="text-sm font-medium">Business Logo</label>
                            <div
                              className="border-2 border-dashed border-muted-foreground/30 rounded-lg p-4 text-center cursor-pointer hover:border-primary/50 transition-colors"
                              onClick={() => logoRef.current?.click()}
                            >
                              {logoPreview ? (
                                <img src={logoPreview} alt="Logo preview" className="w-20 h-20 object-cover rounded-lg mx-auto" />
                              ) : (
                                <div className="py-2">
                                  <Building2 className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                                  <p className="text-sm text-muted-foreground">Click to upload logo</p>
                                  <p className="text-xs text-muted-foreground">400x400px recommended</p>
                                </div>
                              )}
                            </div>
                            <input
                              type="file"
                              ref={logoRef}
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  setLogoFile(file);
                                  setLogoPreview(URL.createObjectURL(file));
                                }
                              }}
                            />
                          </div>

                          {/* Cover Image Upload */}
                          <div className="space-y-2">
                            <label className="text-sm font-medium">Cover Image</label>
                            <div
                              className="border-2 border-dashed border-muted-foreground/30 rounded-lg p-4 text-center cursor-pointer hover:border-primary/50 transition-colors"
                              onClick={() => coverRef.current?.click()}
                            >
                              {coverPreview ? (
                                <img src={coverPreview} alt="Cover preview" className="w-full h-20 object-cover rounded-lg" />
                              ) : (
                                <div className="py-2">
                                  <Camera className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                                  <p className="text-sm text-muted-foreground">Click to upload cover</p>
                                  <p className="text-xs text-muted-foreground">1200x600px recommended</p>
                                </div>
                              )}
                            </div>
                            <input
                              type="file"
                              ref={coverRef}
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  setCoverFile(file);
                                  setCoverPreview(URL.createObjectURL(file));
                                }
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Step 3: Review */}
                  {step === 3 && (
                    <div className="space-y-6">
                      <div className="bg-muted/50 rounded-lg p-6 space-y-4">
                        <h3 className="font-semibold text-lg">Review Your Information</h3>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                          <div>
                            <span className="text-muted-foreground">Business Name:</span>
                            <p className="font-medium">{form.getValues('businessName')}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Email:</span>
                            <p className="font-medium">{form.getValues('email')}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Phone:</span>
                            <p className="font-medium">{form.getValues('phone')}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Category:</span>
                            <p className="font-medium">
                              {categories.find(c => c.id === form.getValues('categoryId'))?.name}
                            </p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">City:</span>
                            <p className="font-medium">
                              {cities.find(c => c.id === form.getValues('cityId'))?.name}
                            </p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Price Range:</span>
                            <p className="font-medium">
                              ₹{parseInt(form.getValues('minPrice')).toLocaleString()} - ₹{parseInt(form.getValues('maxPrice')).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        
                        <div>
                          <span className="text-muted-foreground text-sm">Description:</span>
                          <p className="text-sm mt-1">{form.getValues('description')}</p>
                        </div>
                        
                        <div>
                          <span className="text-muted-foreground text-sm">Address:</span>
                          <p className="text-sm mt-1">{form.getValues('address')}</p>
                        </div>
                      </div>

                      {!user && (
                        <div className="bg-accent/20 border border-accent rounded-lg p-4">
                          <p className="text-sm">
                            <strong>Note:</strong> You'll need to{' '}
                            <Link to="/auth?tab=signup" className="text-primary underline">
                              create an account
                            </Link>{' '}
                            or{' '}
                            <Link to="/auth" className="text-primary underline">
                              sign in
                            </Link>{' '}
                            to complete your registration.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Navigation Buttons */}
                  <div className="flex justify-between pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setStep(step - 1)}
                      disabled={step === 1}
                    >
                      <ArrowLeft className="h-4 w-4 mr-2" />
                      Back
                    </Button>

                    {step < 3 ? (
                      <Button type="button" onClick={nextStep}>
                        Next
                        <ArrowRight className="h-4 w-4 ml-2" />
                      </Button>
                    ) : (
                      <Button type="submit" disabled={isLoading}>
                        {isLoading ? 'Submitting...' : 'Submit Application'}
                      </Button>
                    )}
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>

          {/* Benefits Section */}
          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { title: 'Reach More Couples', description: 'Get discovered by thousands of couples planning their wedding' },
              { title: 'Easy Management', description: 'Manage bookings, gallery, and packages from one dashboard' },
              { title: 'Grow Your Business', description: 'Build your reputation with reviews and ratings' },
            ].map((benefit) => (
              <Card key={benefit.title} className="text-center">
                <CardContent className="pt-6">
                  <h3 className="font-semibold mb-2">{benefit.title}</h3>
                  <p className="text-sm text-muted-foreground">{benefit.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
