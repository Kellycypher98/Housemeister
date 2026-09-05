import { PDFDocument, rgb, StandardFonts } from "https://esm.sh/pdf-lib@1.17.1";

export const ZONES = [
  { id: "kitchen",  label: "Kitchen",         icon: "🍳" },
  { id: "hallway",  label: "Hallway",          icon: "🚪" },
  { id: "bathroom", label: "Bathroom",         icon: "🚿" },
  { id: "bins",     label: "Bins & Recycling", icon: "🗑️" },
];

export const TOTAL_WEEKS = 8;

export const HOUSE_RULES: Array<{ en: string; de: string }> = [
  {
    en: "Clean up after cooking and leave the kitchen exactly as you found it.",
    de: "Nach dem Kochen aufräumen und die Küche so hinterlassen, wie man sie vorgefunden hat.",
  },
  {
    en: "Rinse the shower basin after use and mop wet floors before leaving the bathroom.",
    de: "Duschwanne nach Gebrauch ausspülen und nasse Böden vor dem Verlassen des Badezimmers aufwischen.",
  },
  {
    en: "Clean the basin after brushing your teeth — leave it clear for the next person.",
    de: "Waschbecken nach dem Zähneputzen reinigen und frei hinterlassen.",
  },
  {
    en: "If leaving dishes overnight, keep them out of the sink. The sink must stay clear and free of food debris to prevent blockages. Scrape leftovers into the bin before soaking and cover dishes to keep flies away.",
    de: "Wenn Geschirr über Nacht stehen bleibt, bitte außerhalb des Spülbeckens aufstellen. Das Becken muss frei von Speiseresten bleiben. Essensreste vor dem Einweichen in den Müll geben und Geschirr abdecken, um Fliegen fernzuhalten.",
  },
  {
    en: "Keep cooking countertops clean and tidy at all times.",
    de: "Kocharbeitsplatten jederzeit sauber und ordentlich halten.",
  },
];

export function getMondayOf(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
  d.setHours(0, 0, 0, 0);
  return d;
}

