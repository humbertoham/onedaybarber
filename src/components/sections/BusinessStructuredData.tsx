import { BRAND } from "@/lib/constants";
import { LOCATION } from "@/lib/location";
import { BUSINESS_DAYS, type PublicContact } from "@/lib/public-contact";
import { siteUrl, socialImage } from "@/lib/site";

export default function BusinessStructuredData({ contact }: { contact: PublicContact }) {
  const { streetAddress, postalCode, addressLocality, addressRegion, addressCountry } = LOCATION;
  const openingHoursSpecification = contact.weeklyHours.map(({ day, start, end }) => ({
    "@type": "OpeningHoursSpecification",
    dayOfWeek: "https://schema.org/" + BUSINESS_DAYS.find((item) => item.day === day)?.schema,
    opens: start,
    closes: end,
  }));
  const data = {
    "@context": "https://schema.org",
    "@type": "HairSalon",
    "@id": new URL("/#barberia", siteUrl).href,
    url: siteUrl.href,
    name: contact.name,
    image: new URL(socialImage.url, siteUrl).href,
    logo: new URL(BRAND.logoPath, siteUrl).href,
    telephone: contact.phoneHref.slice(4),
    email: contact.email,
    address: contact.address === LOCATION.address
      ? { "@type": "PostalAddress", streetAddress, postalCode, addressLocality, addressRegion, addressCountry }
      : { "@type": "PostalAddress", streetAddress: contact.address },
    hasMap: contact.mapUrl,
    openingHoursSpecification,
    sameAs: [contact.instagram, contact.facebook].filter(Boolean),
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
