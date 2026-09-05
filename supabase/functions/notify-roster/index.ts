import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  fmt,
  TOTAL_WEEKS,
  getCurrentWeekRoster,
  generateRosterPDF,
  sendTelegramDocument,
} from "../_shared/roster.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST" && req.method !== "GET") {
    return new Response("Method not allowed", { status: 405 });
  }

  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const chatId   = Deno.env.get("TELEGRAM_CHAT_ID");
  if (!botToken || !chatId) {
    return new Response(
      JSON.stringify({ error: "Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID" }),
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
      JSON.stringify({ error: "No settings found" }),
      { status: 404, headers: { "Content-Type": "application/json" } },
    );
  }

  const names: string[] =
    typeof settings.names === "string" ? JSON.parse(settings.names) : settings.names;

  const { roster, week } = getCurrentWeekRoster(names, settings.start_date);
  const weekLabel   = `Week ${week.index + 1} of ${TOTAL_WEEKS}`;
  const dateRange   = `${fmt(week.start)} – ${fmt(week.end)}`;
  const assigned    = new Set(Object.values(roster));
  const restingName = names.find((n) => !assigned.has(n));

  const pdfBytes = await generateRosterPDF({
    weekLabel, roster, restingName,
    weekStart: week.start,
    weekEnd: week.end,
  });

  const result = await sendTelegramDocument(
    botToken, chatId, pdfBytes,
    `<b>HouseMeister</b> — ${weekLabel} (${dateRange})`,
  );

  return new Response(
    JSON.stringify({ success: result.ok, week: weekLabel, dateRange }),
    { headers: { "Content-Type": "application/json" } },
  );
});
