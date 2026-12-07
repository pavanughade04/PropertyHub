import { ArrowLeft, ArrowUpRight, LockKeyhole, Plus, Scale, Shield } from "lucide-react";
import { Link } from "react-router-dom";
import Reveal from "../components/Reveal.jsx";

const pageContent = {
  login: {
    icon: LockKeyhole,
    eyebrow: "A future feature",
    title: "Your PropertyHub account is coming soon.",
    copy: "Sign-in is not available in this phase. We’re focusing on the core experience first.",
  },
  listing: {
    icon: Plus,
    eyebrow: "A future feature",
    title: "Property listings are on the roadmap.",
    copy: "Owner accounts and property submissions are not available yet. Check back as PropertyHub takes shape.",
  },
  privacy: {
    icon: Shield,
    eyebrow: "Coming soon",
    title: "Privacy information is being prepared.",
    copy: "This placeholder page will be replaced with PropertyHub’s privacy information before any data collection features launch.",
  },
  terms: {
    icon: Scale,
    eyebrow: "Coming soon",
    title: "Terms are being prepared.",
    copy: "This placeholder page will be replaced with PropertyHub’s terms before platform services launch.",
  },
  unauthorized: {
    icon: LockKeyhole,
    eyebrow: "Access restricted",
    title: "This area is for another account type.",
    copy: "Sign in with an account that has permission to access this area.",
  },
  notFound: {
    icon: LockKeyhole,
    eyebrow: "Page not found",
    title: "This address has no place yet.",
    copy: "The page you’re looking for isn’t part of this demo. Head back to explore PropertyHub.",
  },
};

export default function ComingSoon({ kind = "notFound" }) {
  const content = pageContent[kind] ?? pageContent.notFound;
  const Icon = content.icon;

  return (
    <section className="coming-soon-section">
      <Reveal className="coming-soon-card">
        <span className="coming-soon-icon"><Icon size={24} /></span>
        <p className="eyebrow">{content.eyebrow}</p>
        <h1>{content.title}</h1>
        <p>{content.copy}</p>
        <div className="coming-soon-actions">
          <Link className="button button-primary" to="/"><ArrowLeft size={16} /> Back home</Link>
          <Link className="text-arrow-link" to="/properties">Explore samples <ArrowUpRight size={16} /></Link>
        </div>
      </Reveal>
    </section>
  );
}
