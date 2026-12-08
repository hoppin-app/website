import { CONTACT_EMAIL } from "../site";


export default function ContactEmail() {
  if (!CONTACT_EMAIL) {
    return <strong>[contact email]</strong>;
  }
  return (
    <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium">
      {CONTACT_EMAIL}
    </a>
  );
}
