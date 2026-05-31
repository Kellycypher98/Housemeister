import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ZONES = [
  { id: "kitchen",  label: "Kitchen",         icon: "🍳" },
  { id: "hallway",  label: "Hallway",          icon: "🚪" },
  { id: "bathroom", label: "Bathroom",         icon: "🚿" },
  { id: "bins",     label: "Bins & Recycling", icon: "🗑️" },
];

const TOTAL_WEEKS = 8;

function getMondayOf(date: Date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function fmt(date: Date) {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function getCurrentWeekRoster(names: string[], startDateStr: string) {
  const monday = getMondayOf(new Date(startDateStr + "T00:00:00"));

  const weeks = Array.from({ length: TOTAL_WEEKS }, (_, i) => {
    const weekStart = new Date(monday);
    weekStart.setDate(monday.getDate() + i * 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    return { index: i, start: weekStart, end: weekEnd };
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let currentWeek = weeks[weeks.length - 1];
  for (const week of weeks) {
    if (today >= week.start && today <= week.end) {
      currentWeek = week;
      break;
    }
  }

  const roster: Record<string, string> = {};
  ZONES.forEach((zone, zi) => {
    const personIndex = (currentWeek.index + zi) % names.length;
    roster[zone.id] = names[personIndex];
  });

  return { roster, week: currentWeek };
}

async function sendWhatsApp(
  accountSid: string,
  authToken: string,
  from: string,
  to: string,
  body: string,
) {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const params = new URLSearchParams({ From: from, To: `whatsapp:${to}`, Body: body });

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: "Basic " + btoa(`${accountSid}:${authToken}`),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  const data = await res.json();
  return { ok: res.ok, data };
}

Deno.serve(async (req) => {
  if (req.method !== "POST" && req.method !== "GET") {
    return new Response("Method not allowed", { status: 405 });
  }

  const twilioAccountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const twilioAuthToken = Deno.env.get("TWILIO_AUTH_TOKEN");
  const twilioFrom = Deno.env.get("TWILIO_WHATSAPP_NUMBER"); // e.g. whatsapp:+14155238886

  if (!twilioAccountSid || !twilioAuthToken || !twilioFrom) {
    return new Response(
      JSON.stringify({ error: "Missing Twilio environment variables" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { data: settings, error } = await supabase
    .from("cleaning_settings")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(1)
    .single();

  if (error || !settings) {
    return new Response(
      JSON.stringify({ error: "No settings found", detail: error }),
      { status: 404, headers: { "Content-Type": "application/json" } },
    );
  }

  const names: string[] =
    typeof settings.names === "string"
      ? JSON.parse(settings.names)
      : settings.names;

  const phones: Record<string, string> =
    typeof settings.phones === "string"
      ? JSON.parse(settings.phones)
      : (settings.phones ?? {});

  const { roster, week } = getCurrentWeekRoster(names, settings.start_date);
  const weekLabel = `Week ${week.index + 1}`;
  const dateRange = `${fmt(week.start)} – ${fmt(week.end)}`;

  const assignedNames = new Set(Object.values(roster));
  const restingName = names.find((n) => !assignedNames.has(n));

  const rosterLines = ZONES.map((z) => `${z.icon} *${z.label}* → ${roster[z.id]}`).join("\n");
  const restLine = restingName ? `\n\n😴 ${restingName} has a rest week.` : "";
  const sharedMessage = `🏠 *HouseMeister – ${weekLabel}*\n📅 ${dateRange}\n\n${rosterLines}${restLine}\n\nGood luck! 💪`;

  const results: Array<{ name: string; status: string }> = [];

  for (const name of names) {
    const phone = phones[name];
    if (!phone) {
      results.push({ name, status: "skipped (no phone number)" });
      continue;
    }

    const personalMessage = `Hi ${name}! ${sharedMessage}`;
    const { ok, data } = await sendWhatsApp(
      twilioAccountSid,
      twilioAuthToken,
      twilioFrom,
      phone,
      personalMessage,
    );

    results.push({ name, status: ok ? `sent (sid: ${data.sid})` : `error: ${data.message}` });
  }

  return new Response(
    JSON.stringify({ success: true, week: weekLabel, dateRange, results }),
    { headers: { "Content-Type": "application/json" } },
  );
});
