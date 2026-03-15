import { Layout } from '@/components/layout/Layout';

export default function PrivacyPolicy() {
  return (
    <Layout>
      <div className="container max-w-4xl py-12 space-y-8">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground">Privacy Policy</h1>
          <p className="text-muted-foreground mt-2">Last updated: March 15, 2026</p>
        </div>

        <div className="prose prose-lg dark:prose-invert max-w-none space-y-6">
          <section>
            <h2 className="text-2xl font-semibold">1. Information We Collect</h2>
            <p>We collect information you provide directly to us, such as when you create an account, make a booking, submit a vendor application, or contact us. This includes:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Name, email address, phone number</li>
              <li>Wedding details and preferences</li>
              <li>Payment information (processed securely through third-party providers)</li>
              <li>Photos and content you upload</li>
              <li>Communications between you and vendors</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">2. How We Use Your Information</h2>
            <p>We use the information we collect to:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Provide, maintain, and improve our services</li>
              <li>Connect you with wedding vendors</li>
              <li>Process bookings and transactions</li>
              <li>Send you notifications about bookings, updates, and promotional content</li>
              <li>Provide AI-powered recommendations and suggestions</li>
              <li>Analyze usage patterns to improve user experience</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">3. Information Sharing</h2>
            <p>We share your information only in the following circumstances:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>With vendors when you make a booking or inquiry</li>
              <li>With service providers who assist in operating our platform</li>
              <li>When required by law or to protect our rights</li>
              <li>With your consent or at your direction</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">4. Data Security</h2>
            <p>We implement appropriate technical and organizational measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. This includes encryption, secure data storage, and regular security audits.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">5. AI and Automated Processing</h2>
            <p>Our platform uses AI to provide personalized vendor recommendations, budget suggestions, and wedding theme ideas. This processing is based on your preferences and publicly available vendor information. You can opt out of AI-powered recommendations at any time.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">6. Cookies and Tracking</h2>
            <p>We use cookies and similar technologies to enhance your browsing experience, analyze site traffic, and personalize content. You can control cookie preferences through your browser settings.</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">7. Your Rights</h2>
            <p>You have the right to:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Access your personal data</li>
              <li>Correct inaccurate data</li>
              <li>Request deletion of your data</li>
              <li>Object to processing of your data</li>
              <li>Data portability</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">8. Contact Us</h2>
            <p>If you have questions about this Privacy Policy, please contact us at:</p>
            <p className="font-medium">Email: privacy@sadiwallah.com</p>
            <p className="font-medium">Address: 123 Wedding Street, Mumbai, Maharashtra 400001</p>
          </section>
        </div>
      </div>
    </Layout>
  );
}
