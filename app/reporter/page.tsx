"use client";

import { useState, type FormEvent } from "react";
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
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  Phone,
  Shield,
  ShieldCheck,
  Siren,
  TriangleAlert,
  UserRound,
  Users,
  Zap,
} from "lucide-react";

type View = "home" | "submit" | "track" | "reports" | "alerts" | "profile";
type IncidentStatus = "Reported" | "Acknowledged" | "Responding" | "Resolved";
type Report = {
  id: string;
  category: string;
  location: string;
  reporter: string;
  time: string;
  status: IncidentStatus;
};
type Notice = {
  type: string;
  title: string;
  description: string;
  time: string;
  unread: boolean;
  kind: "Emergency" | "Update";
  icon: typeof Activity;
};

const categoryMeta = [
  {
    name: "Medical Emergency",
    icon: HeartPulse,
    color: "bg-primary/10 text-primary",
    description: "Illness, injury, or urgent medical assistance",
  },
  {
    name: "Fire Incident",
    icon: Flame,
    color: "bg-destructive/10 text-destructive",
    description: "Fire, smoke, or possible gas leak",
  },
  {
    name: "Accident",
    icon: TriangleAlert,
    color: "bg-chart-3/10 text-chart-3",
    description: "Vehicle or workplace-related accidents",
  },
  {
    name: "Security Concern",
    icon: Shield,
    color: "bg-chart-2/10 text-chart-2",
    description: "Threats, suspicious activity, or violence",
  },
  {
    name: "Disaster-Related",
    icon: Zap,
    color: "bg-chart-5/10 text-chart-5",
    description: "Typhoon, earthquake, flood, or disaster",
  },
];

const initialReports: Report[] = [
  {
    id: "EMG-2025-1048",
    category: "Fire Incident",
    location: "Science Building, Room 204",
    reporter: "Maria Santos",
    time: "2 min ago",
    status: "Reported",
  },
  {
    id: "EMG-2025-1047",
    category: "Medical Emergency",
    location: "University Gymnasium",
    reporter: "Maria Santos",
    time: "8 min ago",
    status: "Responding",
  },
  {
    id: "EMG-2025-1046",
    category: "Security Concern",
    location: "Main Gate",
    reporter: "Maria Santos",
    time: "21 min ago",
    status: "Acknowledged",
  },
  {
    id: "EMG-2025-1045",
    category: "Accident",
    location: "Engineering Workshop",
    reporter: "Maria Santos",
    time: "44 min ago",
    status: "Resolved",
  },
  {
    id: "EMG-2025-1044",
    category: "Disaster-Related",
    location: "Admin Building",
    reporter: "Maria Santos",
    time: "1 hr ago",
    status: "Resolved",
  },
];

