// The address is stored encoded and only decoded when someone acts on it, so it is not in the prerendered
// HTML, the résumé page, the structured data or a plain-text search of the bundle. That stops scrapers that
// read markup or match `x@y`; a scraper that runs the page and clicks the buttons could still get it.
const ENCODED_EMAIL = "c3A5MDIzMTU2MDA0QGdtYWlsLmNvbQ==";

export type Enquiry = "job" | "product";

export const ENQUIRIES: Record<Enquiry, { label: string; subject: string; body: string }> = {
  job: {
    label: "Job opportunity",
    subject: "Role enquiry",
    body: "Hi Suraj,\n\nWe are hiring for a DevOps / cloud / SRE role. Company, role and location:\n\n",
  },
  product: {
    label: "Product enquiry",
    subject: "Product enquiry",
    body: "Hi Suraj,\n\nI would like to talk about a product or project. What it is and what you need:\n\n",
  },
};

export const emailAddress = () => atob(ENCODED_EMAIL);

export function enquiryHref(kind: Enquiry): string {
  const { subject, body } = ENQUIRIES[kind];
  return `mailto:${emailAddress()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
