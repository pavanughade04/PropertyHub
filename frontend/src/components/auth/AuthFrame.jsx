import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, House } from "lucide-react";
import { Link } from "react-router-dom";
import { imageUrl } from "../../data/marketplace.js";

export default function AuthFrame({ eyebrow, storyTitle, storyCopy, image, children, admin = false }) {
  const reduceMotion = useReducedMotion();

  return (
    <section className={`auth-section${admin ? " auth-section-admin" : ""}`}>
      <div className="container auth-layout">
        <motion.aside
          className="auth-story"
          initial={reduceMotion ? false : { opacity: 0, x: -18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.45 }}
        >
          <img src={imageUrl(image, 1200)} alt="" />
          <span className="auth-story-overlay" />
          <div className="auth-story-content">
            <Link className="brand auth-brand" to="/" aria-label="PropertyHub home">
              <span className="brand-mark"><House size={18} /></span>
              <span>Property<span className="brand-accent">Hub</span></span>
            </Link>
            <p className="eyebrow eyebrow-light">{eyebrow}</p>
            <h1>{storyTitle}</h1>
            <p>{storyCopy}</p>
            <span className="auth-story-note"><span className="demo-dot" /> A platform in progress, built for India</span>
          </div>
          <Link className="auth-back-link" to="/">Back to PropertyHub <ArrowUpRight size={15} /></Link>
        </motion.aside>
        <motion.div
          className="auth-form-panel"
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.42, delay: reduceMotion ? 0 : 0.06 }}
        >
          {children}
        </motion.div>
      </div>
    </section>
  );
}
