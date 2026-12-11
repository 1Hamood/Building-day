import type { PublicProfile } from "./supabase";

const STOP_WORDS = new Set(["and", "the", "for", "with", "from", "that", "this", "need", "help", "looking"]);

function words(value: string | string[]) {
  const text = Array.isArray(value) ? value.join(" ") : value;
  return text.toLowerCase().split(/[^a-z0-9+#.-]+/).filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}

function overlap(left: string[], right: string[]) {
  const rightSet = new Set(right);
  return left.filter((word) => rightSet.has(word));
}

export type Match = PublicProfile & {
  score: number;
  reason: string;
};

export function rankMatches(me: ProfileLike, candidates: PublicProfile[]): Match[] {
  const myNeeds = words(me.looking_for);
  const myBuild = words(me.building_description);
  const mySkills = words(me.skills);

  return candidates
    .filter((candidate) => candidate.id !== me.id && candidate.event_slug === me.event_slug)
    .map((candidate) => {
      const theirSkills = words(candidate.skills);
      const theirNeeds = words(candidate.looking_for);
      const theirBuild = words(candidate.building_description);
      const helpYou = overlap(myNeeds, theirSkills);
      const helpThem = overlap(theirNeeds, mySkills);
      const sharedContext = overlap(myBuild, theirBuild);
      const score = helpYou.length * 5 + helpThem.length * 4 + sharedContext.length * 2;

      const details: string[] = [];
      if (helpYou.length) details.push(`${candidate.full_name.split(" ")[0]} brings ${helpYou.slice(0, 2).join(" + ")}`);
      if (helpThem.length) details.push(`you can help with ${helpThem.slice(0, 2).join(" + ")}`);
      if (sharedContext.length) details.push(`you share context around ${sharedContext.slice(0, 2).join(" + ")}`);
      if (!details.length) details.push("you are both building in the same room");

      return { ...candidate, score, reason: details.join(" · ") + "." };
    })
    .sort((a, b) => b.score - a.score || a.full_name.localeCompare(b.full_name))
    .slice(0, 5);
}

type ProfileLike = Pick<PublicProfile, "id" | "event_slug" | "building_description" | "skills" | "looking_for">;
