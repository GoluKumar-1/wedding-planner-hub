import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, User, Phone } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useAuth } from '@/hooks/useAuth';
import { OTPVerification } from '@/components/auth/OTPVerification';
import { PhoneOTPVerification } from '@/components/auth/PhoneOTPVerification';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

const signInSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const signUpSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Please enter a valid email address').max(255),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
});

const otpSignInSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

type SignInFormData = z.infer<typeof signInSchema>;
type SignUpFormData = z.infer<typeof signUpSchema>;
type OTPSignInFormData = z.infer<typeof otpSignInSchema>;

export default function Auth() {
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') === 'signup' ? 'signup' : 'signin');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [authMethod, setAuthMethod] = useState<'password' | 'email-otp' | 'phone-otp'>('password');
  const [showOTPVerification, setShowOTPVerification] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [pendingOTPType, setPendingOTPType] = useState<'signup' | 'signin'>('signin');
  const { signIn, signUp, user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (user) {
      navigate('/');
    }
  }, [user, navigate]);

  const signInForm = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const signUpForm = useForm<SignUpFormData>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const otpSignInForm = useForm<OTPSignInFormData>({
    resolver: zodResolver(otpSignInSchema),
    defaultValues: {
      email: '',
    },
  });

  const handleSignIn = async (data: SignInFormData) => {
    setIsLoading(true);
    const { error } = await signIn(data.email, data.password);
    setIsLoading(false);
    if (!error) {
      navigate('/');
    }
  };

  const handleSignUp = async (data: SignUpFormData) => {
    setIsLoading(true);
    const { error } = await signUp(data.email, data.password, data.fullName);
    setIsLoading(false);
    if (!error) {
      navigate('/');
    }
  };

  const handleOTPSignIn = async (data: OTPSignInFormData) => {
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: data.email,
        options: {
          shouldCreateUser: false,
        },
      });

      if (error) {
        if (error.message.includes('Signups not allowed')) {
          toast({
            variant: 'destructive',
            title: 'Account Not Found',
            description: 'No account exists with this email. Please sign up first.',
          });
        } else {
          throw error;
        }
      } else {
        setPendingEmail(data.email);
        setPendingOTPType('signin');
        setShowOTPVerification(true);
        toast({
          title: 'Verification Code Sent',
          description: 'Please check your email for the 6-digit code.',
        });
      }
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to send verification code.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleOTPSuccess = () => {
    navigate('/');
  };

  const handleBackFromOTP = () => {
    setShowOTPVerification(false);
    setPendingEmail('');
    setAuthMethod('password');
  };

  if (showOTPVerification) {
    return (
      <div className="min-h-screen flex">
        {/* Left Side - Decorative */}
        <div className="hidden lg:flex lg:w-1/2 relative">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage: `url('https://images.unsplash.com/photo-1519741497674-611481863552?w=1200')`,
            }}
          >
            <div className="absolute inset-0 burgundy-gradient opacity-80" />
            <div className="absolute inset-0 hero-pattern opacity-20" />
          </div>
          <div className="relative z-10 flex flex-col justify-center p-12 text-white">
            <Link to="/" className="flex items-center gap-2 mb-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent">
                <span className="text-2xl font-bold text-accent-foreground">S</span>
              </div>
              <span className="font-display text-3xl font-bold">Sadi Wallah</span>
            </Link>
            <h1 className="font-display text-4xl font-bold mb-4">
              Verify Your Email
            </h1>
            <p className="text-lg text-white/90">
              We've sent a verification code to your email. Enter it to continue.
            </p>
          </div>
        </div>

        {/* Right Side - OTP Form */}
        <div className="flex-1 flex items-center justify-center p-6 bg-background">
          <div className="w-full max-w-md">
            {/* Mobile Logo */}
            <div className="lg:hidden text-center mb-8">
              <Link to="/" className="inline-flex items-center gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-full gold-gradient">
                  <span className="text-xl font-bold text-primary-foreground">S</span>
                </div>
                <span className="font-display text-2xl font-bold text-primary">Sadi Wallah</span>
              </Link>
            </div>

            <OTPVerification
              email={pendingEmail}
              type={pendingOTPType}
              onBack={handleBackFromOTP}
              onSuccess={handleOTPSuccess}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">
      {/* Left Side - Decorative */}
      <div className="hidden lg:flex lg:w-1/2 relative">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1519741497674-611481863552?w=1200')`,
          }}
        >
          <div className="absolute inset-0 burgundy-gradient opacity-80" />
          <div className="absolute inset-0 hero-pattern opacity-20" />
        </div>
        <div className="relative z-10 flex flex-col justify-center p-12 text-white">
          <Link to="/" className="flex items-center gap-2 mb-8">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent">
              <span className="text-2xl font-bold text-accent-foreground">S</span>
            </div>
            <span className="font-display text-3xl font-bold">Sadi Wallah</span>
          </Link>
          <h1 className="font-display text-4xl font-bold mb-4">
            Your Perfect Wedding Awaits
          </h1>
          <p className="text-lg text-white/90">
            Join thousands of couples who have found their dream wedding vendors through 
            India's most trusted wedding planning platform.
          </p>
        </div>
      </div>

      {/* Right Side - Forms */}
      <div className="flex-1 flex items-center justify-center p-6 bg-background">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="lg:hidden text-center mb-8">
            <Link to="/" className="inline-flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-full gold-gradient">
                <span className="text-xl font-bold text-primary-foreground">S</span>
              </div>
              <span className="font-display text-2xl font-bold text-primary">Sadi Wallah</span>
            </Link>
          </div>

          <Card className="border-0 shadow-xl">
            <CardHeader className="text-center pb-0">
              <CardTitle className="font-display text-2xl">
                {activeTab === 'signin' ? 'Welcome Back' : 'Create Account'}
              </CardTitle>
              <CardDescription>
                {activeTab === 'signin'
                  ? 'Sign in to continue planning your wedding'
                  : 'Start your wedding planning journey today'}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid grid-cols-2 mb-6">
                  <TabsTrigger value="signin">Sign In</TabsTrigger>
                  <TabsTrigger value="signup">Sign Up</TabsTrigger>
                </TabsList>

                {/* Sign In Form */}
                <TabsContent value="signin">
                  {/* Auth Method Toggle */}
                  <div className="flex gap-2 mb-6">
                    <Button
                      type="button"
                      variant={authMethod === 'password' ? 'default' : 'outline'}
                      size="sm"
                      className="flex-1"
                      onClick={() => setAuthMethod('password')}
                    >
                      Password
                    </Button>
                    <Button
                      type="button"
                      variant={authMethod === 'email-otp' ? 'default' : 'outline'}
                      size="sm"
                      className="flex-1"
                      onClick={() => setAuthMethod('email-otp')}
                    >
                      <Mail className="mr-1 h-3 w-3" />
                      Email OTP
                    </Button>
                    <Button
                      type="button"
                      variant={authMethod === 'phone-otp' ? 'default' : 'outline'}
                      size="sm"
                      className="flex-1"
                      onClick={() => setAuthMethod('phone-otp')}
                    >
                      <Phone className="mr-1 h-3 w-3" />
                      SMS OTP
                    </Button>
                  </div>

                  {authMethod === 'password' && (
                    <Form {...signInForm}>
                      <form onSubmit={signInForm.handleSubmit(handleSignIn)} className="space-y-4">
                        <FormField
                          control={signInForm.control}
                          name="email"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Email</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                  <Input
                                    type="email"
                                    placeholder="you@example.com"
                                    className="pl-10"
                                    {...field}
                                  />
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={signInForm.control}
                          name="password"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Password</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                  <Input
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="••••••••"
                                    className="pl-10 pr-10"
                                    {...field}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                  >
                                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                  </button>
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <div className="flex justify-end">
                          <Link to="/forgot-password" className="text-sm text-primary hover:underline">
                            Forgot password?
                          </Link>
                        </div>
                        <Button type="submit" className="w-full" disabled={isLoading}>
                          {isLoading ? 'Signing in...' : 'Sign In'}
                        </Button>
                      </form>
                    </Form>
                  )}

                  {authMethod === 'email-otp' && (
                    <Form {...otpSignInForm}>
                      <form onSubmit={otpSignInForm.handleSubmit(handleOTPSignIn)} className="space-y-4">
                        <FormField
                          control={otpSignInForm.control}
                          name="email"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Email</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                  <Input
                                    type="email"
                                    placeholder="you@example.com"
                                    className="pl-10"
                                    {...field}
                                  />
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <p className="text-sm text-muted-foreground">
                          We'll send a 6-digit verification code to your email.
                        </p>
                        <Button type="submit" className="w-full" disabled={isLoading}>
                          {isLoading ? 'Sending code...' : 'Send Verification Code'}
                        </Button>
                      </form>
                    </Form>
                  )}

                  {authMethod === 'phone-otp' && (
                    <PhoneOTPVerification
                      onBack={() => setAuthMethod('password')}
                      onSuccess={() => navigate('/')}
                    />
                  )}
                </TabsContent>

                {/* Sign Up Form */}
                <TabsContent value="signup">
                  <Form {...signUpForm}>
                    <form onSubmit={signUpForm.handleSubmit(handleSignUp)} className="space-y-4">
                      <FormField
                        control={signUpForm.control}
                        name="fullName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Full Name</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                  type="text"
                                  placeholder="John Doe"
                                  className="pl-10"
                                  {...field}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={signUpForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                  type="email"
                                  placeholder="you@example.com"
                                  className="pl-10"
                                  {...field}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={signUpForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Password</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                  type={showPassword ? 'text' : 'password'}
                                  placeholder="••••••••"
                                  className="pl-10 pr-10"
                                  {...field}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowPassword(!showPassword)}
                                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                >
                                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={signUpForm.control}
                        name="confirmPassword"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Confirm Password</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                  type={showPassword ? 'text' : 'password'}
                                  placeholder="••••••••"
                                  className="pl-10"
                                  {...field}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button type="submit" className="w-full" disabled={isLoading}>
                        {isLoading ? 'Creating account...' : 'Create Account'}
                      </Button>
                    </form>
                  </Form>
                </TabsContent>
              </Tabs>

              {/* Vendor CTA */}
              <div className="mt-6 pt-6 border-t text-center">
                <p className="text-sm text-muted-foreground">
                  Are you a wedding vendor?{' '}
                  <Link to="/become-vendor" className="text-primary font-medium hover:underline">
                    Join as Vendor
                  </Link>
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
