import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const PAGE_EXPENSE_PREFIX = "__PAGE_EXPENSE__";

function getSupabase() {
  let url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/^["']|["']$/g, "");
  let key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim().replace(/^["']|["']$/g, "");

  const defaultUrl = "https://pzjkqklnjirovtydoycs.supabase.co";
  const defaultKey = "sb_publishable_64rHjV3LSxtbnUSNVAFAKQ_TbxH1OW_";

  if (!url || !url.includes("supabase.co") || url.startsWith("sb_")) {
    url = defaultUrl;
  } else if (!url.startsWith("http://") && !url.startsWith("https://")) {
    url = `https://${url}`;
  }

  if (!key || key.startsWith("http")) {
    key = defaultKey;
  }

  return createClient(url, key);
}

function parseExpenseRow(row) {
  const inv = String(row.invoice_no || "");
  let month = inv.startsWith(PAGE_EXPENSE_PREFIX)
    ? inv.slice(PAGE_EXPENSE_PREFIX.length)
    : String(row.event_date || "").slice(0, 7);
  let note = "";
  let amount = Math.max(0, Number(row.total_amount || 0));

  if (row.notes) {
    try {
      const parsed = JSON.parse(row.notes);
      if (parsed?.month) month = String(parsed.month);
      if (typeof parsed?.note === "string") note = parsed.note;
      if (parsed?.amount !== undefined && !isNaN(Number(parsed.amount))) {
        amount = Math.max(0, Number(parsed.amount));
      }
    } catch {
      note = String(row.notes);
    }
  }

  return {
    id: row.id,
    month,
    amount,
    note,
    updated_at: row.updated_at || row.created_at,
  };
}

// GET /api/admin/page-expenses - Fetch all monthly page management expenses
export async function GET() {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("event_bookings")
      .select("id, invoice_no, event_date, total_amount, notes, created_at, updated_at")
      .like("invoice_no", `${PAGE_EXPENSE_PREFIX}%`)
      .order("event_date", { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, error: error.message, expenses: {} }, { status: 200 });
    }

    const expenses = {};
    (data || []).forEach((row) => {
      const item = parseExpenseRow(row);
      if (/^\d{4}-\d{2}$/.test(item.month)) {
        expenses[item.month] = item;
      }
    });

    return NextResponse.json({ success: true, expenses });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message, expenses: {} }, { status: 200 });
  }
}

// POST /api/admin/page-expenses - Upsert monthly page management spend
export async function POST(req) {
  try {
    const supabase = getSupabase();
    const body = await req.json().catch(() => ({}));
    const month = String(body.month || "").trim();
    const amount = Number(body.amount ?? 0);
    const note = String(body.note || "").trim();

    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ success: false, error: "Valid month (YYYY-MM) is required" }, { status: 400 });
    }
    if (isNaN(amount) || amount < 0) {
      return NextResponse.json({ success: false, error: "Valid expense amount (0 or more) is required" }, { status: 400 });
    }

    const invoiceNo = `${PAGE_EXPENSE_PREFIX}${month}`;
    const eventDate = `${month}-01`;
    const notesJson = JSON.stringify({ month, amount, note });

    const { data: existing } = await supabase
      .from("event_bookings")
      .select("id")
      .eq("invoice_no", invoiceNo)
      .maybeSingle();

    let savedRow = null;
    if (existing) {
      const { data, error } = await supabase
        .from("event_bookings")
        .update({
          total_amount: amount,
          paid_amount: 0,
          remaining_amount: 0,
          status: "SYSTEM_EXPENSE",
          event_date: eventDate,
          notes: notesJson,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select("id, invoice_no, event_date, total_amount, notes, created_at, updated_at")
        .single();

      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
      }
      savedRow = data;
    } else {
      const { data, error } = await supabase
        .from("event_bookings")
        .insert([
          {
            client_name: "__SYSTEM_PAGE_EXPENSE__",
            event_title: `Page Management (${month})`,
            event_date: eventDate,
            service_type: "Page Management",
            total_amount: amount,
            paid_amount: 0,
            remaining_amount: 0,
            status: "SYSTEM_EXPENSE",
            invoice_no: invoiceNo,
            notes: notesJson,
          },
        ])
        .select("id, invoice_no, event_date, total_amount, notes, created_at, updated_at")
        .single();

      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
      }
      savedRow = data;
    }

    return NextResponse.json({
      success: true,
      expense: parseExpenseRow(savedRow),
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

// DELETE /api/admin/page-expenses?month=YYYY-MM - Delete a month's page expense record
export async function DELETE(req) {
  try {
    const supabase = getSupabase();
    const { searchParams } = new URL(req.url);
    const month = String(searchParams.get("month") || "").trim();

    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ success: false, error: "Valid month (YYYY-MM) is required" }, { status: 400 });
    }

    const invoiceNo = `${PAGE_EXPENSE_PREFIX}${month}`;
    const { error } = await supabase
      .from("event_bookings")
      .delete()
      .eq("invoice_no", invoiceNo);

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, month });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
