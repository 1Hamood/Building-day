"use client";

import { ArrowLeft, ArrowRight, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";

const EVENT_SLUG = "hack-night-sf";

export default function JoinPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [building, setBuilding] = useState("");
  const [skillInput, setSkillInput] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [lookingFor, setLookingFor] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function addSkill() {
    const value = skillInput.trim().replace(/,$/, "");
    if (value && !skills.some((skill) => skill.toLowerCase() === value.toLowerCase())) setSkills([...skills, value]);
    setSkillInput("");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!name.trim() || !building.trim() || !skills.length || !lookingFor.trim()) {
      setError("Add your name, what you are building, at least one skill, and what you need help with.");
      return;
    }
    const supabase = getSupabase();
    if (!supabase) { setError("Supabase is not configured yet. Add the two public environment variables to continue."); return; }
    setSaving(true);
    const { data: authData, error: authError } = await supabase.auth.signInAnonymously();
    if (authError || !authData.user) { setError(authError?.message ?? "Could not start a guest session."); setSaving(false); return; }
    const { error: profileError } = await supabase.from("profiles").upsert({
      id: authData.user.id,
      event_slug: EVENT_SLUG,
      full_name: name.trim(),
      building_description: building.trim(),
      skills,
      looking_for: lookingFor.split(",").map((item) => item.trim()).filter(Boolean),
      contact_handle: contact.trim() || null,
    });
    if (profileError) { setError(profileError.message); setSaving(false); return; }
    router.push("/room");
  }

  return <main className="shell"><header className="topbar"><div className="brand"><span className="brand-mark">↗</span> SupaConnect</div><button className="back" onClick={() => router.push("/")}><ArrowLeft size={14} /> Back home</button></header>
    <section className="form-wrap"><div className="form-header"><div className="eyebrow"><span className="eyebrow-dot" /> Step 01 / Your signal</div><h1>Give the room a reason to find you.</h1><p>Two minutes now means better conversations later. Keep it specific — the details are what make the matches useful.</p></div>
      <form className="form" onSubmit={submit}>
        <div className="form-grid"><div className="field"><label htmlFor="name">Your name</label><input className="input" id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ada Lovelace" /></div><div className="field"><label htmlFor="contact">Contact handle <small>(optional)</small></label><input className="input" id="contact" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="@ada or ada.dev" /></div></div>
        <div className="field"><label htmlFor="building">What are you building?</label><textarea className="textarea" id="building" value={building} onChange={(e) => setBuilding(e.target.value)} placeholder="A lightweight way for teams to understand customer feedback..." /></div>
        <div className="field"><label htmlFor="skills">Your sharpest skills</label><div style={{display:"flex",gap:8}}><input className="input" id="skills" value={skillInput} onChange={(e) => setSkillInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addSkill(); } }} placeholder="Product design, Rust, growth..." /><button className="btn btn-quiet" type="button" onClick={addSkill} aria-label="Add skill"><Plus size={17} /></button></div><small>Press Enter after each skill.</small>{skills.length > 0 && <div className="match-meta">{skills.map((skill) => <span className="tag" key={skill}>{skill} <button type="button" onClick={() => setSkills(skills.filter((item) => item !== skill))}><X size={11} /></button></span>)}</div>}</div>
        <div className="field"><label htmlFor="looking">What kind of help are you looking for?</label><input className="input" id="looking" value={lookingFor} onChange={(e) => setLookingFor(e.target.value)} placeholder="Design partner, go-to-market, database advice" /><small>Separate a few needs with commas.</small></div>
        {error && <div className="error">{error}</div>}
        <div className="form-footer"><button className="back" type="button" onClick={() => router.push("/")}>Not ready yet</button><button className="btn btn-primary" disabled={saving} type="submit">{saving ? "Joining..." : "Enter the room"} <ArrowRight size={16} /></button></div>
      </form>
    </section>
  </main>;
}
