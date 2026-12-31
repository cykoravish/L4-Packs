/** Google ke liye structured data. "<" escape: kisi title mein "</script>" ho toh bhi page nahi tootta */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
