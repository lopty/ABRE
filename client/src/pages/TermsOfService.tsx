import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText, CheckCircle, AlertTriangle, CreditCard, Scale, Users } from 'lucide-react';

export default function TermsOfService() {
  return (
    <>
      <Helmet>
        <title>Terms of Service | TeamITSuite - 360 Virtual Manager Platform</title>
        <meta name="description" content="TeamITSuite Terms of Service. Understand your rights and responsibilities when using our 360-degree virtual manager platform for team management and productivity." />
        <meta name="keywords" content="TeamITSuite terms, terms of service, user agreement, virtual manager terms, enterprise software terms" />
        <meta property="og:title" content="Terms of Service | TeamITSuite" />
        <meta property="og:description" content="Read the terms and conditions for using TeamITSuite's 360-degree virtual manager platform." />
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
              <FileText size={32} className="text-white" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-[hsl(var(--text-primary))] mb-4">
              Terms of Service
            </h1>
            <p className="text-[hsl(var(--text-secondary))]">
              Last updated: December 2024
            </p>
          </div>

          <div className="bg-[hsl(var(--surface))] rounded-xl border border-[hsl(var(--border))] p-6 md:p-10 space-y-8">
            
            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4 flex items-center gap-3">
                <CheckCircle size={20} className="text-purple-600" />
                1. Acceptance of Terms
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                Welcome to TeamITSuite. These Terms of Service ("Terms") govern your access to and use of our 360-degree virtual manager platform, including our website, applications, and services (collectively, the "Service"). By accessing or using the Service, you agree to be bound by these Terms.
              </p>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mt-4">
                If you are using the Service on behalf of an organization, you represent and warrant that you have the authority to bind that organization to these Terms, and "you" refers to both you individually and the organization.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4 flex items-center gap-3">
                <Users size={20} className="text-purple-600" />
                2. Description of Service
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mb-4">
                TeamITSuite is a comprehensive 360-degree virtual manager platform designed to help organizations manage over 90% of their operational workload. Our Service includes:
              </p>
              <ul className="list-disc list-inside text-[hsl(var(--text-secondary))] space-y-2">
                <li><strong>ARIA AI Assistant:</strong> An intelligent virtual manager that can research, plan, supervise, report, and audit</li>
                <li><strong>Task Management:</strong> Comprehensive task creation, assignment, and tracking</li>
                <li><strong>Team Analytics:</strong> Real-time performance metrics and insights</li>
                <li><strong>Meeting Management:</strong> Scheduling, tracking, and AI-powered agenda creation</li>
                <li><strong>CRM Integration:</strong> Client and lead management capabilities</li>
                <li><strong>Gamification:</strong> Employee engagement and motivation features</li>
                <li><strong>Reporting:</strong> Automated report generation and analytics</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4">
                3. Account Registration
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mb-4">
                To use the Service, you must create an account. You agree to:
              </p>
              <ul className="list-disc list-inside text-[hsl(var(--text-secondary))] space-y-2">
                <li>Provide accurate, current, and complete registration information</li>
                <li>Maintain and promptly update your account information</li>
                <li>Keep your password secure and confidential</li>
                <li>Notify us immediately of any unauthorized access to your account</li>
                <li>Accept responsibility for all activities under your account</li>
              </ul>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mt-4">
                We reserve the right to suspend or terminate accounts that violate these Terms or contain false information.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4 flex items-center gap-3">
                <CreditCard size={20} className="text-purple-600" />
                4. Subscription and Payment
              </h2>
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium text-[hsl(var(--text-primary))] mb-2">Subscription Plans</h3>
                  <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                    TeamITSuite offers various subscription plans including Free, Pro, Business, and Enterprise tiers. Features and limitations vary by plan. Details are available on our pricing page.
                  </p>
                </div>
                <div>
                  <h3 className="font-medium text-[hsl(var(--text-primary))] mb-2">Billing</h3>
                  <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                    Paid subscriptions are billed in advance on a monthly or annual basis. By providing payment information, you authorize us to charge the applicable fees to your payment method.
                  </p>
                </div>
                <div>
                  <h3 className="font-medium text-[hsl(var(--text-primary))] mb-2">Refunds</h3>
                  <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                    Subscription fees are non-refundable except as required by law or as explicitly stated in a separate agreement. You may cancel your subscription at any time, and access will continue until the end of your billing period.
                  </p>
                </div>
                <div>
                  <h3 className="font-medium text-[hsl(var(--text-primary))] mb-2">Price Changes</h3>
                  <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                    We reserve the right to modify pricing with 30 days' notice. Price changes will take effect at the start of your next billing cycle.
                  </p>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4">
                5. Acceptable Use
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mb-4">
                You agree not to use the Service to:
              </p>
              <ul className="list-disc list-inside text-[hsl(var(--text-secondary))] space-y-2">
                <li>Violate any applicable laws or regulations</li>
                <li>Infringe on the rights of others, including intellectual property rights</li>
                <li>Transmit malware, viruses, or other harmful code</li>
                <li>Attempt to gain unauthorized access to systems or data</li>
                <li>Interfere with the operation of the Service</li>
                <li>Engage in fraudulent or deceptive practices</li>
                <li>Harass, abuse, or harm other users</li>
                <li>Use automated systems to access the Service without permission</li>
                <li>Resell or redistribute the Service without authorization</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4">
                6. Intellectual Property
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mb-4">
                <strong>Our Property:</strong> TeamITSuite and its licensors own all rights, title, and interest in the Service, including all software, designs, trademarks, and content. You may not copy, modify, distribute, or create derivative works without our written permission.
              </p>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                <strong>Your Content:</strong> You retain ownership of content you create or upload to the Service. By using the Service, you grant us a license to host, store, and display your content as necessary to provide the Service.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4">
                7. AI and Automated Features
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mb-4">
                TeamITSuite includes AI-powered features through our ARIA virtual manager. You acknowledge that:
              </p>
              <ul className="list-disc list-inside text-[hsl(var(--text-secondary))] space-y-2">
                <li>AI recommendations are suggestions and should be reviewed by humans</li>
                <li>Automated actions require your explicit approval before execution</li>
                <li>AI-generated content may occasionally contain errors or inaccuracies</li>
                <li>You are responsible for verifying AI outputs before making business decisions</li>
                <li>We continuously improve our AI but do not guarantee specific outcomes</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4 flex items-center gap-3">
                <AlertTriangle size={20} className="text-purple-600" />
                8. Limitation of Liability
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mb-4">
                TO THE MAXIMUM EXTENT PERMITTED BY LAW:
              </p>
              <ul className="list-disc list-inside text-[hsl(var(--text-secondary))] space-y-2">
                <li>THE SERVICE IS PROVIDED "AS IS" WITHOUT WARRANTIES OF ANY KIND</li>
                <li>WE DISCLAIM ALL IMPLIED WARRANTIES INCLUDING MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE</li>
                <li>WE ARE NOT LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL, OR CONSEQUENTIAL DAMAGES</li>
                <li>OUR TOTAL LIABILITY SHALL NOT EXCEED THE FEES PAID BY YOU IN THE PAST 12 MONTHS</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4">
                9. Indemnification
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                You agree to indemnify, defend, and hold harmless TeamITSuite and its officers, directors, employees, and agents from any claims, damages, losses, or expenses (including reasonable legal fees) arising from your use of the Service, your violation of these Terms, or your violation of any rights of another party.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4">
                10. Termination
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mb-4">
                <strong>By You:</strong> You may terminate your account at any time by contacting support or through your account settings. Your access will continue until the end of your billing period.
              </p>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                <strong>By Us:</strong> We may suspend or terminate your access immediately if you violate these Terms, engage in fraudulent activity, or fail to pay applicable fees. We may also discontinue the Service with 30 days' notice.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4 flex items-center gap-3">
                <Scale size={20} className="text-purple-600" />
                11. Governing Law and Disputes
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed mb-4">
                These Terms are governed by the laws of the jurisdiction in which TeamITSuite is incorporated, without regard to conflict of law principles.
              </p>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                Any disputes arising from these Terms or the Service shall first be addressed through good-faith negotiation. If negotiation fails, disputes will be resolved through binding arbitration, except where prohibited by law.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4">
                12. Modifications to Terms
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                We may modify these Terms at any time. Material changes will be communicated via email or through the Service at least 30 days before taking effect. Your continued use of the Service after changes become effective constitutes acceptance of the modified Terms.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4">
                13. Severability
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                If any provision of these Terms is found to be unenforceable, the remaining provisions will continue in full force and effect. The unenforceable provision will be modified to the minimum extent necessary to make it enforceable.
              </p>
            </section>

            <section className="border-t border-[hsl(var(--border))] pt-8">
              <h2 className="text-xl font-semibold text-[hsl(var(--text-primary))] mb-4">
                14. Contact Information
              </h2>
              <p className="text-[hsl(var(--text-secondary))] leading-relaxed">
                For questions about these Terms of Service, please contact us:
              </p>
              <div className="mt-4 space-y-2 text-[hsl(var(--text-secondary))]">
                <p><strong>Email:</strong> legal@albaselrealestate.ae</p>
                <p><strong>Website:</strong> www.albaselrealestate.ae</p>
              </div>
            </section>

          </div>
        </div>
      </div>
    </>
  );
}
