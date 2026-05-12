import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ArrowLeft, Shield, Lock, Eye, Database, Globe, Mail } from 'lucide-react';

export default function PrivacyPolicy() {
  return (
    <>
      <Helmet>
        <title>Privacy Policy | TeamITSuite - Your Data Security Matters</title>
        <meta name="description" content="TeamITSuite Privacy Policy. Learn how we protect your data, ensure confidentiality, and maintain the highest security standards for your organization's information." />
        <meta name="keywords" content="TeamITSuite privacy, data protection, GDPR compliance, enterprise security, data privacy policy" />
        <meta property="og:title" content="Privacy Policy | TeamITSuite" />
        <meta property="og:description" content="Learn how TeamITSuite protects your organization's data with enterprise-grade security and privacy measures." />
        <meta property="og:type" content="website" />
      </Helmet>

      <div className="min-h-screen bg-[hsl(var(--background))]">
        <div className="max-w-4xl mx-auto px-4 py-12">
          <Link 
            to="/" 
            className="inline-flex items-center gap-2 text-purple-600 hover:text-purple-700 mb-8 transition-colors"
            data-testid="link-back-home"
          >
            <ArrowLeft size={18} />
            Back to Home
          </Link>

          <div className="text-center mb-12">
            <div className="w-16 h-16 bg-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <Shield size={32} className="text-white" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-[hsl(var(--text-primary))] mb-4">
              Privacy Policy
            </h1>
            <p className="text-[hsl(var(--text-secondary))]">
              Last updated: December 2024
            </p>
          </div>

          <div className="bg-[hsl(var(--surface))] rounded-xl border border-[hsl(var(--border))] p-6 md:p-10 space-y-8">
            
            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4 flex items-center gap-3">
                <Lock size={20} className="text-purple-600" />
                1. Introduction
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                TeamITSuite ("we," "our," or "us") is committed to protecting your privacy and ensuring the security of your personal and organizational data. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our 360-degree virtual manager platform.
              </p>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mt-4">
                By using TeamITSuite, you agree to the collection and use of information in accordance with this policy. If you do not agree with our policies and practices, please do not use our services.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4 flex items-center gap-3">
                <Database size={20} className="text-purple-600" />
                2. Information We Collect
              </h2>
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium text-[hsl(var(--text-primary))] mb-2">Personal Information</h3>
                  <ul className="list-disc list-inside text-[hsl(var(--text-secondary))] space-y-2">
                    <li>Name, email address, and contact information</li>
                    <li>Organization name and business details</li>
                    <li>Job title and role within your organization</li>
                    <li>Account credentials (encrypted)</li>
                    <li>Profile information and preferences</li>
                  </ul>
                </div>
                <div>
                  <h3 className="font-medium text-[hsl(var(--text-primary))] mb-2">Organizational Data</h3>
                  <ul className="list-disc list-inside text-[hsl(var(--text-secondary))] space-y-2">
                    <li>Task and project information</li>
                    <li>Team structure and hierarchy data</li>
                    <li>Performance metrics and analytics</li>
                    <li>Communication and collaboration data</li>
                    <li>Meeting schedules and notes</li>
                  </ul>
                </div>
                <div>
                  <h3 className="font-medium text-[hsl(var(--text-primary))] mb-2">Technical Data</h3>
                  <ul className="list-disc list-inside text-[hsl(var(--text-secondary))] space-y-2">
                    <li>IP address and device information</li>
                    <li>Browser type and version</li>
                    <li>Usage patterns and interaction data</li>
                    <li>Log files and error reports</li>
                  </ul>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4 flex items-center gap-3">
                <Eye size={20} className="text-purple-600" />
                3. How We Use Your Information
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mb-4">
                We use the information we collect for the following purposes:
              </p>
              <ul className="list-disc list-inside text-[hsl(var(--text-secondary))] space-y-2">
                <li>To provide and maintain our 360-degree virtual manager services</li>
                <li>To personalize your experience and deliver AI-powered insights</li>
                <li>To analyze team performance and generate actionable recommendations</li>
                <li>To send service notifications, updates, and security alerts</li>
                <li>To respond to your inquiries and provide customer support</li>
                <li>To improve our platform and develop new features</li>
                <li>To detect, prevent, and address technical issues and security threats</li>
                <li>To comply with legal obligations and enforce our terms</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4 flex items-center gap-3">
                <Shield size={20} className="text-purple-600" />
                4. Data Security
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mb-4">
                We implement industry-leading security measures to protect your data:
              </p>
              <ul className="list-disc list-inside text-[hsl(var(--text-secondary))] space-y-2">
                <li><strong>Encryption:</strong> All data is encrypted in transit (TLS 1.3) and at rest (AES-256)</li>
                <li><strong>Access Controls:</strong> Role-based access control (RBAC) and multi-factor authentication</li>
                <li><strong>Infrastructure:</strong> Enterprise-grade cloud infrastructure with SOC 2 compliance</li>
                <li><strong>Monitoring:</strong> 24/7 security monitoring and intrusion detection</li>
                <li><strong>Backups:</strong> Regular automated backups with point-in-time recovery</li>
                <li><strong>Auditing:</strong> Comprehensive audit logs for all data access and modifications</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4 flex items-center gap-3">
                <Globe size={20} className="text-purple-600" />
                5. Data Sharing and Third Parties
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mb-4">
                We do not sell your personal information. We may share your data only in the following circumstances:
              </p>
              <ul className="list-disc list-inside text-[hsl(var(--text-secondary))] space-y-2">
                <li><strong>Service Providers:</strong> With trusted partners who assist in operating our platform (e.g., hosting, analytics)</li>
                <li><strong>Legal Requirements:</strong> When required by law, court order, or government regulation</li>
                <li><strong>Business Transfers:</strong> In connection with a merger, acquisition, or sale of assets</li>
                <li><strong>With Your Consent:</strong> When you explicitly authorize us to share your information</li>
              </ul>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mt-4">
                All third-party service providers are contractually bound to maintain the confidentiality and security of your data.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4">
                6. Your Rights
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mb-4">
                You have the following rights regarding your personal data:
              </p>
              <ul className="list-disc list-inside text-[hsl(var(--text-secondary))] space-y-2">
                <li><strong>Access:</strong> Request a copy of your personal data</li>
                <li><strong>Correction:</strong> Request correction of inaccurate data</li>
                <li><strong>Deletion:</strong> Request deletion of your data (subject to legal requirements)</li>
                <li><strong>Portability:</strong> Request your data in a machine-readable format</li>
                <li><strong>Objection:</strong> Object to certain processing of your data</li>
                <li><strong>Withdrawal:</strong> Withdraw consent where processing is based on consent</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4">
                7. Data Retention
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                We retain your personal data only for as long as necessary to fulfill the purposes for which it was collected, including to satisfy legal, accounting, or reporting requirements. When your subscription ends, we retain your data for 90 days to allow for account reactivation. After this period, data is securely deleted unless retention is required by law.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4">
                8. International Data Transfers
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                TeamITSuite operates globally. Your data may be transferred to and processed in countries other than your own. We ensure appropriate safeguards are in place, including Standard Contractual Clauses (SCCs) and compliance with applicable data protection regulations such as GDPR.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4">
                9. Children's Privacy
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                TeamITSuite is designed for business use and is not intended for individuals under 18 years of age. We do not knowingly collect personal information from children. If we become aware that we have collected data from a child, we will take steps to delete it promptly.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4">
                10. Changes to This Policy
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                We may update this Privacy Policy from time to time. We will notify you of any material changes by posting the new policy on this page and updating the "Last updated" date. We encourage you to review this policy periodically.
              </p>
            </section>

            <section className="border-t border-[hsl(var(--border))] pt-8">
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4 flex items-center gap-3">
                <Mail size={20} className="text-purple-600" />
                11. Contact Us
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                If you have any questions about this Privacy Policy or our data practices, please contact us:
              </p>
              <div className="mt-4 space-y-2 text-[hsl(var(--text-secondary))]">
                <p><strong>Email:</strong> privacy@albaselrealestate.ae</p>
                <p><strong>Website:</strong> www.albaselrealestate.ae</p>
              </div>
            </section>

          </div>
        </div>
      </div>
    </>
  );
}
