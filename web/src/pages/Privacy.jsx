import React from 'react';

export const PRIVACY_UPDATED = '2 December 2026';
// The operator is the QCZ business owner (the client), not the software developer.
// Put the operator's registered company name here once confirmed, for example 'ABC Services Limited'.
const OPERATOR = 'Quick Connect Zambia';

// Privacy Policy. Plain language, matched to what the system actually collects.
export default function Privacy() {
  return (
    <div className="container narrow legal">
      <h1>Privacy Policy</h1>
      <p className="muted">Quick Connect Zambia (QCZ), operated by {OPERATOR}, Zambia. Last updated {PRIVACY_UPDATED}.</p>

      <h2>1. Who we are</h2>
      <p>QCZ is a connector platform run by {OPERATOR} ("we", "us"), the party responsible for your personal information. We connect clients with independent, verified service providers. We are not an employer of providers. This policy explains what personal information we collect, why, who sees it, and your choices. We handle personal data in line with Zambia's Data Protection Act, 2021.</p>

      <h2>2. What we collect</h2>
      <h3>From clients who request a provider</h3>
      <ul>
        <li>Your name, phone / WhatsApp number, town and area or landmark.</li>
        <li>The details of the service you request (for example the type of job, date, number of seats or workers).</li>
        <li>Payment status for the K5 booking fee, and any credit held on your number. Payment itself is handled by Flutterwave. We never see or store your mobile money PIN or card details.</li>
      </ul>
      <h3>From service providers who apply to join</h3>
      <ul>
        <li>Your name, business name, phone numbers, town, area, services offered and experience.</li>
        <li><strong>Identity verification (KYC) documents:</strong> photos of your National Registration Card (NRC) front and back, a selfie holding your NRC, and proof of skill or assets (such as a certificate, driver's licence or photos of equipment).</li>
        <li><strong>Work photos (optional):</strong> up to 4 photos of jobs you have done. They are checked by our team and, once approved, shown on your public profile.</li>
        <li><strong>Ratings:</strong> if you are a client, the star rating and comment you give after a job. Comments are seen only by QCZ staff.</li>
        <li>Your registered Mobile Money number and network, and your local guarantor's name and phone number.</li>
        <li>Your wallet balance, bundle leads, payment history and any strikes under our accountability policy.</li>
      </ul>
      <h3>Automatically</h3>
      <p>Our servers keep standard technical logs, such as request times and error messages, to keep the service secure and working. We do not use advertising trackers.</p>

      <h2>3. Why we use it</h2>
      <ul>
        <li>To confirm your request by phone and connect you to a suitable provider.</li>
        <li>To verify that providers are who they say they are, and to protect clients and providers from fraud.</li>
        <li>To take payments, keep wallet and credit records, and issue credit when we cannot match a request.</li>
        <li>To alert our staff to new and overdue requests, and to apply our Terms &amp; Conditions and 3-Strike policy.</li>
        <li>To meet legal and accounting obligations.</li>
      </ul>

      <h2>4. Who can see your information</h2>
      <ul>
        <li><strong>QCZ staff:</strong> only those who need it to run the service.</li>
        <li><strong>KYC documents</strong> are seen only by QCZ verification staff. They are never shown to clients, other providers or the public.</li>
        <li><strong>Matched provider:</strong> when we connect you, we share your name, phone number and job details with that provider, and theirs with you, so you can agree the job directly.</li>
        <li><strong>The public directory</strong> shows a provider's name, services, town, area, details they chose to publish, approved work photos and an average star rating once they have three or more ratings. It never shows phone numbers, NRC details or ID photos, and never a client's name or comment.</li>
        <li><strong>Service companies we use:</strong> Flutterwave (payments), our cloud hosting and database providers, and messaging or email services used to alert staff. They process data only to provide those services.</li>
        <li>We do not sell your personal information.</li>
        <li>We may disclose information if the law requires it or to protect people from harm or fraud.</li>
      </ul>

      <h2>5. How we protect it</h2>
      <p>Data travels over encrypted connections (HTTPS). KYC images are stored in our database and are only reachable by signed-in staff. Access to the staff dashboard is password protected. No system is perfectly secure, so please also protect your own phone and accounts.</p>

      <h2>6. How long we keep it</h2>
      <p>We keep request records and payment records for as long as needed to run the service, resolve disputes and meet accounting rules. Provider KYC documents are kept while you are a provider and for a reasonable period afterwards so we can handle complaints and prevent repeat fraud. Requests that were never paid for are deleted automatically after 24 hours. You can ask us to delete your information at any time (see section 7), subject to legal and fraud-prevention needs.</p>

      <h2>7. Your rights</h2>
      <p>You may ask us to show you the personal information we hold about you, correct it, or delete it, and you may object to how we use it. Contact us using the details below. We may need to confirm who you are first. You may also complain to Zambia's Office of the Data Protection Commissioner.</p>

      <h2>8. Camera and photo access (mobile app)</h2>
      <p>The app asks for camera and photo access only when you choose to upload ID documents during provider sign-up. The photos are used only for verification. You can refuse permission and still browse and request services as a client.</p>

      <h2>9. Children</h2>
      <p>QCZ is for adults. We do not knowingly collect information from anyone under 18.</p>

      <h2>10. Changes</h2>
      <p>If we change this policy we will post the new version here and update the date above.</p>

      <h2>11. Contact</h2>
      <p>{OPERATOR}, Zambia.<br />Phone / WhatsApp: <a href="tel:0976392848">0976 392 848</a></p>
    </div>
  );
}
