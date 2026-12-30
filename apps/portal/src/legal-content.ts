import { legalPageUrl } from '@hp/shared';

export const PORTAL_LEGAL_PAGES = ['terms', 'privacy'] as const;
export type PortalLegalPage = (typeof PORTAL_LEGAL_PAGES)[number];

const UPDATED = '30 December 2026';

export interface LegalDocument {
  id: PortalLegalPage;
  title: string;
  description: string;
  updated: string;
  sections: { heading?: string; html: string }[];
}

const privacy = legalPageUrl('privacy', import.meta.env.BASE_URL);
const repo = 'https://github.com/mjolnir3286/horse_pocket';
const site = 'https://horsepocket.com/';
const issues = `${repo}/issues`;
const discussions = `${repo}/discussions`;
const security = `${repo}/security`;
const notice = `${repo}/blob/main/NOTICE`;

export const LEGAL_DOCUMENTS: Record<PortalLegalPage, LegalDocument> = {
  terms: {
    id: 'terms',
    title: 'Terms of Use',
    description: 'Terms for using Horse Pocket apps and services.',
    updated: UPDATED,
    sections: [
      {
        html: `<p>These terms cover your use of Horse Pocket, all Horse Pocket apps on any platform, and related services we publish, such as the Horse Pocket relay. By using Horse Pocket, you agree to these terms and to the <a href="${privacy}">Privacy Policy</a>.</p>`,
      },
      {
        heading: 'The service',
        html: `<p>Horse Pocket is free, with no accounts, ads, or paid upgrades. Saved data stays on your device unless you choose to export or share it, or a feature requests public reference data from an outside service, as described in the <a href="${privacy}">Privacy Policy</a>. The source code is offered under the MIT License. Your data remains yours—we do not receive your saved app data, so you are not licensing it to us.</p>`,
      },
      {
        heading: 'Acceptable use',
        html: `<p>You may use Horse Pocket apps for your own personal purposes. You may not try to break, overload, or misuse the apps, the Horse Pocket relay, or outside services they call; use the apps to break the law or violate another person’s rights; or redistribute third-party data in a way that breaks that provider’s terms. We may block or limit access to protect the apps or stay within service limits.</p>`,
      },
      {
        heading: 'No professional advice',
        html: `<p>Horse Pocket apps are personal tools for general use and estimates only. Nothing in any app is medical, nutrition, health, tax, investment, financial, legal, or other professional advice. You are responsible for how you use any information, notes, or figures you enter or view. Calculators and reference charts are general estimates. They are not a substitute for the codes, standards, manufacturer specifications, or licensing requirements that apply where you work.</p>`,
      },
      {
        heading: 'Third-party content and links',
        html: `<p>Public catalog data, images, and other reference information come from independent third parties and belong to them. Those providers are not affiliated with Horse Pocket, and their own terms apply to their data and services, including any outside service or app you choose to open from Horse Pocket. Required credits appear in each app’s About section and in the repository <a href="${notice}" target="_blank" rel="noopener noreferrer">NOTICE file</a>.</p>`,
      },
      {
        heading: 'Your data and backups',
        html: `<p>You are responsible for what you enter, export, or share. Exported files and backups may contain sensitive personal, health, or financial information—keep them somewhere private.</p>`,
      },
      {
        heading: 'No warranty',
        html: `<p>Horse Pocket is provided “as is” and “as available,” without warranty of any kind, express or implied, including merchantability, fitness for a particular purpose, and non-infringement. The apps are in active development and may contain bugs or change or be removed without warning. We do not warrant that the apps will be uninterrupted, accurate, or error-free.</p>`,
      },
      {
        heading: 'Limitation of liability',
        html: `<p>To the fullest extent permitted by law, the people who publish Horse Pocket are not liable for any indirect, incidental, special, consequential, or punitive damages, or for any loss of data, profits, or opportunities, arising from your use of the apps or inability to use them—including losses related to health, financial, or other personal decisions. Our total liability for any claim is limited to zero dollars, because the apps are free. Some places do not allow certain limitations, so parts of this may not apply to you.</p>`,
      },
      {
        heading: 'Changes and availability',
        html: `<p>We may change, pause, or stop any part of Horse Pocket at any time. If these terms change, we will update this page and its date. Continued use after a change means you accept the updated terms.</p>`,
      },
      {
        heading: 'Contact',
        html: `<p>Questions about these terms can be opened on <a href="${issues}" target="_blank" rel="noopener noreferrer">GitHub Issues</a> or <a href="${discussions}" target="_blank" rel="noopener noreferrer">Discussions</a> in the <a href="${repo}" target="_blank" rel="noopener noreferrer">Horse Pocket repository</a>. Posts are public—do not include personal information.</p>`,
      },
    ],
  },
  privacy: {
    id: 'privacy',
    title: 'Privacy Policy',
    description: 'How Horse Pocket handles data: it stays on your device unless a feature needs public reference data.',
    updated: UPDATED,
    sections: [
      {
        html: `<p>Horse Pocket is a set of free apps with no accounts, no ads, and no tracking scripts. We do not want your personal information, and the apps are built so your saved data stays on your device. This policy covers all Horse Pocket apps on any platform and related services we publish, such as the Horse Pocket relay.</p>`,
      },
      {
        heading: 'Who we are',
        html: `<p>Horse Pocket is published as open source at <a href="${repo}" target="_blank" rel="noopener noreferrer">${repo}</a> and hosted at <a href="${site}">${site}</a>. Contact is through <a href="${issues}" target="_blank" rel="noopener noreferrer">GitHub Issues</a> or <a href="${discussions}" target="_blank" rel="noopener noreferrer">Discussions</a>, or private vulnerability reports on the repository <a href="${security}" target="_blank" rel="noopener noreferrer">Security tab</a>. We do not publish a contact email.</p>`,
      },
      {
        heading: 'Data stored on your device',
        html: `<p>Anything you create, log, import, or configure in a Horse Pocket app—including preferences, lists, notes, personal, health, or financial entries, short-lived lookup caches, and legal-notice acknowledgments—is saved locally on your device. That data never goes through an account we operate, because there isn’t one.</p>
<p>You can export, import, or reset an app’s data from its menu, or clear it through your browser or device settings. Data does not move to another device unless you export and transfer a backup yourself. Exported files and backups may contain sensitive personal, health, or financial information—keep them somewhere private.</p>`,
      },
      {
        heading: 'Camera, microphone, and on-device processing',
        html: `<p>Features that use your camera, microphone, or local files process photos, audio, and files on your device. Horse Pocket does not upload them to us.</p>`,
      },
      {
        heading: 'Sensitive information',
        html: `<p>Horse Pocket apps are personal tools, not medical, nutrition, tax, financial, or legal services. Any health, medication, financial, or other sensitive details you enter stay on your device and are never received by us.</p>`,
      },
      {
        heading: 'What leaves your device',
        html: `<p>Some features request public reference information—such as search terms, barcodes, identifiers, or images—from outside data services, either directly or through the Horse Pocket relay (a small service that passes requests along without storing or attaching your personal data). Your saved app data, notes, and backups are not sent with those requests.</p>
<p>If you choose to open an outside link or send an item to an external service (such as opening an event in an external calendar), that service receives the details you choose to send under its own privacy policy.</p>
<p>Hosting and relay infrastructure providers (such as GitHub and Cloudflare) may process standard technical request data under their own policies. We do not add tracking cookies, advertising, or analytics scripts.</p>`,
      },
      {
        heading: 'Third-party services',
        html: `<p>Outside data services, hosting providers, and external apps you open are independent services with their own terms and privacy policies. We are not responsible for their practices. Required data credits appear in each app’s About section and in the repository <a href="${notice}" target="_blank" rel="noopener noreferrer">NOTICE file</a>.</p>`,
      },
      {
        heading: 'Children',
        html: `<p>Horse Pocket is a general-purpose personal toolkit and is not directed at children.</p>`,
      },
      {
        heading: 'Changes',
        html: `<p>If this policy changes, we will update this page and its date. The current text applies when published.</p>`,
      },
      {
        heading: 'Contact',
        html: `<p>Use <a href="${issues}" target="_blank" rel="noopener noreferrer">GitHub Issues</a> or <a href="${discussions}" target="_blank" rel="noopener noreferrer">Discussions</a> for questions about this policy—posts are public, so do not include personal information. Report security issues privately through the repository <a href="${security}" target="_blank" rel="noopener noreferrer">Security tab</a>.</p>`,
      },
    ],
  },
};
