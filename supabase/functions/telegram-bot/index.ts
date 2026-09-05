import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  ZONES,
  HOUSE_RULES,
  TOTAL_WEEKS,
  fmt,
  getCurrentWeekRoster,
  buildFullSchedule,
  generateRosterPDF,
  sendTelegramMessage,
  sendTelegramDocument,
} from "../_shared/roster.ts";

const HELP_TEXT = `🏠 <b>HouseMeister Bot</b>

Available commands:

/pdf — Send this week's roster as a PDF
/week — Show this week's assignments
/schedule — Show the full ${TOTAL_WEEKS}-week schedule
/rules — Show house rules (EN + DE)
/help — Show this message`;

async function loadSettings(supabase: ReturnType<typeof createClient>) {
  const { data, error } = await supabase
    .from("cleaning_settings")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(1)
    .single();

  if (error || !data) throw new Error("No settings found in database.");

  const names: string[] =
    typeof data.names === "string" ? JSON.parse(data.names) : data.names;

  return { names, startDate: data.start_date as string };
}

async function handlePDF(
  supabase: ReturnType<typeof createClient>,
  botToken: string,
  chatId: string,
) {
  const { names, startDate } = await loadSettings(supabase);
  const { roster, week } = getCurrentWeekRoster(names, startDate);
  const weekLabel   = `Week ${week.index + 1} of ${TOTAL_WEEKS}`;
  const dateRange   = `${fmt(week.start)} – ${fmt(week.end)}`;
  const assigned    = new Set(Object.values(roster));
  const restingName = names.find((n) => !assigned.has(n));

  const pdfBytes = await generateRosterPDF({
    weekLabel, roster, restingName,
    weekStart: week.start,
    weekEnd: week.end,
  });

  await sendTelegramDocument(
    botToken, chatId, pdfBytes,
    `<b>HouseMeister</b> — ${weekLabel} (${dateRange})`,
  );
}

async function handleWeek(
  supabase: ReturnType<typeof createClient>,
  botToken: string,
  chatId: string,
) {
  const { names, startDate } = await loadSettings(supabase);
  const { roster, week } = getCurrentWeekRoster(names, startDate);
  const weekLabel   = `Week ${week.index + 1} of ${TOTAL_WEEKS}`;
  const dateRange   = `${fmt(week.start)} – ${fmt(week.end)}`;
  const assigned    = new Set(Object.values(roster));
  const restingName = names.find((n) => !assigned.has(n));

  const lines = ZONES.map((z) => `${z.icon} <b>${z.label}</b> → ${roster[z.id] ?? "TBA"}`);
  const restLine = restingName ? `\n😴 <b>Rest week:</b> ${restingName}` : "";

  await sendTelegramMessage(
    botToken, chatId,
    `🏠 <b>HouseMeister — ${weekLabel}</b>\n📅 ${dateRange}\n\n${lines.join("\n")}${restLine}`,
  );
}

async function handleSchedule(
  supabase: ReturnType<typeof createClient>,
  botToken: string,
  chatId: string,
) {
  const { names, startDate } = await loadSettings(supabase);
  const allWeeks = buildFullSchedule(names, startDate);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const chunks: string[] = [];
  let current = `📅 <b>Full ${TOTAL_WEEKS}-Week Schedule</b>\n`;

  for (const w of allWeeks) {
    const isCurrent = today >= w.start && today <= w.end;
    const marker    = isCurrent ? " ◀ this week" : "";
    const lines     = ZONES.map((z) => `  ${z.icon} ${z.label}: ${w.roster[z.id]}`).join("\n");
    const restLine  = w.restingName ? `\n  😴 Rest: ${w.restingName}` : "";
    const block     = `\n<b>Week ${w.index + 1}</b>${marker} — ${fmt(w.start)}–${fmt(w.end)}\n${lines}${restLine}`;

    // Telegram limit is 4096 chars — split if needed
    if ((current + block).length > 3800) {
      chunks.push(current);
      current = block;
    } else {
      current += block;
    }
  }
  chunks.push(current);

  for (const chunk of chunks) {
    await sendTelegramMessage(botToken, chatId, chunk);
  }
}

async function handleRules(botToken: string, chatId: string) {
  const lines = HOUSE_RULES.map(
    (r, i) => `${i + 1}. ${r.en}\n    <i>${r.de}</i>`,
  ).join("\n\n");

  await sendTelegramMessage(
    botToken, chatId,
    `📋 <b>House Rules / Hausregeln</b>\n\n${lines}`,
  );
}

Deno.serve(async (req) => {
  // Telegram sends a GET when verifying the webhook — respond 200
  if (req.method === "GET") return new Response("OK", { status: 200 });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const botToken   = Deno.env.get("TELEGRAM_BOT_TOKEN")!;
  const ownerChatId = Deno.env.get("TELEGRAM_CHAT_ID")!;

  if (!botToken || !ownerChatId) {
    return new Response("Missing env vars", { status: 500 });
  }

  let update: Record<string, unknown>;
  try {
    update = await req.json();
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  // deno-lint-ignore no-explicit-any
  const message = (update.message ?? update.edited_message) as any;
  if (!message?.text) return new Response("OK", { status: 200 });

  const chatId = String(message.chat.id);

  // Only respond to the owner
  if (chatId !== ownerChatId) return new Response("OK", { status: 200 });

  // Strip bot username suffix from commands (e.g. /pdf@mybot → /pdf)
  const command = (message.text as string).trim().split(" ")[0].split("@")[0].toLowerCase();

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    switch (command) {
      case "/start":
      case "/help":
        await sendTelegramMessage(botToken, chatId, HELP_TEXT);
        break;

      case "/pdf":
      case "/roster":
        await sendTelegramMessage(botToken, chatId, "⏳ Generating PDF…");
        await handlePDF(supabase, botToken, chatId);
        break;

      case "/week":
        await handleWeek(supabase, botToken, chatId);
        break;

      case "/schedule":
        await handleSchedule(supabase, botToken, chatId);
        break;

      case "/rules":
        await handleRules(botToken, chatId);
        break;

      default:
        await sendTelegramMessage(
          botToken, chatId,
          `❓ Unknown command. Send /help to see what I can do.`,
        );
    }
  } catch (err) {
    await sendTelegramMessage(
      botToken, chatId,
      `❌ Something went wrong: ${(err as Error).message}`,
    );
  }

  return new Response("OK", { status: 200 });
});
