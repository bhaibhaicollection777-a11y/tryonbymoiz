import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Camera, Layers3, Store } from "lucide-react";
import { ApplicationForm } from "./application-form";
import "./retailers.css";

export const metadata: Metadata = {
  title: "Try On Studio for Clothing Retailers",
  description: "Give shoppers a live virtual fitting room for your clothing collection. Apply for free retailer testing.",
  robots: { index: true, follow: true },
};

const outfits = [
  { src: "/garments/pakistani/outfit-0.webp", label: "Embroidered lehenga" },
  { src: "/garments/decart-bomber.png", label: "Men’s bomber jacket" },
  { src: "/garments/fashion/dress.webp", label: "Floral midi dress" },
  { src: "/garments/decart-polo.png", label: "Men’s classic polo" },
];

export default function RetailerLanding() {
  return <main className="retail-page">
    <header className="retail-nav">
      <Link href="/retailers" className="retail-logo">Try On Studio<span>.</span></Link>
      <Link href="/login?next=retailer">Check trial access</Link>
    </header>
    <section className="retail-hero">
      <div className="retail-intro">
        <p className="retail-eyebrow">Virtual try-on for fashion retailers</p>
        <h1>Give shoppers a<br />fitting room <em>anywhere.</em></h1>
        <p>Let customers see your clothes on themselves with live camera try-on. Use your own garments for an online store or an in-store demo.</p>
        <div className="retail-hero-actions">
          <a href="#apply" className="retail-cta">Apply for free testing <ArrowRight size={18} /></a>
          <Link href="/">Explore the fitting room</Link>
        </div>
      </div>
      <div className="retail-lookbook" aria-label="Example garment previews">
        {outfits.map((outfit) => <figure key={outfit.src}>
          <img src={outfit.src} alt={outfit.label} width={560} height={560} />
          <figcaption>{outfit.label}</figcaption>
        </figure>)}
      </div>
    </section>
    <section className="retail-benefits" aria-label="How retailers use Try On Studio">
      <div><Layers3 size={24} /><div><h2>Your own collection</h2><p>Try men’s and women’s collections, from jackets and polos to dresses and bridal sets.</p></div></div>
      <div><Camera size={24} /><div><h2>Live camera preview</h2><p>Switch outfits and check how fabrics and details look in motion.</p></div></div>
      <div><Store size={24} /><div><h2>Online or in-store</h2><p>Use a branded fitting-room link. Shopify product buttons are available for pilots.</p></div></div>
    </section>
    <section className="retail-apply" id="apply">
      <div>
        <p className="retail-eyebrow">For clothing brands and shops</p>
        <h2>Try it with<br /><em>your collection.</em></h2>
        <p>Tell us how you sell and where you’d use try-on. Approved retailers get three days of free testing with up to three live sessions per day.</p>
      </div>
      <ApplicationForm />
    </section>
    <footer className="retail-footer"><Link href="/retailers" className="retail-logo">Try On Studio<span>.</span></Link><Link href="/login?next=retailer">Retailer sign-in</Link></footer>
  </main>;
}
