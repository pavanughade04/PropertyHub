import { useEffect, useRef, useState } from "react";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import {
  ArrowDown, ArrowRight, ArrowUpRight, BadgeCheck, Building2, CalendarDays,
  Compass, KeyRound, MapPin, Search, ShieldCheck, Sparkles, UsersRound,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import PropertyCard from "../components/PropertyCard.jsx";
import PropertyDetailsModal from "../components/PropertyDetailsModal.jsx";
import LocationAutocomplete from "../components/LocationAutocomplete.jsx";
import Reveal from "../components/Reveal.jsx";
import SectionHeading from "../components/SectionHeading.jsx";
import { demoProperties, imageUrl, popularCities, propertyCategories } from "../data/marketplace.js";

const stats = [
  { value: 12000, suffix: "+", label: "Properties discovered" },
  { value: 45, suffix: "+", label: "Cities covered" },
  { value: 6, suffix: "", label: "Property categories" },
  { value: 24, suffix: "/7", label: "Customer support" },
];

const plannedFeatures = [
  { icon: ShieldCheck, title: "Verified listings", copy: "A thoughtful verification experience is planned for future listings." },
  { icon: Compass, title: "A clearer search", copy: "Simple ways to narrow down locations, spaces and the details that matter." },
  { icon: UsersRound, title: "Direct owner contact", copy: "A future connection between home seekers and property owners." },
  { icon: CalendarDays, title: "Visits made simpler", copy: "Property visit scheduling is planned for a later phase." },
];

function AnimatedStat({ value, suffix }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduceMotion = useReducedMotion();
  const count = useMotionValue(0);
  const rounded = useTransform(count, (current) => Math.round(current).toLocaleString("en-IN"));

  useEffect(() => {
    if (!inView) return undefined;
    if (reduceMotion) {
      count.set(value);
      return undefined;
    }
    const controls = animate(count, value, { duration: 1.4, ease: "easeOut" });
    return () => controls.stop();
  }, [count, inView, reduceMotion, value]);

  return <span ref={ref} className="stat-value"><motion.span>{rounded}</motion.span>{suffix}</span>;
}

function SearchPanel() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [mode, setMode] = useState("buy");
  const [location, setLocation] = useState("");
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [propertyType, setPropertyType] = useState("");
  const [budget, setBudget] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (mode === "buy") params.set("purpose", "sale");
    if (mode === "rent") params.set("purpose", "rent");
    if (mode === "commercial" && !propertyType) params.set("type", "commercial");
    if (selectedLocation?.type === "state") {
      params.set("state_id", selectedLocation.id);
      params.set("state", selectedLocation.name);
    } else if (selectedLocation?.type === "district") {
      params.set("state_id", selectedLocation.stateId);
      params.set("district_id", selectedLocation.id);
      params.set("state", selectedLocation.stateName);
      params.set("district", selectedLocation.name);
    } else if (selectedLocation?.type === "city") {
      params.set("state_id", selectedLocation.stateId);
      params.set("city_id", selectedLocation.id);
      params.set("state", selectedLocation.stateName);
      params.set("city", selectedLocation.name);
    } else if (selectedLocation?.type === "locality") {
      params.set("state_id", selectedLocation.stateId);
      params.set("locality", selectedLocation.name);
      if (selectedLocation.cityId) {
        params.set("city_id", selectedLocation.cityId);
        params.set("locality_id", selectedLocation.id);
        params.set("city", selectedLocation.cityName);
      } else if (selectedLocation.districtId) {
        params.set("district_id", selectedLocation.districtId);
        params.set("district", selectedLocation.districtName);
      }
    } else if (location.trim()) {
      params.set("q", location.trim());
    }
    if (propertyType) params.set("type", propertyType);
    if (budget) params.set("max_price", budget);
    navigate(`/properties?${params.toString()}`);
  }

  return (
    <motion.form
      className="search-panel"
      onSubmit={handleSubmit}
      initial={reduceMotion ? false : { opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.65, delay: reduceMotion ? 0 : 0.32 }}
    >
      <div className="search-tabs" role="tablist" aria-label="Choose a property search">
        {[
          ["buy", "Buy"],
          ["rent", "Rent"],
          ["commercial", "Commercial"],
        ].map(([value, label]) => (
          <button
            key={value}
            className={`search-tab${mode === value ? " is-active" : ""}`}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="search-fields">
        <div className="search-field location-field">
          <span><MapPin size={16} /> Location</span>
          <LocationAutocomplete
            ariaLabel="Search by state, district, city or locality"
            value={location}
            onChange={(value) => {
              setLocation(value);
              setSelectedLocation(null);
            }}
            onSelect={setSelectedLocation}
            placeholder="City, neighbourhood..."
          />
        </div>
        <label className="search-field">
          <span><Building2 size={16} /> Property type</span>
          <select value={propertyType} onChange={(event) => setPropertyType(event.target.value)}>
            <option value="">Any property</option>
            <option value="apartment">Apartment</option>
            <option value="house">Independent House</option>
            <option value="villa">Villa</option>
            <option value="plot">Plot &amp; Land</option>
            <option value="commercial">Commercial Space</option>
            <option value="office">Office Space</option>
          </select>
        </label>
        <label className="search-field">
          <span><KeyRound size={16} /> Maximum budget</span>
          <select value={budget} onChange={(event) => setBudget(event.target.value)}>
            <option value="">No maximum</option>
            <option value="5000000">Up to ₹50 lakh</option>
            <option value="10000000">Up to ₹1 crore</option>
            <option value="25000000">Up to ₹2.5 crore</option>
            <option value="50000000">Up to ₹5 crore</option>
          </select>
        </label>
        <button className="search-submit" type="submit">
          <Search size={18} />
          <span>Search homes</span>
        </button>
      </div>
    </motion.form>
  );
}

function IndiaIllustration() {
  return (
    <div className="india-illustration" aria-label="Decorative India-wide search illustration">
      <svg className="india-map" viewBox="0 0 310 380" role="img" aria-labelledby="india-map-title">
        <title id="india-map-title">Decorative outline suggesting India</title>
        <path
          className="india-map-shape"
          d="M101 18 128 30 151 25 165 44 185 50 193 71 220 77 226 97 253 109 245 128 271 143 257 163 275 178 253 195 263 216 242 232 236 254 214 265 204 287 184 296 176 319 159 343 150 367 136 349 124 326 113 305 105 283 91 267 84 247 69 230 74 208 57 191 67 171 62 151 76 132 73 111 88 93 86 73 100 59 96 40Z"
        />
        <path className="india-map-route" d="M104 108 143 142 184 125 213 177 169 214 151 266 125 181 93 157" />
        <circle cx="104" cy="108" r="5" /><circle cx="143" cy="142" r="5" />
        <circle cx="184" cy="125" r="5" /><circle cx="213" cy="177" r="5" />
        <circle cx="169" cy="214" r="5" /><circle cx="151" cy="266" r="5" />
      </svg>
      <span className="map-label map-label-delhi">Delhi</span>
      <span className="map-label map-label-mumbai">Mumbai</span>
      <span className="map-label map-label-hyderabad">Hyderabad</span>
      <span className="map-label map-label-bengaluru">Bengaluru</span>
      <span className="map-label map-label-kolkata">Kolkata</span>
      <span className="map-orbit orbit-one" />
      <span className="map-orbit orbit-two" />
    </div>
  );
}

export default function Home() {
  const [selectedProperty, setSelectedProperty] = useState(null);
  const reduceMotion = useReducedMotion();
  const featuredProperties = demoProperties.filter((property) => property.featured);
  const categoryTypes = {
    Apartments: "apartment",
    "Independent Houses": "house",
    Villas: "villa",
    "Plots & Land": "plot",
    "Commercial Spaces": "commercial",
    "Office Spaces": "office",
  };

  return (
    <>
      <section className="hero hero-home">
        <div className="hero-backdrop" />
        <div className="container hero-content">
          <motion.div
            className="hero-copy"
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.65, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="eyebrow eyebrow-light"><Sparkles size={14} /> A more considered way to find home</p>
            <h1>Find Your Perfect<br />Place to <span>Call Home</span></h1>
            <p className="hero-description">
              Discover exceptional properties across India. Buy, rent and explore with confidence.
            </p>
          </motion.div>
          <SearchPanel />
          <div className="hero-footnote"><span className="demo-dot" /> New beginnings, across India</div>
        </div>
        <a className="hero-scroll" href="#discover" aria-label="Scroll to discover PropertyHub">
          <span>Scroll to discover</span><ArrowDown size={16} />
        </a>
      </section>

      <section className="stats-section" aria-label="Illustrative platform figures">
        <div className="container stats-inner">
          <p className="stats-disclaimer">Illustrative demo figures<br /><span>Not actual business metrics</span></p>
          {stats.map((stat) => (
            <div className="stat-item" key={stat.label}>
              <AnimatedStat value={stat.value} suffix={stat.suffix} />
              <span className="stat-label">{stat.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section section-categories" id="discover">
        <div className="container">
          <Reveal><SectionHeading
            eyebrow="A place for every plan"
            title="Find the space that feels like you."
            copy="From a city apartment to a place to build from the ground up, explore the possibilities."
          /></Reveal>
          <div className="category-grid">
            {propertyCategories.map((category, index) => (
              <Reveal key={category.name} delay={index * 0.04}>
                <Link
                  className="category-card"
                  to={`/properties?type=${categoryTypes[category.name]}`}
                  aria-label={`Explore ${category.name.toLowerCase()}`}
                >
                  <img src={imageUrl(category.image, 700)} alt="" loading="lazy" />
                  <span className="category-overlay" />
                  <span className="category-content">
                    <span className="category-description">{category.description}</span>
                    <span className="category-title">{category.name}</span>
                  </span>
                  <span className="category-arrow"><ArrowUpRight size={17} /></span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-featured">
        <div className="container">
          <Reveal>
            <div className="section-heading-row">
              <SectionHeading
                eyebrow="A first look"
                title="Spaces worth exploring."
                copy="A small collection of sample listings to bring the future experience to life."
              />
              <Link className="text-arrow-link" to="/properties">Explore all samples <ArrowRight size={17} /></Link>
            </div>
          </Reveal>
          <p className="sample-disclaimer"><BadgeCheck size={15} /> Sample/demo listings only — not actual properties for sale or rent.</p>
          <div className="property-grid property-grid-featured">
            {featuredProperties.map((property, index) => (
              <PropertyCard key={property.id} property={property} index={index} onDetails={setSelectedProperty} />
            ))}
          </div>
        </div>
      </section>

      <section className="section why-section">
        <div className="container why-layout">
          <Reveal className="why-intro">
            <p className="eyebrow">The PropertyHub approach</p>
            <h2>A better search starts with a little more thought.</h2>
            <p>We’re building a calmer, clearer way to explore property across India. These are ideas on our roadmap, not services available today.</p>
            <Link className="text-arrow-link" to="/about">Get to know us <ArrowRight size={17} /></Link>
          </Reveal>
          <div className="feature-grid">
            {plannedFeatures.map(({ icon: Icon, title, copy }, index) => (
              <Reveal key={title} delay={index * 0.05}>
                <article className="feature-card">
                  <span className="feature-icon"><Icon size={21} strokeWidth={1.7} /></span>
                  <span className="planned-label">Planned feature</span>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section how-section">
        <div className="container">
          <Reveal><SectionHeading
            eyebrow="A simpler journey"
            title="Three steps to a new beginning."
            copy="The future PropertyHub journey is designed to feel clear from the first search to the first hello."
          /></Reveal>
          <div className="steps-grid">
            {[
              { icon: Search, number: "01", title: "Search properties", copy: "Start with a city, a neighbourhood or a kind of space." },
              { icon: Building2, number: "02", title: "Explore the details", copy: "Compare sample homes and imagine what could fit." },
              { icon: UsersRound, number: "03", title: "Connect with owners", copy: "Owner contact is planned for a future PropertyHub phase." },
            ].map(({ icon: Icon, number, title, copy }, index) => (
              <Reveal key={number} delay={index * 0.1}>
                <article className="step-card">
                  <div className="step-top"><span>{number}</span><Icon size={21} /></div>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="india-section">
        <div className="container india-layout">
          <Reveal className="india-copy">
            <p className="eyebrow">One country. Many ways to call it home.</p>
            <h2>Rooted in India.<br /><span>Open to everywhere.</span></h2>
            <p>PropertyHub is being shaped for home seekers across India, from familiar neighbourhoods to the next city on your map.</p>
            <Link className="button button-outline" to="/properties">Explore the sample collection <ArrowUpRight size={16} /></Link>
            <div className="city-chip-list">
              {popularCities.map((city) => <Link key={city.name} to={`/properties?city=${encodeURIComponent(city.name)}`}>{city.name}</Link>)}
            </div>
          </Reveal>
          <Reveal direction="right"><IndiaIllustration /></Reveal>
          <div className="city-cards">
            {popularCities.slice(0, 4).map((city, index) => (
              <Reveal key={city.name} delay={index * 0.06}>
                <Link className="city-card" to={`/properties?city=${encodeURIComponent(city.name)}`}>
                  <img src={imageUrl(city.image, 500)} alt="" loading="lazy" />
                  <span className="city-card-overlay" />
                  <span><strong>{city.name}</strong><small>{city.note}</small></span>
                  <ArrowUpRight size={16} />
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-section">
        <div className="cta-decoration cta-decoration-one" />
        <div className="cta-decoration cta-decoration-two" />
        <Reveal className="container cta-content">
          <p className="eyebrow eyebrow-light">The next chapter starts somewhere</p>
          <h2>Your Next Home<br /><span>Is Waiting</span></h2>
          <p>Take a first look around. The sample collection is just the beginning.</p>
          <div className="cta-actions">
            <Link className="button button-gold" to="/properties">Explore properties <ArrowUpRight size={17} /></Link>
            <Link className="button button-ghost" to="/list-property">List your property <ArrowUpRight size={17} /></Link>
          </div>
        </Reveal>
      </section>
      <PropertyDetailsModal property={selectedProperty} onClose={() => setSelectedProperty(null)} />
    </>
  );
}
