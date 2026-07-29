import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { CompareProvider } from "@/hooks/useCompare";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AIChatAssistant } from "@/components/ai/AIChatAssistant";
import { CompareBar } from "@/components/compare/CompareBar";
import { CookieConsent } from "@/components/CookieConsent";
import Compare from "./pages/Compare";

// Pages
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Admin from "./pages/Admin";
import Vendors from "./pages/Vendors";
import VendorProfile from "./pages/VendorProfile";
import Categories from "./pages/Categories";
import Contact from "./pages/Contact";
import About from "./pages/About";
import FAQ from "./pages/FAQ";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";
import BecomeVendor from "./pages/BecomeVendor";
import VendorDashboard from "./pages/VendorDashboard";
import CustomerDashboard from "./pages/CustomerDashboard";
import Messages from "./pages/Messages";
import Wishlist from "./pages/Wishlist";
import Profile from "./pages/Profile";
import BudgetPlanner from "./pages/BudgetPlanner";
import WeddingChecklist from "./pages/WeddingChecklist";
import GuestList from "./pages/GuestList";
import WeddingThemes from "./pages/WeddingThemes";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfService from "./pages/TermsOfService";
import NotFound from "./pages/NotFound";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

const queryClient = new QueryClient();

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <CompareProvider>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/login" element={<Auth />} />
                <Route path="/signup" element={<Auth />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/vendors" element={<Vendors />} />
                <Route path="/vendor/:slug" element={<VendorProfile />} />
                <Route path="/compare" element={<Compare />} />
                <Route path="/categories" element={<Categories />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/about" element={<About />} />
                <Route path="/faq" element={<FAQ />} />
                <Route path="/blog" element={<Blog />} />
                <Route path="/blog/:slug" element={<BlogPost />} />
                <Route path="/become-vendor" element={<BecomeVendor />} />
                <Route path="/vendor/dashboard" element={<VendorDashboard />} />
                <Route path="/dashboard" element={<CustomerDashboard />} />
                <Route path="/messages" element={<Messages />} />
                <Route path="/wishlist" element={<Wishlist />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/budget-planner" element={<BudgetPlanner />} />
                <Route path="/wedding-checklist" element={<WeddingChecklist />} />
                <Route path="/guest-list" element={<GuestList />} />
                <Route path="/wedding-themes" element={<WeddingThemes />} />
                <Route path="/privacy" element={<PrivacyPolicy />} />
                <Route path="/terms" element={<TermsOfService />} />
                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
              <AIChatAssistant />
              <CompareBar />
              <CookieConsent />
            </CompareProvider>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
