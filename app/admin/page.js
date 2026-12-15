"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Download,
  RotateCcw,
  ArrowLeft,
  Check,
  Copy,
  Image as ImageIcon,
  Loader2,
  Camera,
  Film,
  Compass,
  BookOpen,
  Eye,
  EyeOff,
  Sliders,
  Lock,
  User,
  Mail,
  LogOut,
  ShieldCheck,
  Activity,
  FileText,
  Calendar,
  Plus,
  ChevronDown,
  CheckCircle2,
  AlertCircle,
  Trash2,
  CalendarDays,
} from "lucide-react";
import InvoiceDocument from "@/components/admin/InvoiceDocument";
import { createClient } from "@/lib/supabase/client";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

export default function AdminInvoicePage() {
  const toLocalDateStr = (d) => {
    const dt = d instanceof Date ? d : new Date();
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  };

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

  const formatDateToLong = (dateObj) => {
    const day = dateObj.getDate();
    const month = dateObj.toLocaleDateString("en-US", { month: "long" });
    const year = dateObj.getFullYear();
    return `${day} ${month} ${year}`;
  };

  const generateRandomClientId = () => {
    const year = new Date().getFullYear();
    const randomNum = String(Math.floor(10 + Math.random() * 990)).padStart(3, "0");
    return `CLI-${year}-${randomNum}`;
  };

  const generateRandomInvoiceNo = () => {
    const year = new Date().getFullYear();
    const randomNum = String(Math.floor(1 + Math.random() * 9999)).padStart(4, "0");
    return `INV-${year}-${randomNum}`;
  };

  const PROGRAM_PRESETS = [
    "Mayun",
    "Mehndi",
    "Bari",
    "Nikah",
    "Barat",
    "Walima",
    "Aqiqah",
    "Engagement",
    "Qawwali / Sangeet",
    "Birthday",
    "Corporate Event",
  ];

  // Global Luxury Album toggle (Common for the entire invoice package)
  const [hasGlobalAlbum, setHasGlobalAlbum] = useState(false);
  const [openOccasionIdx, setOpenOccasionIdx] = useState(null);

  // Per-event programs list (Occasion, Date, Venue, Specific Services: Photo, Video, Drone)
  const [programs, setPrograms] = useState([
    {
      id: "inv_prog_1",
      name: "Mayun",
      date: "",
      venue: "",
      services: {
        photography: true,
        videography: true,
        drone: false,
      },
    },
  ]);

  // Mobile active tab: 'editor' | 'preview'
  const [mobileTab, setMobileTab] = useState("editor");

  const [formData, setFormData] = useState({
    clientName: "",
    clientId: "CLI-2026-089",
    invoiceNo: "INV-2026-0042",
    rawDate: "2026-10-16",
    invoiceDate: "October 16, 2026",
    dueDate: "Upon Receipt",
    serviceName: "Photography & Videography Services",
    duration: "1 Day",
    eventDates: [],
    eventDate: "",
    programs: [
      {
        id: "inv_prog_1",
        name: "Mayun",
        date: "",
        venue: "",
        services: {
          photography: true,
          videography: true,
          drone: false,
        },
      },
    ],
    hasAlbum: false,
    description: "",
    totalAmount: 20000,
    paidAmount: 0,
    status: "UNPAID",
    notes: "",
  });

  // Compute combined service title & sync programs into formData
  const syncProgramsToFormData = (nextPrograms, nextAlbum) => {
    const allServicesSet = new Set();
    nextPrograms.forEach((p) => {
      if (p.services?.photography) allServicesSet.add("Photography");
      if (p.services?.videography) allServicesSet.add("Videography");
      if (p.services?.drone) allServicesSet.add("Drone");
    });
    if (nextAlbum) allServicesSet.add("Album");

    const titleParts = Array.from(allServicesSet);
    let title = "Photography Services";
    if (titleParts.length === 1) {
      title = `${titleParts[0]} Services`;
    } else if (titleParts.length === 2) {
      title = `${titleParts[0]} & ${titleParts[1]} Services`;
    } else if (titleParts.length > 2) {
      title = `${titleParts.slice(0, -1).join(", ")} & ${titleParts[titleParts.length - 1]} Services`;
    }

    const dayCount = Math.max(nextPrograms.length, 1);
    const durStr = dayCount === 1 ? "1 Day" : `${dayCount} Days`;
    const datesArr = nextPrograms.map((p) => p.date).filter(Boolean);

    setFormData((prev) => ({
      ...prev,
      serviceName: title,
      duration: durStr,
      eventDates: datesArr,
      eventDate: datesArr[0] || "",
      programs: nextPrograms,
      hasAlbum: nextAlbum,
    }));
  };

  // Initialize random client ID and current date safely on client mount
  useEffect(() => {
    const now = new Date();
    setFormData((prev) => ({
      ...prev,
      clientId: generateRandomClientId(),
      invoiceNo: generateRandomInvoiceNo(),
      rawDate: toLocalDateStr(now),
      invoiceDate: formatDateToLong(now),
    }));
  }, []);

  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadingPng, setDownloadingPng] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg, type = "success") => {
    setToastMessage({ msg, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleToggleGlobalAlbum = () => {
    const nextAlbum = !hasGlobalAlbum;
    setHasGlobalAlbum(nextAlbum);
    syncProgramsToFormData(programs, nextAlbum);
  };

  const handleAddProgram = () => {
    const usedNames = programs.map((p) => p.name);
    const nextPreset =
      PROGRAM_PRESETS.find((n) => !usedNames.includes(n)) ||
      `Event ${programs.length + 1}`;
    const lastDate = programs[programs.length - 1]?.date;
    let nextDateStr = "";
    if (lastDate) {
      const d = new Date(lastDate + (lastDate.includes("T") ? "" : "T00:00:00"));
      if (!isNaN(d.getTime())) {
        d.setDate(d.getDate() + 1);
        nextDateStr = toLocalDateStr(d);
      }
    }
    const nextPrograms = [
      ...programs,
      {
        id: `inv_prog_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: nextPreset,
        date: nextDateStr,
        venue: "",
        services: {
          photography: true,
          videography: true,
          drone: false,
        },
      },
    ];
    setPrograms(nextPrograms);
    syncProgramsToFormData(nextPrograms, hasGlobalAlbum);
  };

  const handleRemoveProgram = (idx) => {
    if (programs.length <= 1) return;
    const nextPrograms = programs.filter((_, i) => i !== idx);
    setPrograms(nextPrograms);
    syncProgramsToFormData(nextPrograms, hasGlobalAlbum);
  };

  const handleUpdateProgram = (idx, field, value) => {
    const nextPrograms = programs.map((p, i) =>
      i === idx ? { ...p, [field]: value } : p
    );
    setPrograms(nextPrograms);
    syncProgramsToFormData(nextPrograms, hasGlobalAlbum);
  };

  const handleToggleProgramService = (idx, serviceKey) => {
    const nextPrograms = programs.map((p, i) => {
      if (i !== idx) return p;
      const curr = p.services || { photography: true, videography: false, drone: false };
      const updatedSvc = { ...curr, [serviceKey]: !curr[serviceKey] };
      // Ensure at least one service remains checked per event
      if (!updatedSvc.photography && !updatedSvc.videography && !updatedSvc.drone) {
        return p;
      }
      return { ...p, services: updatedSvc };
    });
    setPrograms(nextPrograms);
    syncProgramsToFormData(nextPrograms, hasGlobalAlbum);
  };

  const handleStatusChange = (newStatus) => {
    const total = Math.max(0, Number(formData.totalAmount || 0));
    let newPaid = Math.max(0, Number(formData.paidAmount || 0));
    let resolvedStatus = newStatus;
    if (newStatus === "UNPAID" || total <= 0) {
      newPaid = 0;
      resolvedStatus = "UNPAID";
    } else if (newStatus === "PAID") {
      newPaid = total;
      resolvedStatus = "PAID";
    } else if (newStatus === "PARTIALLY PAID") {
      if (newPaid <= 0 || newPaid >= total) {
        newPaid = Math.round(total / 2);
      }
      resolvedStatus = newPaid <= 0 ? "UNPAID" : newPaid >= total ? "PAID" : "PARTIALLY PAID";
    }

    setFormData((prev) => ({
      ...prev,
      status: resolvedStatus,
      paidAmount: newPaid,
    }));
  };

  const handleTotalAmountChange = (val) => {
    const total = Math.max(0, Number(val) || 0);
    let autoStatus = formData.status;
    if (formData.paidAmount <= 0) {
      autoStatus = "UNPAID";
    } else if (formData.paidAmount >= total && total > 0) {
      autoStatus = "PAID";
    } else {
      autoStatus = "PARTIALLY PAID";
    }

    setFormData((prev) => ({
      ...prev,
      totalAmount: total,
      status: autoStatus,
    }));
  };

  const handlePaidAmountChange = (val) => {
    const paid = Math.max(0, Number(val) || 0);
    let autoStatus = formData.status;
    if (paid <= 0) {
      autoStatus = "UNPAID";
    } else if (paid >= formData.totalAmount && formData.totalAmount > 0) {
      autoStatus = "PAID";
    } else {
      autoStatus = "PARTIALLY PAID";
    }

    setFormData((prev) => ({
      ...prev,
      paidAmount: paid,
      status: autoStatus,
    }));
  };

  const handleDateChange = (e) => {
    const rawVal = e.target.value;
    if (!rawVal) return;
    const d = new Date(rawVal + "T00:00:00");
    setFormData((prev) => ({
      ...prev,
      rawDate: rawVal,
      invoiceDate: formatDateToLong(d),
    }));
  };

  const handleResetSample = () => {
    const now = new Date();
    const initialPrograms = [
      {
        id: "inv_prog_1",
        name: "Mayun",
        date: "",
        venue: "",
        services: { photography: true, videography: true, drone: false },
      },
    ];

    setHasGlobalAlbum(false);
    setPrograms(initialPrograms);
    setFormData({
      clientName: "",
      clientId: generateRandomClientId(),
      invoiceNo: generateRandomInvoiceNo(),
      rawDate: toLocalDateStr(now),
      invoiceDate: formatDateToLong(now),
      dueDate: "Upon Receipt",
      serviceName: "Photography & Videography Services",
      duration: "1 Day",
      eventDates: [],
      eventDate: "",
      programs: initialPrograms,
      hasAlbum: false,
      description: "",
      totalAmount: 20000,
      paidAmount: 0,
      status: "UNPAID",
      notes: "",
    });
  };

  const remainingBalance = Math.max(
    0,
    Number(formData.totalAmount || 0) - Number(formData.paidAmount || 0)
  );

  // 1-Click Direct Download as PDF (Rock-solid across Mobile and PC)
  const handleDownloadPDF = async () => {
    const element =
      document.getElementById("printable-invoice-export") ||
      document.getElementById("printable-invoice-preview") ||
      document.getElementById("printable-invoice");
    if (!element) {
      alert("Invoice element not found. Please try again.");
      return;
    }

    try {
      setDownloadingPdf(true);
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
        windowWidth: 800,
      });

      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = imgWidth / imgHeight;

      let renderWidth = pdfWidth;
      let renderHeight = pdfWidth / ratio;

      if (renderHeight > pdfHeight) {
        renderHeight = pdfHeight;
        renderWidth = pdfHeight * ratio;
      }

      const xOffset = (pdfWidth - renderWidth) / 2;
      const yOffset = (pdfHeight - renderHeight) / 2;

      pdf.addImage(imgData, "JPEG", xOffset, yOffset, renderWidth, renderHeight);
      const filename = `${formData.invoiceNo || "Invoice"}_${formData.clientName || "Client"}.pdf`.replace(/\s+/g, "_");

      // Robust Blob Download trigger for Mobile (iOS Safari / Chrome) and PC
      const pdfBlob = pdf.output("blob");
      const blobUrl = URL.createObjectURL(pdfBlob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        document.body.removeChild(link);
        URL.revokeObjectURL(blobUrl);
      }, 2500);
    } catch (err) {
      console.error("PDF generation error:", err);
      alert("Error generating PDF. Please try again.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  // 1-Click Direct Download as High-Res Image (PNG) (Mobile & PC compatible via Blob)
  const handleDownloadPNG = async () => {
    const element =
      document.getElementById("printable-invoice-export") ||
      document.getElementById("printable-invoice-preview") ||
      document.getElementById("printable-invoice");
    if (!element) {
      alert("Invoice element not found. Please try again.");
      return;
    }

    try {
      setDownloadingPng(true);
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
        windowWidth: 800,
      });

      const filename = `${formData.invoiceNo || "Invoice"}_${formData.clientName || "Client"}.png`.replace(/\s+/g, "_");

      canvas.toBlob((blob) => {
        if (!blob) {
          setDownloadingPng(false);
          return;
        }
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
          document.body.removeChild(link);
          URL.revokeObjectURL(blobUrl);
          setDownloadingPng(false);
        }, 2500);
      }, "image/png");
    } catch (err) {
      console.error("Image generation error:", err);
      alert("Error saving image. Please try again.");
      setDownloadingPng(false);
    }
  };

  // Copy WhatsApp summary message
  const handleCopyWhatsAppSummary = () => {
    const displayEvtDate = formData.eventDate && formData.eventDate.trim() ? formData.eventDate.trim() : formData.invoiceDate;
    const summaryText = `*FS VISUALS - INVOICE DETAILS*
━━━━━━━━━━━━━━━━━━━━
📄 *Invoice No:* ${formData.invoiceNo}
👤 *Client Name:* ${formData.clientName || "Client"} (${formData.clientId})
📅 *Date:* ${formData.invoiceDate}
🎬 *Service:* ${formData.serviceName}
🗓️ *Total Days:* ${formData.duration || "1 Day"}${displayEvtDate ? ` (${displayEvtDate})` : ""}
💰 *Total Amount:* PKR ${Number(formData.totalAmount).toLocaleString()}
✅ *Advance Paid:* PKR ${Number(formData.paidAmount).toLocaleString()}
⏳ *Remaining Balance:* PKR ${Number(remainingBalance).toLocaleString()}
📌 *Status:* ${formData.status}
━━━━━━━━━━━━━━━━━━━━
_“Aap ki yaadon ka cinematic safar.”_
FS Visuals Karachi | +92 327 3129464`;

    navigator.clipboard.writeText(summaryText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-text-primary flex flex-col font-sans">
      {/* Dedicated Offscreen Render Target for 100% Reliable PDF & Image Export across Mobile & PC */}
      <div
        style={{
          position: "fixed",
          left: "-9999px",
          top: "0px",
          width: "800px",
          minWidth: "800px",
          maxWidth: "800px",
          zIndex: -9999,
          pointerEvents: "none",
          opacity: 1,
          visibility: "visible",
        }}
        aria-hidden="true"
      >
        <InvoiceDocument data={formData} id="printable-invoice-export" />
      </div>

      {/* Top Invoice Action Header */}
      <header className="bg-[#111111] border-b border-white/10 px-3 sm:px-6 py-3 sm:py-4 shadow-lg lg:sticky lg:top-0 z-20">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-3">
          {/* Left Title */}
          <div>
            <span className="text-[10px] font-bold tracking-[0.2em] text-accent-gold uppercase block">
              Billing Console
            </span>
            <h1 className="serif-heading text-lg sm:text-xl font-bold text-text-primary leading-none mt-0.5">
              Invoice Generator
            </h1>
          </div>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 flex-wrap">
            {/* Primary 1-Click Download PDF Button */}
            <button
              onClick={handleDownloadPDF}
              disabled={downloadingPdf || downloadingPng}
              className="flex items-center gap-1.5 px-3 py-2 sm:px-4 sm:py-2 text-xs font-bold bg-accent-gold text-bg-primary hover:bg-accent-warm transition-all uppercase tracking-wider shadow-md shadow-accent-gold/10 disabled:opacity-50 whitespace-nowrap rounded-xl font-extrabold"
            >
              {downloadingPdf ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span className="hidden xs:inline">Downloading...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span className="hidden xs:inline">Download PDF</span>
                  <span className="xs:hidden">PDF</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Tab Switcher (Visible only on < lg screens) */}
      <div className="lg:hidden bg-[#141414] border-b border-white/10 px-4 py-2 sticky top-14 z-20">
        <div className="grid grid-cols-2 gap-2 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setMobileTab("editor")}
            className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-bold tracking-wider uppercase transition-all ${
              mobileTab === "editor"
                ? "bg-accent-gold text-bg-primary shadow-sm"
                : "bg-white/5 text-text-muted hover:text-white"
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>1. Edit Form</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab("preview")}
            className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-bold tracking-wider uppercase transition-all ${
              mobileTab === "preview"
                ? "bg-accent-gold text-bg-primary shadow-sm"
                : "bg-white/5 text-text-muted hover:text-white"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>2. View Invoice</span>
          </button>
        </div>
      </div>

      {/* Main Split Grid */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-3 sm:p-5 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
        {/* Left Column: Form Controls (Shown on desktop OR when mobileTab === 'editor') */}
        <div
          className={`lg:col-span-5 bg-[#121212] border border-white/10 p-3.5 sm:p-6 md:p-7 rounded-2xl space-y-5 sm:space-y-6 shadow-xl ${
            mobileTab === "editor" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <h2 className="serif-heading text-lg sm:text-xl font-bold text-text-primary">
                Invoice Details
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                Select services, customize &amp; download instantly.
              </p>
            </div>
            <button
              onClick={handleResetSample}
              className="flex items-center gap-1 text-[11px] font-semibold text-text-muted hover:text-accent-gold transition-colors py-1 px-2 rounded bg-white/5"
              title="Reset Sample"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>

          {/* 1. Client Information */}
          <div className="space-y-4">
            <span className="text-[11px] font-bold tracking-[0.2em] text-accent-gold uppercase block">
              1. Client Information
            </span>

            <div>
              <label className="block text-xs font-medium text-text-muted mb-1.5">
                Client Name <span className="text-text-muted/60">(Optional on draft)</span>
              </label>
              <input
                type="text"
                value={formData.clientName}
                onChange={(e) =>
                  setFormData({ ...formData, clientName: e.target.value })
                }
                placeholder="Enter client name"
                className="w-full bg-[#161616] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-text-primary placeholder:text-text-muted/40 focus:border-accent-gold/50 focus:ring-1 focus:ring-accent-gold/20 focus:outline-none transition-all"
              />
            </div>
          </div>

          {/* 2. Date & Payment Status */}
          <div className="space-y-4 pt-4 border-t border-white/5">
            <span className="text-[11px] font-bold tracking-[0.2em] text-accent-gold uppercase block">
              2. Invoice Date &amp; Status
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-text-muted mb-1.5">
                  Invoice Date *
                </label>
                <input
                  type="date"
                  value={formData.rawDate}
                  onClick={(e) => {
                    try {
                      if (typeof e.target.showPicker === "function") {
                        e.target.showPicker();
                      }
                    } catch {}
                  }}
                  onFocus={(e) => {
                    try {
                      if (typeof e.target.showPicker === "function") {
                        e.target.showPicker();
                      }
                    } catch {}
                  }}
                  onChange={handleDateChange}
                  className="w-full bg-[#161616] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-text-primary focus:border-accent-gold/50 focus:outline-none transition-all cursor-pointer font-medium [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:filter [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-80 hover:[&::-webkit-calendar-picker-indicator]:opacity-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-text-muted mb-1.5">
                  Payment Status
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleStatusChange("UNPAID")}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                      formData.status === "UNPAID"
                        ? "bg-rose-950/40 border-rose-500/50 text-rose-300 shadow-sm"
                        : "bg-[#161616] border-white/10 text-text-muted hover:border-white/25 hover:text-white"
                    }`}
                  >
                    Unpaid
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange("PARTIALLY PAID")}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                      formData.status === "PARTIALLY PAID"
                        ? "bg-amber-950/40 border-amber-500/50 text-amber-300 shadow-sm"
                        : "bg-[#161616] border-white/10 text-text-muted hover:border-white/25 hover:text-white"
                    }`}
                  >
                    Partial
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange("PAID")}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                      formData.status === "PAID"
                        ? "bg-emerald-950/40 border-emerald-500/50 text-emerald-300 shadow-sm"
                        : "bg-[#161616] border-white/10 text-text-muted hover:border-white/25 hover:text-white"
                    }`}
                  >
                    Paid
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-text-muted mb-1.5">
                Due Date
              </label>
              <input
                type="text"
                value={formData.dueDate}
                onChange={(e) =>
                  setFormData({ ...formData, dueDate: e.target.value })
                }
                placeholder="Upon Receipt"
                className="w-full bg-[#161616] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-text-primary focus:border-accent-gold/50 focus:outline-none transition-all"
              />
            </div>
          </div>

          {/* 3. Event Programs & Per-Event Services (Exact Match with Book Event) */}
          <div className="space-y-4 pt-4 border-t border-white/5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-[0.2em] text-accent-gold uppercase flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5" />
                <span>3. Event Programs ({programs.length})</span>
              </span>

              <button
                type="button"
                onClick={handleAddProgram}
                className="px-3 py-1.5 rounded-xl bg-accent-gold/15 border border-accent-gold/40 hover:bg-accent-gold/25 text-accent-gold text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Event</span>
              </button>
            </div>

            {/* Global Package Inclusion: Printed Heirloom Album */}
            <div className="p-3 bg-[#161616] border border-white/10 rounded-xl flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-all ${
                    hasGlobalAlbum
                      ? "bg-accent-gold text-bg-primary border-accent-gold"
                      : "bg-[#121212] text-text-muted border-white/10"
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-white block truncate">
                    Luxury Printed Album
                  </span>
                  <span className="text-[10.5px] text-text-muted block truncate">
                    Common album for whole package
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggleGlobalAlbum}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                  hasGlobalAlbum
                    ? "bg-accent-gold text-bg-primary border-accent-gold shadow-md"
                    : "bg-[#121212] border-white/10 text-text-muted hover:border-white/30 hover:text-white"
                }`}
              >
                {hasGlobalAlbum ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Included</span>
                  </>
                ) : (
                  <span>+ Add Album</span>
                )}
              </button>
            </div>

            {/* Per-Program Cards (Occasion, Date, Photo/Video/Drone) */}
            <div className="space-y-3">
              {programs.map((prog, idx) => (
                <div
                  key={prog.id || idx}
                  className="p-3.5 bg-[#161616] border border-white/10 rounded-2xl space-y-3 shadow-md hover:border-white/20 transition-all"
                >
                  {/* Card Top Header */}
                  <div className="flex items-center justify-between border-b border-white/5 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-accent-gold/20 text-accent-gold font-bold text-[10px] flex items-center justify-center font-mono">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-bold text-white uppercase tracking-wider">
                        Day {idx + 1}:{" "}
                        <strong className="text-accent-gold font-bold">
                          {prog.name || "Event"}
                        </strong>
                      </span>
                    </div>

                    {programs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveProgram(idx)}
                        className="p-1 rounded-lg text-text-muted hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer"
                        title="Remove this event"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Occasion & Date Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] font-bold uppercase tracking-wider text-text-muted block mb-1">
                        Event / Occasion
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={prog.name || ""}
                          onFocus={(e) => {
                            setOpenOccasionIdx(idx);
                            e.target.select();
                          }}
                          onBlur={() => setOpenOccasionIdx(null)}
                          onChange={(e) => {
                            handleUpdateProgram(idx, "name", e.target.value);
                            setOpenOccasionIdx(idx);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === "Escape") {
                              if (e.key === "Enter") e.preventDefault();
                              setOpenOccasionIdx(null);
                              e.currentTarget.blur();
                            }
                          }}
                          placeholder="Select or type occasion"
                          className="w-full px-3 py-2 pr-8 rounded-xl bg-[#121212] border border-white/10 text-xs text-white placeholder:text-text-muted/40 focus:border-accent-gold/50 focus:outline-none transition-all font-medium"
                        />
                        <button
                          type="button"
                          tabIndex={-1}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setOpenOccasionIdx(openOccasionIdx === idx ? null : idx);
                          }}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-text-muted hover:text-white cursor-pointer"
                        >
                          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${openOccasionIdx === idx ? "rotate-180" : ""}`} />
                        </button>

                        {openOccasionIdx === idx && (() => {
                          const q = (prog.name || "").trim().toLowerCase();
                          const options = !q || PROGRAM_PRESETS.some((p) => p.toLowerCase() === q)
                            ? PROGRAM_PRESETS
                            : PROGRAM_PRESETS.filter((p) => p.toLowerCase().includes(q));
                          if (options.length === 0) return null;
                          return (
                            <div className="absolute left-0 right-0 top-full mt-1 z-50 max-h-48 overflow-y-auto rounded-lg bg-[#1c1c1c] border border-white/15 shadow-xl py-1">
                              {options.map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    handleUpdateProgram(idx, "name", preset);
                                    setOpenOccasionIdx(null);
                                  }}
                                  className={`w-full text-left px-3 py-2 text-xs transition-colors cursor-pointer ${
                                    prog.name === preset
                                      ? "bg-accent-gold/15 text-accent-gold font-semibold"
                                      : "text-white hover:bg-white/10"
                                  }`}
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-text-muted block">
                          Event Date
                        </label>
                        {prog.date && (
                          <span className="text-[10px] font-semibold text-emerald-300">
                            {formatDateDisplay(prog.date)}
                          </span>
                        )}
                      </div>
                      <input
                        type="date"
                        value={prog.date || ""}
                        onClick={(e) => {
                          try {
                            if (typeof e.target.showPicker === "function") e.target.showPicker();
                          } catch {}
                        }}
                        onFocus={(e) => {
                          try {
                            if (typeof e.target.showPicker === "function") e.target.showPicker();
                          } catch {}
                        }}
                        onChange={(e) => handleUpdateProgram(idx, "date", e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-white/10 text-xs text-white focus:border-accent-gold/50 focus:outline-none transition-all cursor-pointer font-medium [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:filter [&::-webkit-calendar-picker-indicator]:invert"
                      />
                    </div>
                  </div>

                  {/* Venue / Location */}
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-text-muted block mb-1">
                      Venue / Location
                    </label>
                    <input
                      type="text"
                      value={prog.venue || ""}
                      onChange={(e) => handleUpdateProgram(idx, "venue", e.target.value)}
                      placeholder="Enter venue"
                      className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-white/10 text-xs text-white placeholder:text-text-muted/40 focus:border-accent-gold/50 focus:outline-none transition-all font-medium"
                    />
                  </div>

                  {/* Per-Event Services: Photo, Video, Drone */}
                  <div className="pt-1.5 border-t border-white/5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-accent-gold">
                        Services for {prog.name || `Day ${idx + 1}`}:
                      </span>
                      <span className="text-[10px] text-text-muted">Shows on Invoice</span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleProgramService(idx, "photography")}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-bold border transition-all rounded-xl cursor-pointer ${
                          prog.services?.photography
                            ? "bg-accent-gold text-bg-primary border-accent-gold shadow-sm"
                            : "bg-[#121212] border-white/10 text-text-muted hover:border-white/30 hover:text-white"
                        }`}
                      >
                        <Camera className="w-3.5 h-3.5 shrink-0" />
                        <span>Photo</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleProgramService(idx, "videography")}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-bold border transition-all rounded-xl cursor-pointer ${
                          prog.services?.videography
                            ? "bg-accent-gold text-bg-primary border-accent-gold shadow-sm"
                            : "bg-[#121212] border-white/10 text-text-muted hover:border-white/30 hover:text-white"
                        }`}
                      >
                        <Film className="w-3.5 h-3.5 shrink-0" />
                        <span>Video</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleProgramService(idx, "drone")}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-bold border transition-all rounded-xl cursor-pointer ${
                          prog.services?.drone
                            ? "bg-accent-gold text-bg-primary border-accent-gold shadow-sm"
                            : "bg-[#121212] border-white/10 text-text-muted hover:border-white/30 hover:text-white"
                        }`}
                      >
                        <Compass className="w-3.5 h-3.5 shrink-0" />
                        <span>Drone</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {/* Bottom Add Event Button */}
              <button
                type="button"
                onClick={handleAddProgram}
                className="w-full py-2.5 rounded-xl border border-dashed border-accent-gold/40 hover:border-accent-gold bg-accent-gold/5 hover:bg-accent-gold/15 text-accent-gold text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Another Event / Day</span>
              </button>
            </div>

            {/* Editable Package Title & Optional Subtext */}
            <div className="grid grid-cols-1 gap-3 pt-2 border-t border-white/5">
              <div>
                <label className="block text-xs font-medium text-text-muted mb-1.5">
                  Package Title (Auto-filled)
                </label>
                <input
                  type="text"
                  value={formData.serviceName}
                  onChange={(e) =>
                    setFormData({ ...formData, serviceName: e.target.value })
                  }
                  placeholder="Enter package title"
                  className="w-full bg-[#161616] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-text-primary focus:border-accent-gold/50 focus:outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-text-muted mb-1.5">
                  Description / Subtext <span className="text-text-muted/60">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="Optional note"
                  className="w-full bg-[#161616] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-text-primary focus:border-accent-gold/50 focus:outline-none transition-all"
                />
              </div>
            </div>
          </div>

          {/* 4. Payment Amounts */}
          <div className="space-y-4 pt-4 border-t border-white/5">
            <span className="text-[11px] font-bold tracking-[0.2em] text-accent-gold uppercase block">
              4. Payment &amp; Balance (PKR)
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-text-muted mb-1.5">
                  Total Project Amount (PKR)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={formData.totalAmount}
                  onChange={(e) => handleTotalAmountChange(e.target.value)}
                  className="w-full bg-[#161616] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-text-primary focus:border-accent-gold/50 focus:outline-none font-mono font-bold transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-text-muted mb-1.5">
                  Amount Paid / Advance (PKR)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={formData.paidAmount}
                  onChange={(e) => handlePaidAmountChange(e.target.value)}
                  className="w-full bg-[#161616] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-text-primary focus:border-accent-gold/50 focus:outline-none font-mono font-bold transition-all"
                />
              </div>
            </div>

            {/* Computed Remaining Balance Box */}
            <div className="p-4 bg-[#161616] border border-accent-gold/30 rounded-xl space-y-3 shadow-lg">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-text-muted block">
                    Remaining Balance Due
                  </span>
                  <span className="text-xl font-bold text-accent-gold font-mono">
                    PKR {remainingBalance.toLocaleString()}
                  </span>
                </div>
                <div>
                  {formData.status === "UNPAID" ? (
                    <span className="px-2.5 py-1 rounded-full text-[10px] bg-rose-500/15 border border-rose-500/30 text-rose-300 font-bold">
                      100% Unpaid
                    </span>
                  ) : formData.status === "PAID" ? (
                    <span className="px-2.5 py-1 rounded-full text-[10px] bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                      Paid in Full
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-[10px] bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">
                      Partial Due
                    </span>
                  )}
                </div>
              </div>

              {/* Quick Preset Buttons (Full Width 3 Equal Columns) */}
              <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => handleStatusChange("UNPAID")}
                  className={`text-center text-[11px] font-bold py-2 px-2 rounded-xl border transition-all cursor-pointer ${
                    formData.status === "UNPAID"
                      ? "bg-rose-500/20 border-rose-500/50 text-rose-300 shadow-sm"
                      : "bg-[#121212] border-white/10 text-text-muted hover:border-white/25 hover:text-white"
                  }`}
                >
                  All Unpaid
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const half = Math.round(Math.max(0, Number(formData.totalAmount || 0)) / 2);
                    handlePaidAmountChange(half);
                  }}
                  className={`text-center text-[11px] font-bold py-2 px-2 rounded-xl border transition-all cursor-pointer ${
                    formData.status === "PARTIALLY PAID"
                      ? "bg-amber-500/20 border-amber-500/50 text-amber-300 shadow-sm"
                      : "bg-[#121212] border-white/10 text-text-muted hover:border-white/25 hover:text-white"
                  }`}
                >
                  50% Adv
                </button>
                <button
                  type="button"
                  onClick={() => handleStatusChange("PAID")}
                  className={`text-center text-[11px] font-bold py-2 px-2 rounded-xl border transition-all cursor-pointer ${
                    formData.status === "PAID"
                      ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300 shadow-sm"
                      : "bg-[#121212] border-white/10 text-text-muted hover:border-white/25 hover:text-white"
                  }`}
                >
                  Full Paid
                </button>
              </div>
            </div>
          </div>

          {/* 5. Custom Note (Optional) */}
          <div className="space-y-2 pt-4 border-t border-white/5">
            <label className="block text-xs font-medium text-text-muted">
              Custom Terms Note (Optional)
            </label>
            <input
              type="text"
              value={formData.notes}
              onChange={(e) =>
                setFormData({ ...formData, notes: e.target.value })
              }
              placeholder="Optional note"
              className="w-full bg-[#161616] border border-white/10 px-3.5 py-2 text-xs text-text-primary focus:border-accent-gold focus:outline-none"
            />
          </div>

          {/* Mobile Preview Switch Button */}
          <div className="pt-4 border-t border-white/10 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileTab("preview")}
              className="w-full py-3.5 bg-white/10 hover:bg-white/15 text-text-primary text-xs font-bold tracking-widest uppercase flex items-center justify-center gap-2 border border-white/10 mb-3"
            >
              <Eye className="w-4 h-4 text-accent-gold" /> Preview Live Invoice
            </button>
          </div>

          {/* Download Action Button */}
          <div className="pt-3">
            {/* Download PDF Button */}
            <button
              type="button"
              onClick={handleDownloadPDF}
              disabled={downloadingPdf || downloadingPng}
              className="w-full py-3.5 bg-accent-gold text-bg-primary text-xs font-extrabold tracking-widest uppercase hover:bg-accent-warm transition-all flex items-center justify-center gap-2 shadow-lg shadow-accent-gold/10 disabled:opacity-50 rounded-xl cursor-pointer"
            >
              {downloadingPdf ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Generating PDF File...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" /> Download Invoice (PDF)
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Column: Live Printable Preview (Shown on desktop OR when mobileTab === 'preview') */}
        <div
          className={`lg:col-span-7 flex flex-col items-center w-full ${
            mobileTab === "preview" ? "block" : "hidden lg:flex"
          }`}
        >
          <div className="w-full flex items-center justify-between mb-3 px-1">
            <span className="text-xs uppercase font-bold tracking-[0.2em] text-text-muted">
              Invoice Live Preview
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileTab("editor")}
                className="lg:hidden text-xs font-bold text-accent-gold underline mr-2"
              >
                ← Back to Edit
              </button>
              <span className="text-[11px] text-accent-gold font-medium">
                Exact 1:1 Output
              </span>
            </div>
          </div>

          {/* Mobile Swipe Notice */}
          <div className="lg:hidden flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-white/5 border border-white/10 text-[11px] text-text-muted mb-3 font-mono">
            <span>⇄ Swipe horizontally to inspect full invoice document</span>
          </div>

          {/* Invoice Document Canvas Container */}
          <div className="w-full overflow-x-auto pb-6 rounded-xl">
            <div className="min-w-[650px] sm:min-w-0">
              <InvoiceDocument data={formData} id="printable-invoice-preview" />
            </div>
          </div>

          {/* Mobile Quick Action Buttons on Preview Screen */}
          <div className="w-full space-y-2.5 lg:hidden pb-6">
            <button
              type="button"
              onClick={handleDownloadPDF}
              disabled={downloadingPdf || downloadingPng}
              className="w-full py-3.5 bg-accent-gold text-bg-primary text-xs font-extrabold tracking-wider uppercase flex items-center justify-center gap-2 hover:bg-accent-warm shadow-lg shadow-accent-gold/20 disabled:opacity-50 rounded-xl cursor-pointer"
            >
              {downloadingPdf ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Downloading Invoice PDF...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Download Invoice PDF</span>
                </>
              )}
            </button>
          </div>
        </div>
      </main>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 animate-in fade-in slide-in-from-top-4 duration-200">
          <div
            className={`px-4 py-3 rounded-xl border shadow-2xl flex items-center gap-2.5 text-xs font-semibold ${
              toastMessage.type === "error"
                ? "bg-rose-950/90 border-rose-500/50 text-rose-200"
                : "bg-emerald-950/90 border-emerald-500/50 text-emerald-200"
            }`}
          >
            {toastMessage.type === "error" ? (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{toastMessage.msg}</span>
          </div>
        </div>
      )}
    </div>
  );
}