export function fmt(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function fmtLong(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

// deno-lint-ignore no-explicit-any
export function wrapText(text: string, font: any, size: number, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(test, size) <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function getCurrentWeekRoster(names: string[], startDateStr: string) {
  const monday = getMondayOf(new Date(startDateStr + "T00:00:00"));
  const today  = new Date();
  today.setHours(0, 0, 0, 0);

  // Absolute weeks elapsed since the roster start — no upper limit
  const MS_PER_WEEK  = 7 * 24 * 60 * 60 * 1000;
  const absWeekIndex = Math.max(0, Math.floor((today.getTime() - monday.getTime()) / MS_PER_WEEK));

  const start = new Date(monday);
  start.setDate(monday.getDate() + absWeekIndex * 7);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  const roster: Record<string, string> = {};
  ZONES.forEach((zone, zi) => {
    roster[zone.id] = names[(absWeekIndex + zi) % names.length];
  });

  return {
    roster,
    week: {
      index: absWeekIndex % TOTAL_WEEKS, // position within the 8-week display cycle
      absIndex: absWeekIndex,
      start,
      end,
    },
  };
}

export function buildFullSchedule(names: string[], startDateStr: string) {
  const monday = getMondayOf(new Date(startDateStr + "T00:00:00"));
  const today  = new Date();
  today.setHours(0, 0, 0, 0);

  const MS_PER_WEEK      = 7 * 24 * 60 * 60 * 1000;
  const currentAbsIndex  = Math.max(0, Math.floor((today.getTime() - monday.getTime()) / MS_PER_WEEK));

  // Show TOTAL_WEEKS starting from the current week
  return Array.from({ length: TOTAL_WEEKS }, (_, i) => {
    const absIndex = currentAbsIndex + i;
    const start = new Date(monday);
    start.setDate(monday.getDate() + absIndex * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);

    const roster: Record<string, string> = {};
    ZONES.forEach((zone, zi) => {
      roster[zone.id] = names[(absIndex + zi) % names.length];
    });
    const assigned = new Set(Object.values(roster));
    const restingName = names.find((n) => !assigned.has(n));
    return { index: i, absIndex, start, end, roster, restingName };
  });
}

export async function generateRosterPDF(params: {
  weekLabel: string;
  roster: Record<string, string>;
  restingName?: string;
  weekStart: Date;
  weekEnd: Date;
}): Promise<Uint8Array> {
  const { weekLabel, roster, restingName, weekStart, weekEnd } = params;

  const doc  = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]);
  const W = page.getWidth();
  const H = page.getHeight();

  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const reg  = await doc.embedFont(StandardFonts.Helvetica);

  const navy     = rgb(0.094, 0.118, 0.188);
  const gold     = rgb(0.784, 0.647, 0.373);
  const peach    = rgb(0.918, 0.757, 0.616);
  const white    = rgb(1, 1, 1);
  const offWhite = rgb(0.965, 0.965, 0.965);
  const dark     = rgb(0.12, 0.12, 0.12);
  const muted    = rgb(0.5, 0.5, 0.5);
  const borderC  = rgb(0.80, 0.80, 0.80);

  // ── Header ────────────────────────────────────────────────────────────────
  const HEADER_H = 130;
  page.drawRectangle({ x: 0, y: H - HEADER_H, width: W, height: HEADER_H, color: navy });
  page.drawLine({ start: { x: 0, y: H - 16 }, end: { x: W, y: H - 16 }, thickness: 2.5, color: gold });
  page.drawLine({ start: { x: 0, y: H - 24 }, end: { x: W, y: H - 24 }, thickness: 1.0, color: gold });

  const BOX_X = 28, BOX_Y = H - 96, BOX_SIZE = 52;
  page.drawRectangle({ x: BOX_X, y: BOX_Y, width: BOX_SIZE, height: BOX_SIZE, color: white });
  page.drawRectangle({ x: BOX_X, y: BOX_Y, width: BOX_SIZE, height: BOX_SIZE, borderColor: gold, borderWidth: 1.5 });
  const logoText = "H.";
  page.drawText(logoText, {
    x: BOX_X + (BOX_SIZE - bold.widthOfTextAtSize(logoText, 20)) / 2,
    y: BOX_Y + 16,
    size: 20, font: bold, color: navy,
  });

  const LINE_X_START = BOX_X + BOX_SIZE + 14;
  const LINE_X_END   = W - 215;
  page.drawLine({ start: { x: LINE_X_START, y: H - 50 }, end: { x: LINE_X_END, y: H - 50 }, thickness: 1.5, color: gold });
  page.drawLine({ start: { x: LINE_X_START, y: H - 57 }, end: { x: LINE_X_END, y: H - 57 }, thickness: 0.75, color: gold });

  const TITLE_X = W - 208;
  page.drawText("Weekly Cleaning", { x: TITLE_X, y: H - 64,  size: 21, font: bold, color: gold });
  page.drawText("Roster",          { x: TITLE_X, y: H - 90,  size: 21, font: bold, color: gold });
  page.drawText("housemeister.app",{ x: TITLE_X, y: H - 110, size: 9,  font: reg,  color: peach });

  page.drawRectangle({ x: W * 0.55, y: H - HEADER_H, width: W * 0.45, height: 10, color: peach });

  // ── Body title ────────────────────────────────────────────────────────────
  const INFO_X     = 50;
  const bodyTitleY = H - HEADER_H - 44;
  const bodyTitle  = "Weekly Cleaning Roster";
  page.drawText(bodyTitle, {
    x: (W - bold.widthOfTextAtSize(bodyTitle, 22)) / 2,
    y: bodyTitleY,
    size: 22, font: bold, color: dark,
  });

  // ── Week info ─────────────────────────────────────────────────────────────
  let infoY = bodyTitleY - 34;
  const INFO_GAP = 18;

  for (const line of [
    { label: "Week Commencing:", value: fmtLong(weekStart) },
    { label: "Week Ending:",     value: fmtLong(weekEnd)   },
    { label: "Roster:",          value: weekLabel           },
  ]) {
    page.drawText(line.label, { x: INFO_X, y: infoY, size: 10, font: bold, color: dark });
    page.drawText(line.value, {
      x: INFO_X + bold.widthOfTextAtSize(line.label, 10) + 6,
      y: infoY, size: 10, font: reg, color: dark,
    });
    infoY -= INFO_GAP;
  }

  const divY = infoY - 10;
  page.drawLine({ start: { x: INFO_X, y: divY }, end: { x: W - INFO_X, y: divY }, thickness: 0.75, color: borderC });

  // ── Cleaning Schedule ─────────────────────────────────────────────────────
  const schedHeadY = divY - 22;
  page.drawText("Cleaning Schedule", { x: INFO_X, y: schedHeadY, size: 14, font: bold, color: dark });

  const TABLE_X   = INFO_X;
  const TABLE_W   = W - 2 * INFO_X;
  const COL1_W    = 185;
  const HDR_H     = 28;
  const ROW_H     = 32;
  const TABLE_TOP = schedHeadY - 16;
  const hdrBottom = TABLE_TOP - HDR_H;

  page.drawRectangle({ x: TABLE_X, y: hdrBottom, width: TABLE_W, height: HDR_H, color: navy });
  page.drawText("ZONE / AREA",     { x: TABLE_X + 12,          y: hdrBottom + 9, size: 9, font: bold, color: gold });
  page.drawText("ASSIGNED PERSON", { x: TABLE_X + COL1_W + 12, y: hdrBottom + 9, size: 9, font: bold, color: gold });

  const rows = [
    ...ZONES.map(z => ({ label: z.label, person: roster[z.id] ?? "TBA", isRest: false })),
    ...(restingName ? [{ label: "Rest Week", person: restingName, isRest: true }] : []),
  ];

  rows.forEach((row, i) => {
    const rowBottom = hdrBottom - (i + 1) * ROW_H;
    const bg = row.isRest ? rgb(0.99, 0.97, 0.93) : i % 2 === 0 ? white : offWhite;
    page.drawRectangle({ x: TABLE_X, y: rowBottom, width: TABLE_W, height: ROW_H, color: bg });
    page.drawLine({
      start: { x: TABLE_X, y: rowBottom }, end: { x: TABLE_X + TABLE_W, y: rowBottom },
      thickness: 0.5, color: borderC,
    });
    const textY = rowBottom + ROW_H / 2 - 4;
    page.drawText(row.label,  { x: TABLE_X + 12,          y: textY, size: 10, font: row.isRest ? bold : reg,  color: row.isRest ? muted : dark });
    page.drawText(row.person, { x: TABLE_X + COL1_W + 12, y: textY, size: 10, font: bold, color: row.isRest ? muted : dark });
  });

  const tableBottom = hdrBottom - rows.length * ROW_H;

  page.drawLine({
    start: { x: TABLE_X + COL1_W, y: tableBottom },
    end:   { x: TABLE_X + COL1_W, y: TABLE_TOP },
    thickness: 0.5, color: borderC,
  });
  page.drawRectangle({
    x: TABLE_X, y: tableBottom, width: TABLE_W, height: TABLE_TOP - tableBottom,
    borderColor: borderC, borderWidth: 0.75,
  });

  // ── House Rules / Hausregeln ──────────────────────────────────────────────
  let ruleY = tableBottom - 26;

  page.drawText("House Rules", { x: TABLE_X, y: ruleY, size: 13, font: bold, color: dark });
  const hausText = "/ Hausregeln";
  page.drawText(hausText, {
    x: TABLE_X + bold.widthOfTextAtSize("House Rules ", 13),
    y: ruleY, size: 13, font: bold, color: navy,
  });
  ruleY -= 20;

  const RULE_TW  = TABLE_W - 20;
  const NUM_W    = bold.widthOfTextAtSize("1.", 9) + 8;
  const EN_LH    = 12;
  const DE_LH    = 11;

  for (let i = 0; i < HOUSE_RULES.length; i++) {
    const rule = HOUSE_RULES[i];
    page.drawText(`${i + 1}.`, { x: TABLE_X + 10, y: ruleY, size: 9, font: bold, color: navy });

    const enLines = wrapText(rule.en, reg, 9, RULE_TW - NUM_W);
    for (let li = 0; li < enLines.length; li++) {
      page.drawText(enLines[li], { x: TABLE_X + 10 + NUM_W, y: ruleY - li * EN_LH, size: 9, font: reg, color: dark });
    }
    const enH = enLines.length * EN_LH;

    const deLines = wrapText(rule.de, reg, 8.5, RULE_TW - NUM_W);
    for (let li = 0; li < deLines.length; li++) {
      page.drawText(deLines[li], { x: TABLE_X + 10 + NUM_W, y: ruleY - enH - 2 - li * DE_LH, size: 8.5, font: reg, color: muted });
    }
    const deH = deLines.length * DE_LH;
    ruleY -= enH + 2 + deH + 8;
  }

  // ── Footer ────────────────────────────────────────────────────────────────
  page.drawRectangle({ x: 0, y: 0, width: W, height: 40, color: navy });
  page.drawLine({ start: { x: 0, y: 40 }, end: { x: W, y: 40 }, thickness: 1.5, color: gold });
  const footerText = "HouseMeister  •  Weekly Cleaning Roster";
  page.drawText(footerText, {
    x: (W - reg.widthOfTextAtSize(footerText, 9)) / 2,
    y: 14, size: 9, font: reg, color: peach,
  });

  return await doc.save();
}

export async function sendTelegramMessage(botToken: string, chatId: string, text: string) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
  });
  return await res.json();
}

export async function sendTelegramDocument(
  botToken: string,
  chatId: string,
  pdfBytes: Uint8Array,
  caption: string,
) {
  const form = new FormData();
  form.append("chat_id", chatId);
  form.append(
    "document",
    new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" }),
    "cleaning-roster.pdf",
  );
  form.append("caption", caption);
  form.append("parse_mode", "HTML");

  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendDocument`, {
    method: "POST",
    body: form,
  });
  return await res.json();
}
