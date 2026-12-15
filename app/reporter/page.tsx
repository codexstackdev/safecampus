"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bell,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  Flame,
  HeartPulse,
  Home,
  Info,
  LifeBuoy,
  LocateFixed,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  Phone,
  Shield,
  ShieldCheck,
  Siren,
  Trash2,
  TriangleAlert,
  UserRound,
  Users,
  Zap,
} from "lucide-react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { IncidentProp, MeProp, NotificationProp } from "@/hooks/types";
import {
  CAMPUS_BUILDINGS,
  buildingById,
  guessBuildingId,
} from "@/lib/campus";
import {
  createIncident,
  getCategories,
  getIncidents,
  getMe,
  getNotifications,
  logoutFunc,
  updateMe,
  uploadIncidentPhoto,
} from "@/hooks/action";

// three.js can only run in the browser
const CampusMap3D = dynamic(() => import("@/app/components/CampusMap3D"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-xs text-muted-foreground">
      Loading campus map…
    </div>
  ),
});

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PHOTO_MAX_BYTES = 10 * 1024 * 1024;

type View = "home" | "submit" | "track" | "reports" | "alerts" | "profile";
type IncidentStatus = "Reported" | "Acknowledged" | "Responding" | "Resolved";
type Report = IncidentProp;
type Label = "concern" | "accident" | "disaster";
type ApiCategory = {
  _id: string;
  categoryName: string;
  description: string;
  label: Label;
  status: "active" | "inactive";
};
type Notice = {
  id: string;
  type: string;
  title: string;
  description: string;
  createdAt: string;
  kind: "Emergency" | "Update";
  icon: typeof Activity;
  reportId?: string; // set for status updates, so a click can open that report
};

const READ_KEY = "safecampus:read-notices";

// icon + color for a category: by name first, then by its label
const visualRules = [
  { key: "fire", icon: Flame, color: "bg-destructive/10 text-destructive" },
  { key: "medic", icon: HeartPulse, color: "bg-primary/10 text-primary" },
  { key: "secur", icon: Shield, color: "bg-chart-2/10 text-chart-2" },
  { key: "accident", icon: TriangleAlert, color: "bg-chart-3/10 text-chart-3" },
  { key: "disaster", icon: Zap, color: "bg-chart-5/10 text-chart-5" },
];

const labelVisuals: Record<Label, { icon: typeof Flame; color: string }> = {
  concern: { icon: Shield, color: "bg-chart-2/10 text-chart-2" },
  accident: { icon: TriangleAlert, color: "bg-chart-3/10 text-chart-3" },
  disaster: { icon: Zap, color: "bg-chart-5/10 text-chart-5" },
};

const visualFor = (name: string, label?: Label) => {
  const lower = name.toLowerCase();
  const hit = visualRules.find((rule) => lower.includes(rule.key));
  if (hit) return { icon: hit.icon, color: hit.color };
  if (label) return labelVisuals[label];
  return { icon: ClipboardList, color: "bg-primary/10 text-primary" };
};

const navItems: { key: View; label: string; icon: typeof Home }[] = [
  { key: "home", label: "Home", icon: Home },
  { key: "reports", label: "Reports", icon: ClipboardList },
  { key: "alerts", label: "Alerts", icon: Bell },
  { key: "profile", label: "Profile", icon: UserRound },
];

const statusStyles: Record<IncidentStatus, string> = {
  Reported: "bg-destructive/10 text-destructive",
  Acknowledged: "bg-chart-3/10 text-chart-3",
  Responding: "bg-primary/10 text-primary",
  Resolved: "bg-chart-5/10 text-chart-5",
};

const statusDots: Record<IncidentStatus, string> = {
  Reported: "bg-destructive",
  Acknowledged: "bg-chart-3",
  Responding: "bg-primary",
  Resolved: "bg-chart-5",
};

const statusBanner: Record<IncidentStatus, { label: string; text: string }> = {
  Reported: {
    label: "Report received",
    text: "Waiting for Campus Security",
  },
  Acknowledged: {
    label: "Report acknowledged",
    text: "Security is reviewing your report",
  },
  Responding: { label: "Response in progress", text: "Help is on the way" },
  Resolved: {
    label: "Incident closed",
    text: "This incident has been resolved",
  },
};

const timeAgoFrom = (iso: string, now: number) => {
  if (!now) return "";
  const mins = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return `${Math.floor(hrs / 24)} d ago`;
};

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-PH", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  });

// 639175550182 -> +63 917 555 0182
const formatPhone = (value?: string) => {
  const digits = (value ?? "").replace(/\D/g, "");
  if (digits.startsWith("63") && digits.length === 12)
    return `+63 ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
  return value ?? "";
};

const initialsOf = (name?: string) =>
  (name ?? "")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`grid shrink-0 place-items-center bg-primary text-primary-foreground ${compact ? "size-9 rounded-[10px]" : "size-11 rounded-xl"}`}
    >
      <ShieldCheck
        className={compact ? "size-5.25" : "size-6"}
        strokeWidth={2.4}
      />
    </div>
  );
}

function StatusBadge({ status }: { status: IncidentStatus }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-bold ${statusStyles[status]}`}
    >
      <span className={`size-1.5 rounded-full ${statusDots[status]}`} />
      {status}
    </span>
  );
}

function SectionTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div>
      <h2 className="text-[15px] font-bold tracking-tight">{title}</h2>
      {subtitle && (
        <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
      )}
    </div>
  );
}

function ReportCard({
  report,
  time,
  onSelect,
  expanded = false,
}: {
  report: Report;
  time: string;
  onSelect: () => void;
  expanded?: boolean;
}) {
  const { icon: Icon, color: iconColor } = visualFor(report.category);
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${expanded ? "min-h-21.5" : "min-h-19"}`}
    >
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-lg ${iconColor}`}
      >
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <strong className="block truncate text-xs font-semibold">
          {report.category}
        </strong>
        <span className="mt-1 flex items-center gap-1 truncate text-[10px] text-muted-foreground">
          <MapPin className="size-3 shrink-0" />
          {report.location}
        </span>
        <span className="mt-1 block truncate text-2.25 text-muted-foreground">
          {report.id} · {time}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end justify-between self-stretch">
        <StatusBadge status={report.status} />
        <ChevronRight className="size-4 text-muted-foreground" />
      </span>
    </button>
  );
}

