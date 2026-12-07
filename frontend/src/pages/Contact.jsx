import { useState } from "react";
import { ArrowUpRight, Mail, MapPin, MessageCircle, Phone, Send } from "lucide-react";
import Reveal from "../components/Reveal.jsx";

export default function Contact() {
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    event.currentTarget.reset();
  }

  return (
    <>
      <section className="contact-heading">
        <div className="container">
          <Reveal>
            <p className="eyebrow">Let’s talk</p>
            <h1>We’d love to<br /><span>hear from you.</span></h1>
            <p>Have a question or a thought to share? Send us a note. This demo form stays in your browser and doesn’t send a message.</p>
          </Reveal>
        </div>
      </section>
      <section className="contact-section">
        <div className="container contact-grid">
          <Reveal className="contact-info">
            <p className="eyebrow">Get in touch</p>
            <h2>A good conversation can start anywhere.</h2>
            <p className="contact-info-copy">PropertyHub is in development. Contact channels will be announced when they’re ready.</p>
            <div className="contact-method">
              <span><Mail size={18} /></span>
              <div><strong>Email</strong><small>Contact details coming soon</small></div>
            </div>
            <div className="contact-method">
              <span><Phone size={18} /></span>
              <div><strong>Phone</strong><small>Contact details coming soon</small></div>
            </div>
            <div className="contact-method">
              <span><MapPin size={18} /></span>
              <div><strong>Our reach</strong><small>Being built for property discovery across India</small></div>
            </div>
            <div className="contact-note"><MessageCircle size={16} /><span>No enquiry is sent to a server in this phase.</span></div>
          </Reveal>

          <Reveal direction="right">
            <form className="contact-form" onSubmit={handleSubmit}>
              <div className="form-heading">
                <h2>Send us a note</h2>
                <p>Fields marked <span aria-hidden="true">*</span> are required.</p>
              </div>
              <div className="form-row">
                <label>Name <span aria-hidden="true">*</span>
                  <input name="name" autoComplete="name" required placeholder="Your name" />
                </label>
                <label>Email <span aria-hidden="true">*</span>
                  <input name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
                </label>
              </div>
              <div className="form-row">
                <label>Phone <small>(optional)</small>
                  <input name="phone" type="tel" autoComplete="tel" pattern="(?:\+91\s?)?[6-9][0-9]{9}" title="Enter a valid 10-digit Indian mobile number, optionally with +91" placeholder="+91 98765 43210" />
                </label>
                <label>Subject <span aria-hidden="true">*</span>
                  <select name="subject" required defaultValue="">
                    <option value="" disabled>Select a subject</option>
                    <option>General question</option>
                    <option>Feedback</option>
                    <option>Partnership idea</option>
                    <option>Other</option>
                  </select>
                </label>
              </div>
              <label>Message <span aria-hidden="true">*</span>
                <textarea name="message" rows="5" required minLength="10" placeholder="How can we help?" />
              </label>
              <button className="button button-primary form-submit" type="submit">
                Send message <Send size={16} />
              </button>
              <p className="form-demo-note">Demo only — your message is not sent or stored.</p>
              {submitted && (
                <p className="form-success" role="status">
                  Thanks for reaching out. This demo form has been validated locally; no message was sent.
                  <ArrowUpRight size={16} />
                </p>
              )}
            </form>
          </Reveal>
        </div>
      </section>
    </>
  );
}
