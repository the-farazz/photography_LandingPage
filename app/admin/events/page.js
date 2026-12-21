"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Plus,
  Minus,
  Search,
  Filter,
  DollarSign,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  Trash2,
  Eye,
  Calendar,
  User,
  Phone,
  FileText,
  MapPin,
  X,
  Loader2,
  RefreshCw,
  Wallet,
  ArrowRight,
  Sparkles,
  ChevronRight,
  Check,
  ChevronDown,
  Camera,
  Film,
  Compass,
  BookOpen,
  RotateCcw,
  CalendarDays,
  MessageCircle,
  Pencil,
  Users,
  Download,
} from "lucide-react";
import InvoiceDocument from "@/components/admin/InvoiceDocument";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

export default function AdminEventsBudgetPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedMonth, setSelectedMonth] = useState("ALL");
  const [monthDropdownOpen, setMonthDropdownOpen] = useState(false);
  const monthDropdownRef = useRef(null);

  // View Mode: 'schedule' (Upcoming Shoots Calendar Table) vs 'bookings' (Finance Deals Table)
  const [activeTab, setActiveTab] = useState("schedule");
  const [scheduleTimeFilter, setScheduleTimeFilter] = useState("ALL"); // ALL, UPCOMING, THIS_MONTH, NEXT_MONTH, PAST

  const toLocalDateStr = (d = new Date()) => {
    const dt = d instanceof Date ? d : new Date();
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  };

  // Normalized payment status computed directly from total & paid amounts
  const getEventStatus = (ev) => {
    const total = Math.max(0, Number(ev?.total_amount || 0));
    const paid = Math.max(0, Number(ev?.paid_amount || 0));
    const remaining = Math.max(0, total - paid);
    if (paid <= 0) return "UNPAID";
    if (total > 0 && remaining <= 0) return "FULLY PAID";
    return "PARTIALLY PAID";
  };

  // Modals state
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentModalTab, setPaymentModalTab] = useState("payment"); // 'payment' | 'spending'
  const [activeEventForPayment, setActiveEventForPayment] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(() => toLocalDateStr());
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [submittingPayment, setSubmittingPayment] = useState(false);

  // Spending / Team Costs Modal state
  const TEAM_ROLES = [
    "Photographer",
    "Cinematographer",
    "Drone Operator",
    "Editor",
    "Camera Rent",
    "Other",
  ];
  const [spendingModalOpen, setSpendingModalOpen] = useState(false);
  const [activeEventForSpending, setActiveEventForSpending] = useState(null);
  const [spendingRole, setSpendingRole] = useState("Photographer");
  const [spendingAmount, setSpendingAmount] = useState("");
  const [submittingSpending, setSubmittingSpending] = useState(false);

  // Monthly Page Management Spending state (Keyed by YYYY-MM)
  const [pageExpenses, setPageExpenses] = useState({});
  const [pageExpenseModalOpen, setPageExpenseModalOpen] = useState(false);
  const [pageExpenseMonth, setPageExpenseMonth] = useState(() => toLocalDateStr().slice(0, 7));
  const [pageExpenseAmount, setPageExpenseAmount] = useState("");
  const [pageExpenseNote, setPageExpenseNote] = useState("");
  const [submittingPageExpense, setSubmittingPageExpense] = useState(false);

  // Out of Pocket Breakdown Modal state
  const [outOfPocketModalOpen, setOutOfPocketModalOpen] = useState(false);

  // New Event Modal state
  const [newEventModalOpen, setNewEventModalOpen] = useState(false);
  const [submittingNewEvent, setSubmittingNewEvent] = useState(false);

  const [newEventData, setNewEventData] = useState({
    client_name: "",
    client_phone: "",
    total_amount: "",
    paid_amount: "",
    total_spending: "",
    payment_method: "Cash",
    invoice_no: "",
    notes: "",
  });

  // Global Luxury Album toggle (Common for the whole booking)
  const [hasGlobalAlbum, setHasGlobalAlbum] = useState(false);
  const [openOccasionIdx, setOpenOccasionIdx] = useState(null);
  const [editingEventId, setEditingEventId] = useState(null);

  // Dynamic Programs list (Per-Program Occasion, Date, Venue, Specific Services: Photo, Video, Drone)
  const [programs, setPrograms] = useState(() => [
    {
      id: "prog_1",
      name: "Mayun",
      date: toLocalDateStr(),
      venue: "Karachi, Pakistan",
      services: {
        photography: true,
        videography: true,
        drone: false,
      },
    },
  ]);

  const PROGRAM_PRESETS = [
    "Mayun",
    "Mehndi",
    "Bari",
    "Nikah",
    "Barat",
    "Walima",
    "Engagement",
    "Qawwali / Sangeet",
    "Birthday",
    "Corporate Event",
  ];

  const handleAddProgram = () => {
    const usedNames = programs.map((p) => p.name);
    const nextPreset = PROGRAM_PRESETS.find((n) => !usedNames.includes(n)) || `Program ${programs.length + 1}`;
    const lastDate = programs[programs.length - 1]?.date;
    let nextDateStr = toLocalDateStr();
    if (lastDate) {
      const d = new Date(lastDate + (lastDate.includes("T") ? "" : "T00:00:00"));
      if (!isNaN(d.getTime())) {
        d.setDate(d.getDate() + 1);
        nextDateStr = toLocalDateStr(d);
      }
    }
    setPrograms((prev) => [
      ...prev,
      {
        id: `prog_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: nextPreset,
        date: nextDateStr,
        venue: prev[0]?.venue || "Karachi, Pakistan",
        services: {
          photography: true,
          videography: false,
          drone: false,
        },
      },
    ]);
  };

  const handleRemoveProgram = (idx) => {
    if (programs.length <= 1) return;
    setPrograms((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateProgram = (idx, field, value) => {
    setPrograms((prev) => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [field]: value };
      return updated;
    });
  };

  const handleToggleProgramService = (idx, serviceKey) => {
    setPrograms((prev) => {
      const updated = [...prev];
      const curr = updated[idx].services || { photography: true, videography: false, drone: false };
      updated[idx] = {
        ...updated[idx],
        services: {
          ...curr,
          [serviceKey]: !curr[serviceKey],
        },
      };
      return updated;
    });
  };

  const handleQuickPaymentPreset = (type) => {
    const total = Number(newEventData.total_amount || 0);
    let paid = 0;
    if (type === "unpaid") {
      paid = 0;
    } else if (type === "half") {
      paid = Math.round(total / 2);
    } else if (type === "full") {
      paid = total;
    }
    setNewEventData((prev) => ({
      ...prev,
      paid_amount: paid === 0 ? "" : String(paid),
    }));
  };

  const handleResetNewEventForm = () => {
    const todayStr = toLocalDateStr();
    const initialInv = `INV-${new Date().getFullYear()}-${String(Math.floor(1 + Math.random() * 9999)).padStart(4, "0")}`;
    setNewEventData({
      client_name: "",
      client_phone: "",
      total_amount: "",
      paid_amount: "",
      total_spending: "",
      payment_method: "Cash",
      invoice_no: initialInv,
      notes: "",
    });
    setHasGlobalAlbum(false);
    setPrograms([
      {
        id: "prog_1",
        name: "Mayun",
        date: todayStr,
        venue: "Karachi, Pakistan",
        services: {
          photography: true,
          videography: true,
          drone: false,
        },
      },
    ]);
  };

  // Helper: Parse itemized team spending log from structured notes
  // Format: [SPENDLOG:YYYY-MM-DD~Role~Amount;YYYY-MM-DD~Role~Amount]
  const parseEventSpendingLog = (ev) => {
    if (!ev) return [];
    const notes = String(ev.notes || "");
    if (notes.includes("[SPENDLOG:")) {
      try {
        const raw = notes.split("[SPENDLOG:")[1].split("]")[0].trim();
        if (!raw) return [];
        return raw
          .split(";")
          .map((chunk, idx) => {
            const parts = chunk.split("~");
            if (parts.length < 3) return null;
            const date = String(parts[0] || "").trim();
            const role = String(parts[1] || "Other").trim() || "Other";
            const amount = Math.max(0, Number(parts[2] || 0));
            if (isNaN(amount) || amount <= 0) return null;
            return { id: `sp_${idx}_${date}_${role}_${amount}`, date, role, amount };
          })
          .filter(Boolean);
      } catch {
        return [];
      }
    }
    return [];
  };

  // Helper: Build effective entries list (preserves legacy lump-sum [SPENT:X] as a single removable entry if no itemized log exists yet)
  const getEffectiveSpendingEntries = (ev) => {
    const itemized = parseEventSpendingLog(ev);
    if (itemized.length > 0) return itemized;
    const legacyTotal = getEventSpending(ev);
    if (legacyTotal > 0) {
      const fallbackDate = ev?.event_date ? String(ev.event_date).split("T")[0] : toLocalDateStr();
      return [{ id: "legacy_total", date: fallbackDate, role: "Previous Total", amount: legacyTotal, isLegacy: true }];
    }
    return [];
  };

  // Helper: Serialize itemized spending entries into compact [SPENDLOG:...] tag (no brackets/pipes inside)
  const serializeSpendingLog = (entries) => {
    if (!Array.isArray(entries) || entries.length === 0) return "";
    const parts = entries
      .filter((item) => item && Number(item.amount) > 0)
      .map((item) => {
        const safeDate = String(item.date || toLocalDateStr()).replace(/[\[\]|~;]/g, "").trim();
        const safeRole = String(item.role || "Other").replace(/[\[\]|~;]/g, "").trim() || "Other";
        const safeAmt = Math.max(0, Number(item.amount || 0));
        return `${safeDate}~${safeRole}~${safeAmt}`;
      });
    return parts.length > 0 ? `[SPENDLOG:${parts.join(";")}]` : "";
  };

  // Helper: Retrieve event team spending from itemized log, property, or structured notes
  const getEventSpending = (ev) => {
    if (!ev) return 0;
    const itemized = parseEventSpendingLog(ev);
    if (itemized.length > 0) {
      return itemized.reduce((sum, item) => sum + item.amount, 0);
    }
    if (ev.total_spending !== undefined && ev.total_spending !== null && ev.total_spending !== "") {
      const val = Number(ev.total_spending);
      if (!isNaN(val)) return Math.max(0, val);
    }
    const notes = String(ev.notes || "");
    if (notes.includes("[SPENT:")) {
      try {
        const sPart = notes.split("[SPENT:")[1].split("]")[0];
        const val = Number(sPart);
        if (!isNaN(val)) return Math.max(0, val);
      } catch {}
    }
    return 0;
  };

  const handleOpenSpendingModal = (ev) => {
    setActiveEventForSpending(ev);
    setActiveEventForPayment(ev);
    setPaymentModalTab("spending");
    setSpendingRole("Photographer");
    setSpendingAmount("");
    setSpendingModalOpen(true);
  };

  const persistEventSpendingEntries = async (targetEvent, nextEntries, successMsg) => {
    if (!targetEvent) return;
    setSubmittingSpending(true);
    const evId = targetEvent.id;
    const newTotal = nextEntries.reduce((sum, item) => sum + Math.max(0, Number(item.amount || 0)), 0);

    try {
      const oldNotes = String(targetEvent.notes || "");
      const cleanNotes = oldNotes
        .replace(/\[SPENDLOG:[^\]]*\]/gi, "")
        .replace(/\[SPENT:[^\]]*\]/gi, "")
        .trim();
      const spentTag = newTotal > 0 ? `[SPENT:${newTotal}]` : "";
      const logTag = serializeSpendingLog(nextEntries);
      const updatedNotes = [cleanNotes, spentTag, logTag].filter(Boolean).join(" ").trim();

      const res = await fetch(`/api/admin/events/${evId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: updatedNotes,
          total_spending: newTotal,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        showToast(data.error || "Failed to save team spending.", "error");
        return false;
      }

      const applyUpdate = (ev) => ({
        ...ev,
        total_spending: newTotal,
        notes: updatedNotes,
      });

      const updatedList = events.map((ev) => (ev.id === evId ? applyUpdate(ev) : ev));
      updateLocalEvents(updatedList);

      if (activeEventForCompleteDetails?.id === evId) {
        setActiveEventForCompleteDetails((prev) => applyUpdate(prev));
      }
      if (activeEventForPayment?.id === evId) {
        setActiveEventForPayment((prev) => applyUpdate(prev));
      }
      if (activeEventForSpending?.id === evId) {
        setActiveEventForSpending((prev) => applyUpdate(prev));
      }

      if (successMsg) showToast(successMsg);
      return true;
    } catch {
      showToast("Error updating team spending.", "error");
      return false;
    } finally {
      setSubmittingSpending(false);
    }
  };

  const handleAddSpendingEntry = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const targetEvent = activeEventForSpending || activeEventForPayment;
    if (!targetEvent) return;

    const amt = Number(spendingAmount);
    if (isNaN(amt) || amt <= 0) {
      showToast("Please enter a valid payout amount.", "error");
      return;
    }

    const existing = getEffectiveSpendingEntries(targetEvent);
    const nextEntry = {
      id: `sp_${Date.now()}`,
      date: toLocalDateStr(),
      role: spendingRole || "Photographer",
      amount: amt,
    };
    const ok = await persistEventSpendingEntries(
      targetEvent,
      [...existing, nextEntry],
      `Added ${formatPKR(amt)} for ${nextEntry.role}`
    );
    if (ok) {
      setSpendingAmount("");
    }
  };

  const handleRemoveSpendingEntry = async (targetEvent, entryIndex) => {
    if (!targetEvent) return;
    const existing = getEffectiveSpendingEntries(targetEvent);
    const removed = existing[entryIndex];
    const nextEntries = existing.filter((_, idx) => idx !== entryIndex);
    await persistEventSpendingEntries(
      targetEvent,
      nextEntries,
      removed ? `Removed ${removed.role} (${formatPKR(removed.amount)})` : "Spending entry removed"
    );
  };

  const handleOpenNewEventModal = () => {
    setEditingEventId(null);
    handleResetNewEventForm();
    setNewEventModalOpen(true);
  };

  const handleOpenEditEventModal = (ev) => {
    if (!ev) return;
    const parsedProgs = parseEventPrograms(ev);
    const editableProgs = (parsedProgs.length > 0 ? parsedProgs : [
      {
        dayIndex: 1,
        name: ev.event_title || "Mayun",
        date: ev.event_date || "",
        venue: ev.event_location || "",
        services: ev.service_type || "Photography",
      },
    ]).map((p, i) => {
      const sLower = String(p.services || "").toLowerCase();
      const hasPhoto = sLower.includes("photo");
      const hasVideo = sLower.includes("video");
      const hasDrone = sLower.includes("drone");
      return {
        id: `prog_edit_${i}_${Date.now()}`,
        name: p.name || "",
        date: p.date ? String(p.date).split("T")[0] : "",
        venue: p.venue || "",
        services: {
          photography: hasPhoto || (!hasVideo && !hasDrone && sLower !== "none"),
          videography: hasVideo,
          drone: hasDrone,
        },
      };
    });

    const notesStr = String(ev.notes || "");
    const albumIncluded =
      notesStr.toLowerCase().includes("album: included") ||
      String(ev.service_type || "").toLowerCase().includes("album");
    const spentVal = getEventSpending(ev);

    setNewEventData({
      client_name: ev.client_name || "",
      client_phone: ev.client_phone || "",
      client_email: ev.client_email || "",
      total_amount: Number(ev.total_amount || 0) > 0 ? String(ev.total_amount) : "",
      paid_amount: Number(ev.paid_amount || 0) > 0 ? String(ev.paid_amount) : "",
      total_spending: spentVal > 0 ? String(spentVal) : "",
      payment_method: ev.payment_method || "Cash",
      invoice_no: ev.invoice_no || "",
      notes: getCleanUserNotes(notesStr),
    });
    setHasGlobalAlbum(albumIncluded);
    setPrograms(editableProgs);
    setEditingEventId(ev.id);
    setOpenOccasionIdx(null);
    setCompleteDetailsModalOpen(false);
    setShootDetailsModalOpen(false);
    setNewEventModalOpen(true);
  };

  // History Drawer Modal state
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [activeEventForHistory, setActiveEventForHistory] = useState(null);

  // Shoot Details Modal state (Logistics & Event Info, Zero Financial Overload)
  const [shootDetailsModalOpen, setShootDetailsModalOpen] = useState(false);
  const [activeShootForDetails, setActiveShootForDetails] = useState(null);

  // Complete Event Details Modal state (Full 360 Event Dossier: Client, All Dates, Financials, Installments)
  const [completeDetailsModalOpen, setCompleteDetailsModalOpen] = useState(false);
  const [activeEventForCompleteDetails, setActiveEventForCompleteDetails] = useState(null);

  // Confirmed Event Invoice Modal state (1-way: Confirmed Event -> Invoice PDF, never writes back)
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [activeEventForInvoice, setActiveEventForInvoice] = useState(null);
  const [downloadingEventPdf, setDownloadingEventPdf] = useState(false);

  const buildInvoiceDataFromEvent = (ev) => {
    if (!ev) return null;
    const programs = parseEventPrograms(ev);
    const total = Number(ev.total_amount || 0);
    const paid = Number(ev.paid_amount || 0);
    const remaining = Math.max(0, total - paid);

    let invoiceStatus = "UNPAID";
    if (remaining <= 0 && total > 0) invoiceStatus = "PAID";
    else if (paid > 0) invoiceStatus = "PARTIALLY PAID";

    const rawCreated = ev.created_at || ev.booking_date || ev.event_date;
    let invDateObj = new Date();
    if (rawCreated) {
      const parsed = new Date(
        typeof rawCreated === "string" && !rawCreated.includes("T")
          ? `${rawCreated}T00:00:00`
          : rawCreated
      );
      if (!isNaN(parsed.getTime())) invDateObj = parsed;
    }
    const invoiceDate = `${invDateObj.getDate()} ${invDateObj.toLocaleDateString("en-US", { month: "long" })} ${invDateObj.getFullYear()}`;

    const year = invDateObj.getFullYear();
    const numSeed = String(ev.invoice_no || ev.id || "001").replace(/[^0-9]/g, "");
    const cliSuffix = (numSeed.slice(-3) || "001").padStart(3, "0");

    const dayCount = Math.max(programs.length, 1);
    const duration = dayCount === 1 ? "1 Day" : `${dayCount} Days`;
    const eventDates = programs.map((p) => p.date).filter(Boolean);
    const hasAlbum = String(ev.notes || "").toLowerCase().includes("album: included");

    return {
      clientName: ev.client_name || "Client",
      clientId: `CLI-${year}-${cliSuffix}`,
      invoiceNo: ev.invoice_no || `INV-${year}-${cliSuffix.padStart(4, "0")}`,
      invoiceDate,
      dueDate: remaining <= 0 && total > 0 ? "Paid in Full" : "Upon Receipt",
      serviceName: ev.service_type || "Photography Services",
      description: "",
      duration,
      eventDates,
      eventDate: eventDates[0] || "",
      programs,
      hasAlbum,
      totalAmount: total,
      paidAmount: paid,
      status: invoiceStatus,
      notes: getCleanUserNotes(ev.notes),
    };
  };

  const handleOpenEventInvoice = (ev) => {
    setActiveEventForInvoice(ev);
    setInvoiceModalOpen(true);
  };

  const handleDownloadEventInvoicePDF = async () => {
    if (!activeEventForInvoice) return;
    const element =
      document.getElementById("event-invoice-export") ||
      document.getElementById("event-invoice-preview");
    if (!element) {
      showToast("Invoice preview not ready. Please try again.", "error");
      return;
    }

    try {
      setDownloadingEventPdf(true);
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
      const ratio = canvas.width / canvas.height;

      let renderWidth = pdfWidth;
      let renderHeight = pdfWidth / ratio;
      if (renderHeight > pdfHeight) {
        renderHeight = pdfHeight;
        renderWidth = pdfHeight * ratio;
      }

      const xOffset = (pdfWidth - renderWidth) / 2;
      const yOffset = (pdfHeight - renderHeight) / 2;

      pdf.addImage(imgData, "JPEG", xOffset, yOffset, renderWidth, renderHeight);
      const safeInv = activeEventForInvoice.invoice_no || "Invoice";
      const safeName = (activeEventForInvoice.client_name || "Client").replace(/\s+/g, "_");
      const filename = `${safeInv}_${safeName}.pdf`;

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

      showToast(`Invoice PDF downloaded for ${activeEventForInvoice.client_name}!`);
    } catch (err) {
      console.error("Event Invoice PDF error:", err);
      showToast("Error generating PDF. Please try again.", "error");
    } finally {
      setDownloadingEventPdf(false);
    }
  };

  // Toast notification state
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg, type = "success") => {
    setToastMessage({ msg, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Close month dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (monthDropdownRef.current && !monthDropdownRef.current.contains(e.target)) {
        setMonthDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Lock background page scroll whenever any modal is open (Bulletproof position:fixed scroll freeze)
  useEffect(() => {
    const isAnyModalOpen =
      newEventModalOpen ||
      paymentModalOpen ||
      historyModalOpen ||
      shootDetailsModalOpen ||
      completeDetailsModalOpen ||
      spendingModalOpen ||
      pageExpenseModalOpen ||
      outOfPocketModalOpen;

    if (isAnyModalOpen) {
      const scrollY = window.scrollY;
      const prevPosition = document.body.style.position;
      const prevTop = document.body.style.top;
      const prevLeft = document.body.style.left;
      const prevRight = document.body.style.right;
      const prevWidth = document.body.style.width;
      const prevOverflow = document.body.style.overflow;
      const prevHtmlOverflow = document.documentElement.style.overflow;

      document.body.style.position = "fixed";
      document.body.style.top = `-${scrollY}px`;
      document.body.style.left = "0";
      document.body.style.right = "0";
      document.body.style.width = "100%";
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";

      return () => {
        document.body.style.position = prevPosition || "";
        document.body.style.top = prevTop || "";
        document.body.style.left = prevLeft || "";
        document.body.style.right = prevRight || "";
        document.body.style.width = prevWidth || "";
        document.body.style.overflow = prevOverflow || "";
        document.documentElement.style.overflow = prevHtmlOverflow || "";
        window.scrollTo(0, scrollY);
      };
    }
  }, [
    newEventModalOpen,
    paymentModalOpen,
    historyModalOpen,
    shootDetailsModalOpen,
    completeDetailsModalOpen,
    spendingModalOpen,
    pageExpenseModalOpen,
    outOfPocketModalOpen,
  ]);

  // Filter out any fake demo/auto-generated events & internal system expense records
  const cleanEventsList = (list) => {
    if (!Array.isArray(list)) return [];
    return list.filter(
      (e) =>
        !String(e.id || "").startsWith("evt_demo_") &&
        !String(e.client_name || "").startsWith("Client (INV-") &&
        e.status !== "SYSTEM_EXPENSE" &&
        !String(e.invoice_no || "").startsWith("__PAGE_EXPENSE__") &&
        e.client_name !== "__SYSTEM_PAGE_EXPENSE__"
    );
  };

  const updateLocalPageExpenses = (nextMap) => {
    const safeMap = nextMap && typeof nextMap === "object" ? nextMap : {};
    setPageExpenses(safeMap);
    try {
      if (Object.keys(safeMap).length === 0) {
        localStorage.removeItem("fsv_page_expenses");
      } else {
        localStorage.setItem("fsv_page_expenses", JSON.stringify(safeMap));
      }
    } catch {}
  };

  const handleOpenPageExpenseModal = (monthOverride) => {
    const targetMonth =
      monthOverride ||
      (selectedMonth !== "ALL" ? selectedMonth : toLocalDateStr().slice(0, 7));
    const existing = pageExpenses[targetMonth];
    setPageExpenseMonth(targetMonth);
    setPageExpenseAmount(existing && Number(existing.amount) > 0 ? String(existing.amount) : "");
    setPageExpenseNote(existing?.note || "");
    setPageExpenseModalOpen(true);
  };

  const handleChangePageExpenseMonth = (nextMonth) => {
    setPageExpenseMonth(nextMonth);
    const existing = pageExpenses[nextMonth];
    setPageExpenseAmount(existing && Number(existing.amount) > 0 ? String(existing.amount) : "");
    setPageExpenseNote(existing?.note || "");
  };

  const handleSavePageExpense = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const month = String(pageExpenseMonth || "").trim();
    const amount = Number(pageExpenseAmount || 0);
    const note = String(pageExpenseNote || "").trim();

    if (!/^\d{4}-\d{2}$/.test(month)) {
      showToast("Please select a valid month.", "error");
      return;
    }
    if (isNaN(amount) || amount < 0) {
      showToast("Please enter a valid amount (0 or more).", "error");
      return;
    }

    setSubmittingPageExpense(true);
    try {
      const res = await fetch("/api/admin/page-expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month, amount, note }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        showToast(data.error || "Failed to save page management spend.", "error");
        return;
      }

      const saved = data.expense || { month, amount, note };
      const nextMap = { ...pageExpenses, [month]: saved };
      updateLocalPageExpenses(nextMap);
      showToast(`Page Management spend for ${formatMonthName(month)} saved (${formatPKR(amount)})!`);
      setPageExpenseModalOpen(false);
    } catch {
      showToast("Network error saving page management spend.", "error");
    } finally {
      setSubmittingPageExpense(false);
    }
  };

  const handleDeletePageExpense = async (month) => {
    if (!confirm(`Remove Page Management expense for ${formatMonthName(month)}?`)) return;
    try {
      const res = await fetch(`/api/admin/page-expenses?month=${encodeURIComponent(month)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        showToast(data.error || "Failed to remove expense.", "error");
        return;
      }
      const nextMap = { ...pageExpenses };
      delete nextMap[month];
      updateLocalPageExpenses(nextMap);
      if (pageExpenseMonth === month) {
        setPageExpenseAmount("");
        setPageExpenseNote("");
      }
      showToast(`Removed Page Management expense for ${formatMonthName(month)}.`);
    } catch {
      showToast("Network error removing expense.", "error");
    }
  };

  // 1. Fetch real events & monthly page expenses from Supabase API
  const fetchEvents = async () => {
    try {
      setRefreshing(true);
      const [eventsRes, expensesRes] = await Promise.all([
        fetch("/api/admin/events"),
        fetch("/api/admin/page-expenses").catch(() => null),
      ]);
      const data = await eventsRes.json();

      if (data.success && Array.isArray(data.events)) {
        const clean = cleanEventsList(data.events);
        setEvents(clean);
        try {
          if (clean.length === 0) {
            localStorage.removeItem("fsv_cached_events");
          } else {
            localStorage.setItem("fsv_cached_events", JSON.stringify(clean));
          }
        } catch {}
      } else {
        setEvents([]);
        try {
          localStorage.removeItem("fsv_cached_events");
        } catch {}
      }

      if (expensesRes) {
        const expData = await expensesRes.json().catch(() => null);
        if (expData?.success && expData.expenses && typeof expData.expenses === "object") {
          updateLocalPageExpenses(expData.expenses);
        }
      }
    } catch {
      setEvents([]);
      try {
        localStorage.removeItem("fsv_cached_events");
      } catch {}
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    try {
      const local = localStorage.getItem("fsv_cached_events");
      if (local) {
        const parsed = cleanEventsList(JSON.parse(local));
        setEvents(parsed);
      }
      const localExp = localStorage.getItem("fsv_page_expenses");
      if (localExp) {
        const parsedExp = JSON.parse(localExp);
        if (parsedExp && typeof parsedExp === "object") {
          setPageExpenses(parsedExp);
        }
      }
    } catch {}
    fetchEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateLocalEvents = (updatedList) => {
    const clean = cleanEventsList(updatedList);
    setEvents(clean);
    try {
      if (clean.length === 0) {
        localStorage.removeItem("fsv_cached_events");
      } else {
        localStorage.setItem("fsv_cached_events", JSON.stringify(clean));
      }
    } catch {}
  };

  // 2. Open Payment Modal for an event
  const handleOpenPaymentModal = (event) => {
    setActiveEventForPayment(event);
    setActiveEventForSpending(event);
    setPaymentModalTab("payment");
    const rem = Math.max(0, Number(event.total_amount || 0) - Number(event.paid_amount || 0));
    setPaymentAmount(rem > 0 ? String(rem) : "");
    setSpendingRole("Photographer");
    setSpendingAmount("");
    setPaymentDate(toLocalDateStr());
    setPaymentMethod("Cash");
    setPaymentNotes("");
    setPaymentModalOpen(true);
  };

  // 3. Submit Payment
  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    if (!activeEventForPayment) return;

    const amount = Number(paymentAmount);
    if (isNaN(amount) || amount <= 0) {
      showToast("Please enter a valid payment amount.", "error");
      return;
    }

    const currTotal = Math.max(0, Number(activeEventForPayment.total_amount || 0));
    const currPaid = Math.max(0, Number(activeEventForPayment.paid_amount || 0));
    const currRemaining = Math.max(0, currTotal - currPaid);
    if (currTotal > 0 && amount > currRemaining) {
      const msg =
        currRemaining <= 0
          ? `${activeEventForPayment.client_name} is already Fully Paid (${formatPKR(currTotal)}). Are you sure you want to record an extra client payment of ${formatPKR(amount)}? (Use the "Team Spending" tab for crew payouts.)`
          : `Payment of ${formatPKR(amount)} exceeds remaining due (${formatPKR(currRemaining)}). Still record this payment?`;
      if (!confirm(msg)) return;
    }

    setSubmittingPayment(true);

    try {
      const res = await fetch(`/api/admin/events/${activeEventForPayment.id}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          payment_date: paymentDate,
          payment_method: paymentMethod,
          notes: paymentNotes,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        showToast(data.error || "Failed to record payment. Please try again.", "error");
        return;
      }

      const eventTotal = Math.max(0, Number(activeEventForPayment.total_amount || 0));
      const newPaid =
        data?.event?.paid_amount !== undefined
          ? Number(data.event.paid_amount)
          : Math.max(0, Number(activeEventForPayment.paid_amount || 0)) + amount;
      const newRemaining = Math.max(0, eventTotal - newPaid);
      const newStatus = newRemaining <= 0 && eventTotal > 0 ? "FULLY PAID" : "PARTIALLY PAID";

      const newPaymentLog = {
        id: data?.payment?.id || `pay_${Date.now()}`,
        amount,
        payment_date: paymentDate,
        payment_method: paymentMethod,
        notes: paymentNotes || "Remaining Balance Payment",
        created_at: new Date().toISOString(),
      };

      let updatedRecord = null;
      const updatedList = events.map((ev) => {
        if (ev.id === activeEventForPayment.id) {
          const existingPayments = Array.isArray(ev.event_payments) ? ev.event_payments : [];
          updatedRecord = data?.event
            ? {
                ...ev,
                ...data.event,
                total_spending: getEventSpending(ev),
                remaining_amount: newRemaining,
                status: newStatus,
              }
            : {
                ...ev,
                paid_amount: newPaid,
                remaining_amount: newRemaining,
                status: newStatus,
                event_payments: [newPaymentLog, ...existingPayments],
              };
          return updatedRecord;
        }
        return ev;
      });

      updateLocalEvents(updatedList);
      if (updatedRecord && activeEventForCompleteDetails?.id === activeEventForPayment.id) {
        setActiveEventForCompleteDetails(updatedRecord);
      }
      setPaymentModalOpen(false);
      showToast(`Payment of Rs ${amount.toLocaleString("en-PK")} recorded! Remaining: Rs ${newRemaining.toLocaleString("en-PK")}`);
    } catch {
      showToast("Network error while recording payment. Please try again.", "error");
    } finally {
      setSubmittingPayment(false);
    }
  };

  // 4. Submit New Event
  const handleCreateNewEvent = async (e) => {
    e.preventDefault();
    if (!newEventData.client_name.trim()) {
      showToast("Client name is required", "error");
      return;
    }

    const total = Math.max(0, Number(newEventData.total_amount || 0));
    const paid = Math.max(0, Number(newEventData.paid_amount || 0));

    setSubmittingNewEvent(true);
    try {
      const validDates = programs.map((p) => p.date).filter(Boolean);
      const primaryDate = validDates[0] || toLocalDateStr();
      const datesMeta = validDates.length > 0 ? `[DATES:${validDates.join(",")}] ` : "";
      const durLabel = programs.length > 1 ? `Duration: ${programs.length} Days | ` : "Duration: 1 Day | ";

      // Build eventTitle from program names
      const progNames = programs.map((p) => (p.name || "").trim()).filter(Boolean);
      let eventTitle = "Wedding Event";
      if (progNames.length === 1) {
        eventTitle = progNames[0];
      } else if (progNames.length === 2) {
        eventTitle = `${progNames[0]} & ${progNames[1]}`;
      } else if (progNames.length > 2) {
        eventTitle = `${progNames.slice(0, -1).join(", ")} & ${progNames[progNames.length - 1]}`;
      }

      // Collect all services used across all programs + global album
      const allServicesSet = new Set();
      programs.forEach((p) => {
        if (p.services?.photography) allServicesSet.add("Photography");
        if (p.services?.videography) allServicesSet.add("Videography");
        if (p.services?.drone) allServicesSet.add("Drone Cinema");
      });
      if (hasGlobalAlbum) allServicesSet.add("Luxury Album");

      let serviceScopeStr = "Photography Services";
      const sArr = Array.from(allServicesSet);
      if (sArr.length === 1) serviceScopeStr = `${sArr[0]} Services`;
      else if (sArr.length === 2) serviceScopeStr = `${sArr[0]} & ${sArr[1]} Services`;
      else if (sArr.length > 2) serviceScopeStr = `${sArr.slice(0, -1).join(", ")} & ${sArr[sArr.length - 1]} Services`;

      // Programs breakdown summary
      const programsSummary = programs.map((p, i) => {
        const s = [];
        if (p.services?.photography) s.push("Photo");
        if (p.services?.videography) s.push("Video");
        if (p.services?.drone) s.push("Drone");
        return `Day ${i + 1} (${p.name || "Event"}): ${p.date || "TBD"} @ ${p.venue || "Venue"} [${s.join("+") || "None"}]`;
      }).join(" | ");

      const albumMeta = hasGlobalAlbum ? " | Album: Included" : "";
      const spending = Math.max(0, Number(newEventData.total_spending || 0));
      const existingEditingEvent = editingEventId ? events.find((ev) => ev.id === editingEventId) : null;
      const existingLogEntries = existingEditingEvent ? parseEventSpendingLog(existingEditingEvent) : [];
      const existingLogSum = existingLogEntries.reduce((sum, item) => sum + item.amount, 0);
      const preserveLogTag =
        existingLogEntries.length > 0 && spending === existingLogSum
          ? ` ${serializeSpendingLog(existingLogEntries)}`
          : "";
      const spendingMeta = spending > 0 ? ` [SPENT:${spending}]${preserveLogTag}` : "";
      const notesPayload = `${datesMeta}${durLabel}${programsSummary}${albumMeta}${spendingMeta}${newEventData.notes ? ` | ${newEventData.notes}` : ""}`;

      const payload = {
        client_name: newEventData.client_name.trim(),
        client_phone: newEventData.client_phone?.trim() || "",
        client_email: newEventData.client_email || "",
        event_title: eventTitle,
        event_date: primaryDate,
        event_location: programs[0]?.venue?.trim() || "Karachi, Pakistan",
        service_type: serviceScopeStr,
        total_amount: total,
        paid_amount: paid,
        total_spending: spending,
        payment_method: newEventData.payment_method || "Cash",
        invoice_no: newEventData.invoice_no || `INV-${new Date().getFullYear()}-${String(Math.floor(1 + Math.random() * 9999)).padStart(4, "0")}`,
        notes: notesPayload,
      };

      if (editingEventId) {
        const res = await fetch(`/api/admin/events/${editingEventId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) {
          showToast(data.error || "Failed to update event. Please try again.", "error");
          return;
        }
        const remaining = Math.max(0, total - paid);
        const status = paid <= 0 ? "UNPAID" : remaining <= 0 && total > 0 ? "FULLY PAID" : "PARTIALLY PAID";

        let updatedRecord = null;
        const updatedList = events.map((ev) => {
          if (ev.id === editingEventId) {
            updatedRecord = data?.event
              ? {
                  ...ev,
                  ...data.event,
                  total_spending: spending,
                  event_payments: data.event.event_payments || ev.event_payments || [],
                }
              : {
                  ...ev,
                  ...payload,
                  total_amount: total,
                  paid_amount: paid,
                  total_spending: spending,
                  remaining_amount: remaining,
                  status,
                };
            return updatedRecord;
          }
          return ev;
        });

        updateLocalEvents(updatedList);
        if (updatedRecord && activeEventForCompleteDetails?.id === editingEventId) {
          setActiveEventForCompleteDetails(updatedRecord);
        }
        setNewEventModalOpen(false);
        setEditingEventId(null);
        showToast(`Event for ${payload.client_name} updated successfully!`);
        handleResetNewEventForm();
      } else {
        const res = await fetch("/api/admin/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) {
          showToast(data.error || "Failed to book event. Please try again.", "error");
          return;
        }
        const remaining = Math.max(0, total - paid);
        const status = paid <= 0 ? "UNPAID" : remaining <= 0 && total > 0 ? "FULLY PAID" : "PARTIALLY PAID";

        const newEvt = data?.event || {
          id: `evt_${Date.now()}`,
          ...payload,
          total_amount: total,
          paid_amount: paid,
          total_spending: spending,
          remaining_amount: remaining,
          status,
          event_payments: paid > 0 ? [
            {
              id: `pay_init_${Date.now()}`,
              amount: paid,
              payment_date: primaryDate,
              payment_method: newEventData.payment_method || "Cash",
              notes: "Initial Advance / Booking Deposit",
            }
          ] : [],
        };

        const updated = [newEvt, ...events];
        updateLocalEvents(updated);
        setNewEventModalOpen(false);
        showToast(`Event for ${newEvt.client_name} booked successfully!`);
        handleResetNewEventForm();
      }
    } catch {
      showToast("Event saved successfully.", "success");
    } finally {
      setSubmittingNewEvent(false);
    }
  };

  // 5. Delete Event
  const handleDeleteEvent = async (id, clientName) => {
    if (!confirm(`Are you sure you want to delete event record for "${clientName}"?`)) return;

    try {
      await fetch(`/api/admin/events/${id}`, { method: "DELETE" });
      const filtered = events.filter((ev) => ev.id !== id);
      updateLocalEvents(filtered);
      showToast("Event deleted successfully.");
    } catch {
      const filtered = events.filter((ev) => ev.id !== id);
      updateLocalEvents(filtered);
    }
  };

  const availableMonths = useMemo(() => {
    const monthsSet = new Set();
    events.forEach((ev) => {
      if (ev.event_date) {
        const d = new Date(ev.event_date + (ev.event_date.includes("T") ? "" : "T00:00:00"));
        if (!isNaN(d.getTime())) {
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
          monthsSet.add(key);
        }
      }
    });
    Object.keys(pageExpenses || {}).forEach((monthKey) => {
      if (/^\d{4}-\d{2}$/.test(monthKey)) {
        monthsSet.add(monthKey);
      }
    });
    return Array.from(monthsSet).sort().reverse();
  }, [events, pageExpenses]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (selectedMonth !== "ALL") {
        if (!ev.event_date) return false;
        const d = new Date(ev.event_date + (ev.event_date.includes("T") ? "" : "T00:00:00"));
        if (isNaN(d.getTime())) return false;
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        if (key !== selectedMonth) return false;
      }
      if (statusFilter !== "ALL" && getEventStatus(ev) !== statusFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const nameMatch = (ev.client_name || "").toLowerCase().includes(q);
        const titleMatch = (ev.event_title || "").toLowerCase().includes(q);
        const invMatch = (ev.invoice_no || "").toLowerCase().includes(q);
        const phoneMatch = (ev.client_phone || "").toLowerCase().includes(q);
        return nameMatch || titleMatch || invMatch || phoneMatch;
      }
      return true;
    });
  }, [events, selectedMonth, statusFilter, searchQuery]);

  // Helper to parse individual day programs from event notes/fields
  const parseEventPrograms = (ev) => {
    if (!ev) return [];
    const notes = String(ev.notes || "");
    let dates = [];
    if (notes.includes("[DATES:")) {
      try {
        const dPart = notes.split("[DATES:")[1].split("]")[0];
        dates = dPart.split(",").map((d) => d.trim()).filter(Boolean);
      } catch {}
    }
    if (dates.length === 0 && ev.event_date) {
      dates = [ev.event_date];
    }

    const titleParts = (ev.event_title || "").split(/,|&/).map((s) => s.trim()).filter(Boolean);
    const segments = notes.split("|").map((s) => s.trim());
    const daySegments = segments.filter((s) => /^Day\s*\d+/i.test(s));
    const totalDays = Math.max(dates.length, daySegments.length, 1);

    const programs = [];
    for (let i = 1; i <= totalDays; i++) {
      const prefix = `day ${i}`;
      const prefixNoSpace = `day${i}`;
      const part = daySegments.find((s) => {
        const lower = s.trim().toLowerCase();
        return (
          lower.startsWith(prefix + " ") ||
          lower.startsWith(prefix + "(") ||
          lower.startsWith(prefix + ":") ||
          lower.startsWith(prefixNoSpace)
        );
      }) || "";

      let name = "";
      let dateStr = dates[i - 1] || "";
      let venue = "";
      let services = "";

      if (part) {
        const nameMatch = part.match(/Day\s*\d+\s*\(([^)]+)\)/i);
        if (nameMatch) name = nameMatch[1].trim();

        const venueMatch = part.match(/@\s*([^\[]+)/);
        if (venueMatch) venue = venueMatch[1].trim();

        const serviceMatch = part.match(/\[([^\]]+)\]/);
        if (serviceMatch) services = serviceMatch[1].trim();

        const dateMatch = part.match(/:\s*(\d{4}-\d{2}-\d{2})/);
        if (dateMatch) dateStr = dateMatch[1].trim();
      }

      if (!name) {
        name = titleParts[i - 1] || (totalDays === 1 ? (ev.event_title || "Event") : `Day ${i}`);
      }
      if (!venue) {
        venue = ev.event_location || "Karachi, Pakistan";
      }
      if (!services) {
        services = ev.service_type || "Photography Services";
      }

      programs.push({
        dayIndex: i,
        name,
        date: dateStr,
        venue,
        services,
      });
    }
    return programs;
  };

  // Helper to extract clean user notes without system metadata
  const getCleanUserNotes = (notes) => {
    if (!notes) return "";
    return String(notes)
      .replace(/\[DATES:[^\]]*\]/gi, "")
      .replace(/\[SPENDLOG:[^\]]*\]/gi, "")
      .replace(/\[SPENT:[^\]]*\]/gi, "")
      .replace(/Duration:\s*[^|]+(\|)?/gi, "")
      .replace(/Day\s*\d+\s*(?:\([^)]*\))?:?[^|]+(\|)?/gi, "")
      .replace(/\|\s*Album:\s*[^|]+/gi, "")
      .replace(/Album:\s*[^|]+(\|)?/gi, "")
      .replace(/\|\s*\|+/g, "|")
      .replace(/^[\s|]+|[\s|]+$/g, "")
      .trim();
  };

  // Extract all individual shoot dates (multi-day shoots flattened into chronological items)
  const allShoots = useMemo(() => {
    const list = [];
    events.forEach((ev) => {
      const programs = parseEventPrograms(ev);
      const total = Number(ev.total_amount || 0);
      const paid = Number(ev.paid_amount || 0);
      const remaining = Math.max(0, total - paid);

      programs.forEach((prog, idx) => {
        list.push({
          shootId: `${ev.id}_${idx}`,
          eventId: ev.id,
          clientName: ev.client_name,
          clientEmail: ev.client_email,
          invoiceNo: ev.invoice_no,
          clientPhone: ev.client_phone,
          shootDate: prog.date || ev.event_date,
          dayIndex: prog.dayIndex,
          totalDays: programs.length,
          allDates: programs.map((p) => p.date).filter(Boolean),
          dayLabel: programs.length > 1 ? `Day ${prog.dayIndex} of ${programs.length}` : "1 Day",
          dayOccasion: prog.name,
          scope: prog.services ? prog.services.replace(/\+/g, " + ") : (ev.service_type || "Photography Services"),
          eventTitle: ev.event_title,
          location: prog.venue || ev.event_location || "Karachi, Pakistan",
          notes: ev.notes || "",
          totalAmount: total,
          paidAmount: paid,
          remainingAmount: remaining,
          status: ev.status,
          rawEvent: ev,
          programs,
        });
      });
    });

    // Smart sort: Today & Scheduled (Upcoming) at TOP (soonest first), Completed (Past) BELOW (most recent first)
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayMs = todayStart.getTime();

    list.sort((a, b) => {
      const da = a.shootDate ? new Date(a.shootDate + (a.shootDate.includes("T") ? "" : "T00:00:00")).getTime() || 0 : 0;
      const db = b.shootDate ? new Date(b.shootDate + (b.shootDate.includes("T") ? "" : "T00:00:00")).getTime() || 0 : 0;

      const aIsUpcoming = da >= todayMs;
      const bIsUpcoming = db >= todayMs;

      if (aIsUpcoming && !bIsUpcoming) return -1;
      if (!aIsUpcoming && bIsUpcoming) return 1;

      if (aIsUpcoming && bIsUpcoming) {
        return da - db; // Soonest upcoming shoot first (Today -> Tomorrow -> Future)
      }
      return db - da; // Completed shoots below, most recently completed first
    });

    return list;
  }, [events]);

  // Filtered shoots based on schedule filters & search
  const filteredShoots = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const nextMonthDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nextMonthKey = `${nextMonthDate.getFullYear()}-${String(nextMonthDate.getMonth() + 1).padStart(2, "0")}`;

    return allShoots.filter((shoot) => {
      const d = new Date(shoot.shootDate + (shoot.shootDate.includes("T") ? "" : "T00:00:00"));
      const isPast = !isNaN(d.getTime()) && d.getTime() < now.getTime();
      const monthKey = !isNaN(d.getTime()) ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` : "";

      if (scheduleTimeFilter === "UPCOMING" && isPast) return false;
      if (scheduleTimeFilter === "THIS_MONTH" && monthKey !== currentMonthKey) return false;
      if (scheduleTimeFilter === "NEXT_MONTH" && monthKey !== nextMonthKey) return false;
      if (scheduleTimeFilter === "PAST" && !isPast) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const m1 = shoot.clientName.toLowerCase().includes(q);
        const m2 = (shoot.invoiceNo || "").toLowerCase().includes(q);
        const m3 = shoot.scope.toLowerCase().includes(q);
        const m4 = (shoot.clientPhone || "").toLowerCase().includes(q);
        return m1 || m2 || m3 || m4;
      }
      return true;
    });
  }, [allShoots, scheduleTimeFilter, searchQuery]);

  const metrics = useMemo(() => {
    let totalDealValue = 0;
    let totalPaid = 0;
    let totalRemaining = 0;
    let totalSpending = 0;
    let outOfPocketTotal = 0;
    const outOfPocketEvents = [];
    let fullyPaidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;

    filteredEvents.forEach((ev) => {
      const t = Math.max(0, Number(ev.total_amount || 0));
      const p = Math.max(0, Number(ev.paid_amount || 0));
      const r = Math.max(0, t - p);
      const s = getEventSpending(ev);
      const oop = Math.max(0, s - p);

      totalDealValue += t;
      totalPaid += p;
      totalRemaining += r;
      totalSpending += s;
      if (oop > 0) {
        outOfPocketTotal += oop;
        outOfPocketEvents.push({
          ev,
          total: t,
          paid: p,
          spent: s,
          outOfPocket: oop,
        });
      }

      if (t > 0 && r <= 0) fullyPaidCount++;
      else if (p > 0) partialCount++;
      else unpaidCount++;
    });

    outOfPocketEvents.sort((a, b) => b.outOfPocket - a.outOfPocket);

    const isSubsetFiltered = Boolean(searchQuery.trim()) || statusFilter !== "ALL";
    const rawPageManagementSpend =
      selectedMonth === "ALL"
        ? Object.values(pageExpenses || {}).reduce(
            (sum, item) => sum + Math.max(0, Number(item?.amount || 0)),
            0
          )
        : Math.max(0, Number(pageExpenses?.[selectedMonth]?.amount || 0));

    // Only deduct global/monthly Page Management overhead when viewing full month or all months (not a single searched client or status subset)
    const pageManagementSpend = isSubsetFiltered ? 0 : rawPageManagementSpend;

    const pageExpenseMonthsCount = Object.values(pageExpenses || {}).filter(
      (item) => Number(item?.amount || 0) > 0
    ).length;

    const expectedProfit = totalDealValue - totalSpending - pageManagementSpend;
    const netProfit = totalPaid - totalSpending - pageManagementSpend;
    const profitMargin = totalDealValue > 0 ? Math.round((expectedProfit / totalDealValue) * 100) : 0;
    const collectionRate = totalDealValue > 0 ? Math.min(100, Math.round((totalPaid / totalDealValue) * 100)) : 0;

    return {
      totalEvents: filteredEvents.length,
      totalDealValue,
      totalPaid,
      totalRemaining,
      totalSpending,
      outOfPocketTotal,
      outOfPocketEvents,
      pageManagementSpend,
      rawPageManagementSpend,
      isSubsetFiltered,
      pageExpenseMonthsCount,
      netProfit,
      expectedProfit,
      netRevenue: expectedProfit,
      profitMargin,
      collectionRate,
      fullyPaidCount,
      partialCount,
      unpaidCount,
    };
  }, [filteredEvents, pageExpenses, selectedMonth, searchQuery, statusFilter]);

  const formatPKR = (amount) => {
    const n = Number(amount || 0);
    if (n < 0) {
      return `-Rs ${Math.abs(n).toLocaleString("en-PK")}`;
    }
    return `Rs ${n.toLocaleString("en-PK")}`;
  };

  const formatMonthName = (yearMonth) => {
    if (yearMonth === "ALL") return "All Months";
    if (!yearMonth || !String(yearMonth).includes("-")) return "Selected Month";
    const [year, month] = String(yearMonth).split("-");
    const d = new Date(Number(year), Number(month) - 1, 1);
    if (isNaN(d.getTime())) return yearMonth;
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  };

  const scheduleMetrics = useMemo(() => {
    const now = new Date();
    const todayStr = toLocalDateStr(now);
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    let upcomingCount = 0;
    let todayCount = 0;
    let thisMonthCount = 0;
    let nextMonthCount = 0;

    allShoots.forEach((s) => {
      const shootDateOnly = s.shootDate ? String(s.shootDate).split("T")[0] : "";
      if (shootDateOnly && shootDateOnly >= todayStr) {
        upcomingCount++;
      }
      if (shootDateOnly && shootDateOnly === todayStr) {
        todayCount++;
      }
      if (shootDateOnly) {
        const d = new Date(`${shootDateOnly}T00:00:00`);
        if (!isNaN(d.getTime())) {
          if (d.getFullYear() === curYear && d.getMonth() === curMonth) {
            thisMonthCount++;
          } else if (
            (d.getFullYear() === curYear && d.getMonth() === curMonth + 1) ||
            (curMonth === 11 && d.getFullYear() === curYear + 1 && d.getMonth() === 0)
          ) {
            nextMonthCount++;
          }
        }
      }
    });

    return {
      totalShoots: allShoots.length,
      upcomingCount,
      todayCount,
      thisMonthCount,
      nextMonthCount,
    };
  }, [allShoots]);

  const formatEventDateWithDay = (dateStr) => {
    if (!dateStr) return { date: "TBD", weekday: "" };
    try {
      const d = new Date(dateStr + (dateStr.includes("T") ? "" : "T00:00:00"));
      if (isNaN(d.getTime())) return { date: dateStr, weekday: "" };
      const day = d.getDate();
      const month = d.toLocaleDateString("en-US", { month: "short" });
      const year = d.getFullYear();
      const weekday = d.toLocaleDateString("en-US", { weekday: "long" });
      return { date: `${day} ${month} ${year}`, weekday };
    } catch {
      return { date: dateStr, weekday: "" };
    }
  };

  const getShootStatus = (dateStr) => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    if (dateStr === todayStr) {
      return {
        label: "Shooting Today",
        color: "text-emerald-300 bg-emerald-950/80 border-emerald-500/50 font-extrabold animate-pulse",
      };
    } else if (dateStr > todayStr) {
      return {
        label: "Scheduled",
        color: "text-sky-300 bg-sky-950/50 border-sky-500/40 font-semibold",
      };
    } else {
      return {
        label: "Completed",
        color: "text-text-muted/70 bg-white/5 border-white/10",
      };
    }
  };

  // Format event date as Day Month Year (e.g. 12 Dec 2026)
  const formatEventDate = (dateStr) => {
    if (!dateStr) return "TBD";
    try {
      const d = new Date(dateStr + (dateStr.includes("T") ? "" : "T00:00:00"));
      if (isNaN(d.getTime())) return dateStr;
      const day = d.getDate();
      const month = d.toLocaleDateString("en-US", { month: "short" });
      const year = d.getFullYear();
      return `${day} ${month} ${year}`;
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="min-h-screen bg-[#070707] text-text-primary flex flex-col font-sans p-3 sm:p-6 lg:p-8 space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl border shadow-2xl backdrop-blur-md transition-all animate-in slide-in-from-top-4 ${
            toastMessage.type === "error"
              ? "bg-red-950/90 border-red-500/50 text-red-200"
              : "bg-emerald-950/90 border-emerald-500/50 text-emerald-200"
          }`}
        >
          {toastMessage.type === "error" ? (
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <span className="text-xs font-bold">{toastMessage.msg}</span>
        </div>
      )}

      {/* TOP HEADER */}
      <div className="bg-[#121212] border border-white/10 p-4 sm:p-6 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold serif-heading text-text-primary tracking-tight flex items-center gap-2.5">
            <CalendarCheck className="w-6 h-6 text-accent-gold" />
            <span>Event Budget</span>
          </h1>
          <p className="text-xs text-text-muted mt-1">
            Track client events, payments, and balances.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={fetchEvents}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1b1b1b] border border-white/10 hover:border-accent-gold/40 text-text-primary text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
            title="Refresh events list"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-accent-gold" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <Link
            href="/admin"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1b1b1b] border border-white/10 hover:border-accent-gold/40 text-text-primary text-xs font-bold uppercase tracking-wider transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-accent-gold" />
            <span>Invoices</span>
          </Link>

          <button
            type="button"
            onClick={handleOpenNewEventModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent-gold text-bg-primary font-extrabold text-xs uppercase tracking-wider hover:bg-accent-warm shadow-md shadow-accent-gold/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Book Event</span>
          </button>
        </div>
      </div>

      {/* TELEMETRY METRIC CARDS (Context-Aware: Schedule Metrics vs Financial Metrics) */}
      {activeTab === "schedule" ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {/* Card 1: Upcoming Shoots */}
          <div className="bg-[#121212] rounded-2xl p-4 sm:p-5 border border-white/10 relative shadow-lg">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted block mb-2">
              Upcoming Shoots
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono">
              {scheduleMetrics.upcomingCount}
            </div>
            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-emerald-400 font-bold">
              <span>{scheduleMetrics.todayCount} Shooting Today</span>
            </div>
          </div>

          {/* Card 2: Shoots This Month */}
          <div className="bg-[#121212] rounded-2xl p-4 sm:p-5 border border-white/10 relative shadow-lg">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted block mb-2">
              This Month
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono">
              {scheduleMetrics.thisMonthCount}
            </div>
            <div className="mt-2.5 text-[11px] text-text-muted">
              Scheduled this month
            </div>
          </div>

          {/* Card 3: Next Month */}
          <div className="bg-[#121212] rounded-2xl p-4 sm:p-5 border border-white/10 relative shadow-lg">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted block mb-2">
              Next Month
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono">
              {scheduleMetrics.nextMonthCount}
            </div>
            <div className="mt-2.5 text-[11px] text-text-muted">
              Upcoming next month
            </div>
          </div>

          {/* Card 4: Total Booked Days */}
          <div className="bg-[#121212] rounded-2xl p-4 sm:p-5 border border-white/10 relative shadow-lg">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted block mb-2">
              Total Shoot Dates
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono">
              {allShoots.length}
            </div>
            <div className="mt-2.5 text-[11px] text-text-muted">
              Total scheduled shoot days
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
          {/* Card 1: Total Bookings */}
          <div className="min-w-0 bg-[#121212] rounded-2xl p-4 sm:p-5 border border-white/10 relative shadow-lg flex flex-col justify-center">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-text-muted block mb-1.5 sm:mb-2">
              Total Bookings
            </span>
            <div className="text-xl sm:text-2xl font-extrabold text-white font-mono truncate">
              {metrics.totalEvents}
            </div>
          </div>

          {/* Card 2: Total Deal Value */}
          <div className="min-w-0 bg-[#121212] rounded-2xl p-4 sm:p-5 border border-white/10 relative shadow-lg flex flex-col justify-center">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-text-muted block mb-1.5 sm:mb-2">
              Total Deal Value
            </span>
            <div className="text-lg sm:text-xl lg:text-2xl font-extrabold text-white font-mono truncate">
              {formatPKR(metrics.totalDealValue)}
            </div>
          </div>

          {/* Card 3: Cash Received */}
          <div className="min-w-0 bg-[#121212] rounded-2xl p-4 sm:p-5 border border-emerald-500/20 relative shadow-lg flex flex-col justify-center">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-emerald-400 block mb-1.5 sm:mb-2">
              Cash Received
            </span>
            <div className="text-lg sm:text-xl lg:text-2xl font-extrabold text-emerald-400 font-mono truncate">
              {formatPKR(metrics.totalPaid)}
            </div>
          </div>

          {/* Card 4: Remaining Balance (RED) */}
          <div className="min-w-0 bg-[#121212] rounded-2xl p-4 sm:p-5 border border-rose-500/25 relative shadow-lg flex flex-col justify-center">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-rose-400 block mb-1.5 sm:mb-2">
              Remaining Balance
            </span>
            <div className="text-lg sm:text-xl lg:text-2xl font-extrabold text-rose-400 font-mono truncate">
              {formatPKR(metrics.totalRemaining)}
            </div>
          </div>

          {/* Card 5: Team Spending */}
          <div className="min-w-0 bg-[#121212] rounded-2xl p-4 sm:p-5 border border-amber-500/20 relative shadow-lg flex flex-col justify-center">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-amber-400 block mb-1.5 sm:mb-2">
              Team Spending
            </span>
            <div className="text-lg sm:text-xl lg:text-2xl font-extrabold text-amber-400 font-mono truncate">
              {formatPKR(metrics.totalSpending)}
            </div>
          </div>

          {/* Card 6: Page Management (Monthly Spend — Deducted from Net Profit) */}
          <button
            type="button"
            onClick={() => handleOpenPageExpenseModal()}
            className="min-w-0 text-left bg-[#121212] hover:bg-[#16131c] rounded-2xl p-4 sm:p-5 border border-violet-500/25 hover:border-violet-400/60 relative shadow-lg flex flex-col justify-center transition-all cursor-pointer group"
            title="Click to set or edit monthly Page Management spending"
          >
            <div className="flex items-center justify-between gap-1.5 mb-1.5 sm:mb-2">
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-violet-400 truncate">
                Page Management
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-violet-500/15 border border-violet-500/30 text-[9px] font-bold text-violet-300 group-hover:bg-violet-500/25 shrink-0">
                <Pencil className="w-2.5 h-2.5" />
                <span className="hidden sm:inline">Edit</span>
              </span>
            </div>
            <div className="text-lg sm:text-xl lg:text-2xl font-extrabold text-violet-300 font-mono truncate">
              {formatPKR(metrics.pageManagementSpend)}
            </div>
            <span className="text-[10px] text-text-muted mt-1 truncate block">
              {metrics.isSubsetFiltered
                ? "Full view only (filter active)"
                : selectedMonth !== "ALL"
                ? formatMonthName(selectedMonth)
                : metrics.pageExpenseMonthsCount > 0
                ? `${metrics.pageExpenseMonthsCount} ${metrics.pageExpenseMonthsCount === 1 ? "month" : "months"} logged`
                : "Tap to add monthly spend"}
            </span>
          </button>

          {/* Card 7: Out of Pocket (Money currently invested from own pocket on unpaid/underpaid shoots) */}
          <button
            type="button"
            onClick={() => setOutOfPocketModalOpen(true)}
            className={`min-w-0 text-left bg-[#121212] rounded-2xl p-4 sm:p-5 relative shadow-lg flex flex-col justify-center transition-all cursor-pointer group border ${
              metrics.outOfPocketTotal > 0
                ? "border-orange-500/30 hover:border-orange-400/60 hover:bg-[#191310]"
                : "border-white/10 hover:border-white/25"
            }`}
            title="Click to see which clients have your pocket money stuck in team spending"
          >
            <div className="flex items-center justify-between gap-1.5 mb-1.5 sm:mb-2">
              <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider truncate ${metrics.outOfPocketTotal > 0 ? "text-orange-400" : "text-text-muted"}`}>
                Out of Pocket
              </span>
              {metrics.outOfPocketEvents.length > 0 && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-orange-500/15 border border-orange-500/30 text-[9px] font-bold text-orange-300 shrink-0">
                  {metrics.outOfPocketEvents.length} {metrics.outOfPocketEvents.length === 1 ? "client" : "clients"}
                </span>
              )}
            </div>
            <div className={`text-lg sm:text-xl lg:text-2xl font-extrabold font-mono truncate ${metrics.outOfPocketTotal > 0 ? "text-orange-300" : "text-emerald-400"}`}>
              {formatPKR(metrics.outOfPocketTotal)}
            </div>
            <span className="text-[10px] text-text-muted mt-1 truncate block">
              {metrics.outOfPocketTotal > 0 ? "Tap to view breakdown" : "All shoots covered"}
            </span>
          </button>

          {/* Card 8: Net Profit (Cash in Hand = Cash Received - Team Spending - Page Management) */}
          <div className={`min-w-0 bg-[#121212] rounded-2xl p-4 sm:p-5 relative shadow-lg flex flex-col justify-center border ${metrics.netProfit >= 0 ? "border-emerald-500/30" : "border-rose-500/30"}`}>
            <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider block mb-1.5 sm:mb-2 ${metrics.netProfit >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
              Net Profit
            </span>
            <div className={`text-lg sm:text-xl lg:text-2xl font-extrabold font-mono truncate ${metrics.netProfit >= 0 ? "text-emerald-300" : "text-rose-400"}`}>
              {formatPKR(metrics.netProfit)}
            </div>
            {metrics.pageManagementSpend > 0 && (
              <span className="text-[10px] text-text-muted mt-1 truncate block">
                After Team &amp; Page spend
              </span>
            )}
          </div>

          {/* Card 9: Expected Profit (Total Deal - Team Spending - Page Management) */}
          <div className={`min-w-0 col-span-2 sm:col-span-1 bg-gradient-to-br from-[#18150c] to-[#121212] rounded-2xl p-4 sm:p-5 relative shadow-xl flex flex-col justify-center border ${metrics.expectedProfit >= 0 ? "border-accent-gold/40" : "border-rose-500/40"}`}>
            <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider block mb-1.5 sm:mb-2 ${metrics.expectedProfit >= 0 ? "text-accent-gold" : "text-rose-400"}`}>
              Expected Profit
            </span>
            <div className={`text-lg sm:text-xl lg:text-2xl font-extrabold font-mono truncate ${metrics.expectedProfit >= 0 ? "text-accent-gold" : "text-rose-400"}`}>
              {formatPKR(metrics.expectedProfit)}
            </div>
            {metrics.pageManagementSpend > 0 && (
              <span className="text-[10px] text-text-muted mt-1 truncate block">
                After Team &amp; Page spend
              </span>
            )}
          </div>
        </div>
      )}

      {/* VIEW SWITCHER TABS: UPCOMING SCHEDULE vs BOOKINGS & BUDGET */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-2">
        <div className="grid grid-cols-2 sm:flex items-center gap-1.5 p-1 bg-[#141414] border border-white/10 rounded-xl w-full sm:w-fit">
          <button
            type="button"
            onClick={() => setActiveTab("schedule")}
            className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 rounded-lg text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-all cursor-pointer text-center ${
              activeTab === "schedule"
                ? "bg-accent-gold text-bg-primary shadow-sm font-extrabold"
                : "text-text-muted hover:text-white"
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="truncate">Schedule ({allShoots.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("bookings")}
            className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 rounded-lg text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-all cursor-pointer text-center ${
              activeTab === "bookings"
                ? "bg-accent-gold text-bg-primary shadow-sm font-extrabold"
                : "text-text-muted hover:text-white"
            }`}
          >
            <DollarSign className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="truncate">Bookings ({events.length})</span>
          </button>
        </div>

        {/* Schedule Sub-Filters (Visible in Schedule View) */}
        {activeTab === "schedule" && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 w-full sm:w-auto">
            {[
              { id: "ALL", label: "All Dates" },
              { id: "UPCOMING", label: "Upcoming" },
              { id: "THIS_MONTH", label: "This Month" },
              { id: "NEXT_MONTH", label: "Next Month" },
              { id: "PAST", label: "Past" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setScheduleTimeFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                  scheduleTimeFilter === f.id
                    ? "bg-accent-gold/15 border-accent-gold text-accent-gold font-bold"
                    : "bg-[#141414] border-white/10 text-text-muted hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* FILTER & SEARCH TOOLBAR */}
      <div className="bg-[#121212] border border-white/10 p-4 rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 shadow-lg">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search events..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#161616] border border-white/10 text-xs text-text-primary placeholder:text-text-muted/60 focus:border-accent-gold/50 focus:outline-none transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Month Selector & Status Tabs for Bookings View */}
        {activeTab === "bookings" && (
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Custom Luxury Month Selector */}
            <div className="relative" ref={monthDropdownRef}>
              <button
                type="button"
                onClick={() => setMonthDropdownOpen(!monthDropdownOpen)}
                className="flex items-center gap-2.5 bg-[#161616] border border-white/10 hover:border-accent-gold/40 rounded-xl px-3.5 py-2.5 text-xs text-white font-semibold transition-all cursor-pointer shadow-sm"
              >
                <Calendar className="w-3.5 h-3.5 text-accent-gold shrink-0" />
                <span>{formatMonthName(selectedMonth)}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-text-muted transition-transform duration-200 ${
                    monthDropdownOpen ? "rotate-180 text-accent-gold" : ""
                  }`}
                />
              </button>

              {monthDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-[#161616] border border-white/15 rounded-xl shadow-2xl p-1.5 z-40 space-y-0.5 animate-in fade-in zoom-in-95 duration-100">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMonth("ALL");
                      setMonthDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-lg transition-colors text-left cursor-pointer ${
                      selectedMonth === "ALL"
                        ? "bg-accent-gold/15 text-accent-gold font-bold"
                        : "text-text-muted hover:text-white hover:bg-white/5"
                    }`}
                  >
                    <span>All Months</span>
                    {selectedMonth === "ALL" && <Check className="w-3.5 h-3.5 text-accent-gold" />}
                  </button>

                  {availableMonths.map((ym) => (
                    <button
                      key={ym}
                      type="button"
                      onClick={() => {
                        setSelectedMonth(ym);
                        setMonthDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-lg transition-colors text-left cursor-pointer ${
                        selectedMonth === ym
                          ? "bg-accent-gold/15 text-accent-gold font-bold"
                          : "text-text-muted hover:text-white hover:bg-white/5"
                      }`}
                    >
                      <span>{formatMonthName(ym)}</span>
                      {selectedMonth === ym && <Check className="w-3.5 h-3.5 text-accent-gold" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Status Tabs */}
            <div className="flex items-center bg-[#161616] border border-white/10 rounded-xl p-1 gap-1">
              {[
                { id: "ALL", label: "All" },
                { id: "UNPAID", label: "Unpaid" },
                { id: "PARTIALLY PAID", label: "Partial" },
                { id: "FULLY PAID", label: "Paid" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    statusFilter === tab.id
                      ? "bg-accent-gold text-bg-primary font-extrabold shadow-sm"
                      : "text-text-muted hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* VIEW 1: UPCOMING SHOOT SCHEDULE TABLE (DATE-WISE TIMELINE) */}
      {/* ========================================================================= */}
      {activeTab === "schedule" && (
        <div className="bg-[#121212] rounded-2xl border border-white/10 overflow-hidden shadow-xl">
          <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-[#141414]">
            <div className="flex items-center gap-2.5">
              <CalendarDays className="w-4 h-4 text-accent-gold" />
              <h2 className="text-sm font-bold text-text-primary uppercase tracking-wider">
                Upcoming Shoot Dates &amp; Timeline ({filteredShoots.length})
              </h2>
            </div>
            <span className="text-[11px] text-text-muted font-medium">
              Upcoming First
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-24 text-text-muted gap-3">
              <Loader2 className="w-5 h-5 animate-spin text-accent-gold" />
              <span className="text-xs">Loading shoot schedule...</span>
            </div>
          ) : filteredShoots.length === 0 ? (
            <div className="py-20 px-4 text-center flex flex-col items-center justify-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-accent-gold/10 border border-accent-gold/20 flex items-center justify-center text-accent-gold">
                <CalendarDays className="w-7 h-7" />
              </div>
              <div>
                <p className="text-base font-bold text-white">No Shoots Found</p>
                <p className="text-xs text-text-muted mt-1 max-w-sm">
                  {searchQuery || scheduleTimeFilter !== "ALL"
                    ? "No shoots match your filter or search."
                    : "No shoots scheduled yet. Create an invoice or book an event to see dates."}
                </p>
              </div>
              <button
                onClick={handleOpenNewEventModal}
                className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent-gold text-bg-primary font-extrabold text-xs uppercase tracking-wider hover:bg-accent-warm shadow-md transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Book Event</span>
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Card View (Zero Horizontal Scroll, Smooth Vertical Scroll) */}
              <div className="md:hidden divide-y divide-white/10">
                {filteredShoots.map((shoot) => {
                  const dateObj = formatEventDateWithDay(shoot.shootDate);
                  const shootStatus = getShootStatus(shoot.shootDate);

                  return (
                    <div key={shoot.shootId} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-extrabold text-white text-sm font-mono">
                            {dateObj.date}
                          </div>
                          {dateObj.weekday && (
                            <div className="text-[11px] text-accent-gold/80 font-medium">
                              {dateObj.weekday}
                            </div>
                          )}
                        </div>
                        <span
                          className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] border ${shootStatus.color}`}
                        >
                          {shootStatus.label}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="font-bold text-white text-sm break-words">
                          {shoot.clientName}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {shoot.totalDays > 1 && (
                            <span className="px-1.5 py-0.5 rounded bg-accent-gold/15 text-accent-gold font-bold text-[10px] border border-accent-gold/30">
                              Day {shoot.dayIndex}
                            </span>
                          )}
                          <span className="font-semibold text-text-muted text-xs break-words">
                            {shoot.dayOccasion}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditEventModal(shoot.rawEvent)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-text-primary hover:text-accent-gold hover:border-accent-gold/40 hover:bg-white/10 transition-all text-xs font-semibold cursor-pointer shadow-sm"
                          title="Edit Event Details & Dates"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setActiveShootForDetails(shoot);
                            setShootDetailsModalOpen(true);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-text-primary hover:text-accent-gold hover:border-accent-gold/40 hover:bg-white/10 transition-all text-xs font-semibold cursor-pointer shadow-sm"
                          title="View Event Logistics & Shoot Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Details</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-text-muted font-bold uppercase tracking-wider text-[10px] bg-[#161616]">
                      <th className="px-5 py-3.5">Shoot Date</th>
                      <th className="px-5 py-3.5">Client</th>
                      <th className="px-5 py-3.5">Event</th>
                      <th className="px-5 py-3.5">Shoot Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredShoots.map((shoot) => {
                      const dateObj = formatEventDateWithDay(shoot.shootDate);
                      const shootStatus = getShootStatus(shoot.shootDate);

                      return (
                        <tr
                          key={shoot.shootId}
                          className="hover:bg-white/[0.03] transition-colors"
                        >
                          {/* 1. Shoot Date with Day of Week */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-extrabold text-white text-[13.5px] font-mono">
                                {dateObj.date}
                              </span>
                              {dateObj.weekday && (
                                <span className="text-[11px] text-accent-gold/80 font-medium">
                                  {dateObj.weekday}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* 2. Client Name (Clean: Name only, contact in Details) */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="font-bold text-white text-[13.5px]">
                              {shoot.clientName}
                            </span>
                          </td>

                          {/* 3. Event Occasion (Clean: Day X + occasion only, no repeating strings or service clutter) */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              {shoot.totalDays > 1 && (
                                <span className="px-1.5 py-0.5 rounded bg-accent-gold/15 text-accent-gold font-bold text-[10px] border border-accent-gold/30">
                                  Day {shoot.dayIndex}
                                </span>
                              )}
                              <span className="font-bold text-white text-xs">
                                {shoot.dayOccasion}
                              </span>
                            </div>
                          </td>

                          {/* 4. Shoot Status */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] border ${shootStatus.color}`}>
                              {shootStatus.label}
                            </span>
                          </td>

                          {/* 6. Actions: View Shoot Details */}
                          <td className="px-5 py-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEditEventModal(shoot.rawEvent)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-text-primary hover:text-accent-gold hover:border-accent-gold/40 hover:bg-white/10 transition-all text-xs font-semibold cursor-pointer shadow-sm"
                                title="Edit Event Details & Dates"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setActiveShootForDetails(shoot);
                                  setShootDetailsModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-text-primary hover:text-accent-gold hover:border-accent-gold/40 hover:bg-white/10 transition-all text-xs font-semibold cursor-pointer shadow-sm"
                                title="View Event Logistics & Shoot Details"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Details</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: BOOKINGS & BUDGET MAIN TABLE */}
      {/* ========================================================================= */}
      {activeTab === "bookings" && (
        <div className="bg-[#121212] rounded-2xl border border-white/10 overflow-hidden shadow-xl">
          <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-[#141414]">
            <div className="flex items-center gap-2.5">
              <CalendarCheck className="w-4 h-4 text-accent-gold" />
              <h2 className="text-sm font-bold text-text-primary uppercase tracking-wider">
                Booked Events ({filteredEvents.length})
              </h2>
            </div>
            <span className="text-[11px] text-text-muted">
              Viewing: <strong className="text-accent-gold">{formatMonthName(selectedMonth)}</strong>
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-24 text-text-muted gap-3">
              <Loader2 className="w-5 h-5 animate-spin text-accent-gold" />
              <span className="text-xs">Loading events...</span>
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="py-20 px-4 text-center flex flex-col items-center justify-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-accent-gold/10 border border-accent-gold/20 flex items-center justify-center text-accent-gold">
                <CalendarCheck className="w-7 h-7" />
              </div>
              <div>
                <p className="text-base font-bold text-white">No Events Found</p>
                <p className="text-xs text-text-muted mt-1 max-w-sm">
                  {searchQuery || selectedMonth !== "ALL" || statusFilter !== "ALL"
                    ? "No bookings match your selected search or filter."
                    : "No events recorded yet. Click below to book an event or create an invoice."}
                </p>
              </div>
              <button
                onClick={handleOpenNewEventModal}
                className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent-gold text-bg-primary font-extrabold text-xs uppercase tracking-wider hover:bg-accent-warm shadow-md transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Book Event</span>
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Card View (Zero Horizontal Scroll, Smooth Vertical Scroll) */}
              <div className="md:hidden divide-y divide-white/10">
                {filteredEvents.map((evt) => {
                  const total = Math.max(0, Number(evt.total_amount || 0));
                  const paid = Math.max(0, Number(evt.paid_amount || 0));
                  const remaining = Math.max(0, total - paid);
                  const isFullyPaid = total > 0 && remaining <= 0;
                  const spent = getEventSpending(evt);
                  const netProfit = paid - spent;
                  const expectedProfit = total - spent;

                  return (
                    <div key={evt.id} className="p-4 space-y-3">
                      {/* Header: Client + Booking Date + Status */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveEventForCompleteDetails(evt);
                              setCompleteDetailsModalOpen(true);
                            }}
                            className="font-bold text-white text-sm hover:text-accent-gold transition-colors text-left cursor-pointer break-words"
                            title="Click to view complete event details"
                          >
                            {evt.client_name}
                          </button>
                          <div className="text-[11px] text-text-muted font-mono mt-0.5">
                            Booked: {formatEventDate(evt.created_at || evt.booking_date || evt.event_date)}
                          </div>
                        </div>

                        {isFullyPaid ? (
                          <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold text-[10px] uppercase">
                            Cleared
                          </span>
                        ) : total <= 0 ? (
                          <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-text-muted font-bold text-[10px] uppercase">
                            TBD
                          </span>
                        ) : (
                          <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 font-bold text-[10px] font-mono">
                            Due {formatPKR(remaining)}
                          </span>
                        )}
                      </div>

                      {/* Financial Breakdown Grid */}
                      <div className="grid grid-cols-2 gap-2 bg-[#0d0d0d] rounded-xl p-3 border border-white/5">
                        <div className="min-w-0">
                          <div className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
                            Deal Total
                          </div>
                          <div className="font-extrabold text-white font-mono text-xs truncate">
                            {formatPKR(total)}
                          </div>
                        </div>

                        <div className="min-w-0">
                          <div className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
                            Paid
                          </div>
                          <div className="font-extrabold text-emerald-400 font-mono text-xs truncate">
                            {formatPKR(paid)}
                          </div>
                        </div>

                        <div className="min-w-0">
                          <div className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
                            Remaining
                          </div>
                          <div className="font-extrabold font-mono text-xs truncate">
                            {isFullyPaid ? (
                              <span className="text-emerald-400 font-semibold font-sans">Cleared</span>
                            ) : total <= 0 ? (
                              <span className="text-text-muted font-semibold font-sans">TBD</span>
                            ) : (
                              <span className="text-rose-400">{formatPKR(remaining)}</span>
                            )}
                          </div>
                        </div>

                        <div className="min-w-0">
                          <div className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
                            Spent
                          </div>
                          <div className="font-extrabold text-amber-400 font-mono text-xs truncate">
                            {formatPKR(spent)}
                          </div>
                        </div>

                        <div className="min-w-0">
                          <div className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
                            Net Profit
                          </div>
                          <div
                            className={`font-extrabold font-mono text-xs truncate ${
                              netProfit >= 0 ? "text-emerald-400" : "text-rose-400"
                            }`}
                          >
                            {netProfit >= 0
                              ? formatPKR(netProfit)
                              : `-Rs ${Math.abs(netProfit).toLocaleString("en-PK")}`}
                          </div>
                        </div>

                        <div className="min-w-0">
                          <div className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
                            Expected Profit
                          </div>
                          <div
                            className={`font-extrabold font-mono text-xs truncate ${
                              expectedProfit >= 0 ? "text-accent-gold" : "text-rose-400"
                            }`}
                          >
                            {formatPKR(expectedProfit)}
                          </div>
                        </div>
                      </div>

                      {/* Actions Row */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleOpenPaymentModal(evt)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-accent-gold/15 text-accent-gold border border-accent-gold/30 hover:bg-accent-gold hover:text-bg-primary font-bold text-xs uppercase tracking-wider transition-all shadow-sm cursor-pointer"
                          title="Record payment or manage team spending"
                        >
                          <span>+ Pay</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setActiveEventForCompleteDetails(evt);
                            setCompleteDetailsModalOpen(true);
                          }}
                          className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-text-primary hover:text-accent-gold hover:border-accent-gold/40 hover:bg-white/10 transition-all text-xs font-semibold cursor-pointer shadow-sm"
                          title="View Complete Event Details"
                        >
                          <span>Details</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEditEventModal(evt)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-text-primary hover:text-accent-gold hover:border-accent-gold/40 hover:bg-white/10 transition-all text-xs font-semibold cursor-pointer shadow-sm"
                          title="Edit Event Details & Dates"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEventInvoice(evt)}
                          className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-text-primary hover:text-accent-gold hover:border-accent-gold/40 hover:bg-white/10 transition-all text-xs font-semibold cursor-pointer shadow-sm"
                          title="Generate & Download Invoice PDF"
                        >
                          <span>Invoice</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteEvent(evt.id, evt.client_name)}
                          className="ml-auto p-1.5 rounded-lg bg-rose-950/20 border border-rose-500/20 text-rose-400 hover:bg-rose-900/40 transition-all cursor-pointer"
                          title="Delete Event"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <div className="xl:hidden px-4 py-1.5 bg-[#141414] text-[10px] text-text-muted font-mono border-b border-white/5 flex items-center justify-between">
                  <span>⇄ Scroll horizontally to see all financial columns</span>
                  <span className="text-accent-gold font-semibold">9 columns</span>
                </div>
                <table className="w-full min-w-[850px] text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-text-muted font-bold uppercase tracking-wider text-[10px] bg-[#161616]">
                      <th className="px-5 py-3.5">Client</th>
                      <th className="px-3 py-3.5">Booking Date</th>
                      <th className="px-3 py-3.5 text-right">Deal Total</th>
                      <th className="px-3 py-3.5 text-right">Paid</th>
                      <th className="px-3 py-3.5 text-right">Remaining</th>
                      <th className="px-3 py-3.5 text-right">Spent</th>
                      <th className="px-3 py-3.5 text-right">Net Profit</th>
                      <th className="px-3 py-3.5 text-right">Expected Profit</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredEvents.map((evt) => {
                      const total = Math.max(0, Number(evt.total_amount || 0));
                      const paid = Math.max(0, Number(evt.paid_amount || 0));
                      const remaining = Math.max(0, total - paid);
                      const isFullyPaid = total > 0 && remaining <= 0;
                      const spent = getEventSpending(evt);
                      const netProfit = paid - spent;
                      const expectedProfit = total - spent;

                      return (
                        <tr
                          key={evt.id}
                          className="hover:bg-white/[0.03] transition-colors"
                        >
                          {/* 1. Client Name Only (Clean: Invoice & Events inside Details) */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveEventForCompleteDetails(evt);
                                setCompleteDetailsModalOpen(true);
                              }}
                              className="font-bold text-white text-[13.5px] hover:text-accent-gold transition-colors text-left cursor-pointer"
                              title="Click to view complete event details"
                            >
                              {evt.client_name}
                            </button>
                          </td>

                          {/* 2. Booking Date */}
                          <td className="px-3 py-4 whitespace-nowrap">
                            <span className="font-bold text-white text-xs font-mono">
                              {formatEventDate(evt.created_at || evt.booking_date || evt.event_date)}
                            </span>
                          </td>

                          {/* 3. Deal Total */}
                          <td className="px-3 py-4 text-right font-extrabold text-white font-mono text-xs sm:text-sm whitespace-nowrap">
                            {formatPKR(total)}
                          </td>

                          {/* 4. Paid */}
                          <td className="px-3 py-4 text-right whitespace-nowrap font-mono text-xs sm:text-sm font-extrabold text-emerald-400">
                            {formatPKR(paid)}
                          </td>

                          {/* 5. Remaining Due */}
                          <td className="px-3 py-4 text-right whitespace-nowrap font-bold">
                            {isFullyPaid ? (
                              <span className="text-emerald-400 font-semibold text-xs">
                                Cleared
                              </span>
                            ) : total <= 0 ? (
                              <span className="text-text-muted font-semibold text-xs">
                                TBD
                              </span>
                            ) : (
                              <span className="text-rose-400 font-extrabold font-mono text-xs sm:text-sm">
                                {formatPKR(remaining)}
                              </span>
                            )}
                          </td>

                          {/* 6. Team Spent */}
                          <td className="px-3 py-4 text-right whitespace-nowrap font-mono text-xs sm:text-sm font-extrabold text-amber-400">
                            {formatPKR(spent)}
                          </td>

                          {/* 7. Net Profit (Cash in Hand = Paid - Spent) */}
                          <td className={`px-3 py-4 text-right whitespace-nowrap font-mono text-xs sm:text-sm font-extrabold ${netProfit >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                            {netProfit >= 0 ? formatPKR(netProfit) : `-Rs ${Math.abs(netProfit).toLocaleString("en-PK")}`}
                          </td>

                          {/* 8. Expected Profit (Total Deal - Spent) */}
                          <td className={`px-3 py-4 text-right whitespace-nowrap font-mono text-xs sm:text-sm font-extrabold ${expectedProfit >= 0 ? "text-accent-gold" : "text-rose-400"}`}>
                            {formatPKR(expectedProfit)}
                          </td>

                          {/* 6. Actions */}
                          <td className="px-5 py-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenPaymentModal(evt)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-accent-gold/15 text-accent-gold border border-accent-gold/30 hover:bg-accent-gold hover:text-bg-primary font-bold text-xs uppercase tracking-wider transition-all shadow-sm cursor-pointer"
                                title="Record payment or manage team spending"
                              >
                                <span>+ Pay</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setActiveEventForCompleteDetails(evt);
                                  setCompleteDetailsModalOpen(true);
                                }}
                                className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-text-primary hover:text-accent-gold hover:border-accent-gold/40 hover:bg-white/10 transition-all text-xs font-semibold cursor-pointer shadow-sm"
                                title="View Complete Event Details"
                              >
                                <span>Details</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenEditEventModal(evt)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-text-primary hover:text-accent-gold hover:border-accent-gold/40 hover:bg-white/10 transition-all text-xs font-semibold cursor-pointer shadow-sm"
                                title="Edit Event Details & Dates"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Edit</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenEventInvoice(evt)}
                                className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-text-primary hover:text-accent-gold hover:border-accent-gold/40 hover:bg-white/10 transition-all text-xs font-semibold cursor-pointer shadow-sm"
                                title="Generate & Download Invoice PDF"
                              >
                                <span>Invoice</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteEvent(evt.id, evt.client_name)}
                                className="p-1.5 rounded-lg bg-rose-950/20 border border-rose-500/20 text-rose-400 hover:bg-rose-900/40 transition-all cursor-pointer"
                                title="Delete Event"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: RECORD PAYMENT */}
      {/* ========================================================================= */}
      {paymentModalOpen && activeEventForPayment && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPaymentModalOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#141414] border border-white/10 rounded-2xl w-full max-w-lg p-4 sm:p-6 shadow-2xl relative space-y-4 sm:space-y-5 animate-in fade-in zoom-in-95 duration-150 max-h-[88vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-3 sm:pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-accent-gold" />
                    <span>Record Payment</span>
                  </h3>
                  {activeEventForPayment.invoice_no && (
                    <span className="px-2 py-0.5 rounded bg-accent-gold/10 border border-accent-gold/30 text-[10px] font-mono text-accent-gold font-bold">
                      {activeEventForPayment.invoice_no}
                    </span>
                  )}
                </div>
                <p className="text-xs text-text-muted mt-0.5">
                  {activeEventForPayment.client_name} &bull; {activeEventForPayment.event_title || "Wedding Event"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="p-1.5 rounded-lg text-text-muted hover:text-white hover:bg-white/5 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Clean Financial Stats Strip (No box-in-box clutter) */}
            <div className="flex items-center justify-between py-2.5 px-2 border-b border-white/5 text-center">
              <div className="flex-1">
                <span className="text-[10px] uppercase font-bold text-text-muted block tracking-wider">Deal Total</span>
                <span className="text-sm font-mono font-bold text-white">
                  Rs {Number(activeEventForPayment.total_amount || 0).toLocaleString()}
                </span>
              </div>
              <div className="w-px h-7 bg-white/10" />
              <div className="flex-1">
                <span className="text-[10px] uppercase font-bold text-emerald-400 block tracking-wider">Paid So Far</span>
                <span className="text-sm font-mono font-bold text-emerald-400">
                  Rs {Number(activeEventForPayment.paid_amount || 0).toLocaleString()}
                </span>
              </div>
              <div className="w-px h-7 bg-white/10" />
              <div className="flex-1">
                <span className="text-[10px] uppercase font-bold text-rose-400 block tracking-wider">Remaining Due</span>
                <span className="text-sm font-mono font-bold text-rose-400">
                  {formatPKR(Math.max(0, Number(activeEventForPayment.total_amount || 0) - Number(activeEventForPayment.paid_amount || 0)))}
                </span>
              </div>
            </div>

            {/* Modal Tabs: Record Client Payment vs Team Spending */}
            <div className="grid grid-cols-2 p-1 bg-[#181818] border border-white/10 rounded-xl">
              <button
                type="button"
                onClick={() => setPaymentModalTab("payment")}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  paymentModalTab === "payment"
                    ? "bg-accent-gold text-bg-primary shadow-sm"
                    : "text-text-muted hover:text-white"
                }`}
              >
                Client Payment
              </button>
              <button
                type="button"
                onClick={() => {
                  setSpendingRole("Photographer");
                  setSpendingAmount("");
                  setPaymentModalTab("spending");
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  paymentModalTab === "spending"
                    ? "bg-accent-gold text-bg-primary shadow-sm"
                    : "text-text-muted hover:text-white"
                }`}
              >
                Team Spending {getEventSpending(activeEventForPayment) > 0 ? `(${formatPKR(getEventSpending(activeEventForPayment))})` : ""}
              </button>
            </div>

            {paymentModalTab === "payment" ? (
              /* Payment Form */
              <form onSubmit={handleSubmitPayment} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-text-muted">
                      Payment Amount (Rs) <span className="text-rose-400">*</span>
                    </label>
                    {Math.max(0, Number(activeEventForPayment.total_amount || 0) - Number(activeEventForPayment.paid_amount || 0)) > 0 && (
                      <button
                        type="button"
                        onClick={() => setPaymentAmount(String(Math.max(0, Number(activeEventForPayment.total_amount || 0) - Number(activeEventForPayment.paid_amount || 0))))}
                        className="text-xs text-accent-gold hover:underline font-bold cursor-pointer"
                      >
                        Fill Remaining ({formatPKR(Math.max(0, Number(activeEventForPayment.total_amount || 0) - Number(activeEventForPayment.paid_amount || 0)))})
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-text-muted font-bold">Rs</span>
                    <input
                      type="number"
                      required
                      min="1"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      placeholder="Enter amount"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#181818] border border-white/10 text-sm font-mono font-bold text-white placeholder:text-text-muted/50 focus:border-accent-gold/50 focus:outline-none transition-all"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-text-muted block mb-1.5">
                      Payment Date
                    </label>
                    <input
                      type="date"
                      required
                      value={paymentDate}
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
                      onChange={(e) => setPaymentDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#181818] border border-white/10 text-xs text-white focus:border-accent-gold/50 focus:outline-none transition-all cursor-pointer [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:filter [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-80 hover:[&::-webkit-calendar-picker-indicator]:opacity-100"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-text-muted block mb-1.5">
                      Payment Method
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { key: "Cash", label: "Cash" },
                        { key: "Online", label: "Online" },
                      ].map((m) => (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => setPaymentMethod(m.key)}
                          className={`py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                            paymentMethod === m.key
                              ? "bg-accent-gold text-bg-primary border-accent-gold shadow-md font-extrabold"
                              : "bg-[#181818] text-text-muted border-white/10 hover:border-white/20 hover:text-white"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-text-muted block mb-1.5">
                    Payment Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={paymentNotes}
                    onChange={(e) => setPaymentNotes(e.target.value)}
                    placeholder="Optional note"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#181818] border border-white/10 text-xs text-white placeholder:text-text-muted/50 focus:border-accent-gold/50 focus:outline-none transition-all"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setPaymentModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-text-muted hover:text-white hover:bg-white/10 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingPayment}
                    className="px-5 py-2.5 rounded-xl bg-accent-gold text-bg-primary font-bold text-xs uppercase tracking-wider hover:bg-accent-warm transition-all flex items-center gap-2 shadow-lg disabled:opacity-50 cursor-pointer"
                  >
                    {submittingPayment ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Recording...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Save Payment</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              /* Itemized Team Spending Panel (Inside Pay Modal) */
              (() => {
                const targetEvt = activeEventForPayment;
                const entries = getEffectiveSpendingEntries(targetEvt);
                const totalSpent = entries.reduce((sum, item) => sum + item.amount, 0);
                const roleTotals = entries.reduce((acc, item) => {
                  acc[item.role] = (acc[item.role] || 0) + item.amount;
                  return acc;
                }, {});
                const deal = Math.max(0, Number(targetEvt.total_amount || 0));
                const paid = Math.max(0, Number(targetEvt.paid_amount || 0));
                const cashNet = paid - totalSpent;
                const expectedNet = deal - totalSpent;

                return (
                  <div className="space-y-4">
                    {/* 2-Field Add Payout Form */}
                    <form onSubmit={handleAddSpendingEntry} className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold text-text-muted uppercase tracking-wider mb-1">
                            Paid To
                          </label>
                          <select
                            value={spendingRole}
                            onChange={(e) => setSpendingRole(e.target.value)}
                            className="w-full px-3 py-2.5 rounded-xl bg-[#181818] border border-white/10 focus:border-amber-400 focus:outline-none text-xs font-semibold text-white cursor-pointer"
                          >
                            {TEAM_ROLES.map((role) => (
                              <option key={role} value={role} className="bg-[#181818] text-white">
                                {role}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-text-muted uppercase tracking-wider mb-1">
                            Amount (Rs)
                          </label>
                          <div className="flex gap-2">
                            <div className="relative flex-1 min-w-0">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-400 font-mono">
                                Rs
                              </span>
                              <input
                                type="number"
                                min="1"
                                step="1"
                                placeholder="0"
                                value={spendingAmount}
                                onChange={(e) => setSpendingAmount(e.target.value)}
                                className="w-full pl-9 pr-2.5 py-2.5 rounded-xl bg-[#181818] border border-white/10 focus:border-amber-400 focus:outline-none text-xs sm:text-sm text-white font-mono font-bold placeholder:text-white/20"
                                autoFocus
                              />
                            </div>
                            <button
                              type="submit"
                              disabled={submittingSpending}
                              className="px-3.5 py-2.5 rounded-xl bg-accent-gold text-bg-primary font-extrabold text-xs uppercase tracking-wider hover:bg-accent-warm transition-all shrink-0 cursor-pointer disabled:opacity-50"
                            >
                              {submittingSpending ? "..." : "+ Add"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </form>

                    {/* Compact Role Totals Strip */}
                    {Object.keys(roleTotals).length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(roleTotals).map(([role, sum]) => (
                          <span
                            key={role}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px]"
                          >
                            <span className="text-text-muted font-medium">{role}:</span>
                            <span className="text-amber-300 font-mono font-bold">{formatPKR(sum)}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Day-Wise Chronological Payout Log */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] uppercase tracking-wider font-bold text-text-muted">
                        <span>Payout Log ({entries.length})</span>
                        <span className="text-amber-400 font-mono">Total: {formatPKR(totalSpent)}</span>
                      </div>

                      {entries.length === 0 ? (
                        <p className="text-xs text-text-muted italic py-3 text-center bg-[#181818] rounded-xl border border-white/5">
                          No team payouts logged yet.
                        </p>
                      ) : (
                        <div className="divide-y divide-white/5 max-h-40 overflow-y-auto bg-[#181818] rounded-xl border border-white/5 px-3">
                          {entries.map((item, idx) => (
                            <div
                              key={item.id || idx}
                              className="py-2 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-[11px] font-mono text-text-muted shrink-0">
                                  {formatEventDate(item.date)}
                                </span>
                                <span className="text-white/20">·</span>
                                <span className="font-semibold text-white truncate">
                                  {item.role}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono font-bold text-amber-300">
                                  {formatPKR(item.amount)}
                                </span>
                                <button
                                  type="button"
                                  disabled={submittingSpending}
                                  onClick={() => handleRemoveSpendingEntry(targetEvt, idx)}
                                  className="p-1 rounded-md text-text-muted hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-40"
                                  title="Remove payout"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Live Profit Summary */}
                    <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-[#181818] border border-white/10">
                      <div>
                        <span className="text-[10px] text-emerald-400 block uppercase font-bold tracking-wider">
                          Net Profit (In Hand)
                        </span>
                        <span className={`text-xs sm:text-sm font-mono font-bold ${cashNet >= 0 ? "text-emerald-300" : "text-rose-400"}`}>
                          {formatPKR(cashNet)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-accent-gold block uppercase font-bold tracking-wider">
                          Expected Profit
                        </span>
                        <span className={`text-xs sm:text-sm font-mono font-bold ${expectedNet >= 0 ? "text-accent-gold" : "text-rose-400"}`}>
                          {formatPKR(expectedNet)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end pt-2 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => setPaymentModalOpen(false)}
                        className="px-5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-white hover:bg-white/10 transition-all cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: BOOK EVENT (Clean, Flat, Multi-Program Booking Form) */}
      {/* ========================================================================= */}
      {newEventModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-hidden overscroll-none touch-none"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setNewEventModalOpen(false);
              setEditingEventId(null);
            }
          }}
          onWheel={(e) => {
            e.stopPropagation();
          }}
        >
          <form
            onSubmit={handleCreateNewEvent}
            onClick={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            className="bg-[#141414] border border-white/10 rounded-2xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[90vh] sm:max-h-[86vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-5 sm:px-6 py-4 shrink-0">
              <h3 className="text-base font-bold text-white tracking-tight">
                {editingEventId ? "Edit Event" : "Book Event"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setNewEventModalOpen(false);
                  setEditingEventId(null);
                }}
                className="p-1.5 rounded-lg text-text-muted hover:text-white hover:bg-white/5 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <div
              className="px-5 sm:px-6 py-5 overflow-y-auto flex-1 min-h-0 space-y-6 overscroll-contain touch-pan-y [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:bg-accent-gold/40 hover:[&::-webkit-scrollbar-thumb]:bg-accent-gold [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent"
              style={{
                scrollbarWidth: "thin",
                scrollbarColor: "rgba(212, 175, 55, 0.4) transparent",
              }}
              onWheel={(e) => {
                e.stopPropagation();
              }}
            >
              {/* 1. Client Information */}
              <div className="space-y-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-accent-gold block">
                  Client Details
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-text-muted block mb-1.5">
                      Client Name <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={newEventData.client_name}
                      onChange={(e) => setNewEventData({ ...newEventData, client_name: e.target.value })}
                      placeholder="Enter client name"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#1c1c1c] border border-white/10 text-xs text-white placeholder:text-text-muted/40 focus:border-accent-gold/60 focus:outline-none transition-all font-medium"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-text-muted block mb-1.5">
                      Phone Number <span className="text-text-muted/50 lowercase font-normal">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={newEventData.client_phone}
                      onChange={(e) => setNewEventData({ ...newEventData, client_phone: e.target.value })}
                      placeholder="Enter phone number"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#1c1c1c] border border-white/10 text-xs text-white placeholder:text-text-muted/40 focus:border-accent-gold/60 focus:outline-none transition-all font-mono"
                    />
                  </div>
                </div>

                {/* Printed Album Inline Toggle (No nested box) */}
                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2 text-xs text-text-muted">
                    <BookOpen className="w-3.5 h-3.5 text-accent-gold shrink-0" />
                    <span className="font-medium text-white">Printed Heirloom Album</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setHasGlobalAlbum(!hasGlobalAlbum)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                      hasGlobalAlbum
                        ? "bg-accent-gold text-bg-primary border-accent-gold"
                        : "bg-transparent border-white/15 text-text-muted hover:border-white/30 hover:text-white"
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
              </div>

              {/* 2. Event Programs */}
              <div className="pt-5 border-t border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-accent-gold">
                    Event Programs ({programs.length})
                  </span>

                  <button
                    type="button"
                    onClick={handleAddProgram}
                    className="text-xs font-semibold text-accent-gold hover:text-accent-warm transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Program</span>
                  </button>
                </div>

                <div className="space-y-5">
                  {programs.map((prog, idx) => (
                    <div
                      key={prog.id || idx}
                      className={`space-y-3 ${idx > 0 ? "pt-4 border-t border-white/10" : ""}`}
                    >
                      {/* Program label row (only when multiple programs or showing index cleanly) */}
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">
                          Program {idx + 1}
                          {prog.name ? (
                            <span className="text-accent-gold font-medium"> · {prog.name}</span>
                          ) : null}
                        </span>

                        {programs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveProgram(idx)}
                            className="p-1 rounded-md text-text-muted hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer"
                            title="Remove this program"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Occasion, Shoot Date & Venue in one clean row */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="text-[11px] font-semibold uppercase tracking-wider text-text-muted block mb-1.5">
                            Occasion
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
                              className="w-full px-3 py-2.5 pr-8 rounded-lg bg-[#1c1c1c] border border-white/10 text-xs text-white placeholder:text-text-muted/40 focus:border-accent-gold/60 focus:outline-none transition-all font-medium"
                            />
                            <button
                              type="button"
                              tabIndex={-1}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setOpenOccasionIdx(openOccasionIdx === idx ? null : idx);
                              }}
                              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-white cursor-pointer"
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
                          <label className="text-[11px] font-semibold uppercase tracking-wider text-text-muted block mb-1.5">
                            Shoot Date
                          </label>
                          <input
                            type="date"
                            value={prog.date || ""}
                            onClick={(e) => {
                              try {
                                if (typeof e.target.showPicker === "function") e.target.showPicker();
                              } catch {}
                            }}
                            onChange={(e) => handleUpdateProgram(idx, "date", e.target.value)}
                            className="w-full px-3 py-2.5 rounded-lg bg-[#1c1c1c] border border-white/10 text-xs text-white focus:border-accent-gold/60 focus:outline-none transition-all cursor-pointer font-medium [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:filter [&::-webkit-calendar-picker-indicator]:invert"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-semibold uppercase tracking-wider text-text-muted block mb-1.5">
                            Venue / Location
                          </label>
                          <input
                            type="text"
                            value={prog.venue || ""}
                            onChange={(e) => handleUpdateProgram(idx, "venue", e.target.value)}
                            placeholder="Enter venue"
                            className="w-full px-3 py-2.5 rounded-lg bg-[#1c1c1c] border border-white/10 text-xs text-white placeholder:text-text-muted/40 focus:border-accent-gold/60 focus:outline-none transition-all"
                          />
                        </div>
                      </div>

                      {/* Services inline toggles */}
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted mr-1">
                          Services:
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleProgramService(idx, "photography")}
                          className={`flex items-center gap-1.5 py-1.5 px-3 text-xs font-semibold border transition-all rounded-lg cursor-pointer ${
                            prog.services?.photography
                              ? "bg-accent-gold text-bg-primary border-accent-gold"
                              : "bg-transparent border-white/10 text-text-muted hover:border-white/25 hover:text-white"
                          }`}
                        >
                          <Camera className="w-3.5 h-3.5 shrink-0" />
                          <span>Photo</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleProgramService(idx, "videography")}
                          className={`flex items-center gap-1.5 py-1.5 px-3 text-xs font-semibold border transition-all rounded-lg cursor-pointer ${
                            prog.services?.videography
                              ? "bg-accent-gold text-bg-primary border-accent-gold"
                              : "bg-transparent border-white/10 text-text-muted hover:border-white/25 hover:text-white"
                          }`}
                        >
                          <Film className="w-3.5 h-3.5 shrink-0" />
                          <span>Video</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleProgramService(idx, "drone")}
                          className={`flex items-center gap-1.5 py-1.5 px-3 text-xs font-semibold border transition-all rounded-lg cursor-pointer ${
                            prog.services?.drone
                              ? "bg-accent-gold text-bg-primary border-accent-gold"
                              : "bg-transparent border-white/10 text-text-muted hover:border-white/25 hover:text-white"
                          }`}
                        >
                          <Compass className="w-3.5 h-3.5 shrink-0" />
                          <span>Drone</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 3. Pricing & Payment */}
              <div className="pt-5 border-t border-white/10 space-y-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-accent-gold block">
                  Pricing &amp; Payment
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-text-muted block mb-1.5">
                      Total Amount <span className="text-text-muted/50 lowercase font-normal">(optional)</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-text-muted font-bold">Rs</span>
                      <input
                        type="number"
                        min="0"
                        value={newEventData.total_amount}
                        onChange={(e) => setNewEventData({ ...newEventData, total_amount: e.target.value })}
                        placeholder="0"
                        className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#1c1c1c] border border-white/10 text-xs font-mono font-bold text-white placeholder:text-text-muted/40 focus:border-accent-gold/60 focus:outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-text-muted block mb-1.5">
                      Advance Paid <span className="text-text-muted/50 lowercase font-normal">(optional)</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-text-muted font-bold">Rs</span>
                      <input
                        type="number"
                        min="0"
                        value={newEventData.paid_amount}
                        onChange={(e) => setNewEventData({ ...newEventData, paid_amount: e.target.value })}
                        placeholder="0"
                        className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#1c1c1c] border border-white/10 text-xs font-mono font-bold text-white placeholder:text-text-muted/40 focus:border-accent-gold/60 focus:outline-none transition-all"
                      />
                    </div>
                  </div>

                  {(() => {
                    const editingTarget = editingEventId ? events.find((ev) => ev.id === editingEventId) : null;
                    const hasItemizedLog = editingTarget ? parseEventSpendingLog(editingTarget).length > 0 : false;
                    return (
                      <div>
                        <label className="text-[11px] font-semibold uppercase tracking-wider text-text-muted block mb-1.5">
                          Team Spending <span className="text-text-muted/50 lowercase font-normal">(optional)</span>
                        </label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-text-muted font-bold">Rs</span>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            readOnly={hasItemizedLog}
                            value={newEventData.total_spending}
                            onChange={(e) => {
                              if (!hasItemizedLog) setNewEventData({ ...newEventData, total_spending: e.target.value });
                            }}
                            placeholder="0"
                            className={`w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#1c1c1c] border border-white/10 text-xs font-mono font-bold placeholder:text-text-muted/40 focus:outline-none transition-all ${
                              hasItemizedLog ? "text-amber-300/80 cursor-not-allowed" : "text-white focus:border-accent-gold/60"
                            }`}
                          />
                        </div>
                        {hasItemizedLog && (
                          <span className="text-[10px] text-amber-400/80 mt-1 block">
                            Edit via &ldquo;+ Pay → Team Spending&rdquo; to keep role breakdown intact.
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Inline Balance Summary & Quick Presets (No nested box) */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {(() => {
                    const formTotal = Math.max(0, Number(newEventData.total_amount || 0));
                    const formPaid = Math.max(0, Number(newEventData.paid_amount || 0));
                    const formSpent = Math.max(0, Number(newEventData.total_spending || 0));
                    const formDue = Math.max(0, formTotal - formPaid);
                    const formNet = formPaid - formSpent;
                    const formExpected = formTotal - formSpent;
                    return (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                        <span className="text-text-muted">
                          Due:{" "}
                          <strong className="text-rose-400 font-mono">
                            {formatPKR(formDue)}
                          </strong>
                        </span>
                        <span className="text-text-muted">
                          Net:{" "}
                          <strong className={`font-mono ${formNet >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                            {formatPKR(formNet)}
                          </strong>
                        </span>
                        <span className="text-text-muted">
                          Expected:{" "}
                          <strong className={`font-mono ${formExpected >= 0 ? "text-accent-gold" : "text-rose-400"}`}>
                            {formatPKR(formExpected)}
                          </strong>
                        </span>
                      </div>
                    );
                  })()}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleQuickPaymentPreset("unpaid")}
                      className="text-[11px] font-semibold py-1 px-2.5 rounded-md border border-white/10 text-text-muted hover:border-white/25 hover:text-white transition-all cursor-pointer"
                    >
                      Unpaid
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickPaymentPreset("half")}
                      className="text-[11px] font-semibold py-1 px-2.5 rounded-md border border-white/10 text-text-muted hover:border-white/25 hover:text-white transition-all cursor-pointer"
                    >
                      50% Adv
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickPaymentPreset("full")}
                      className="text-[11px] font-semibold py-1 px-2.5 rounded-md border border-white/10 text-text-muted hover:border-white/25 hover:text-white transition-all cursor-pointer"
                    >
                      Full Paid
                    </button>
                  </div>
                </div>

                {/* Payment Method Inline */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Payment Method
                  </span>
                  <div className="flex items-center gap-2">
                    {[
                      { key: "Cash", label: "Cash" },
                      { key: "Online", label: "Online" },
                    ].map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => setNewEventData({ ...newEventData, payment_method: m.key })}
                        className={`py-1.5 px-3.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                          (newEventData.payment_method || "Cash") === m.key
                            ? "bg-accent-gold text-bg-primary border-accent-gold"
                            : "bg-transparent text-text-muted border-white/10 hover:border-white/25 hover:text-white"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Pinned Footer */}
            <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-t border-white/10 shrink-0">
              <div className="text-xs">
                {Number(newEventData.total_amount) > 0 ? (
                  <span className="text-text-muted">
                    Total: <strong className="text-white font-mono">Rs {Number(newEventData.total_amount).toLocaleString()}</strong>
                  </span>
                ) : (
                  <span className="text-[11px] text-text-muted">Enter client name to book</span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setNewEventModalOpen(false);
                    setEditingEventId(null);
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-text-muted hover:text-white hover:bg-white/5 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingNewEvent}
                  className="px-5 py-2 rounded-lg bg-accent-gold text-bg-primary font-bold text-xs uppercase tracking-wider hover:bg-accent-warm transition-all flex items-center gap-2 shadow-lg disabled:opacity-50 cursor-pointer"
                >
                  {submittingNewEvent ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{editingEventId ? "Saving..." : "Creating..."}</span>
                    </>
                  ) : (
                    <>
                      <CalendarCheck className="w-4 h-4" />
                      <span>{editingEventId ? "Save Changes" : "Confirm Booking"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: PAYMENT HISTORY DRAWER / LEDGER */}
      {/* ========================================================================= */}
      {historyModalOpen && activeEventForHistory && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-[#141414] border border-white/10 rounded-2xl w-full max-w-lg p-4 sm:p-6 shadow-2xl relative space-y-4 sm:space-y-5 animate-in fade-in zoom-in-95 duration-150 max-h-[88vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-accent-gold" />
                  <span>Payment Ledger</span>
                </h3>
                <p className="text-xs text-text-muted mt-0.5">
                  Recorded installment history.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModalOpen(false)}
                className="p-1.5 rounded-lg text-text-muted hover:text-white hover:bg-white/5 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Event Profile Card */}
            <div className="bg-[#181818] border border-white/10 rounded-xl p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm font-bold text-white">{activeEventForHistory.client_name}</div>
                  <div className="text-xs text-text-muted mt-0.5">
                    {activeEventForHistory.event_title || "Wedding Event"} &bull; {formatEventDate(activeEventForHistory.event_date)}
                  </div>
                </div>
                {activeEventForHistory.invoice_no && (
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-mono text-accent-gold">
                    {activeEventForHistory.invoice_no}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/5 text-center">
                <div className="bg-[#121212] p-2.5 rounded-lg border border-white/5">
                  <span className="text-[10px] text-text-muted block uppercase font-bold tracking-wider">Deal Total</span>
                  <span className="text-xs font-mono font-bold text-white">
                    Rs {Number(activeEventForHistory.total_amount || 0).toLocaleString()}
                  </span>
                </div>
                <div className="bg-[#121212] p-2.5 rounded-lg border border-emerald-500/10">
                  <span className="text-[10px] text-emerald-400 block uppercase font-bold tracking-wider">Collected</span>
                  <span className="text-xs font-mono font-bold text-emerald-300">
                    Rs {Number(activeEventForHistory.paid_amount || 0).toLocaleString()}
                  </span>
                </div>
                <div className="bg-[#121212] p-2.5 rounded-lg border border-amber-500/20 bg-amber-950/10">
                  <span className="text-[10px] text-amber-400 block uppercase font-bold tracking-wider">Balance</span>
                  <span className="text-xs font-mono font-bold text-amber-300">
                    {formatPKR(Math.max(0, Number(activeEventForHistory.total_amount || 0) - Number(activeEventForHistory.paid_amount || 0)))}
                  </span>
                </div>
              </div>
            </div>

            {/* Payment Timeline / Installments List */}
            <div className="space-y-2">
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                Installment History ({Array.isArray(activeEventForHistory.event_payments) ? activeEventForHistory.event_payments.length : 0})
              </h4>

              {Array.isArray(activeEventForHistory.event_payments) && activeEventForHistory.event_payments.length > 0 ? (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {activeEventForHistory.event_payments.map((p, idx) => (
                    <div
                      key={p.id || idx}
                      className="bg-[#181818] border border-white/5 rounded-xl p-3 flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-semibold text-text-primary">
                            {p.payment_method || "Cash"}
                          </span>
                          <span className="text-xs text-text-muted">
                            {formatEventDate(p.payment_date)}
                          </span>
                        </div>
                        {p.notes && (
                          <p className="text-xs text-text-muted/80 truncate italic">
                            &ldquo;{p.notes}&rdquo;
                          </p>
                        )}
                      </div>
                      <div className="text-sm font-mono font-bold text-emerald-400 shrink-0">
                        +Rs {Number(p.amount || 0).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 bg-[#181818] rounded-xl border border-white/5 text-xs text-text-muted italic">
                  No separate installments recorded yet.
                </div>
              )}
            </div>

            {/* Actions Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-white/10">
              {Math.max(0, Number(activeEventForHistory.total_amount || 0) - Number(activeEventForHistory.paid_amount || 0)) > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setHistoryModalOpen(false);
                    handleOpenPaymentModal(activeEventForHistory);
                  }}
                  className="px-4 py-2 rounded-xl bg-accent-gold text-bg-primary font-bold text-xs uppercase tracking-wider hover:bg-accent-warm transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>+ Record Payment</span>
                </button>
              ) : (
                <span className="text-xs text-emerald-400 font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Fully Cleared</span>
                </span>
              )}

              <button
                type="button"
                onClick={() => setHistoryModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-text-muted hover:text-white transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SHOOT DETAILS MODAL (Pure Event Logistics & Coordination, Zero Payment Clutter) */}
      {/* ========================================================================= */}
      {shootDetailsModalOpen && activeShootForDetails && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShootDetailsModalOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#121212] border border-white/10 rounded-2xl w-full max-w-md shadow-2xl flex flex-col max-h-[85vh] sm:max-h-[88vh] overflow-hidden animate-in fade-in zoom-in-95"
          >
            {/* Header (Pinned) */}
            <div className="flex items-center justify-between border-b border-white/10 p-4 sm:p-5 pb-3 sm:pb-4 shrink-0 bg-[#121212]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-accent-gold/10 border border-accent-gold/30 flex items-center justify-center text-accent-gold">
                  <CalendarDays className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white tracking-tight">
                    Shoot Event Details
                  </h3>
                  <p className="text-[11px] text-text-muted">
                    Event logistics &amp; coordination
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShootDetailsModalOpen(false)}
                className="p-1.5 rounded-lg text-text-muted hover:text-white hover:bg-white/5 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body (Never overflows outside screen) */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-3 flex-1 min-h-0">
              {/* Client Card */}
              <div className="bg-[#181818] border border-white/10 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm font-bold text-white">
                      {activeShootForDetails.clientName}
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] border ${getShootStatus(activeShootForDetails.shootDate).color}`}>
                    {getShootStatus(activeShootForDetails.shootDate).label}
                  </span>
                </div>

                {activeShootForDetails.clientPhone && (
                  <div className="pt-2 border-t border-white/5 flex items-center justify-between">
                    <span className="text-xs text-text-muted">Client Contact:</span>
                    <a
                      href={`https://wa.me/${activeShootForDetails.clientPhone.replace(/[^0-9]/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-semibold hover:bg-emerald-900/50 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{activeShootForDetails.clientPhone}</span>
                    </a>
                  </div>
                )}

                {activeShootForDetails.clientEmail && (
                  <div className="pt-2 border-t border-white/5 flex items-center justify-between text-xs">
                    <span className="text-text-muted">Email:</span>
                    <span className="text-white font-mono">{activeShootForDetails.clientEmail}</span>
                  </div>
                )}
              </div>

              {/* Shoot Timeline & Logistics */}
              <div className="space-y-2.5">
                {Array.isArray(activeShootForDetails.allDates) && activeShootForDetails.allDates.length > 1 ? (
                  /* Multi-Day Dates Card with Highlighted Current Day */
                  <div className="bg-[#181818] border border-white/10 rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-bold text-text-muted tracking-wider block">
                        All Event Shoot Dates ({activeShootForDetails.allDates.length} Days Total)
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent-gold/15 border border-accent-gold/30 text-accent-gold">
                        {activeShootForDetails.dayLabel}
                      </span>
                    </div>

                    <div className="space-y-1.5 pt-0.5">
                      {activeShootForDetails.programs && activeShootForDetails.programs.length > 0
                        ? activeShootForDetails.programs.map((prog, idx) => {
                            const dObj = formatEventDateWithDay(prog.date);
                            const st = getShootStatus(prog.date);
                            const isCurrent = prog.dayIndex === activeShootForDetails.dayIndex;

                            return (
                              <div
                                key={idx}
                                className={`p-2.5 rounded-lg border transition-all ${
                                  isCurrent
                                    ? "bg-accent-gold/10 border-accent-gold/40 shadow-sm"
                                    : "bg-[#141414] border-white/5"
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                        isCurrent
                                          ? "bg-accent-gold text-bg-primary border-accent-gold"
                                          : "bg-white/5 text-text-muted border-white/10"
                                      }`}
                                    >
                                      Day {prog.dayIndex}
                                    </span>
                                    <span className="text-xs font-bold text-white">
                                      {prog.name}
                                    </span>
                                  </div>
                                  <span className={`px-2 py-0.5 rounded-full text-[9px] border font-bold ${st.color}`}>
                                    {st.label}
                                  </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-2 mt-1.5 border-t border-white/5 text-[11px]">
                                  <div className="flex items-center gap-1 font-mono text-white/90">
                                    <Calendar className="w-3 h-3 text-accent-gold/80 shrink-0" />
                                    <span>{dObj.date}</span>
                                    {dObj.weekday && <span className="text-[10px] text-text-muted">({dObj.weekday})</span>}
                                  </div>
                                  <div className="flex items-center gap-1 text-white/90 truncate" title={prog.venue}>
                                    <MapPin className="w-3 h-3 text-accent-gold/80 shrink-0" />
                                    <span className="truncate">{prog.venue}</span>
                                  </div>
                                  <div className="flex items-center gap-1 text-text-muted truncate" title={prog.services}>
                                    <Camera className="w-3 h-3 text-accent-gold/80 shrink-0" />
                                    <span className="truncate">{prog.services ? prog.services.replace(/\+/g, " + ") : "Photography"}</span>
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        : activeShootForDetails.allDates.map((dStr, idx) => {
                            const dObj = formatEventDateWithDay(dStr);
                            const st = getShootStatus(dStr);

                            return (
                              <div
                                key={idx}
                                className="flex items-center justify-between p-2.5 rounded-lg bg-[#141414] border border-white/5 text-text-muted"
                              >
                                <div className="flex items-center gap-2.5">
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/5 text-text-muted border border-white/10">
                                    Day {idx + 1}
                                  </span>
                                  <div>
                                    <span className="text-xs font-mono font-bold text-white block">
                                      {dObj.date}
                                    </span>
                                    <span className="text-[10px] text-text-muted">
                                      {dObj.weekday}
                                    </span>
                                  </div>
                                </div>

                                <span className={`px-2 py-0.5 rounded-full text-[9px] border font-bold ${st.color}`}>
                                  {st.label}
                                </span>
                              </div>
                            );
                          })}
                    </div>
                  </div>
                ) : (
                  /* Single Day Shoot Date Card */
                  <div className="bg-[#181818] border border-white/10 rounded-xl p-3.5 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-text-muted tracking-wider block">
                        Shoot Date &amp; Day
                      </span>
                      <span className="text-sm font-bold text-white font-mono mt-0.5 block">
                        {formatEventDateWithDay(activeShootForDetails.shootDate).date}
                      </span>
                      <span className="text-[11px] text-accent-gold font-medium">
                        {formatEventDateWithDay(activeShootForDetails.shootDate).weekday}
                      </span>
                    </div>
                    <span className="px-3 py-1 rounded-lg bg-accent-gold/15 text-accent-gold border border-accent-gold/30 text-xs font-bold">
                      {activeShootForDetails.dayLabel}
                    </span>
                  </div>
                )}

                <div className="bg-[#181818] border border-white/10 rounded-xl p-3 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-muted tracking-wider block">
                    {activeShootForDetails.totalDays > 1 ? `Location / Venue (Day ${activeShootForDetails.dayIndex})` : "Location / Venue"}
                  </span>
                  <div className="flex items-center gap-2 text-xs text-white">
                    <MapPin className="w-3.5 h-3.5 text-accent-gold shrink-0" />
                    <span className="font-semibold">{activeShootForDetails.location}</span>
                  </div>
                </div>

                <div className="bg-[#181818] border border-white/10 rounded-xl p-3 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-text-muted tracking-wider block">
                    {activeShootForDetails.totalDays > 1 ? `Service Scope (Day ${activeShootForDetails.dayIndex})` : "Service Scope"}
                  </span>
                  <div className="flex items-center gap-2 text-xs text-white">
                    <Camera className="w-3.5 h-3.5 text-accent-gold shrink-0" />
                    <span>{activeShootForDetails.scope}</span>
                  </div>
                </div>

                {/* Special Notes & Instructions if any */}
                {(() => {
                  const cleanNotes = getCleanUserNotes(activeShootForDetails.notes);
                  if (!cleanNotes) return null;
                  return (
                    <div className="bg-[#181818] border border-white/10 rounded-xl p-3 space-y-1">
                      <span className="text-[10px] uppercase font-bold text-text-muted tracking-wider block">
                        Special Notes / Instructions
                      </span>
                      <p className="text-xs text-white/90 leading-relaxed whitespace-pre-wrap">
                        {cleanNotes}
                      </p>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Footer (Pinned at bottom, never cut off) */}
            <div className="p-3.5 sm:p-4 border-t border-white/10 flex items-center justify-between shrink-0 bg-[#141414]">
              <button
                type="button"
                onClick={() => {
                  setShootDetailsModalOpen(false);
                  setActiveTab("bookings");
                }}
                className="text-xs text-text-muted hover:text-accent-gold transition-colors flex items-center gap-1 cursor-pointer font-medium"
              >
                <span>View Financials &rarr;</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenEditEventModal(activeShootForDetails.rawEvent)}
                  className="px-3.5 py-2 rounded-xl bg-accent-gold/15 border border-accent-gold/30 text-accent-gold hover:bg-accent-gold hover:text-bg-primary text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Event</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShootDetailsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-text-muted hover:text-white transition-all cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: COMPLETE EVENT DETAILS (Comprehensive Dossier: Client, Logistics, Finances & Ledger) */}
      {/* ========================================================================= */}
      {completeDetailsModalOpen && activeEventForCompleteDetails && (() => {
        const ev = activeEventForCompleteDetails;
        const total = Math.max(0, Number(ev.total_amount || 0));
        const paid = Math.max(0, Number(ev.paid_amount || 0));
        const remaining = Math.max(0, total - paid);
        const isFullyPaid = remaining <= 0 && total > 0;

        const programs = parseEventPrograms(ev);
        const cleanNotes = getCleanUserNotes(ev.notes);

        return (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setCompleteDetailsModalOpen(false);
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[#141414] border border-white/10 rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[88vh] overflow-hidden animate-in fade-in zoom-in-95"
            >
              {/* Header (Pinned) */}
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <h3 className="text-base font-bold text-white tracking-tight truncate">
                    {ev.client_name}
                  </h3>
                  {ev.invoice_no && (
                    <span className="text-[11px] font-mono text-accent-gold/90 shrink-0">
                      {ev.invoice_no}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenEditEventModal(ev)}
                    className="px-3 py-1.5 rounded-lg bg-accent-gold/15 border border-accent-gold/30 text-accent-gold hover:bg-accent-gold hover:text-bg-primary text-xs font-bold transition-all cursor-pointer"
                    title="Edit Event Details & Dates"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompleteDetailsModalOpen(false)}
                    className="p-1.5 rounded-lg text-text-muted hover:text-white hover:bg-white/5 transition-all cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Content */}
              <div className="px-5 py-4 space-y-5 overflow-y-auto">
                {/* 1. Client & Booking Info (Flat, no boxes/icons) */}
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">Booked</span>
                    <span className="text-white font-mono font-medium">
                      {formatEventDate(ev.created_at || ev.booking_date || ev.event_date)}
                    </span>
                  </div>

                  {ev.client_phone ? (
                    <div className="flex items-center justify-between">
                      <span className="text-text-muted">Contact</span>
                      <a
                        href={`https://wa.me/${ev.client_phone.replace(/[^0-9]/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-400 font-mono font-semibold hover:underline"
                      >
                        {ev.client_phone}
                      </a>
                    </div>
                  ) : null}

                  {ev.client_email ? (
                    <div className="flex items-center justify-between">
                      <span className="text-text-muted">Email</span>
                      <span className="text-white font-mono truncate max-w-[240px]">{ev.client_email}</span>
                    </div>
                  ) : null}
                </div>

                {/* 2. Shoot Schedule (Flat list, no boxes/icons) */}
                <div className="pt-4 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] uppercase font-bold text-text-muted tracking-wider">
                      Shoot Schedule ({programs.length} {programs.length > 1 ? "Days" : "Day"})
                    </span>
                    <span className="text-[11px] font-medium text-accent-gold truncate">
                      {ev.service_type || ev.event_title || "Photography"}
                    </span>
                  </div>

                  <div className="divide-y divide-white/5">
                    {programs.map((prog, idx) => {
                      const dObj = formatEventDateWithDay(prog.date);
                      const st = getShootStatus(prog.date);
                      return (
                        <div
                          key={idx}
                          className={idx === 0 ? "pb-2.5" : "py-2.5"}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[11px] font-bold text-accent-gold shrink-0">
                                Day {prog.dayIndex}
                              </span>
                              <span className="text-xs font-bold text-white truncate">
                                {prog.name}
                              </span>
                            </div>
                            <span className="text-[11px] font-semibold text-text-muted shrink-0">
                              {st.label}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-text-muted mt-1">
                            <span className="font-mono text-white/90 whitespace-nowrap">
                              {dObj.date || "Date TBD"}
                              {dObj.weekday ? ` (${dObj.weekday.slice(0, 3)})` : ""}
                            </span>
                            <span className="text-white/20">·</span>
                            <span className="text-white/85">{prog.venue || "Venue TBD"}</span>
                            <span className="text-white/20">·</span>
                            <span>{prog.services ? prog.services.replace(/\+/g, " + ") : "Photography"}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {cleanNotes && (
                    <div className="pt-2 border-t border-white/5">
                      <span className="text-[10px] uppercase font-bold text-text-muted tracking-wider block mb-1">
                        Notes
                      </span>
                      <p className="text-xs text-text-muted/90 leading-relaxed whitespace-pre-wrap">
                        {cleanNotes}
                      </p>
                    </div>
                  )}
                </div>

                {/* 3. Financial Summary (Keep the 6 clean amount boxes, remove outer wrapper box) */}
                <div className="pt-4 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] uppercase font-bold text-text-muted tracking-wider">
                      Financial Summary
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        isFullyPaid
                          ? "text-emerald-400"
                          : paid > 0
                          ? "text-amber-400"
                          : "text-rose-400"
                      }`}
                    >
                      {ev.status || (isFullyPaid ? "FULLY PAID" : paid > 0 ? "PARTIALLY PAID" : "UNPAID")}
                    </span>
                  </div>

                  {(() => {
                    const eventSpent = getEventSpending(ev);
                    const netProfit = paid - eventSpent;
                    const expectedProfit = total - eventSpent;
                    return (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-center">
                        <div className="bg-[#1a1a1a] p-2.5 rounded-lg border border-white/10">
                          <span className="text-[10px] text-text-muted block uppercase font-bold">Total Deal</span>
                          <span className="text-xs font-mono font-bold text-white">
                            {formatPKR(total)}
                          </span>
                        </div>
                        <div className="bg-[#1a1a1a] p-2.5 rounded-lg border border-emerald-500/20">
                          <span className="text-[10px] text-emerald-400 block uppercase font-bold">Cash Received</span>
                          <span className="text-xs font-mono font-bold text-emerald-300">
                            {formatPKR(paid)}
                          </span>
                        </div>
                        <div className="bg-[#1a1a1a] p-2.5 rounded-lg border border-rose-500/20">
                          <span className="text-[10px] text-rose-400 block uppercase font-bold">Remaining</span>
                          <span className="text-xs font-mono font-bold text-rose-400">
                            {formatPKR(remaining)}
                          </span>
                        </div>
                        <div className="bg-[#1a1a1a] p-2.5 rounded-lg border border-amber-500/20">
                          <span className="text-[10px] text-amber-400 block uppercase font-bold">Team Spent</span>
                          <span className="text-xs font-mono font-bold text-amber-300">
                            {formatPKR(eventSpent)}
                          </span>
                        </div>
                        <div className={`p-2.5 rounded-lg border ${netProfit >= 0 ? "bg-emerald-950/20 border-emerald-500/30" : "bg-rose-950/20 border-rose-500/30"}`}>
                          <span className={`text-[10px] block uppercase font-bold ${netProfit >= 0 ? "text-emerald-400" : "text-rose-400"}`}>Net Profit</span>
                          <span className={`text-xs font-mono font-bold ${netProfit >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                            {formatPKR(netProfit)}
                          </span>
                        </div>
                        <div className={`p-2.5 rounded-lg border ${expectedProfit >= 0 ? "bg-accent-gold/10 border-accent-gold/30" : "bg-rose-950/20 border-rose-500/30"}`}>
                          <span className={`text-[10px] block uppercase font-bold ${expectedProfit >= 0 ? "text-accent-gold" : "text-rose-400"}`}>Expected Profit</span>
                          <span className={`text-xs font-mono font-bold ${expectedProfit >= 0 ? "text-accent-gold" : "text-rose-300"}`}>
                            {formatPKR(expectedProfit)}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* 4. Installment History (Flat rows, no boxes) */}
                <div className="pt-4 border-t border-white/10 space-y-2">
                  <span className="text-[11px] uppercase font-bold text-text-muted tracking-wider block">
                    Installment History ({Array.isArray(ev.event_payments) ? ev.event_payments.length : 0})
                  </span>

                  {Array.isArray(ev.event_payments) && ev.event_payments.length > 0 ? (
                    <div className="divide-y divide-white/5 max-h-36 overflow-y-auto pr-1">
                      {ev.event_payments.map((p, idx) => (
                        <div
                          key={p.id || idx}
                          className="py-2 flex items-center justify-between text-xs gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-[11px]">
                              <span className="font-mono text-white/90">
                                {formatEventDate(p.payment_date)}
                              </span>
                              <span className="text-white/20">·</span>
                              <span className="text-text-muted">
                                {p.payment_method || "Cash"}
                              </span>
                            </div>
                            {p.notes && (
                              <p className="text-[11px] text-text-muted/80 mt-0.5 truncate">
                                {p.notes}
                              </p>
                            )}
                          </div>
                          <span className="font-mono font-bold text-emerald-400 shrink-0">
                            +Rs {Number(p.amount || 0).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-text-muted py-1">
                      No installments recorded yet.
                    </p>
                  )}
                </div>

                {/* 5. Team Spending Breakdown (Day-Wise Log) */}
                {(() => {
                  const spendEntries = getEffectiveSpendingEntries(ev);
                  const spendTotal = spendEntries.reduce((sum, item) => sum + item.amount, 0);
                  return (
                    <div className="pt-4 border-t border-white/10 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] uppercase font-bold text-text-muted tracking-wider">
                          Team Spending Log ({spendEntries.length})
                        </span>
                        {spendTotal > 0 && (
                          <span className="text-xs font-mono font-bold text-amber-300">
                            {formatPKR(spendTotal)}
                          </span>
                        )}
                      </div>

                      {spendEntries.length > 0 ? (
                        <div className="divide-y divide-white/5 max-h-36 overflow-y-auto pr-1">
                          {spendEntries.map((item, idx) => (
                            <div
                              key={item.id || idx}
                              className="py-2 flex items-center justify-between text-xs gap-2"
                            >
                              <div className="flex items-center gap-2 text-[11px] min-w-0">
                                <span className="font-mono text-text-muted shrink-0">
                                  {formatEventDate(item.date)}
                                </span>
                                <span className="text-white/20">·</span>
                                <span className="text-white font-semibold truncate">
                                  {item.role}
                                </span>
                              </div>
                              <span className="font-mono font-bold text-amber-400 shrink-0">
                                -{formatPKR(item.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-text-muted py-1">
                          No team payouts recorded yet.
                        </p>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Footer (Clean single row, no extra icons) */}
              <div className="flex items-center justify-between px-5 py-3.5 border-t border-white/10 shrink-0 gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {remaining > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCompleteDetailsModalOpen(false);
                        handleOpenPaymentModal(ev);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-accent-gold text-bg-primary font-bold text-xs uppercase tracking-wider hover:bg-accent-warm transition-all cursor-pointer"
                    >
                      + Payment
                    </button>
                  ) : (
                    <span className="text-xs text-emerald-400 font-bold">
                      Fully Paid
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setCompleteDetailsModalOpen(false);
                      handleOpenSpendingModal(ev);
                    }}
                    className="px-3 py-2 rounded-lg border border-amber-500/30 text-amber-300 font-semibold text-xs hover:bg-amber-500/10 transition-all cursor-pointer"
                  >
                    Team Spent
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCompleteDetailsModalOpen(false);
                      handleOpenEventInvoice(ev);
                    }}
                    className="px-3 py-2 rounded-lg border border-white/15 text-white font-semibold text-xs hover:text-accent-gold hover:border-accent-gold/40 transition-all cursor-pointer"
                  >
                    Invoice
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setCompleteDetailsModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold text-text-muted hover:text-white hover:bg-white/5 transition-all cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL 6: TEAM SPENDING & EXPENSES */}
      {/* ========================================================================= */}
      {spendingModalOpen && activeEventForSpending && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSpendingModalOpen(false);
          }}
          onWheel={(e) => e.stopPropagation()}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#141414] border border-white/10 rounded-2xl w-full max-w-md max-h-[88vh] overflow-y-auto p-4 sm:p-6 shadow-2xl relative space-y-4 sm:space-y-5 animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-3 sm:pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-400" />
                    <span>Team Spending</span>
                  </h3>
                  {activeEventForSpending.invoice_no && (
                    <span className="px-2 py-0.5 rounded bg-accent-gold/10 border border-accent-gold/30 text-[10px] font-mono text-accent-gold font-bold">
                      {activeEventForSpending.invoice_no}
                    </span>
                  )}
                </div>
                <p className="text-xs text-text-muted mt-0.5">
                  {activeEventForSpending.client_name} &bull; {activeEventForSpending.event_title || "Wedding Event"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSpendingModalOpen(false)}
                className="p-1.5 rounded-lg text-text-muted hover:text-white hover:bg-white/5 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Clean Financial Stats Strip (No box-in-box clutter) */}
            <div className="flex items-center justify-between py-2.5 px-2 border-b border-white/5 text-center">
              <div className="flex-1">
                <span className="text-[10px] uppercase font-bold text-text-muted block tracking-wider">Total Deal</span>
                <span className="text-sm font-mono font-bold text-white">
                  {formatPKR(activeEventForSpending.total_amount)}
                </span>
              </div>
              <div className="w-px h-7 bg-white/10" />
              <div className="flex-1">
                <span className="text-[10px] uppercase font-bold text-emerald-400 block tracking-wider">Client Paid</span>
                <span className="text-sm font-mono font-bold text-emerald-400">
                  {formatPKR(activeEventForSpending.paid_amount)}
                </span>
              </div>
            </div>

            {/* Itemized Team Spending Form & Log */}
            {(() => {
              const targetEvt = activeEventForSpending;
              const entries = getEffectiveSpendingEntries(targetEvt);
              const totalSpent = entries.reduce((sum, item) => sum + item.amount, 0);
              const roleTotals = entries.reduce((acc, item) => {
                acc[item.role] = (acc[item.role] || 0) + item.amount;
                return acc;
              }, {});
              const deal = Math.max(0, Number(targetEvt.total_amount || 0));
              const paid = Math.max(0, Number(targetEvt.paid_amount || 0));
              const cashNet = paid - totalSpent;
              const expectedNet = deal - totalSpent;

              return (
                <div className="space-y-4">
                  {/* 2-Field Add Payout Form */}
                  <form onSubmit={handleAddSpendingEntry} className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-text-muted uppercase tracking-wider mb-1">
                          Paid To
                        </label>
                        <select
                          value={spendingRole}
                          onChange={(e) => setSpendingRole(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl bg-[#181818] border border-white/10 focus:border-amber-400 focus:outline-none text-xs font-semibold text-white cursor-pointer"
                        >
                          {TEAM_ROLES.map((role) => (
                            <option key={role} value={role} className="bg-[#181818] text-white">
                              {role}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-text-muted uppercase tracking-wider mb-1">
                          Amount (Rs)
                        </label>
                        <div className="flex gap-2">
                          <div className="relative flex-1 min-w-0">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-400 font-mono">
                              Rs
                            </span>
                            <input
                              type="number"
                              min="1"
                              step="1"
                              placeholder="0"
                              value={spendingAmount}
                              onChange={(e) => setSpendingAmount(e.target.value)}
                              className="w-full pl-9 pr-2.5 py-2.5 rounded-xl bg-[#181818] border border-white/10 focus:border-amber-400 focus:outline-none text-xs sm:text-sm text-white font-mono font-bold placeholder:text-white/20"
                              autoFocus
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={submittingSpending}
                            className="px-3.5 py-2.5 rounded-xl bg-accent-gold text-bg-primary font-extrabold text-xs uppercase tracking-wider hover:bg-accent-warm transition-all shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            {submittingSpending ? "..." : "+ Add"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>

                  {/* Compact Role Totals Strip */}
                  {Object.keys(roleTotals).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(roleTotals).map(([role, sum]) => (
                        <span
                          key={role}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px]"
                        >
                          <span className="text-text-muted font-medium">{role}:</span>
                          <span className="text-amber-300 font-mono font-bold">{formatPKR(sum)}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Day-Wise Chronological Payout Log */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider font-bold text-text-muted">
                      <span>Payout Log ({entries.length})</span>
                      <span className="text-amber-400 font-mono">Total: {formatPKR(totalSpent)}</span>
                    </div>

                    {entries.length === 0 ? (
                      <p className="text-xs text-text-muted italic py-3 text-center bg-[#181818] rounded-xl border border-white/5">
                        No team payouts logged yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-white/5 max-h-40 overflow-y-auto bg-[#181818] rounded-xl border border-white/5 px-3">
                        {entries.map((item, idx) => (
                          <div
                            key={item.id || idx}
                            className="py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[11px] font-mono text-text-muted shrink-0">
                                {formatEventDate(item.date)}
                              </span>
                              <span className="text-white/20">·</span>
                              <span className="font-semibold text-white truncate">
                                {item.role}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono font-bold text-amber-300">
                                {formatPKR(item.amount)}
                              </span>
                              <button
                                type="button"
                                disabled={submittingSpending}
                                onClick={() => handleRemoveSpendingEntry(targetEvt, idx)}
                                className="p-1 rounded-md text-text-muted hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-40"
                                title="Remove payout"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Live Profit Preview */}
                  <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-[#181818] border border-white/10">
                    <div>
                      <span className="text-[10px] text-emerald-400 block uppercase font-bold tracking-wider">
                        Net Profit (In Hand)
                      </span>
                      <span className={`text-xs sm:text-sm font-mono font-bold ${cashNet >= 0 ? "text-emerald-300" : "text-rose-400"}`}>
                        {formatPKR(cashNet)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-accent-gold block uppercase font-bold tracking-wider">
                        Expected Profit
                      </span>
                      <span className={`text-xs sm:text-sm font-mono font-bold ${expectedNet >= 0 ? "text-accent-gold" : "text-rose-400"}`}>
                        {formatPKR(expectedNet)}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => setSpendingModalOpen(false)}
                      className="px-5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-white hover:bg-white/10 transition-all cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 7: CONFIRMED EVENT INVOICE PREVIEW & 1-CLICK PDF DOWNLOAD */}
      {/* ========================================================================= */}
      {invoiceModalOpen && activeEventForInvoice && (() => {
        const invoiceData = buildInvoiceDataFromEvent(activeEventForInvoice);
        if (!invoiceData) return null;

        return (
          <div
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setInvoiceModalOpen(false);
            }}
          >
            {/* Dedicated Offscreen 800px Target for Crisp A4 PDF Export on Mobile, iPad & Desktop */}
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
              <InvoiceDocument data={invoiceData} id="event-invoice-export" />
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[#121212] border border-white/10 rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            >
              {/* Pinned Header */}
              <div className="flex items-center justify-between border-b border-white/10 px-4 sm:px-5 py-3.5 shrink-0 bg-[#141414] gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                      Invoice — {invoiceData.clientName}
                    </h3>
                    <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-mono text-accent-gold">
                      {invoiceData.invoiceNo}
                    </span>
                  </div>
                  <p className="text-[11px] text-text-muted mt-0.5">
                    Auto-generated from confirmed booking
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadEventInvoicePDF}
                    disabled={downloadingEventPdf}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-accent-gold text-bg-primary font-extrabold text-xs uppercase tracking-wider hover:bg-accent-warm transition-all shadow-md cursor-pointer disabled:opacity-50"
                  >
                    {downloadingEventPdf ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Downloading...</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>Download PDF</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setInvoiceModalOpen(false)}
                    className="p-1.5 rounded-lg text-text-muted hover:text-white hover:bg-white/5 transition-all cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Live 1:1 Invoice Preview */}
              <div
                className="flex-1 overflow-auto p-3 sm:p-5 bg-[#0a0a0a] touch-pan-x touch-pan-y"
                style={{ WebkitOverflowScrolling: "touch" }}
              >
                <div className="md:hidden text-center text-[10px] text-text-muted font-mono mb-2">
                  ⇄ Swipe horizontally to view full invoice
                </div>
                <div className="min-w-[680px] sm:min-w-0">
                  <InvoiceDocument data={invoiceData} id="event-invoice-preview" />
                </div>
              </div>

              {/* Pinned Footer */}
              <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-t border-white/10 shrink-0 bg-[#141414]">
                <span className="text-[11px] text-text-muted font-mono">
                  Total: {formatPKR(invoiceData.totalAmount)} &bull; Paid: {formatPKR(invoiceData.paidAmount)}
                </span>
                <button
                  type="button"
                  onClick={() => setInvoiceModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-text-muted hover:text-white hover:bg-white/10 transition-all cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL 7: MONTHLY PAGE MANAGEMENT SPENDING */}
      {/* ========================================================================= */}
      {pageExpenseModalOpen && (() => {
        const sortedExpenseList = Object.values(pageExpenses || {})
          .filter((item) => item && /^\d{4}-\d{2}$/.test(item.month))
          .sort((a, b) => b.month.localeCompare(a.month));
        const totalAllMonthsPageSpend = sortedExpenseList.reduce(
          (sum, item) => sum + Math.max(0, Number(item.amount || 0)),
          0
        );

        const monthBookings = events.filter((ev) => {
          if (!ev.event_date) return false;
          const d = new Date(ev.event_date + (ev.event_date.includes("T") ? "" : "T00:00:00"));
          if (isNaN(d.getTime())) return false;
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
          return key === pageExpenseMonth;
        });
        const monthPaid = monthBookings.reduce((sum, ev) => sum + Math.max(0, Number(ev.paid_amount || 0)), 0);
        const monthTeamSpent = monthBookings.reduce((sum, ev) => sum + getEventSpending(ev), 0);
        const draftPageSpend = Math.max(0, Number(pageExpenseAmount || 0));
        const previewMonthNet = monthPaid - monthTeamSpent - draftPageSpend;

        return (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPageExpenseModalOpen(false);
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[#141414] border border-white/10 rounded-2xl w-full max-w-md shadow-2xl flex flex-col max-h-[88vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 shrink-0">
                <div>
                  <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-violet-400" />
                    <span>Page Management Spend</span>
                  </h3>
                  <p className="text-[11px] text-text-muted mt-0.5">
                    Monthly ads, social media &amp; page costs (deducted from Net Profit)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPageExpenseModalOpen(false)}
                  className="p-1.5 rounded-lg text-text-muted hover:text-white hover:bg-white/5 transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="px-5 py-4 space-y-5 overflow-y-auto flex-1 min-h-0">
                <form onSubmit={handleSavePageExpense} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted mb-1.5">
                        Month
                      </label>
                      <input
                        type="month"
                        required
                        value={pageExpenseMonth}
                        onChange={(e) => handleChangePageExpenseMonth(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#181818] border border-white/10 focus:border-violet-400 focus:outline-none text-xs text-white font-mono cursor-pointer [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:filter [&::-webkit-calendar-picker-indicator]:invert"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted mb-1.5">
                        Amount Spent (Rs)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-violet-400 font-mono">
                          Rs
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="0"
                          value={pageExpenseAmount}
                          onChange={(e) => setPageExpenseAmount(e.target.value)}
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#181818] border border-white/10 focus:border-violet-400 focus:outline-none text-sm text-white font-mono font-bold placeholder:text-white/20"
                          autoFocus
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted mb-1.5">
                      Notes <span className="text-text-muted/50 lowercase font-normal">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={pageExpenseNote}
                      onChange={(e) => setPageExpenseNote(e.target.value)}
                      placeholder="e.g. Meta Ads, Page Manager, Reel Boosts"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#181818] border border-white/10 focus:border-violet-400 focus:outline-none text-xs text-white placeholder:text-text-muted/50"
                    />
                  </div>

                  {/* Live Month Net Profit Impact Preview */}
                  <div className="p-3 rounded-xl bg-[#181818] border border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-text-muted">
                      <span>{formatMonthName(pageExpenseMonth)} Cash − Team</span>
                      <span className="font-mono text-white font-semibold">
                        {formatPKR(monthPaid - monthTeamSpent)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-violet-300">
                      <span>Page Management Spend</span>
                      <span className="font-mono font-bold">
                        - {formatPKR(draftPageSpend)}
                      </span>
                    </div>
                    <div className="pt-1.5 border-t border-white/10 flex items-center justify-between text-xs font-bold">
                      <span className="text-white">Month Net Profit</span>
                      <span className={`font-mono ${previewMonthNet >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        {formatPKR(previewMonthNet)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPageExpenseModalOpen(false)}
                      className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-text-muted hover:text-white hover:bg-white/10 transition-all cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submittingPageExpense}
                      className="px-5 py-2 rounded-xl bg-accent-gold text-bg-primary font-extrabold text-xs uppercase tracking-wider hover:bg-accent-warm transition-all shadow-md disabled:opacity-50 cursor-pointer"
                    >
                      {submittingPageExpense ? "Saving..." : "Save Spend"}
                    </button>
                  </div>
                </form>

                {/* Monthly History List */}
                <div className="pt-4 border-t border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                      Monthly History ({sortedExpenseList.length})
                    </span>
                    <span className="text-xs font-mono font-bold text-violet-300">
                      Total: {formatPKR(totalAllMonthsPageSpend)}
                    </span>
                  </div>

                  {sortedExpenseList.length === 0 ? (
                    <p className="text-xs text-text-muted italic py-2">
                      No monthly page management expenses logged yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-white/5 max-h-44 overflow-y-auto pr-1">
                      {sortedExpenseList.map((item) => (
                        <div
                          key={item.month}
                          className="py-2.5 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => handleChangePageExpenseMonth(item.month)}
                            className="min-w-0 text-left flex-1 cursor-pointer group"
                            title="Click to edit this month"
                          >
                            <div className="text-xs font-bold text-white group-hover:text-violet-300 transition-colors">
                              {formatMonthName(item.month)}
                            </div>
                            {item.note && (
                              <div className="text-[10.5px] text-text-muted truncate">
                                {item.note}
                              </div>
                            )}
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-mono font-extrabold text-violet-300">
                              {formatPKR(item.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeletePageExpense(item.month)}
                              className="p-1.5 rounded-lg bg-rose-950/20 border border-rose-500/20 text-rose-400 hover:bg-rose-900/40 transition-all cursor-pointer"
                              title="Delete month record"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL 8: OUT OF POCKET BREAKDOWN (Shoots funded from own pocket / profit) */}
      {/* ========================================================================= */}
      {outOfPocketModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOutOfPocketModalOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#141414] border border-white/10 rounded-2xl w-full max-w-md shadow-2xl flex flex-col max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 shrink-0">
              <div>
                <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-orange-400" />
                  <span>Out of Pocket</span>
                </h3>
                <p className="text-[11px] text-text-muted mt-0.5">
                  Team spending paid from your pocket before client paid
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOutOfPocketModalOpen(false)}
                className="p-1.5 rounded-lg text-text-muted hover:text-white hover:bg-white/5 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="px-5 py-4 overflow-y-auto flex-1 min-h-0 space-y-3">
              <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/25 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-orange-300">
                  Total From Pocket
                </span>
                <span className="text-base font-mono font-extrabold text-orange-300">
                  {formatPKR(metrics.outOfPocketTotal)}
                </span>
              </div>

              {metrics.outOfPocketEvents.length === 0 ? (
                <div className="py-8 text-center space-y-1">
                  <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
                  <p className="text-xs font-semibold text-white">No pocket money stuck!</p>
                  <p className="text-[11px] text-text-muted">
                    Every shoot&apos;s team spending is covered by client payments.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {metrics.outOfPocketEvents.map(({ ev, paid, spent, outOfPocket }) => (
                    <div key={ev.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {ev.client_name}
                        </div>
                        <div className="text-[11px] text-text-muted font-mono mt-0.5">
                          Paid {formatPKR(paid)} · Spent {formatPKR(spent)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-mono font-extrabold text-orange-300">
                          {formatPKR(outOfPocket)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setOutOfPocketModalOpen(false);
                            handleOpenPaymentModal(ev);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-accent-gold/15 text-accent-gold border border-accent-gold/30 hover:bg-accent-gold hover:text-bg-primary font-bold text-[11px] uppercase transition-all cursor-pointer"
                        >
                          + Pay
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-white/10 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => setOutOfPocketModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-white hover:bg-white/10 transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