export default function Page() {
  const router = useRouter();
  const [view, setView] = useState<View>("home");
  const [me, setMe] = useState<MeProp | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [announcements, setAnnouncements] = useState<NotificationProp[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [now, setNow] = useState(0);
  const [activeReportId, setActiveReportId] = useState("");
  const [step, setStep] = useState(1);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [buildingId, setBuildingId] = useState<number | null>(null);
  const [landmark, setLandmark] = useState("");
  const [locationMessage, setLocationMessage] = useState("");
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<{
    name: string;
    preview: string;
    path: string;
  } | null>(null);
  const [photoStatus, setPhotoStatus] = useState<"idle" | "uploading">("idle");
  const [photoError, setPhotoError] = useState("");
  const [mapFocusKey, setMapFocusKey] = useState(0);
  const [confirmed, setConfirmed] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [reportFilter, setReportFilter] = useState("All");
  const [noticeFilter, setNoticeFilter] = useState("All");
  const [phoneDraft, setPhoneDraft] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [editingPhone, setEditingPhone] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  // who is logged in + the categories reporters can choose from (one time)
  useEffect(() => {
    getMe().then((res) => {
      if (res.success) setMe(res.data);
    });
    getCategories().then((res) => {
      if (res.success) setCategories(res.data);
    });
  }, []);

  // my reports + announcements load now and refresh every 15s
  useEffect(() => {
    const refresh = () => {
      getIncidents().then((res) => {
        if (res.success) setReports(res.data);
      });
      getNotifications().then((res) => {
        if (res.success) setAnnouncements(res.data);
      });
    };
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, []);

  // clock (drives the "x min ago" labels and the greeting) + saved read state
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(() => {
      tick();
      try {
        const saved = localStorage.getItem(READ_KEY);
        if (saved) setReadIds(JSON.parse(saved));
      } catch {
        // storage unavailable: everything just shows as unread
      }
    }, 0);
    const timer = setInterval(tick, 30000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  // close the bell panel on outside click or Escape
  useEffect(() => {
    if (!notifOpen) return;
    const onDown = (event: MouseEvent) => {
      if (
        notifRef.current &&
        !notifRef.current.contains(event.target as Node)
      )
        setNotifOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [notifOpen]);

  const ago = (iso: string) => timeAgoFrom(iso, now);

  const markRead = (ids: string[]) => {
    const next = Array.from(new Set([...readIds, ...ids])).slice(-500);
    setReadIds(next);
    try {
      localStorage.setItem(READ_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const activeReport = reports.find((report) => report._id === activeReportId);
  const selectedCategory = categories.find(
    (category) => category._id === selectedCategoryId,
  );
  const phone = formatPhone(me?.phoneNumber);
  const buildingName = buildingId ? (buildingById(buildingId)?.name ?? "") : "";
  const locationText = [buildingName, landmark].filter(Boolean).join(", ");

  const pageTitles: Record<View, string> = {
    home: "",
    submit: "Report Emergency",
    track: "Track Report",
    reports: "My Reports",
    alerts: "Notifications",
    profile: "Profile",
  };
  const pageSubtitles: Record<View, string> = {
    home: "Your campus safety overview",
    submit: "Send details to Campus Security",
    track: "Follow the status of your emergency",
    reports: "Review your submitted reports",
    alerts: "Campus alerts and report updates",
    profile: "Your SafeCampus account",
  };

  // notifications = announcements from security + status updates on my reports
  const notices: Notice[] = [
    ...announcements.map(
      (item): Notice => ({
        id: `n:${item._id}`,
        type: item.type,
        title: item.title,
        description: item.message,
        createdAt: item.createdAt,
        kind:
          item.type === "Emergency Alert" || item.priority === "Critical"
            ? "Emergency"
            : "Update",
        icon: item.type === "Emergency Alert" ? AlertTriangle : Megaphone,
      }),
    ),
    ...reports.flatMap((report) =>
      report.updates
        .filter((update) => update.message !== "Report received")
        .map(
          (update): Notice => ({
            id: `u:${report._id}:${update.createdAt}`,
            type: "Status update",
            title: update.message,
            description: `${report.id} · ${update.author}`,
            createdAt: update.createdAt,
            kind: "Update",
            icon: Activity,
            reportId: report._id,
          }),
        ),
    ),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const isUnread = (notice: Notice) => !readIds.includes(notice.id);
  const unreadCount = notices.filter(isUnread).length;
  const markAllRead = () => markRead(notices.map((notice) => notice.id));

  const openReport = (report: Report) => {
    setActiveReportId(report._id);
    setView("track");
  };

  const startReport = (categoryId = "") => {
    setSelectedCategoryId(categoryId);
    setStep(categoryId ? 2 : 1);
    setBuildingId(null);
    setLandmark("");
    setDescription("");
    if (photo) URL.revokeObjectURL(photo.preview);
    setPhoto(null);
    setPhotoStatus("idle");
    setPhotoError("");
    setLocationMessage("");
    setSubmitError("");
    setReportSubmitted(false);
    setConfirmed(true);
    setView("submit");
  };

  // picks a photo, shows a preview and uploads it right away to Supabase
  const handlePhoto = async (file?: File) => {
    if (!file) return;
    setPhotoError("");
    if (!PHOTO_TYPES.includes(file.type))
      return setPhotoError("Use a JPG, PNG or WebP image.");
    if (file.size > PHOTO_MAX_BYTES)
      return setPhotoError("The photo is larger than 10 MB.");

    if (photo) URL.revokeObjectURL(photo.preview);
    const preview = URL.createObjectURL(file);
    setPhoto({ name: file.name, preview, path: "" });
    setPhotoStatus("uploading");

    const res = await uploadIncidentPhoto(file);
    if (!res.success) {
      URL.revokeObjectURL(preview);
      setPhoto(null);
      setPhotoStatus("idle");
      return setPhotoError(res.message);
    }
    setPhoto({ name: file.name, preview, path: res.data.path });
    setPhotoStatus("idle");
  };

  const removePhoto = () => {
    if (photo) URL.revokeObjectURL(photo.preview);
    setPhoto(null);
    setPhotoStatus("idle");
    setPhotoError("");
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationMessage(
        "Location is not available in this browser. Enter the location manually.",
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLandmark(
          `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`,
        );
        setLocationMessage(
          "Coordinates added to the landmark field. Now choose the nearest building.",
        );
      },
      () =>
        setLocationMessage(
          "Unable to access your location. Enter the location manually.",
        ),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const submitReport = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step < 4) {
      setStep((current) => current + 1);
      return;
    }
    if (!selectedCategoryId) return setSubmitError("Choose an emergency type.");

    setSubmitting(true);
    setSubmitError("");
    const res = await createIncident({
      categoryId: selectedCategoryId,
      location: locationText,
      description,
      buildingId: buildingId ?? undefined,
      photoPath: photo?.path || undefined,
    });
    setSubmitting(false);
    if (!res.success) return setSubmitError(res.message);

    setReports((current) => [res.data, ...current]);
    setActiveReportId(res.data._id);
    setReportSubmitted(true);
  };

  const savePhone = async () => {
    setPhoneError("");
    const res = await updateMe(phoneDraft);
    if (!res.success) return setPhoneError(res.message);
    setMe(res.data);
    setEditingPhone(false);
  };

  const filteredReports = reports.filter((report) => {
    if (reportFilter === "Active") return report.status !== "Resolved";
    if (reportFilter === "Resolved") return report.status === "Resolved";
    return true;
  });

  const filteredNotices = notices.filter((notice) => {
    if (noticeFilter === "Emergencies") return notice.kind === "Emergency";
    if (noticeFilter === "Updates") return notice.kind === "Update";
    return true;
  });

  const showBottomNav = ["home", "reports", "alerts", "profile"].includes(view);
  const latestAnnouncement = announcements[0];

  const greeting = !now
    ? "Hello,"
    : new Date(now).getHours() < 12
      ? "Good morning,"
      : new Date(now).getHours() < 18
        ? "Good afternoon,"
        : "Good evening,";

  const signOut = () => logoutFunc().then(() => router.replace("/"));

  const mobileHeader = (
    <header className="sticky top-0 z-30 flex h-17 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur lg:hidden">
      {view === "submit" || view === "track" ? (
        <button
          type="button"
          aria-label="Go back"
          onClick={() =>
            view === "submit"
              ? step > 1
                ? setStep((current) => current - 1)
                : setView("home")
              : setView("reports")
          }
          className="grid size-10 place-items-center rounded-lg bg-muted text-foreground"
        >
          <ArrowLeft className="size-5" />
        </button>
      ) : (
        <BrandMark compact />
      )}
      <h1 className="absolute left-1/2 max-w-[55%] -translate-x-1/2 truncate text-center text-[17px] font-bold">
        {view === "home" ? "" : pageTitles[view]}
      </h1>
      {view === "home" ? (
        <button
          type="button"
          aria-label="Open notifications"
          onClick={() => setView("alerts")}
          className="relative grid size-9.5 place-items-center rounded-[10px] bg-muted text-foreground"
        >
          <Bell className="size-5.25" />
          {unreadCount > 0 && (
            <span className="absolute right-1.75 top-1.75 size-2.25 rounded-full border-2 border-background bg-destructive" />
          )}
        </button>
      ) : view === "submit" ? (
        <button
          type="button"
          onClick={() => {
            setReportSubmitted(false);
            setView("home");
          }}
          className="text-sm font-semibold text-destructive"
        >
          Cancel
        </button>
      ) : view === "alerts" ? (
        <button
          type="button"
          onClick={markAllRead}
          className="text-xs font-semibold text-primary"
        >
          Mark all read
        </button>
      ) : (
        <span className="grid size-9.5 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
          {initialsOf(me?.fullName)}
        </span>
      )}
    </header>
  );

  const desktopSidebar = (
    <aside className="sticky top-0 hidden h-screen flex-col border-r border-border bg-card px-4 py-6 lg:flex">
      <div className="flex items-center gap-3 border-b border-border px-2 pb-5">
        <BrandMark />
        <div>
          <strong className="block text-base font-bold tracking-tight">
            SafeCampus
          </strong>
          <span className="mt-0.5 block text-2.25 uppercase tracking-widest text-muted-foreground">
            CHMSU Emergency Response
          </span>
        </div>
      </div>
      <p className="px-3 pb-2 pt-6 text-[10px] font-bold uppercase tracking-[0.13em] text-muted-foreground">
        Reporter portal
      </p>
      <nav aria-label="Reporter sections" className="flex flex-col gap-1">
        {navItems.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setView(key)}
            className={`flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${view === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"}`}
          >
            <Icon className="size-4.5" />
            <span className="flex-1 text-left">{label}</span>
            {key === "alerts" && unreadCount > 0 && (
              <span
                className={`grid size-5 place-items-center rounded-full text-[10px] font-bold ${view === key ? "bg-primary-foreground/15 text-primary-foreground" : "bg-destructive text-destructive-foreground"}`}
              >
                {unreadCount}
              </span>
            )}
          </button>
        ))}
      </nav>
      <div className="mt-auto rounded-xl border border-primary/20 bg-primary/5 p-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-primary">
          <ShieldCheck className="size-4" /> Campus safety
        </div>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          For immediate emergencies, report the incident to Campus Security.
        </p>
        <p className="mt-2 text-xs font-semibold text-foreground">
          (034) 454-0529
        </p>
      </div>
      <div className="mt-4 flex items-center gap-3 rounded-lg bg-muted p-3">
        <span className="grid size-9 place-items-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
          {initialsOf(me?.fullName)}
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block truncate text-xs">{me?.fullName}</strong>
          <span className="text-[10px] text-muted-foreground">
            Student reporter
          </span>
        </span>
        <button
          type="button"
          aria-label="Sign out"
          onClick={signOut}
          className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </aside>
  );

  const content = (() => {
    if (view === "home") {
      return (
        <div className="space-y-6">
          <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm text-muted-foreground">{greeting}</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                {me?.fullName}
              </h2>
              <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin className="size-4" /> Talisay Campus
              </p>
            </div>
            <span className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
              <span className="size-2 rounded-full bg-chart-5" /> Campus
              services operational
            </span>
          </section>

          <button
            type="button"
            onClick={() => startReport()}
            className="flex min-h-26 w-full items-center gap-4 rounded-2xl bg-destructive p-5 text-left text-destructive-foreground shadow-lg shadow-destructive/15 transition-colors hover:bg-destructive/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:min-h-29.5 sm:p-6"
          >
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-destructive-foreground/15 ring-4 ring-destructive-foreground/10">
              <Siren className="size-8" />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block text-lg font-bold sm:text-xl">
                Report Emergency
              </strong>
              <span className="mt-1 block text-xs text-destructive-foreground/80 sm:text-sm">
                Tap for immediate assistance
              </span>
            </span>
            <ChevronRight className="size-6 shrink-0" />
          </button>

          {latestAnnouncement && (
            <button
              type="button"
              onClick={() => setView("alerts")}
              className="flex w-full items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-left text-primary sm:items-center"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10">
                <Megaphone className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold">{latestAnnouncement.title}</h3>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground sm:text-sm">
                  {latestAnnouncement.message}
                </p>
              </div>
              <ChevronRight className="mt-2 size-5 shrink-0 text-muted-foreground sm:mt-0" />
            </button>
          )}

          <section>
            <SectionTitle
              title="What happened?"
              subtitle="Choose an emergency type"
            />
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              {categories.map((category) => {
                const { icon: Icon, color } = visualFor(
                  category.categoryName,
                  category.label,
                );
                return (
                  <button
                    key={category._id}
                    type="button"
                    onClick={() => startReport(category._id)}
                    className="flex min-h-26 flex-col items-start gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <span
                      className={`grid size-10 place-items-center rounded-xl ${color}`}
                    >
                      <Icon className="size-5" />
                    </span>
                    <strong className="text-xs leading-4">
                      {category.categoryName}
                    </strong>
                  </button>
                );
              })}
              {categories.length === 0 && (
                <p className="col-span-full rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  No emergency categories are available right now.
                </p>
              )}
            </div>
          </section>

          <section>
            <div className="flex items-end justify-between gap-3">
              <SectionTitle title="My recent reports" />
              <button
                type="button"
                onClick={() => setView("reports")}
                className="mb-0.5 text-xs font-semibold text-primary hover:text-primary/80"
              >
                View all
              </button>
            </div>
            <div className="mt-3 flex flex-col gap-2.5">
              {reports.slice(0, 2).map((report) => (
                <ReportCard
                  key={report._id}
                  report={report}
                  time={ago(report.createdAt)}
                  onSelect={() => openReport(report)}
                />
              ))}
              {reports.length === 0 && (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  You haven&apos;t submitted any reports yet.
                </div>
              )}
            </div>
          </section>
        </div>
      );
    }

    if (view === "submit") {
      if (reportSubmitted && activeReport) {
        return (
          <section className="mx-auto flex min-h-[65vh] max-w-lg flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-12 text-center shadow-sm sm:px-10">
            <span className="mb-7 grid size-20 place-items-center rounded-full bg-chart-5/10 text-chart-5 ring-8 ring-chart-5/5">
              <Check className="size-10" />
            </span>
            <span className="text-2.75 font-bold uppercase tracking-[0.14em] text-chart-5">
              Report received
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">
              Help is on the way.
            </h2>
            <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
              Campus Security has been notified and will review your emergency
              report immediately.
            </p>
            <div className="mt-7 w-full rounded-xl border border-border bg-muted/50 p-5">
              <span className="block text-xs text-muted-foreground">
                Emergency ID
              </span>
              <strong className="mt-1 block text-2xl font-bold text-primary">
                {activeReport.id}
              </strong>
              <span className="mt-1 block text-xs text-muted-foreground">
                Save this number for reference
              </span>
            </div>
            <div className="mt-4 flex w-full items-start gap-3 rounded-xl border border-chart-3/20 bg-chart-3/5 p-4 text-left text-chart-3">
              <Info className="mt-0.5 size-5 shrink-0" />
              <p className="text-xs leading-5">
                Stay in a safe location. A responder may contact you
                {phone ? ` at ${phone}` : ""}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setView("track")}
              className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Track Report <ChevronRight className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setReportSubmitted(false);
                setView("home");
              }}
              className="mt-3 min-h-10 px-4 text-sm font-semibold text-primary"
            >
              Return to home
            </button>
          </section>
        );
      }

      const stepNames = [
        "Choose category",
        "Add location",
        "Add details",
        "Review report",
      ];
      return (
        <section className="mx-auto max-w-3xl">
          <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-muted-foreground">Step {step} of 4</span>
              <strong>{stepNames[step - 1]}</strong>
            </div>
            <div className="mt-3 flex gap-1.5">
              {[1, 2, 3, 4].map((number) => (
                <span
                  key={number}
                  className={`h-1 flex-1 rounded-full ${number <= step ? "bg-primary" : "bg-muted"}`}
                />
              ))}
            </div>
          </div>
          <form
            onSubmit={submitReport}
            className="mt-5 rounded-2xl border border-border bg-card p-5 pb-24 shadow-sm sm:p-7 sm:pb-7"
          >
            {step === 1 && (
              <div>
                <h2 className="text-xl font-bold sm:text-2xl">
                  What type of emergency?
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Select the category that best describes the situation.
                </p>
                <div className="mt-5 flex flex-col gap-2.5">
                  {categories.map((category) => {
                    const { icon: Icon, color } = visualFor(
                      category.categoryName,
                      category.label,
                    );
                    const selected = selectedCategoryId === category._id;
                    return (
                      <button
                        key={category._id}
                        type="button"
                        onClick={() => setSelectedCategoryId(category._id)}
                        className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:bg-accent"}`}
                      >
                        <span
                          className={`grid size-11 shrink-0 place-items-center rounded-xl ${color}`}
                        >
                          <Icon className="size-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <strong className="block text-sm">
                            {category.categoryName}
                          </strong>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {category.description}
                          </span>
                        </span>
                        <span
                          className={`grid size-5 place-items-center rounded-full border ${selected ? "border-primary bg-primary text-primary-foreground" : "border-input text-transparent"}`}
                        >
                          {selected && <Check className="size-3" />}
                        </span>
                      </button>
                    );
                  })}
                  {categories.length === 0 && (
                    <p className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                      No emergency categories are available right now.
                    </p>
                  )}
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <h2 className="text-xl font-bold sm:text-2xl">
                  Where is the emergency?
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Help responders find you quickly.
                </p>
                <div className="relative mt-5 h-72 overflow-hidden rounded-xl border border-border sm:h-96">
                  <CampusMap3D
                    incidents={[]}
                    selectedBuildingId={buildingId}
                    focusBuildingId={buildingId}
                    focusKey={mapFocusKey}
                    onSelectBuilding={setBuildingId}
                  />
                  <span className="pointer-events-none absolute bottom-2 left-2 z-20 max-w-[85%] truncate rounded-md bg-background/90 px-2 py-1 text-[10px] font-semibold shadow-sm">
                    {buildingId
                      ? `Selected: ${buildingId}. ${buildingName}`
                      : "Tap your building on the map, or pick it below"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={useCurrentLocation}
                  className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-primary/20 bg-primary/5 text-sm font-semibold text-primary"
                >
                  <LocateFixed className="size-4" /> Use my current location
                </button>
                {locationMessage && (
                  <p
                    role="status"
                    className="mt-2 text-xs text-muted-foreground"
                  >
                    {locationMessage}
                  </p>
                )}
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <label className="space-y-2 text-sm font-medium">
                    Building / area
                    <div className="flex min-h-11 items-center gap-2 rounded-lg border border-input bg-background px-3 text-muted-foreground">
                      <Building2 className="size-4 shrink-0" />
                      <select
                        required
                        value={buildingId ?? ""}
                        onChange={(event) => {
                          setBuildingId(
                            event.target.value
                              ? Number(event.target.value)
                              : null,
                          );
                          setMapFocusKey((key) => key + 1);
                        }}
                        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none"
                      >
                        <option value="">Select the nearest building</option>
                        {CAMPUS_BUILDINGS.map((building) => (
                          <option key={building.id} value={building.id}>
                            {building.id}. {building.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </label>
                  <label className="space-y-2 text-sm font-medium">
                    Room or nearby landmark{" "}
                    <span className="font-normal text-muted-foreground">
                      Optional
                    </span>
                    <div className="flex min-h-11 items-center gap-2 rounded-lg border border-input bg-background px-3 text-muted-foreground">
                      <MapPin className="size-4 shrink-0" />
                      <input
                        value={landmark}
                        placeholder="e.g. Room 204"
                        onChange={(event) => setLandmark(event.target.value)}
                        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                      />
                    </div>
                  </label>
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <h2 className="text-xl font-bold sm:text-2xl">
                  Tell us what happened
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Share key details so responders can prepare.
                </p>
                <label className="mt-5 block space-y-2 text-sm font-medium">
                  Description{" "}
                  <span className="float-right text-xs font-normal text-muted-foreground">
                    {description.length} / 500
                  </span>
                  <textarea
                    required
                    maxLength={500}
                    rows={7}
                    value={description}
                    placeholder="Describe what is happening, who is involved, and whether anyone is hurt."
                    onChange={(event) => setDescription(event.target.value)}
                    className="w-full resize-y rounded-lg border border-input bg-background px-3 py-3 text-sm leading-6 text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </label>
                <div className="mt-5">
                  <p className="mb-2 text-sm font-medium">
                    Add a photo{" "}
                    <span className="font-normal text-muted-foreground">
                      Optional
                    </span>
                  </p>
                  {photo ? (
                    <div className="overflow-hidden rounded-xl border border-border bg-muted/30">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.preview}
                        alt="Preview of the selected photo"
                        className="max-h-64 w-full object-cover"
                      />
                      <div className="flex items-center justify-between gap-3 border-t border-border bg-card px-3 py-2 text-xs">
                        <span className="min-w-0 flex-1 truncate">
                          {photo.name}
                        </span>
                        {photoStatus === "uploading" ? (
                          <span className="inline-flex shrink-0 items-center gap-1.5 text-muted-foreground">
                            <Loader2 className="size-3.5 animate-spin" />{" "}
                            Uploading…
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1.5 text-chart-5">
                            <CheckCircle2 className="size-3.5" /> Uploaded
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={removePhoto}
                          aria-label="Remove photo"
                          className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-accent"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-input bg-muted/30 px-5 py-7 text-center transition-colors hover:bg-accent">
                      <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
                        <Camera className="size-5" />
                      </span>
                      <strong className="text-sm">Tap to add a photo</strong>
                      <span className="text-xs text-muted-foreground">
                        JPG, PNG or WebP, up to 10 MB
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(event) => {
                          handlePhoto(event.target.files?.[0]);
                          event.target.value = "";
                        }}
                      />
                    </label>
                  )}
                  {photoError && (
                    <p role="alert" className="mt-2 text-xs text-destructive">
                      {photoError}
                    </p>
                  )}
                </div>
                <div className="mt-5 flex items-start gap-3 rounded-xl border border-chart-3/20 bg-chart-3/5 p-3 text-chart-3">
                  <ShieldCheck className="size-5 shrink-0" />
                  <p className="text-xs leading-5">
                    <strong className="block">Your safety comes first</strong>
                    <span className="text-muted-foreground">
                      Only take a photo if it is safe to do so.
                    </span>
                  </p>
                </div>
              </div>
            )}

            {step === 4 && (
              <div>
                <h2 className="text-xl font-bold sm:text-2xl">
                  Review your report
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Make sure these details are correct before submitting.
                </p>
                <div className="mt-5 divide-y divide-border rounded-xl border border-border bg-background">
                  {[
                    [
                      "Emergency type",
                      selectedCategory?.categoryName ?? "Not selected",
                      1,
                    ],
                    ["Location", locationText, 2],
                    ["Description", description, 3],
                    ["Photo", photo ? photo.name : "None", 3],
                  ].map(([label, value, target]) => (
                    <div key={String(label)} className="relative p-4 pr-16">
                      <span className="text-xs text-muted-foreground">
                        {label}
                      </span>
                      <p className="mt-1 text-sm font-semibold leading-5">
                        {value}
                      </p>
                      <button
                        type="button"
                        onClick={() => setStep(Number(target))}
                        className="absolute right-4 top-4 text-xs font-semibold text-primary"
                      >
                        Edit
                      </button>
                    </div>
                  ))}
                </div>
                <label className="mt-5 flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(event) => setConfirmed(event.target.checked)}
                    className="mt-0.5 size-4 accent-primary"
                  />
                  <span className="text-sm leading-5">
                    I confirm this is a genuine emergency and the information is
                    accurate.
                  </span>
                </label>
                {submitError && (
                  <p
                    role="alert"
                    className="mt-4 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-xs text-destructive"
                  >
                    {submitError}
                  </p>
                )}
              </div>
            )}

            <div className="fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t border-border bg-background/95 p-3 backdrop-blur lg:static lg:mt-7 lg:justify-end lg:border-0 lg:bg-transparent lg:p-0 lg:pt-5">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep((current) => current - 1)}
                  className="min-h-11 min-w-24 rounded-lg border border-input bg-background px-4 text-sm font-semibold hover:bg-accent"
                >
                  Back
                </button>
              )}
              <button
                type="submit"
                disabled={
                  submitting ||
                  photoStatus === "uploading" ||
                  (step === 1 && !selectedCategoryId) ||
                  (step === 4 && !confirmed)
                }
                className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50 lg:max-w-xs ${step === 4 ? "bg-destructive hover:bg-destructive/90" : "bg-primary hover:bg-primary/90"}`}
              >
                {step === 4 ? (
                  <>
                    <Siren className="size-4" />{" "}
                    {submitting ? "Submitting..." : "Submit Emergency Report"}
                  </>
                ) : (
                  <>
                    Continue <ChevronRight className="size-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      );
    }

    if (view === "track") {
      if (!activeReport) {
        return (
          <div className="mx-auto max-w-3xl rounded-xl border border-dashed border-border p-10 text-center">
            <p className="text-sm font-semibold">Report not found</p>
            <button
              type="button"
              onClick={() => setView("reports")}
              className="mt-3 text-xs font-semibold text-primary"
            >
              Back to my reports
            </button>
          </div>
        );
      }

      const statusOrder: IncidentStatus[] = [
        "Reported",
        "Acknowledged",
        "Responding",
        "Resolved",
      ];
      const currentIndex = statusOrder.indexOf(activeReport.status);
      const trackingSteps = [
        {
          title: "Reported",
          detail: "Your emergency report was submitted.",
        },
        {
          title: "Acknowledged",
          detail: "Campus Security reviewed your report.",
        },
        {
          title: "Responding",
          detail: "Responder is en route to your location.",
        },
        {
          title: "Resolved",
          detail: "Incident will be marked resolved when safe.",
        },
      ];
      const stepTime = (title: string, complete: boolean) => {
        if (title === "Reported") return clock(activeReport.createdAt);
        const log = activeReport.updates.find(
          (update) => update.message === `Status changed to ${title}`,
        );
        if (log) return clock(log.createdAt);
        return complete ? "—" : "Pending";
      };
      const banner = statusBanner[activeReport.status];
      const latest = activeReport.updates[0];
      const trackBuildingId =
        activeReport.buildingId ?? guessBuildingId(activeReport.location);

      return (
        <div className="mx-auto max-w-3xl space-y-5">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-muted-foreground">
                {activeReport.id}
              </span>
              <StatusBadge status={activeReport.status} />
            </div>
            <h2 className="mt-3 text-2xl font-bold">{activeReport.category}</h2>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="size-4" /> {activeReport.location}
            </p>
          </section>
          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="border-b border-border px-5 py-4 sm:px-6">
              <SectionTitle
                title="Location on campus"
                subtitle={
                  trackBuildingId
                    ? `${trackBuildingId}. ${buildingById(trackBuildingId)?.name}`
                    : "This report has no building on the map"
                }
              />
            </div>
            <div className="relative h-64 sm:h-80">
              <CampusMap3D
                key={activeReport._id}
                incidents={[{ ...activeReport, buildingId: trackBuildingId }]}
                selectedIncidentId={activeReport._id}
                selectedBuildingId={trackBuildingId}
                focusBuildingId={trackBuildingId}
                focusKey={1}
              />
            </div>
          </section>
          {activeReport.photoUrl && (
            <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <SectionTitle title="Photo you attached" />
              <a
                href={activeReport.photoUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 block"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeReport.photoUrl}
                  alt="Photo attached to this report"
                  className="max-h-80 w-full rounded-xl border border-border object-cover"
                />
              </a>
            </section>
          )}
          <section className="flex items-center gap-3 rounded-xl bg-primary p-4 text-primary-foreground">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-foreground/15">
              <Activity className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-primary-foreground/75">
                {banner.label}
              </span>
              <strong className="mt-1 block text-sm">{banner.text}</strong>
            </span>
            <span className="text-[10px] text-primary-foreground/75">
              Updated {ago(latest?.createdAt ?? activeReport.createdAt)}
            </span>
          </section>
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <SectionTitle title="Report progress" />
            <div className="mt-5">
              {trackingSteps.map((item, index) => {
                const complete = index <= currentIndex;
                return (
                  <div
                    key={item.title}
                    className="relative grid grid-cols-[28px_minmax(0,1fr)_auto] gap-3 pb-6 last:pb-0"
                  >
                    <span
                      className={`relative z-10 grid size-6 place-items-center rounded-full ${complete ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                    >
                      {complete ? (
                        <Check className="size-3.5" />
                      ) : (
                        <Clock3 className="size-3.5" />
                      )}
                    </span>
                    {index < trackingSteps.length - 1 && (
                      <span
                        className={`absolute bottom-0 left-2.75 top-6 w-0.5 ${complete ? "bg-primary/50" : "bg-border"}`}
                      />
                    )}
                    <span>
                      <strong className="text-sm">{item.title}</strong>
                      <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                        {item.detail}
                      </span>
                    </span>
                    <time className="text-2.75 text-muted-foreground">
                      {stepTime(item.title, complete)}
                    </time>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <SectionTitle title="Assigned responder" />
            <div className="mt-4 flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-sm font-bold text-primary">
                {activeReport.assignedTo
                  ? initialsOf(activeReport.assignedTo.fullName)
                  : "—"}
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block text-sm">
                  {activeReport.assignedTo?.fullName ?? "Not assigned yet"}
                </strong>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {activeReport.assignedTo
                    ? "Campus Security"
                    : "A responder will be assigned shortly"}
                </span>
              </span>
              <a
                href="tel:+630345450529"
                aria-label="Call Campus Security"
                className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"
              >
                <Phone className="size-4" />
              </a>
            </div>
          </section>
          {latest && (
            <section className="rounded-xl border-l-4 border-primary bg-primary/5 p-4">
              <div className="flex items-center gap-2 text-primary">
                <Megaphone className="size-4" />
                <strong className="text-xs">
                  Latest update · {clock(latest.createdAt)}
                </strong>
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                “{latest.message}” — {latest.author}
              </p>
            </section>
          )}
        </div>
      );
    }

    if (view === "reports") {
      return (
        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <SectionTitle
              title="All reports"
              subtitle={`${filteredReports.length} reports`}
            />
          </div>
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {["All", "Active", "Resolved"].map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setReportFilter(filter)}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${reportFilter === filter ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:bg-accent"}`}
              >
                {filter}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2.5">
            {filteredReports.map((report) => (
              <ReportCard
                key={report._id}
                report={report}
                time={ago(report.createdAt)}
                expanded
                onSelect={() => openReport(report)}
              />
            ))}
            {filteredReports.length === 0 && (
              <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                No reports in this filter.
              </div>
            )}
          </div>
        </section>
      );
    }

    if (view === "alerts") {
      return (
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <SectionTitle
              title="Your notifications"
              subtitle={`${unreadCount} unread`}
            />
            <button
              type="button"
              onClick={markAllRead}
              className="text-xs font-semibold text-primary hover:text-primary/80"
            >
              Mark all read
            </button>
          </div>
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {["All", "Emergencies", "Updates"].map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setNoticeFilter(filter)}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${noticeFilter === filter ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:bg-accent"}`}
              >
                {filter}
              </button>
            ))}
          </div>
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {filteredNotices.map((notice) => {
              const Icon = notice.icon;
              const unread = isUnread(notice);
              return (
                <button
                  key={notice.id}
                  type="button"
                  onClick={() => markRead([notice.id])}
                  className={`flex w-full items-start gap-3 border-b border-border p-4 text-left last:border-b-0 hover:bg-accent ${unread ? "bg-primary/5" : "bg-card"}`}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-primary">
                      {notice.type}
                    </span>
                    <strong className="mt-1 block text-sm">
                      {notice.title}
                    </strong>
                    <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                      {notice.description}
                    </span>
                    <span className="mt-2 block text-[10px] text-muted-foreground">
                      {ago(notice.createdAt)}
                    </span>
                  </span>
                  {unread && (
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
                  )}
                </button>
              );
            })}
            {filteredNotices.length === 0 && (
              <div className="p-8 text-center text-sm text-muted-foreground">
                No notifications in this filter.
              </div>
            )}
          </div>
        </section>
      );
    }

    return (
      <section className="mx-auto max-w-2xl">
        <div className="rounded-2xl border border-border bg-card p-6 text-center shadow-sm sm:p-8">
          <span className="mx-auto grid size-20 place-items-center rounded-3xl bg-primary/10 text-xl font-bold text-primary">
            {initialsOf(me?.fullName)}
          </span>
          <h2 className="mt-4 text-xl font-bold">{me?.fullName}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Student reporter · CHMSU
          </p>
          <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-chart-5/10 px-3 py-1 text-xs font-semibold text-chart-5">
            <CheckCircle2 className="size-3.5" /> Verified account
          </span>
        </div>
        <div className="mt-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
          {editingPhone ? (
            <div className="space-y-3">
              <label
                htmlFor="profile-phone"
                className="text-xs font-semibold text-muted-foreground"
              >
                Contact number
              </label>
              <input
                id="profile-phone"
                value={phoneDraft}
                onChange={(event) => setPhoneDraft(event.target.value)}
                className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {phoneError && (
                <p role="alert" className="text-xs text-destructive">
                  {phoneError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPhoneError("");
                    setEditingPhone(false);
                  }}
                  className="rounded-lg border border-input px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={savePhone}
                  className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                >
                  Save
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  University email
                </span>
                <p className="mt-2 flex items-center gap-2 text-sm">
                  <Mail className="size-4 text-muted-foreground" />{" "}
                  {me?.email}
                </p>
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Contact number
                </span>
                <p className="mt-2 flex items-center gap-2 text-sm">
                  <Phone className="size-4 text-muted-foreground" /> {phone}
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneDraft(phone);
                      setPhoneError("");
                      setEditingPhone(true);
                    }}
                    className="ml-auto text-xs font-semibold text-primary"
                  >
                    Edit
                  </button>
                </p>
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Campus
                </span>
                <p className="mt-2 flex items-center gap-2 text-sm">
                  <Building2 className="size-4 text-muted-foreground" /> Talisay
                  Campus
                </p>
              </div>
            </div>
          )}
        </div>
        <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-card">
          <button
            type="button"
            onClick={() => setView("alerts")}
            className="flex w-full items-center gap-3 border-b border-border p-4 text-left hover:bg-accent"
          >
            <Bell className="size-5 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <strong className="block text-sm">Notification settings</strong>
              <span className="mt-1 block text-xs text-muted-foreground">
                Emergency alerts enabled
              </span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
          <button
            type="button"
            className="flex w-full items-center gap-3 border-b border-border p-4 text-left hover:bg-accent"
          >
            <Shield className="size-5 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <strong className="block text-sm">Privacy & security</strong>
              <span className="mt-1 block text-xs text-muted-foreground">
                Password and account access
              </span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
          <button
            type="button"
            onClick={signOut}
            className="flex w-full items-center gap-3 p-4 text-left text-destructive hover:bg-destructive/5"
          >
            <LogOut className="size-5" />
            <strong className="text-sm">Sign out</strong>
          </button>
        </div>
        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <LifeBuoy className="size-3.5" /> Need help? Call Campus Security at{" "}
          <a href="tel:+630344540529" className="font-semibold text-foreground">
            (034) 454-0529
          </a>
        </p>
        <p className="mt-5 text-center text-[10px] text-muted-foreground">
          SafeCampus v1.0.0 · CHMSU
        </p>
      </section>
    );
  })();

  const desktopTitle =
    view === "home" ? "Reporter Dashboard" : pageTitles[view];

  return (
    <div className="min-h-screen bg-muted/40 text-foreground">
      <div className="mx-auto min-h-screen max-w-[1600px] bg-background shadow-xl shadow-foreground/5 lg:grid lg:grid-cols-[252px_minmax(0,1fr)]">
        {desktopSidebar}
        <div className="min-w-0">
          {mobileHeader}
          <header className="sticky top-0 z-30 hidden h-19 items-center justify-between border-b border-border bg-background/95 px-8 backdrop-blur lg:flex">
            <div>
              <h1 className="text-lg font-bold tracking-tight">
                {desktopTitle}
              </h1>
              <p className="mt-1 text-xs text-muted-foreground">
                {pageSubtitles[view]}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground">
                {me?.fullName} · Talisay Campus
              </span>
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  aria-expanded={notifOpen}
                  onClick={() => setNotifOpen((open) => !open)}
                  className="relative grid size-10 place-items-center rounded-full border border-border bg-card hover:bg-accent"
                >
                  <Bell className="size-4.5" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[9px] font-bold text-destructive-foreground">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div
                    role="dialog"
                    aria-label="Notifications"
                    className="absolute right-0 top-12 z-50 w-96 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-border bg-card shadow-xl"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                      <div>
                        <strong className="text-sm">Notifications</strong>
                        <span className="ml-2 text-[10px] text-muted-foreground">
                          {unreadCount} unread
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={unreadCount === 0}
                        onClick={markAllRead}
                        className="text-[11px] font-semibold text-primary disabled:opacity-40"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="max-h-96 divide-y divide-border overflow-y-auto">
                      {notices.slice(0, 8).map((notice) => {
                        const NoticeIcon = notice.icon;
                        const unread = isUnread(notice);
                        return (
                          <button
                            key={notice.id}
                            type="button"
                            onClick={() => {
                              markRead([notice.id]);
                              setNotifOpen(false);
                              const report = notice.reportId
                                ? reports.find((r) => r._id === notice.reportId)
                                : undefined;
                              if (report) openReport(report);
                              else setView("alerts");
                            }}
                            className={`flex w-full items-start gap-3 p-3 text-left hover:bg-accent ${unread ? "bg-primary/5" : ""}`}
                          >
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                              <NoticeIcon className="size-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="text-[10px] font-bold uppercase tracking-wide text-primary">
                                {notice.type}
                              </span>
                              <strong className="block truncate text-xs">
                                {notice.title}
                              </strong>
                              <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                                {notice.description}
                              </span>
                              <span className="mt-1 block text-[10px] text-muted-foreground">
                                {ago(notice.createdAt)}
                              </span>
                            </span>
                            {unread && (
                              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
                            )}
                          </button>
                        );
                      })}
                      {notices.length === 0 && (
                        <p className="p-6 text-center text-xs text-muted-foreground">
                          You&apos;re all caught up.
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        setView("alerts");
                      }}
                      className="w-full border-t border-border px-4 py-3 text-center text-xs font-semibold text-primary hover:bg-accent"
                    >
                      View all notifications
                    </button>
                  </div>
                )}
              </div>
              <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                {initialsOf(me?.fullName)}
              </span>
            </div>
          </header>
          <main
            className={`mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-8 ${view === "submit" && !reportSubmitted ? "pb-28 lg:pb-8" : showBottomNav ? "pb-28 lg:pb-8" : "pb-8"}`}
          >
            {content}
          </main>
          {showBottomNav && (
            <nav
              aria-label="Reporter navigation"
              className="fixed inset-x-0 bottom-0 z-40 mx-auto grid h-18 w-full max-w-107.5 grid-cols-4 border-t border-border bg-background px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-1.75 lg:hidden"
            >
              {navItems.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setView(key)}
                  aria-current={view === key ? "page" : undefined}
                  className={`relative flex flex-col items-center justify-center gap-1 text-2.25 font-semibold transition-colors ${view === key ? "text-primary" : "text-muted-foreground"}`}
                >
                  {view === key && (
                    <span className="absolute -top-1.75 h-0.75 w-7.75 rounded-b bg-primary" />
                  )}
                  <span className="relative">
                    <Icon className="size-5.25" />
                    {key === "alerts" && unreadCount > 0 && (
                      <span className="absolute -right-1 -top-0.5 size-2.25 rounded-full border-2 border-background bg-destructive" />
                    )}
                  </span>
                  <span>{label}</span>
                </button>
              ))}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}