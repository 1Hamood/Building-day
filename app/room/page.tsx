"use client";

import { Bell, Check, Link2, Radio, RefreshCw, Sparkles, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabase, type Connection, type Profile, type PublicProfile } from "@/lib/supabase";
import { rankMatches, type Match } from "@/lib/matching";

const EVENT_SLUG = "hack-night-sf";

function initials(name: string) { return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase(); }
function avatarClass(index: number) { return `person-avatar ${index ? `alt-${index % 5}` : ""}`; }

export default function RoomPage() {
  const router = useRouter();
  const [me, setMe] = useState<Profile | null>(null);
  const [attendees, setAttendees] = useState<PublicProfile[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [contacts, setContacts] = useState<Record<string, string | null>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const supabase = getSupabase();

  const load = useCallback(async (quiet = false) => {
    if (!supabase) { setError("Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."); setLoading(false); return; }
    if (!quiet) setLoading(true);
    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) { router.replace("/join"); return; }
    const [profileRes, attendeesRes, connectionRes, contactRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", authData.user.id).single(),
      supabase.rpc("get_event_profiles", { p_event_slug: EVENT_SLUG }),
      supabase.from("connections").select("*").or(`requester_id.eq.${authData.user.id},receiver_id.eq.${authData.user.id}`),
      supabase.rpc("get_accepted_contacts"),
    ]);
    if (profileRes.error || !profileRes.data) { router.replace("/join"); return; }
    if (attendeesRes.error) setError(attendeesRes.error.message);
    setMe(profileRes.data as Profile);
    const publicAttendees = (attendeesRes.data ?? []) as PublicProfile[];
    setAttendees([profileRes.data as Profile, ...publicAttendees.filter((person) => person.id !== authData.user.id)]);
    setConnections((connectionRes.data ?? []) as Connection[]);
    const contactMap: Record<string, string | null> = {};
    (contactRes.data ?? []).forEach((row: { id: string; contact_handle: string | null }) => { contactMap[row.id] = row.contact_handle; });
    setContacts(contactMap);
    setLoading(false);
  }, [router, supabase]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!supabase) return;
    const channel = supabase.channel(`room-${EVENT_SLUG}`).on("postgres_changes", { event: "*", schema: "public", table: "public_profiles", filter: `event_slug=eq.${EVENT_SLUG}` }, () => void load(true)).on("postgres_changes", { event: "*", schema: "public", table: "connections" }, () => void load(true)).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [load, supabase]);

  const matches = useMemo<Match[]>(() => me ? rankMatches(me, attendees) : [], [me, attendees]);
  const pendingIncoming = connections.filter((connection) => connection.receiver_id === me?.id && connection.status === "pending").length;
  const connectionFor = (id: string) => connections.find((connection) => connection.requester_id === me?.id && connection.receiver_id === id);
  const connectedTo = (id: string) => connections.find((connection) => connection.status === "accepted" && (connection.requester_id === id || connection.receiver_id === id));

  async function connect(match: Match) {
    if (!supabase || !me) return;
    const { error: requestError } = await supabase.from("connections").insert({ requester_id: me.id, receiver_id: match.id, status: "pending" });
    if (requestError) setError(requestError.message); else void load(true);
  }
  async function respond(connection: Connection, status: "accepted" | "rejected") {
    if (!supabase) return;
    const { error: responseError } = await supabase.from("connections").update({ status }).eq("id", connection.id);
    if (responseError) setError(responseError.message); else void load(true);
  }

  if (loading) return <main className="shell"><header className="topbar"><div className="brand"><span className="brand-mark">↗</span> SupaConnect</div></header><div className="app-view"><div className="loading">Tuning into the room...</div></div></main>;
  if (!me) return null;
  const incoming = connections.filter((connection) => connection.receiver_id === me.id && connection.status === "pending");

  return <main className="shell"><header className="topbar"><div className="brand"><span className="brand-mark">↗</span> SupaConnect</div><div className="room-pill"><span className="status-dot" /> <strong>Hack Night SF</strong> · live room</div></header>
    <section className="app-view"><div className="app-header"><div><div className="eyebrow"><span className="eyebrow-dot" /> Your networking room</div><h1 className="app-title">Good people are building nearby.</h1><p className="app-subtitle">Welcome, {me.full_name.split(" ")[0]}. Here are the conversations with the most potential based on what you are making and what you need next.</p></div><button className="btn btn-quiet btn-small" onClick={() => void load()}><RefreshCw size={14} /> Refresh</button></div>
      {error && <div className="notice"><Sparkles size={15} /><span><strong>Heads up.</strong> {error}</span></div>}
      {incoming.length > 0 && <div className="notice"><Bell size={15} /><span><strong>{incoming.length} new connection {incoming.length > 1 ? "requests" : "request"}.</strong> Someone in the room thinks you should meet.</span></div>}
      <div className="room-layout"><section className="panel panel-pad"><div className="section-heading"><h2>Your top matches</h2><p>Top {Math.min(matches.length, 5)} of {Math.max(attendees.length - 1, 0)} people</p></div><div className="match-list">{matches.length ? matches.map((match, index) => { const existing = connectionFor(match.id); const accepted = connectedTo(match.id); return <article className="match-card" key={match.id}><div className={avatarClass(index)}>{initials(match.full_name)}</div><div><h3 className="match-name">{match.full_name}</h3><p className="match-building">{match.building_description}</p><div className="match-meta">{match.skills.slice(0, 4).map((skill) => <span className="tag" key={skill}>{skill}</span>)}</div><div className="why"><strong>Why you two should talk</strong><br />{match.reason}</div>{accepted && <div className="why"><strong><Check size={12} /> Connected</strong>{contacts[match.id] && <> · {contacts[match.id]}</>}</div>}</div><div className="match-action">{accepted ? <span className="connection-status">Connected</span> : existing ? <span className="connection-status">Request sent</span> : <button className="btn btn-primary btn-small" onClick={() => void connect(match)}><Link2 size={13} /> Connect</button>}</div></article>; }) : <div className="empty">You are the first one in this room. Your matches will appear as soon as other builders join.</div>}</div></section>
        <aside className="side-stack"><section className="panel panel-pad"> <div className="section-heading"><h2>In the room</h2><p><Radio size={13} /> live</p></div><div className="attendee-list">{attendees.map((person, index) => <div className="attendee" key={person.id}><div className={avatarClass(index)}>{initials(person.full_name)}</div><div className="attendee-copy"><p className="attendee-name">{person.full_name}{person.id === me.id ? " (you)" : ""}</p><p className="attendee-detail">{person.building_description}</p></div></div>)}</div></section>
          {incoming.length > 0 && <section className="panel panel-pad"><div className="section-heading"><h2>Connection requests</h2><p><Bell size={13} /> {incoming.length} waiting</p></div><div className="attendee-list">{incoming.map((connection) => { const person = attendees.find((item) => item.id === connection.requester_id); return person ? <div className="attendee" key={connection.id}><div className={avatarClass(2)}>{initials(person.full_name)}</div><div className="attendee-copy"><p className="attendee-name">{person.full_name}</p><p className="attendee-detail">wants to connect</p></div><button className="btn btn-primary btn-small" onClick={() => void respond(connection, "accepted")}><Check size={13} /></button></div> : null; })}</div></section>}
          <section className="panel panel-pad"><div className="section-heading"><h2>Your signal</h2><p><Users size={13} /> visible to the room</p></div><p className="match-building">{me.looking_for.join(" · ")}</p><button className="btn btn-quiet btn-small" style={{marginTop:16}} onClick={() => router.push("/join")}>Edit profile</button></section>
        </aside></div>
    </section>
  </main>;
}
