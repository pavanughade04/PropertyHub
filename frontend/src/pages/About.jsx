import { ArrowUpRight, Compass, HeartHandshake, Lightbulb, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import Reveal from "../components/Reveal.jsx";
import SectionHeading from "../components/SectionHeading.jsx";
import { imageUrl } from "../data/marketplace.js";

const values = [
  { icon: HeartHandshake, title: "People before property", copy: "A home search is personal. The experience should feel human at every step." },
  { icon: Compass, title: "Clarity in every detail", copy: "We believe thoughtful design can make a complex search feel more approachable." },
  { icon: Lightbulb, title: "Room to imagine", copy: "Every neighbourhood and every next chapter deserves a little curiosity." },
  { icon: ShieldCheck, title: "Trust as a foundation", copy: "Building toward more confidence and transparency is part of our long-term vision." },
];

export default function About() {
  return (
    <>
      <section className="page-banner about-banner">
        <img src={imageUrl("photo-1600607687920-4e2a09cf159d", 1800)} alt="Warm modern home interior with natural light" />
        <span className="page-banner-overlay" />
        <div className="container page-banner-content">
          <Reveal>
            <p className="eyebrow eyebrow-light">A little about PropertyHub</p>
            <h1>Finding home<br /><span>should feel hopeful.</span></h1>
            <p>We’re creating a more considered way to discover places across India.</p>
          </Reveal>
        </div>
      </section>

      <section className="section about-intro-section">
        <div className="container about-intro-grid">
          <Reveal>
            <p className="eyebrow">Our introduction</p>
            <h2>More than an address.<br /><span>A place to begin.</span></h2>
          </Reveal>
          <Reveal direction="right">
            <p className="about-lead">PropertyHub is an early-stage platform concept for people imagining their next home, workspace or fresh start.</p>
            <p className="about-copy">We’re building toward a simpler way to explore property across India — bringing useful discovery tools and a thoughtful experience together. The platform is in development; listings and services shown today are only samples and planned features.</p>
          </Reveal>
        </div>
      </section>

      <section className="mission-section">
        <div className="container mission-grid">
          <Reveal className="mission-card">
            <span className="mission-icon"><Sparkles size={20} /></span>
            <p className="eyebrow">Our mission</p>
            <h2>Make the search for a place feel a little more like possibility.</h2>
            <p>By creating a clear, welcoming starting point for property discovery across India.</p>
          </Reveal>
          <Reveal className="vision-card" delay={0.1}>
            <span className="mission-icon"><Compass size={20} /></span>
            <p className="eyebrow">Our vision</p>
            <h2>A trusted companion for every kind of next chapter.</h2>
            <p>A future platform where useful information and considered design make every search more human.</p>
          </Reveal>
        </div>
      </section>

      <section className="section values-section">
        <div className="container">
          <Reveal><SectionHeading
            eyebrow="Our values · Why PropertyHub"
            title="Why choose PropertyHub?"
            copy="Our values guide how we’re imagining a more human, clear and thoughtful property discovery experience."
          /></Reveal>
          <div className="values-grid">
            {values.map(({ icon: Icon, title, copy }, index) => (
              <Reveal key={title} delay={index * 0.06}>
                <article className="value-card">
                  <span className="feature-icon"><Icon size={20} /></span>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="about-roadmap-section">
        <div className="container roadmap-grid">
          <Reveal>
            <p className="eyebrow eyebrow-light">A platform in progress</p>
            <h2>Thoughtful discovery,<br /><span>built one step at a time.</span></h2>
          </Reveal>
          <Reveal direction="right">
            <p>PropertyHub is at the beginning of its journey. Property verification, owner connections and visit scheduling are planned ideas—not services currently offered.</p>
            <Link className="button button-gold" to="/contact">Say hello <ArrowUpRight size={16} /></Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
