import { Layout } from '@/components/layout/Layout';

export default function TermsOfService() {
  return (
    <Layout>
      <div className="container max-w-4xl py-12 space-y-8">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground">Terms of Service</h1>
          <p className="text-muted-foreground mt-2">Last updated: March 15, 2026</p>
        </div>

        <div className="prose prose-lg dark:prose-invert max-w-none space-y-6">
          <section>
            <h2 className="text-2xl font-semibold">1. Acceptance of Terms</h2>
            <p>By accessing and using Sadi Wallah ("the Platform"), you agree to be bound by these Terms of Service. If you do not agree, please do not use our services.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">2. Description of Service</h2>
            <p>Sadi Wallah is a wedding planning platform that connects couples with wedding vendors. Our services include:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Vendor discovery and booking</li>
              <li>AI-powered wedding planning tools</li>
              <li>Budget planning and tracking</li>
              <li>Guest list management</li>
              <li>Wedding checklist and timeline tools</li>
              <li>Messaging between customers and vendors</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">3. User Accounts</h2>
            <p>You must provide accurate and complete information when creating an account. You are responsible for maintaining the confidentiality of your account credentials and for all activities under your account.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">4. Vendor Terms</h2>
            <p>Vendors who register on our platform agree to:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Provide accurate business information and pricing</li>
              <li>Honor confirmed bookings</li>
              <li>Respond to customer inquiries in a timely manner</li>
              <li>Maintain professional standards of service</li>
              <li>Comply with all applicable laws and regulations</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">5. Booking and Payments</h2>
            <p>Bookings made through the platform are agreements between customers and vendors. Sadi Wallah facilitates these transactions but is not a party to the service agreement. Payment terms, cancellation policies, and refunds are subject to individual vendor policies.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">6. Content and Intellectual Property</h2>
            <p>Users retain ownership of content they upload. By uploading content, you grant Sadi Wallah a non-exclusive license to use, display, and distribute the content on our platform. You must not upload content that infringes on third-party rights.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">7. AI Services Disclaimer</h2>
            <p>Our AI-powered features (vendor recommendations, budget suggestions, theme ideas) are provided for informational purposes only. AI suggestions should not be considered professional advice. We do not guarantee the accuracy of AI-generated content.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">8. Limitation of Liability</h2>
            <p>Sadi Wallah is not liable for any disputes between customers and vendors, quality of vendor services, losses arising from reliance on AI suggestions, or any indirect or consequential damages.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">9. Prohibited Activities</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>Creating fake accounts or reviews</li>
              <li>Harassment or abusive behavior</li>
              <li>Uploading malicious content</li>
              <li>Attempting to circumvent platform fees</li>
              <li>Scraping or unauthorized data collection</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">10. Termination</h2>
            <p>We reserve the right to suspend or terminate accounts that violate these terms. Users may delete their accounts at any time through their profile settings.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">11. Governing Law</h2>
            <p>These terms are governed by the laws of India. Any disputes shall be subject to the exclusive jurisdiction of the courts in Mumbai, Maharashtra.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">12. Contact</h2>
            <p>For questions about these Terms of Service, contact us at:</p>
            <p className="font-medium">Email: legal@sadiwallah.com</p>
            <p className="font-medium">Address: 123 Wedding Street, Mumbai, Maharashtra 400001</p>
          </section>
        </div>
      </div>
    </Layout>
  );
}
