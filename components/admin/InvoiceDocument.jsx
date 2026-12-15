"use client";
import React from "react";

export default function InvoiceDocument({ data, id = "printable-invoice" }) {
  const {
    clientName = "",
    clientId = "CLI-2026-089",
    invoiceNo = "INV-2026-0042",
    invoiceDate = "August 25, 2026",
    dueDate = "Upon Receipt",
    serviceName = "Photography Services",
    description = "High-resolution fine-art photography & candid coverage",
    duration = "",
    eventDates = [],
    eventDate = "",
    programs = [],
    hasAlbum = false,
    totalAmount = 20000,
    paidAmount = 0,
    status = "UNPAID",
    notes = "",
  } = data || {};

  const remainingBalance = Math.max(0, Number(totalAmount || 0) - Number(paidAmount || 0));

  const formatPKR = (num) => {
    return `PKR ${Number(num || 0).toLocaleString("en-US")}`;
  };

  const getStatusBadge = () => {
    switch (status) {
      case "PAID":
      case "FULLY PAID":
        return { text: "PAID", bg: "bg-[#e8f5e9]", color: "text-[#2e7d32]" };
      case "UNPAID":
      case "NOT PAID":
        return { text: "UNPAID", bg: "bg-[#ffebee]", color: "text-[#c62828]" };
      default:
        return { text: "PARTIALLY PAID", bg: "bg-[#eceff1]", color: "text-[#455a64]" };
    }
  };

  const badge = getStatusBadge();

  const formatDateDisplay = (dateStr) => {
    if (!dateStr) return "";
    try {
      const d = new Date(dateStr + "T00:00:00");
      if (isNaN(d.getTime())) return dateStr;
      const day = d.getDate();
      const month = d.toLocaleDateString("en-US", { month: "short" });
      const year = d.getFullYear();
      return `${day} ${month} ${year}`;
    } catch {
      return dateStr;
    }
  };

  // Normalize per-program services (supports object {photography,videography,drone}, array, or "Photo+Video+Drone" string)
  const formatProgramServices = (svc) => {
    if (!svc) return "";
    if (Array.isArray(svc)) {
      return svc.filter(Boolean).join(", ");
    }
    if (typeof svc === "object") {
      const list = [];
      if (svc.photography) list.push("Photography");
      if (svc.videography) list.push("Videography");
      if (svc.drone) list.push("Drone");
      return list.join(", ");
    }
    if (typeof svc === "string") {
      return svc
        .split(/[+,]/)
        .map((s) => s.trim())
        .filter((s) => s && s.toLowerCase() !== "none")
        .map((s) => {
          const low = s.toLowerCase();
          if (low === "photo") return "Photography";
          if (low === "video") return "Videography";
          if (low === "drone") return "Drone";
          return s;
        })
        .join(", ");
    }
    return "";
  };

  const validPrograms = Array.isArray(programs)
    ? programs.filter((p) => p && (p.name || p.date || p.services))
    : [];

  // Only take actual event dates selected by the user (never fall back to invoice creation date)
  const rawList = Array.isArray(eventDates) && eventDates.length > 0
    ? eventDates
    : (eventDate && eventDate.trim() ? [eventDate.trim()] : []);
  const validEventDates = rawList.filter((d) => d && typeof d === "string" && d.trim());

  return (
    <div
      id={id}
      className="bg-white text-black w-full max-w-[800px] mx-auto p-10 md:p-12 shadow-2xl box-border selection:bg-neutral-200"
      style={{
        fontFamily: "'Montserrat', -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <div>
        {/* Top Header */}
        <div className="flex items-start justify-between pb-6">
          <div>
            <h1
              className="text-[30px] md:text-[34px] font-extrabold tracking-[0.02em] text-black m-0 leading-none"
              style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 800 }}
            >
              FS VISUALS
            </h1>
            <p
              className="text-[10px] md:text-[11px] tracking-[0.28em] text-[#71717a] uppercase font-medium mt-2"
              style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 500 }}
            >
              PHOTOGRAPHY &amp; VIDEOGRAPHY
            </p>
          </div>

          <div className="flex flex-col items-end">
            <h2
              className="text-[30px] md:text-[34px] font-normal tracking-[0.2em] text-black m-0 leading-tight uppercase"
              style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 400 }}
            >
              INVOICE
            </h2>
            <div
              className={`mt-3.5 px-3.5 py-1 text-[9.5px] font-bold tracking-[0.16em] uppercase rounded-[2px] ${badge.bg} ${badge.color}`}
              style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
            >
              {badge.text}
            </div>
          </div>
        </div>

        {/* Divider line */}
        <div className="w-full h-[1px] bg-[#e9ecef] mb-8" />

        {/* Billed To & Metadata */}
        <div className="grid grid-cols-2 gap-6 mb-10 items-start">
          {/* Left: Client Info */}
          <div>
            <p
              className="text-[10.5px] tracking-[0.18em] uppercase text-[#6c757d] font-semibold mb-1"
              style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 600 }}
            >
              BILLED TO
            </p>
            <h3
              className="text-[15.5px] font-bold text-black leading-tight"
              style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
            >
              {clientName && clientName.trim() ? clientName : "Client Name"}
            </h3>
            <p
              className="text-[12.5px] text-[#495057] font-normal mt-1"
              style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 400 }}
            >
              Client ID: {clientId}
            </p>
          </div>

          {/* Right: Invoice Metadata */}
          <div className="flex flex-col items-end text-right space-y-1.5">
            <div className="flex items-center justify-end gap-2">
              <span
                className="text-[10.5px] tracking-[0.14em] uppercase text-[#6c757d] font-semibold"
                style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 600 }}
              >
                INVOICE NO:
              </span>
              <span
                className="font-bold text-black text-[13px]"
                style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
              >
                {invoiceNo}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2">
              <span
                className="text-[10.5px] tracking-[0.14em] uppercase text-[#6c757d] font-semibold"
                style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 600 }}
              >
                INVOICE DATE:
              </span>
              <span
                className="font-normal text-black text-[13px]"
                style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 500 }}
              >
                {invoiceDate}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2">
              <span
                className="text-[10.5px] tracking-[0.14em] uppercase text-[#6c757d] font-semibold"
                style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 600 }}
              >
                DUE DATE:
              </span>
              <span
                className="font-normal text-black text-[13px]"
                style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 500 }}
              >
                {dueDate}
              </span>
            </div>
          </div>
        </div>

        {/* Table Section */}
        <div className="mb-8">
          {/* Table Header Bar */}
          <div
            className="grid grid-cols-12 py-2 px-3 bg-[#f8f9fa] border-b-[2px] border-black text-[10.5px] font-bold tracking-[0.18em] uppercase text-[#6c757d]"
            style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
          >
            <div className="col-span-6 text-left">DESCRIPTION</div>
            <div className="col-span-3 text-center">TOTAL DAYS</div>
            <div className="col-span-3 text-right">AMOUNT</div>
          </div>

          {/* Table Row */}
          {validPrograms.length > 0 ? (
            <div className="border-b border-[#e9ecef]">
              {/* Top Package Summary Row */}
              <div className="grid grid-cols-12 py-3.5 px-3 items-start">
                <div className="col-span-6 pr-4">
                  <p
                    className="font-bold text-[14.5px] text-black leading-tight"
                    style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
                  >
                    {serviceName}
                  </p>
                  {description && (
                    <p
                      className="text-[12px] text-[#6c757d] font-normal mt-1 leading-snug"
                      style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 400 }}
                    >
                      {description}
                    </p>
                  )}
                </div>
                <div
                  className="col-span-3 text-center pt-0.5"
                  style={{ fontFamily: "'Montserrat', sans-serif" }}
                >
                  <div
                    className="font-bold text-[13.5px] text-black leading-tight"
                    style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
                  >
                    {duration && duration.trim()
                      ? duration
                      : `${validPrograms.length} ${validPrograms.length === 1 ? "Day" : "Days"}`}
                  </div>
                </div>
                <div
                  className="col-span-3 text-right font-bold text-[13.5px] text-black pt-0.5"
                  style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
                >
                  {formatPKR(totalAmount)}
                </div>
              </div>

              {/* Per-Event Coverage Breakdown Rows */}
              <div className="border-t border-[#e9ecef] divide-y divide-[#f1f3f5] bg-[#fcfcfd]">
                {validPrograms.map((prog, idx) => {
                  const svcText = formatProgramServices(prog.services);
                  const dateLabel = prog.date ? formatDateDisplay(prog.date) : "";
                  const venueText = (prog.venue || prog.location || "").trim();
                  return (
                    <div
                      key={prog.id || idx}
                      className="grid grid-cols-12 py-2.5 px-3 items-center"
                    >
                      <div className="col-span-6 pr-4">
                        <div
                          className="text-[12px] font-bold text-black leading-tight"
                          style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
                        >
                          {validPrograms.length > 1 && (
                            <span className="text-[#868e96] font-semibold mr-1.5">
                              Day {idx + 1} ·
                            </span>
                          )}
                          <span>{prog.name || `Event ${idx + 1}`}</span>
                        </div>
                        {venueText && (
                          <div
                            className="text-[11px] text-[#212529] font-medium mt-0.5 leading-snug"
                            style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 500 }}
                          >
                            Venue: {venueText}
                          </div>
                        )}
                        {svcText && (
                          <div
                            className="text-[10.5px] text-[#6c757d] font-normal mt-0.5 leading-snug"
                            style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 400 }}
                          >
                            {svcText}
                          </div>
                        )}
                      </div>
                      <div
                        className="col-span-3 text-center text-[11px] text-[#495057] font-semibold"
                        style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 600 }}
                      >
                        {dateLabel || "—"}
                      </div>
                      <div className="col-span-3 text-right text-[10.5px] text-[#868e96] font-medium">
                        Included
                      </div>
                    </div>
                  );
                })}

                {hasAlbum && (
                  <div className="grid grid-cols-12 py-2 px-3 items-center">
                    <div className="col-span-6 pr-4">
                      <div
                        className="text-[12px] font-bold text-black leading-tight"
                        style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
                      >
                        Luxury Printed Album
                      </div>
                    </div>
                    <div
                      className="col-span-3 text-center text-[11px] text-[#6c757d] font-medium"
                      style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 500 }}
                    >
                      Package Add-on
                    </div>
                    <div
                      className="col-span-3 text-right text-[10.5px] text-[#2e7d32] font-bold"
                      style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
                    >
                      Included
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-12 py-4 px-3 border-b border-[#e9ecef] items-start">
              <div className="col-span-6 pr-4">
                <p
                  className="font-bold text-[14.5px] text-black leading-tight"
                  style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
                >
                  {serviceName}
                </p>
                {description && (
                  <p
                    className="text-[12.5px] text-[#6c757d] font-normal mt-1 leading-snug"
                    style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 400 }}
                  >
                    {description}
                  </p>
                )}
              </div>
              <div
                className="col-span-3 text-center pt-0.5"
                style={{ fontFamily: "'Montserrat', sans-serif" }}
              >
                <div
                  className="font-bold text-[13.5px] text-black leading-tight"
                  style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
                >
                  {duration && duration.trim() ? duration : "—"}
                </div>
                {validEventDates.length > 0 && (
                  <div className="mt-1 space-y-0.5">
                    {validEventDates.map((dStr, idx) => (
                      <div
                        key={idx}
                        className="text-[11px] text-[#495057] font-semibold leading-snug tracking-tight"
                        style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 600 }}
                      >
                        {validEventDates.length > 1 && (
                          <span className="text-[#868e96] font-normal text-[10px] mr-1">
                            Day {idx + 1}:
                          </span>
                        )}
                        {formatDateDisplay(dStr)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div
                className="col-span-3 text-right font-bold text-[13.5px] text-black pt-0.5"
                style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
              >
                {formatPKR(totalAmount)}
              </div>
            </div>
          )}
        </div>

        {/* Summary Totals */}
        <div className="flex flex-col items-end mb-6 space-y-2">
          <div className="flex items-center justify-between w-64 text-[12.5px]">
            <span
              className="text-[#495057] font-medium"
              style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 500 }}
            >
              Total Project Amount:
            </span>
            <span
              className="font-bold text-black text-[13.5px]"
              style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
            >
              {formatPKR(totalAmount)}
            </span>
          </div>

          <div className="flex items-center justify-between w-64 text-[12.5px]">
            <span
              className="text-[#495057] font-medium"
              style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 500 }}
            >
              Amount Paid (Advance):
            </span>
            <span
              className="font-bold text-[#2e7d32] text-[13.5px]"
              style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
            >
              - {formatPKR(paidAmount)}
            </span>
          </div>
        </div>

        {/* Black Highlight Bar */}
        <div className="bg-black text-white px-6 py-4 mb-8 flex items-center justify-between rounded-none shadow-sm">
          <span
            className="text-[12px] font-bold tracking-[0.22em] uppercase text-white"
            style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
          >
            REMAINING BALANCE DUE
          </span>
          <span
            className="text-[22px] font-bold tracking-[0.02em] text-white"
            style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
          >
            {formatPKR(remainingBalance)}
          </span>
        </div>

        {/* Terms & Payment Notes */}
        <div className="mb-6">
          <div className="pb-1.5 border-b border-[#e9ecef]">
            <h4
              className="text-[10.5px] tracking-[0.18em] uppercase text-[#6c757d] font-bold"
              style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
            >
              TERMS &amp; PAYMENT NOTES
            </h4>
          </div>

          <div
            className="pt-2.5 space-y-2 text-[11.5px] text-[#495057] leading-relaxed font-normal"
            style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 400 }}
          >
            <p>
              <strong className="text-black font-bold">• Remaining Balance:</strong>{" "}
              {remainingBalance <= 0 && Number(totalAmount || 0) > 0
                ? "This invoice has been paid in full. No remaining balance is due."
                : `The remaining balance of ${formatPKR(remainingBalance)} must be paid on the day of the main event.`}
            </p>
            <p>
              <strong className="text-black font-bold">• Deliverables:</strong>{" "}
              We take every reasonable precaution to keep your photographs and project files safe and secure,
              including appropriate backup procedures. In the rare event of an unforeseen technical issue beyond our
              reasonable control, FS Visuals cannot be held liable for unforeseen technical accidents, such as sudden
              power disruptions or storage media failures. However, we will do our best to minimize any impact and
              assist wherever possible.
            </p>
            {notes && (
              <p>
                <strong className="text-black font-bold">• Note:</strong> {notes}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Footer Message */}
      <div className="pt-6 mt-6 border-t border-[#e9ecef] text-center">
        <h5
          className="font-bold text-[12px] tracking-[0.12em] text-black uppercase mb-1"
          style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
        >
          THANK YOU FOR CHOOSING FS VISUALS
        </h5>
        <p
          className="text-[11.5px] text-[#6c757d] font-normal mb-2.5"
          style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 400 }}
        >
          We are excited to capture your special moments and turn them into memories that last lifetime.
        </p>
        <p
          className="font-bold italic text-[12px] text-black m-0"
          style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
        >
          FS Visuals
        </p>
        <p
          className="italic text-[12px] font-bold text-black mt-0.5"
          style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}
        >
          &ldquo;Aap ki yaadon ka cinematic safar.&rdquo;
        </p>
      </div>
    </div>
  );
}
