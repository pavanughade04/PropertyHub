import { ArrowUpRight, BriefcaseBusiness, Camera, House, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";

const categories = ["Apartments", "Independent houses", "Villas", "Commercial spaces"];

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-main">
        <div className="footer-about">
          <Link className="brand footer-brand" to="/" aria-label="PropertyHub home">
            <span className="brand-mark"><House size={18} strokeWidth={2.2} /></span>
            <span>Property<span className="brand-accent">Hub</span></span>
          </Link>
          <p>A considered beginning to finding your place, wherever in India life takes you next.</p>
          <div className="footer-socials" aria-label="Social profiles coming soon">
            <span title="Photo-sharing profile coming soon" aria-label="Photo-sharing profile coming soon"><Camera size={17} /></span>
            <span title="Community profile coming soon" aria-label="Community profile coming soon"><UsersRound size={17} /></span>
            <span title="Professional network profile coming soon" aria-label="Professional network profile coming soon"><BriefcaseBusiness size={17} /></span>
          </div>
        </div>
        <div className="footer-column">
          <h2>Explore</h2>
          <Link to="/">Home</Link>
          <Link to="/properties">Properties</Link>
          <Link to="/about">About PropertyHub</Link>
          <Link to="/contact">Contact</Link>
        </div>
        <div className="footer-column">
          <h2>Discover</h2>
          {categories.map((category) => (
            <Link key={category} to="/properties">{category}</Link>
          ))}
        </div>
        <div className="footer-column footer-contact">
          <h2>Get in touch</h2>
          <p>Have a question? We’re shaping a better way to find home.</p>
          <Link to="/contact" className="footer-contact-link">Contact our team <ArrowUpRight size={15} /></Link>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} PropertyHub. All rights reserved.</span>
        <span className="footer-demo-note">A concept platform · Sample content only</span>
        <div className="footer-legal">
          <Link to="/privacy-policy">Privacy policy</Link>
          <Link to="/terms">Terms &amp; conditions</Link>
        </div>
      </div>
    </footer>
  );
}