const initialNotices: Notice[] = [
  {
    type: "Status update",
    title: "Responder is on the way",
    description: "Unit 2 is approaching Science Building.",
    time: "2 min ago",
    unread: true,
    kind: "Update",
    icon: Activity,
  },
  {
    type: "Emergency alert",
    title: "Heavy rainfall advisory",
    description: "Avoid low-lying areas near the East Gate.",
    time: "18 min ago",
    unread: true,
    kind: "Emergency",
    icon: AlertTriangle,
  },
  {
    type: "Status update",
    title: "Report acknowledged",
    description: "Campus Security acknowledged EMG-2025-1049.",
    time: "22 min ago",
    unread: false,
    kind: "Update",
    icon: CheckCircle2,
  },
  {
    type: "Campus announcement",
    title: "Fire drill on Friday",
    description: "A campus-wide fire drill will begin at 9:00 AM.",
    time: "Yesterday",
    unread: false,
    kind: "Update",
    icon: Megaphone,
  },
];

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
  onSelect,
  expanded = false,
}: {
  report: Report;
  onSelect: () => void;
  expanded?: boolean;
}) {
  const category = categoryMeta.find((item) => item.name === report.category);
  const Icon = category?.icon ?? ClipboardList;
  const iconColor = category?.color ?? "bg-primary/10 text-primary";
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
          {report.id} · {report.time}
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
  const [view, setView] = useState<View>("home");
  const [reports, setReports] = useState<Report[]>(initialReports);
  const [activeReportId, setActiveReportId] = useState("EMG-2025-1048");
  const [step, setStep] = useState(1);
  const [selectedCategory, setSelectedCategory] = useState("Fire Incident");
  const [building, setBuilding] = useState("Science Building");
  const [landmark, setLandmark] = useState("Room 204");
  const [locationMessage, setLocationMessage] = useState("");
  const [description, setDescription] = useState(
    "There is smoke coming from the electrical panel at the back of Room 204. Everyone has evacuated the room. No injuries reported.",
  );
  const [photoName, setPhotoName] = useState("");
  const [confirmed, setConfirmed] = useState(true);
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [reportFilter, setReportFilter] = useState("All");
  const [noticeFilter, setNoticeFilter] = useState("All");
  const [notices, setNotices] = useState<Notice[]>(initialNotices);
  const [phone, setPhone] = useState("+63 917 555 0182");
  const [phoneDraft, setPhoneDraft] = useState(phone);
  const [editingPhone, setEditingPhone] = useState(false);

  const activeReport =
    reports.find((report) => report.id === activeReportId) ?? reports[0];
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

  const openReport = (report: Report) => {
    setActiveReportId(report.id);
    setView("track");
  };

  const startReport = (category = "Fire Incident") => {
    setSelectedCategory(category);
    setStep(1);
    setReportSubmitted(false);
    setConfirmed(true);
    setView("submit");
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
        setBuilding("Current location");
        setLandmark(
          `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`,
        );
        setLocationMessage("Your current coordinates have been added.");
      },
      () =>
        setLocationMessage(
          "Unable to access your location. Enter the location manually.",
        ),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const submitReport = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step < 4) {
      setStep((current) => current + 1);
      return;
    }
    const id = `EMG-2025-${String(Date.now()).slice(-4)}`;
    const newReport: Report = {
      id,
      category: selectedCategory,
      location: [building, landmark].filter(Boolean).join(", "),
      reporter: "Maria Santos",
      time: "Just now",
      status: "Reported",
    };
    setReports((current) => [newReport, ...current]);
    setActiveReportId(id);
    setReportSubmitted(true);
  };

  const updateNoticeRead = (index: number) => {
    setNotices((current) =>
      current.map((notice, itemIndex) =>
        itemIndex === index ? { ...notice, unread: false } : notice,
      ),
    );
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
  const unreadCount = notices.filter((notice) => notice.unread).length;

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
          onClick={() =>
            setNotices((current) =>
              current.map((notice) => ({ ...notice, unread: false })),
            )
          }
          className="text-xs font-semibold text-primary"
        >
          Mark all read
        </button>
      ) : (
        <span className="grid size-9.5 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
          MS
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
          MS
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block truncate text-xs">Maria Santos</strong>
          <span className="text-[10px] text-muted-foreground">
            Student reporter
          </span>
        </span>
      </div>
    </aside>
  );

  const content = (() => {
    if (view === "home") {
      return (
        <div className="space-y-6">
          <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Good morning,</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                Maria Santos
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

          <section className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-primary sm:items-center">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10">
              <Megaphone className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold">Campus Safety Advisory</h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-sm">
                Heavy rainfall expected this afternoon. Stay alert and avoid
                flooded areas.
              </p>
            </div>
            <ChevronRight className="mt-2 size-5 shrink-0 text-muted-foreground sm:mt-0" />
          </section>

          <section>
            <SectionTitle
              title="What happened?"
              subtitle="Choose an emergency type"
            />
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              {categoryMeta.map(({ name, icon: Icon, color }) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => startReport(name)}
                  className="flex min-h-26 flex-col items-start gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <span
                    className={`grid size-10 place-items-center rounded-xl ${color}`}
                  >
                    <Icon className="size-5" />
                  </span>
                  <strong className="text-xs leading-4">{name}</strong>
                </button>
              ))}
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
                  key={report.id}
                  report={report}
                  onSelect={() => openReport(report)}
                />
              ))}
            </div>
          </section>
        </div>
      );
    }

    if (view === "submit") {
      if (reportSubmitted) {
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
                {activeReportId}
              </strong>
              <span className="mt-1 block text-xs text-muted-foreground">
                Save this number for reference
              </span>
            </div>
            <div className="mt-4 flex w-full items-start gap-3 rounded-xl border border-chart-3/20 bg-chart-3/5 p-4 text-left text-chart-3">
              <Info className="mt-0.5 size-5 shrink-0" />
              <p className="text-xs leading-5">
                Stay in a safe location. A responder may contact you at +63 917
                555 0182.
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
                  {categoryMeta.map(
                    ({ name, icon: Icon, color, description: detail }) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setSelectedCategory(name)}
                        className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${selectedCategory === name ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:bg-accent"}`}
                      >
                        <span
                          className={`grid size-11 shrink-0 place-items-center rounded-xl ${color}`}
                        >
                          <Icon className="size-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <strong className="block text-sm">{name}</strong>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {detail}
                          </span>
                        </span>
                        <span
                          className={`grid size-5 place-items-center rounded-full border ${selectedCategory === name ? "border-primary bg-primary text-primary-foreground" : "border-input text-transparent"}`}
                        >
                          {selectedCategory === name && (
                            <Check className="size-3" />
                          )}
                        </span>
                      </button>
                    ),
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
                <div className="relative mt-5 grid h-48 place-items-center overflow-hidden rounded-xl bg-muted sm:h-56">
                  <div
                    className="absolute inset-0 opacity-60"
                    style={{
                      backgroundImage:
                        "linear-gradient(32deg, transparent 45%, var(--background) 46%, var(--background) 51%, transparent 52%), linear-gradient(125deg, transparent 54%, var(--background) 55%, var(--background) 60%, transparent 61%)",
                    }}
                  />
                  <MapPin className="relative size-10 fill-destructive text-destructive" />
                  <span className="absolute bottom-3 left-3 rounded-md bg-background px-2.5 py-1.5 text-xs font-semibold shadow-sm">
                    CHMSU Talisay Campus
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
                      <input
                        required
                        value={building}
                        onChange={(event) => setBuilding(event.target.value)}
                        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none"
                      />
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
                        onChange={(event) => setLandmark(event.target.value)}
                        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none"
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
                  <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-input bg-muted/30 px-5 py-7 text-center transition-colors hover:bg-accent">
                    <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
                      <Camera className="size-5" />
                    </span>
                    <strong className="text-sm">
                      {photoName || "Tap to add a photo"}
                    </strong>
                    <span className="text-xs text-muted-foreground">
                      JPG or PNG, up to 10 MB
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      className="sr-only"
                      onChange={(event) =>
                        setPhotoName(event.target.files?.[0]?.name ?? "")
                      }
                    />
                  </label>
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
                    ["Emergency type", selectedCategory, 1],
                    [
                      "Location",
                      [building, landmark].filter(Boolean).join(", "),
                      2,
                    ],
                    ["Description", description, 3],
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
                disabled={step === 4 && !confirmed}
                className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50 lg:max-w-xs ${step === 4 ? "bg-destructive hover:bg-destructive/90" : "bg-primary hover:bg-primary/90"}`}
              >
                {step === 4 ? (
                  <>
                    <Siren className="size-4" /> Submit Emergency Report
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
      const trackingSteps = [
        {
          title: "Reported",
          time: activeReport.id === "EMG-2025-1048" ? "10:42 AM" : "Just now",
          detail: "Your emergency report was submitted.",
        },
        {
          title: "Acknowledged",
          time: "10:44 AM",
          detail: "Campus Security reviewed your report.",
        },
        {
          title: "Responding",
          time: "10:47 AM",
          detail: "Responder is en route to your location.",
        },
        {
          title: "Resolved",
          time: "Pending",
          detail: "Incident will be marked resolved when safe.",
        },
      ];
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
          <section className="flex items-center gap-3 rounded-xl bg-primary p-4 text-primary-foreground">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-foreground/15">
              <Activity className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-primary-foreground/75">
                Response in progress
              </span>
              <strong className="mt-1 block text-sm">Help is on the way</strong>
            </span>
            <span className="text-[10px] text-primary-foreground/75">
              Updated now
            </span>
          </section>
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <SectionTitle title="Report progress" />
            <div className="mt-5">
              {trackingSteps.map((item, index) => {
                const complete =
                  index <
                  (activeReport.status === "Reported"
                    ? 1
                    : activeReport.status === "Acknowledged"
                      ? 2
                      : activeReport.status === "Responding"
                        ? 3
                        : 4);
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
                      {item.time}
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
                RR
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block text-sm">Renato Ramos</strong>
                <span className="mt-1 block text-xs text-muted-foreground">
                  Campus Security · Unit 2
                </span>
              </span>
              <a
                href="tel:+630345450529"
                aria-label="Call responder"
                className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"
              >
                <Phone className="size-4" />
              </a>
            </div>
          </section>
          <section className="rounded-xl border-l-4 border-primary bg-primary/5 p-4">
            <div className="flex items-center gap-2 text-primary">
              <Megaphone className="size-4" />
              <strong className="text-xs">Latest update · 10:48 AM</strong>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              “Unit 2 is approaching the Science Building. Please remain at the
              assembly area and do not re-enter.”
            </p>
          </section>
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
                key={report.id}
                report={report}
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
              onClick={() =>
                setNotices((current) =>
                  current.map((notice) => ({ ...notice, unread: false })),
                )
              }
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
              const index = notices.indexOf(notice);
              const Icon = notice.icon;
              return (
                <button
                  key={`${notice.title}-${notice.time}`}
                  type="button"
                  onClick={() => updateNoticeRead(index)}
                  className={`flex w-full items-start gap-3 border-b border-border p-4 text-left last:border-b-0 hover:bg-accent ${notice.unread ? "bg-primary/5" : "bg-card"}`}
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
                      {notice.time}
                    </span>
                  </span>
                  {notice.unread && (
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
            MS
          </span>
          <h2 className="mt-4 text-xl font-bold">Maria Santos</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Student · BS Information Technology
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
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPhoneDraft(phone);
                    setEditingPhone(false);
                  }}
                  className="rounded-lg border border-input px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPhone(phoneDraft);
                    setEditingPhone(false);
                  }}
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
                  maria.santos@chmsu.edu.ph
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
            className="flex w-full items-center gap-3 p-4 text-left hover:bg-accent"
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
          <header className="sticky top-0 z-20 hidden h-19 items-center justify-between border-b border-border bg-background/95 px-8 backdrop-blur lg:flex">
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
                Maria Santos · Talisay Campus
              </span>
              <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                MS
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
