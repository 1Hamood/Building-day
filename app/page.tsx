"use client";

import { ArrowRight, Radio, Users, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

export default function Home() {
  const router = useRouter();
  const [shareOpen, setShareOpen] = useState(false);
  const [qrCode, setQrCode] = useState("");

  useEffect(() => {
    if (!shareOpen) return;
    void QRCode.toDataURL(window.location.href, { width: 280, margin: 2, color: { dark: "#11130d", light: "#f4f1ea" } }).then(setQrCode);
  }, [shareOpen]);

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark">↗</span> SupaConnect</div>
        <div className="topbar-note">Networking, with signal</div>
      </header>
      <section className="hero">
        <div className="eyebrow"><span className="eyebrow-dot" /> Live at Hack Night SF</div>
        <h1>Find your people <span>in the room.</span></h1>
        <p className="hero-copy">The fastest way to turn a room full of ambitious builders into the right conversations. Tell us what you are making. We will surface who can help.</p>
        <div className="hero-actions">
          <button className="btn btn-primary" onClick={() => router.push("/join")}>Join the room <ArrowRight size={16} /></button>
          <button className="btn btn-quiet" onClick={() => router.push("/room")}>View live room</button>
          <button className="btn btn-quiet" onClick={() => setShareOpen(true)}>Share via QR</button>
        </div>
        <div className="hero-foot"><div className="avatar-stack"><span>AR</span><span>MK</span><span>JL</span><span>+9</span></div><span>12 builders are connecting right now</span></div>
      </section>
      <section className="landing-grid">
        <div className="feature"><div className="feature-num">01 / SIGNAL</div><h3>Skip the awkward lap</h3><p>Share a little context and arrive at the right conversation faster.</p></div>
        <div className="feature"><div className="feature-num">02 / MATCH</div><h3>Good chemistry, ranked</h3><p>Skills and needs are compared to make every recommendation count.</p></div>
        <div className="feature"><div className="feature-num">03 / LIVE</div><h3>The room keeps moving</h3><p>New people appear as they join. Your next collaborator might be five seconds away.</p></div>
      </section>
      {shareOpen && <div className="qr-backdrop" role="presentation" onClick={() => setShareOpen(false)}><div className="qr-modal" role="dialog" aria-modal="true" aria-labelledby="qr-title" onClick={(event) => event.stopPropagation()}><button className="qr-close" onClick={() => setShareOpen(false)} aria-label="Close QR code">×</button><div className="eyebrow"><span className="eyebrow-dot" /> Bring the room with you</div><h2 id="qr-title">Scan to join SupaConnect.</h2><p>Point your camera at this code to open the live networking room.</p>{qrCode ? <img className="qr-image" src={qrCode} alt="QR code for SupaConnect" /> : <div className="qr-loading">Generating your code...</div>}<div className="qr-url">supaconnect-red.vercel.app</div></div></div>}
    </main>
  );
}
