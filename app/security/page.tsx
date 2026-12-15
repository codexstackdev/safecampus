"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  ClipboardList,
  Flame,
  HeartPulse,
  MapPin,
  Megaphone,
  MoreHorizontal,
  Phone,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Siren,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { IncidentProp, MeProp, NotificationProp } from "@/hooks/types";
import {
  getIncidents,
  getMe,
  getNotifications,
  logoutFunc,
  sendNotification,
  updateIncident,
} from "@/hooks/action";
import {
  CAMPUS_BUILDINGS,
  buildingById,
  guessBuildingId,
} from "@/lib/campus";

// three.js can only run in the browser
const CampusMap3D = dynamic(() => import("@/app/components/CampusMap3D"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-xs text-muted-foreground">
      Loading campus map…
    </div>
  ),
});

type SecurityTab = "dashboard" | "assignments" | "announcement";
type IncidentStatus = "Reported" | "Acknowledged" | "Responding" | "Resolved";
type SecurityIncident = IncidentProp;

const navItems = [
  { id: "dashboard" as const, label: "Live Monitoring", icon: BarChart3 },
  { id: "assignments" as const, label: "My Assignments", icon: ClipboardList },
  { id: "announcement" as const, label: "Send Notification", icon: Megaphone },
];

const statusStyles: Record<IncidentStatus, string> = {
  Reported: "bg-destructive/10 text-destructive",
  Acknowledged: "bg-chart-3/10 text-chart-3",
  Responding: "bg-primary/10 text-primary",
  Resolved: "bg-chart-5/10 text-chart-5",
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

const READ_KEY = "safecampus:security-read-notices";

const manilaDay = (value: string | number) =>
  new Date(value).toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });

const categoryIcon = (category: string) =>
  category.includes("Fire")
    ? Flame
    : category.includes("Medical")
      ? HeartPulse
      : category.includes("Security")
        ? Shield
        : AlertTriangle;

function StatusBadge({ status }: { status: IncidentStatus }) {
  const dotStyles: Record<IncidentStatus, string> = {
    Reported: "bg-destructive",
    Acknowledged: "bg-chart-3",
    Responding: "bg-primary",
    Resolved: "bg-chart-5",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[status]}`}
    >
      <span className={`size-1.5 rounded-full ${dotStyles[status]}`} />
      {status}
    </span>
  );
}

function PageHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
}

export default function SecurityPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<SecurityTab>("dashboard");
  const [incidents, setIncidents] = useState<SecurityIncident[]>([]);
  const [selectedIncident, setSelectedIncident] =
    useState<SecurityIncident | null>(null);
  const [me, setMe] = useState<MeProp | null>(null);
  const [announcements, setAnnouncements] = useState<NotificationProp[]>([]);
  const [now, setNow] = useState(0);
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState("");
  const [responseUpdate, setResponseUpdate] = useState("");
  const [selectedBuildingId, setSelectedBuildingId] = useState<number | null>(
    null,
  );
  const [mapResetKey, setMapResetKey] = useState(0);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const [focusBuildingId, setFocusBuildingId] = useState<number | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const [mapHighlightId, setMapHighlightId] = useState<string | undefined>();
  const mapSectionRef = useRef<HTMLElement>(null);
  const [sending, setSending] = useState(false);
  const [notificationTitle, setNotificationTitle] = useState(
    "Heavy Rainfall Advisory",
  );
  const [notificationMessage, setNotificationMessage] = useState(
    "Heavy rainfall is expected this afternoon. Please remain indoors when possible and avoid low-lying areas near the East Gate.",
  );
  const [notificationType, setNotificationType] = useState(
    "Campus Safety Announcement",
  );
  const [priority, setPriority] = useState("Normal");
  const [audience, setAudience] = useState({
    all: true,
    students: false,
    faculty: false,
  });

  // who is logged in (one time)
  useEffect(() => {
    getMe().then((res) => {
      if (res.success) setMe(res.data);
    });
  }, []);

  // incidents + announcements load now and refresh every 15s
  useEffect(() => {
    const refresh = () => {
      getIncidents().then((res) => {
        if (!res.success) return;
        const list: SecurityIncident[] = res.data;
        setIncidents(list);
        setSelectedIncident((current) =>
          current
            ? (list.find((i) => i._id === current._id) ?? current)
            : current,
        );
      });
      getNotifications().then((res) => {
        if (res.success) setAnnouncements(res.data);
      });
    };
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, []);

  // clock (also drives the "x min ago" labels)
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 30000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  // saved "read" state for the bell
  useEffect(() => {
    const saved = setTimeout(() => {
      try {
        const raw = localStorage.getItem(READ_KEY);
        if (raw) setReadIds(JSON.parse(raw));
      } catch {
        // storage unavailable: everything just shows as unread
      }
    }, 0);
    return () => clearTimeout(saved);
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

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  };

  const initials = (name?: string) =>
    (name ?? "")
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  const filteredIncidents = incidents.filter((incident) =>
    [incident.id, incident.category, incident.location, incident.reporter].some(
      (value) => value.toLowerCase().includes(search.toLowerCase()),
    ),
  );

  const activeIncidents = incidents.filter((i) => i.status !== "Resolved");
  // older incidents have no saved building, so try to match their location text
  const mapIncidents = activeIncidents.map((i) => ({
    ...i,
    buildingId: i.buildingId ?? guessBuildingId(i.location),
  }));
  const unpinnedCount = mapIncidents.filter((i) => !i.buildingId).length;
  const myAssignments = incidents.filter(
    (i) => me && i.assignedTo?._id === me._id,
  );
  const today = now ? manilaDay(now) : "";
  const resolvedToday = incidents.filter(
    (i) =>
      i.status === "Resolved" && i.resolvedAt && manilaDay(i.resolvedAt) === today,
  ).length;

  // ---- notification bell ----
  const markRead = (ids: string[]) => {
    const next = Array.from(new Set([...readIds, ...ids])).slice(-500);
    setReadIds(next);
    try {
      localStorage.setItem(READ_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const notices = [
    // new reports nobody has picked up yet
    ...incidents
      .filter(
        (i) =>
          i.status === "Reported" && !(me && i.assignedTo?._id === me._id),
      )
      .map((i) => ({
        id: `i:${i._id}`,
        title: `New report: ${i.category}`,
        description: `${i.id} · ${i.location}`,
        time: ago(i.createdAt),
        icon: Siren,
        tone: "bg-destructive/10 text-destructive",
        onOpen: () => setSelectedIncident(i),
      })),
    // incidents assigned to me that are still open
    ...myAssignments
      .filter((i) => i.status !== "Resolved")
      .map((i) => ({
        id: `a:${i._id}`,
        title: `Assigned to you: ${i.category}`,
        description: `${i.id} · ${i.location}`,
        time: ago(i.createdAt),
        icon: ClipboardList,
        tone: "bg-primary/10 text-primary",
        onOpen: () => {
          setActiveTab("assignments");
          setSelectedIncident(i);
        },
      })),
    // announcements
    ...announcements.slice(0, 5).map((a) => ({
      id: `n:${a._id}`,
      title: a.title,
      description: `${a.type} · ${a.createdBy}`,
      time: ago(a.createdAt),
      icon: Megaphone,
      tone: "bg-chart-3/10 text-chart-3",
      onOpen: () => setActiveTab("announcement"),
    })),
  ];
  const unreadNotices = notices.filter((n) => !readIds.includes(n.id));

  // swaps an updated incident (from the API) into the list and the open panel
  const applyIncident = (updated: SecurityIncident) => {
    setIncidents((current) =>
      current.map((i) => (i._id === updated._id ? updated : i)),
    );
    setSelectedIncident(updated);
  };

  // "View map": leave the panel, jump to the map and fly to the building
  const viewOnMap = (incident: SecurityIncident) => {
    const id = incident.buildingId ?? guessBuildingId(incident.location);
    setActiveTab("dashboard");
    setSelectedIncident(null);
    setMapHighlightId(incident._id);
    if (id) {
      setSelectedBuildingId(id);
      setFocusBuildingId(id);
      setFocusKey((key) => key + 1);
    } else {
      notify("No building saved for this incident yet. Choose one under “Pin on map”.");
    }
    window.setTimeout(
      () =>
        mapSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        }),
      120,
    );
  };

  const pinToBuilding = async (value: string) => {
    if (!selectedIncident) return;
    const res = await updateIncident(selectedIncident._id, {
      buildingId: value ? Number(value) : null,
    });
    if (!res.success) return notify(res.message);
    applyIncident(res.data);
    notify(value ? "Incident pinned on the map" : "Map pin removed");
  };

  const openIncidentById = (id: string) => {
    const found = incidents.find((i) => i._id === id);
    if (found) setSelectedIncident(found);
  };

  const updateIncidentStatus = async (status: IncidentStatus) => {
    if (!selectedIncident) return;
    const res = await updateIncident(selectedIncident._id, { status });
    if (!res.success) return notify(res.message);
    applyIncident(res.data);
    notify(`Incident marked as ${status}`);
  };

  const respondTo = async (incident: SecurityIncident) => {
    const res = await updateIncident(incident._id, { status: "Responding" });
    if (!res.success) return notify(res.message);
    setIncidents((current) =>
      current.map((i) => (i._id === res.data._id ? res.data : i)),
    );
    notify("Status updated to Responding");
  };

  const assignToMe = async () => {
    if (!selectedIncident || !me) return;
    const res = await updateIncident(selectedIncident._id, {
      assignedTo: me._id,
    });
    if (!res.success) return notify(res.message);
    applyIncident(res.data);
    notify("Incident assigned to you");
  };

  const addResponseUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedIncident || !responseUpdate.trim()) return;
    const res = await updateIncident(selectedIncident._id, {
      update: responseUpdate,
    });
    if (!res.success) return notify(res.message);
    applyIncident(res.data);
    setResponseUpdate("");
    notify("Response update added");
  };

  const postAnnouncement = async (status: "sent" | "draft") => {
    const picked = (Object.keys(audience) as (keyof typeof audience)[]).filter(
      (key) => audience[key],
    );
    if (picked.length === 0) return notify("Select at least one audience");
    if (!notificationTitle.trim() || !notificationMessage.trim())
      return notify("Title and message are required");

    setSending(true);
    const res = await sendNotification({
      title: notificationTitle,
      message: notificationMessage,
      type: notificationType,
      priority,
      audience: picked,
      status,
    });
    setSending(false);
    if (!res.success) return notify(res.message);

    if (status === "sent") setAnnouncements((current) => [res.data, ...current]);
    notify(status === "sent" ? "Campus announcement sent" : "Draft saved");
  };

  const submitAnnouncement = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    postAnnouncement("sent");
  };

  const pageDetails: Record<SecurityTab, { title: string; subtitle: string }> =
    {
      dashboard: {
        title: "Live Monitoring",
        subtitle: "Real-time campus emergency overview",
      },
      assignments: {
        title: "My Assignments",
        subtitle: "Emergencies assigned to you",
      },
      announcement: {
        title: "Send Notification",
        subtitle: "Broadcast alerts and campus safety announcements",
      },
    };

  const renderDashboard = () => {
    const stats = [
      {
        label: "Active Emergencies",
        value: String(activeIncidents.length),
        note: "Needs attention",
        icon: Siren,
        color: "bg-destructive/10 text-destructive",
      },
      {
        label: "Acknowledged",
        value: String(
          incidents.filter((i) => i.status === "Acknowledged").length,
        ),
        note: "Awaiting response",
        icon: CheckCircle2,
        color: "bg-chart-3/10 text-chart-3",
      },
      {
        label: "Responding",
        value: String(incidents.filter((i) => i.status === "Responding").length),
        note: "Units dispatched",
        icon: Activity,
        color: "bg-primary/10 text-primary",
      },
      {
        label: "Resolved Today",
        value: String(resolvedToday),
        note: "Since midnight",
        icon: ShieldCheck,
        color: "bg-chart-5/10 text-chart-5",
      },
    ];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className="size-2 rounded-full bg-chart-5 ring-4 ring-chart-5/10" />
            Live incident monitoring
          </div>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <CalendarDays className="size-4" />
            {now
              ? new Date(now).toLocaleString("en-PH", {
                  dateStyle: "full",
                  timeStyle: "short",
                })
              : ""}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(({ label, value, note, icon: Icon, color }) => (
            <article
              key={label}
              className="grid min-h-29.5 grid-cols-[44px_1fr] grid-rows-[auto_auto_auto] gap-x-3 rounded-xl border border-border bg-card p-4"
            >
              <span
                className={`row-span-3 grid size-11 place-items-center rounded-xl ${color}`}
              >
                <Icon className="size-5" />
              </span>
              <span className="text-xs text-muted-foreground">{label}</span>
              <strong className="mt-1 text-2xl font-bold tracking-tight">
                {value}
              </strong>
              <span className="mt-1 text-[10px] text-muted-foreground">
                {note}
              </span>
            </article>
          ))}
        </div>

        <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
          <section
            ref={mapSectionRef}
            className="overflow-hidden rounded-xl border border-border bg-card"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
              <div>
                <h2 className="text-sm font-bold">Campus map</h2>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Live location of active incidents
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMapResetKey((key) => key + 1);
                  setSelectedBuildingId(null);
                  setMapHighlightId(undefined);
                }}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-input bg-background px-3 text-xs font-semibold hover:bg-accent"
              >
                <MapPin className="size-4" /> Recenter
              </button>
            </div>
            <div className="relative m-3 h-105 overflow-hidden rounded-lg border border-border sm:m-4 sm:h-125">
              <CampusMap3D
                incidents={mapIncidents}
                selectedIncidentId={selectedIncident?._id ?? mapHighlightId}
                selectedBuildingId={selectedBuildingId}
                resetKey={mapResetKey}
                focusBuildingId={focusBuildingId}
                focusKey={focusKey}
                onSelectIncident={openIncidentById}
                onSelectBuilding={setSelectedBuildingId}
              />
              {selectedBuildingId && buildingById(selectedBuildingId) && (
                <div className="absolute left-3 top-3 z-20 w-64 max-w-[calc(100%-1.5rem)] rounded-xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold text-muted-foreground">
                        Building {selectedBuildingId}
                      </span>
                      <strong className="mt-0.5 block text-xs leading-4">
                        {buildingById(selectedBuildingId)?.name}
                      </strong>
                      <span className="mt-1 block text-[10px] text-muted-foreground">
                        {buildingById(selectedBuildingId)?.function}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label="Close building details"
                      onClick={() => setSelectedBuildingId(null)}
                      className="grid size-6 shrink-0 place-items-center rounded-md hover:bg-accent"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                  <div className="mt-3 space-y-1.5 border-t border-border pt-2">
                    {mapIncidents
                      .filter((i) => i.buildingId === selectedBuildingId)
                      .map((i) => (
                        <button
                          type="button"
                          key={i._id}
                          onClick={() => openIncidentById(i._id)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg bg-muted/60 px-2 py-1.5 text-left text-[10px] hover:bg-accent"
                        >
                          <span className="min-w-0 truncate font-semibold">
                            {i.category}
                          </span>
                          <StatusBadge status={i.status} />
                        </button>
                      ))}
                    {mapIncidents.filter(
                      (i) => i.buildingId === selectedBuildingId,
                    ).length === 0 && (
                      <p className="text-[10px] text-muted-foreground">
                        No active incidents here.
                      </p>
                    )}
                  </div>
                </div>
              )}
              {unpinnedCount > 0 && (
                <span className="absolute right-3 top-3 z-20 max-w-56 rounded-lg border border-border bg-card/95 px-2.5 py-1.5 text-[10px] text-muted-foreground shadow-sm">
                  {unpinnedCount} incident(s) aren&apos;t pinned. Open one and
                  choose a building under “Pin on map”.
                </span>
              )}
              <div className="absolute bottom-3 left-3 z-20 flex flex-wrap gap-3 rounded-lg border border-border bg-card/95 px-3 py-2 text-[10px] shadow-sm">
                <span className="flex items-center gap-1.5">
                  <i className="size-2 rounded-full bg-destructive" /> Reported
                </span>
                <span className="flex items-center gap-1.5">
                  <i className="size-2 rounded-full bg-chart-3" /> Acknowledged
                </span>
                <span className="flex items-center gap-1.5">
                  <i className="size-2 rounded-full bg-primary" /> Responding
                </span>
              </div>
              <span className="pointer-events-none absolute bottom-3 right-3 z-20 hidden rounded-md bg-card/90 px-2 py-1 text-[10px] text-muted-foreground sm:block">
                Drag to rotate · scroll to zoom · right-drag to pan
              </span>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
              <div>
                <h2 className="text-sm font-bold">Priority queue</h2>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Requires immediate action
                </p>
              </div>
              <span className="rounded-full bg-destructive/10 px-2.5 py-1 text-[10px] font-semibold text-destructive">
                {activeIncidents.length} active
              </span>
            </div>
            <div className="divide-y divide-border">
              {activeIncidents.slice(0, 3).map((incident, index) => (
                <button
                  type="button"
                  key={incident._id}
                  onClick={() => setSelectedIncident(incident)}
                  className="flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-muted/40"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-xs font-bold">
                    0{index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-xs">
                      {incident.category}
                    </strong>
                    <span className="mt-1 flex items-center gap-1 truncate text-[10px] text-muted-foreground">
                      <MapPin className="size-3 shrink-0" /> {incident.location}
                    </span>
                    <span className="mt-1 block text-[10px] text-muted-foreground">
                      {incident.id} · {ago(incident.createdAt)}
                    </span>
                  </span>
                  <StatusBadge status={incident.status} />
                </button>
              ))}
              {activeIncidents.length === 0 && (
                <p className="p-6 text-center text-xs text-muted-foreground">
                  Nothing in the queue.
                </p>
              )}
            </div>
          </section>
        </div>

        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:px-5">
            <div>
              <h2 className="text-sm font-bold">Real-time incident feed</h2>
              <p className="mt-1 text-[10px] text-muted-foreground">
                Latest reports from across campus
              </p>
            </div>
            <label className="flex h-9 min-w-45 items-center gap-2 rounded-lg border border-input bg-background px-3 text-muted-foreground">
              <Search className="size-4 shrink-0" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search incidents..."
                className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
              />
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-180 border-collapse text-left text-xs">
              <thead className="bg-muted/60 text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Emergency ID</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-4 py-3 font-semibold">Reporter</th>
                  <th className="px-4 py-3 font-semibold">Time</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filteredIncidents.map((incident) => (
                  <tr
                    key={incident._id}
                    className="border-t border-border hover:bg-muted/30"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-semibold">
                      {incident.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {incident.category}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {incident.location}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {incident.reporter}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {ago(incident.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={incident.status} />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        aria-label={`View ${incident.id}`}
                        onClick={() => setSelectedIncident(incident)}
                        className="grid size-8 place-items-center rounded-lg border border-border text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                      >
                        <MoreHorizontal className="size-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredIncidents.length === 0 && (
            <p className="p-8 text-center text-sm text-muted-foreground">
              No incidents match your search.
            </p>
          )}
        </section>
      </div>
    );
  };

  const renderAssignments = () => (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="size-2 rounded-full bg-chart-5 ring-4 ring-chart-5/10" />
          On duty · {me?.fullName ?? "Security Officer"}
        </div>
        <span className="text-xs text-muted-foreground">
          {myAssignments.filter((i) => i.status !== "Resolved").length} active
          assignments
        </span>
      </div>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {myAssignments.map((incident) => {
          const Icon = categoryIcon(incident.category);
          const urgent = incident.status === "Reported";
          return (
            <article
              className="rounded-xl border border-border bg-card p-4 sm:p-5"
              key={incident._id}
            >
              <div className="flex items-center justify-between gap-3">
                <span
                  className={`grid size-11 place-items-center rounded-xl ${urgent ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}
                >
                  <Icon className="size-5" />
                </span>
                <StatusBadge status={incident.status} />
              </div>
              <span className="mt-4 block text-[10px] font-medium text-muted-foreground">
                {incident.id} · {ago(incident.createdAt)}
              </span>
              <h2 className="mt-1 text-base font-bold">{incident.category}</h2>
              <p className="mt-2 flex items-start gap-2 text-xs text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                {incident.location}
              </p>
              <div className="mt-4 grid gap-2 border-t border-border pt-3 text-[10px] text-muted-foreground sm:grid-cols-2">
                <span className="flex items-center gap-1.5">
                  <Clock3 className="size-3.5" /> Response target: 3 min
                </span>
                <span className="flex items-center gap-1.5">
                  <UserRound className="size-3.5" /> {incident.reporter}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIncident(incident)}
                  className="inline-flex min-h-10 items-center justify-center rounded-lg border border-input px-3 text-xs font-semibold hover:bg-accent"
                >
                  View details
                </button>
                <button
                  type="button"
                  disabled={
                    incident.status === "Responding" ||
                    incident.status === "Resolved"
                  }
                  onClick={() => respondTo(incident)}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  <Activity className="size-4" /> Respond
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {myAssignments.length === 0 && (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <p className="text-sm font-semibold">No assignments yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Open an incident in Live Monitoring and tap “Assign to me”, or wait
            for an admin to assign one to you.
          </p>
        </div>
      )}
    </div>
  );

  const renderAnnouncement = () => (
    <div className="mx-auto max-w-3xl space-y-6">
      <form
        onSubmit={submitAnnouncement}
        className="space-y-5 rounded-xl border border-border bg-card p-4 sm:p-6"
      >
        <div className="flex items-center gap-3 border-b border-border pb-5">
          <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
            <Megaphone className="size-5" />
          </span>
          <div>
            <h2 className="text-sm font-bold">Create announcement</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Send timely information to the CHMSU community.
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-2 text-xs font-semibold">
            Notification type
            <select
              value={notificationType}
              onChange={(event) => setNotificationType(event.target.value)}
              className="min-h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
            >
              <option>Campus Safety Announcement</option>
              <option>Emergency Alert</option>
              <option>Weather Advisory</option>
            </select>
          </label>
          <label className="block space-y-2 text-xs font-semibold">
            Priority
            <select
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
              className="min-h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
            >
              <option>Normal</option>
              <option>Urgent</option>
              <option>Critical</option>
            </select>
          </label>
        </div>
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold">Audience</legend>
          <div className="grid gap-2 rounded-lg border border-border p-3 text-xs sm:grid-cols-3">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={audience.all}
                onChange={(event) =>
                  setAudience((current) => ({
                    ...current,
                    all: event.target.checked,
                  }))
                }
                className="accent-primary"
              />
              All campus users
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={audience.students}
                onChange={(event) =>
                  setAudience((current) => ({
                    ...current,
                    students: event.target.checked,
                  }))
                }
                className="accent-primary"
              />{" "}
              Students only
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={audience.faculty}
                onChange={(event) =>
                  setAudience((current) => ({
                    ...current,
                    faculty: event.target.checked,
                  }))
                }
                className="accent-primary"
              />{" "}
              Faculty & employees
            </label>
          </div>
        </fieldset>
        <label className="block space-y-2 text-xs font-semibold">
          Title
          <input
            required
            maxLength={80}
            value={notificationTitle}
            onChange={(event) => setNotificationTitle(event.target.value)}
            className="min-h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
          />
          <span className="block text-right text-[10px] font-normal text-muted-foreground">
            {notificationTitle.length} / 80 characters
          </span>
        </label>
        <label className="block space-y-2 text-xs font-semibold">
          Message
          <textarea
            required
            rows={6}
            value={notificationMessage}
            onChange={(event) => setNotificationMessage(event.target.value)}
            className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm font-normal"
          />
        </label>
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
          <button
            type="button"
            disabled={sending}
            onClick={() => postAnnouncement("draft")}
            className="min-h-10 rounded-lg border border-input px-4 text-xs font-semibold hover:bg-accent disabled:opacity-50"
          >
            Save draft
          </button>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Send className="size-4" />{" "}
            {sending ? "Sending..." : "Send notification"}
          </button>
        </div>
      </form>

      <section className="rounded-xl border border-border bg-card">
        <div className="border-b border-border px-4 py-4 sm:px-6">
          <h2 className="text-sm font-bold">Recent announcements</h2>
          <p className="mt-1 text-[10px] text-muted-foreground">
            Latest notifications sent to the campus
          </p>
        </div>
        <div className="divide-y divide-border">
          {announcements.slice(0, 5).map((item) => (
            <article key={item._id} className="p-4 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-sm">{item.title}</strong>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${item.priority === "Critical" ? "bg-destructive/10 text-destructive" : item.priority === "Urgent" ? "bg-chart-3/10 text-chart-3" : "bg-muted text-muted-foreground"}`}
                >
                  {item.priority}
                </span>
              </div>
              <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">
                {item.message}
              </p>
              <p className="mt-2 text-[10px] text-muted-foreground">
                {item.type} · {item.createdBy} · {ago(item.createdAt)}
              </p>
            </article>
          ))}
          {announcements.length === 0 && (
            <p className="p-6 text-center text-xs text-muted-foreground">
              No announcements sent yet.
            </p>
          )}
        </div>
      </section>
    </div>
  );

  return (
    <main className="min-h-screen bg-muted/40 text-foreground">
      <div className="mx-auto min-h-screen max-w-[1600px] bg-background shadow-xl shadow-foreground/5 lg:grid lg:grid-cols-[252px_minmax(0,1fr)]">
        <aside className="sticky top-0 z-20 hidden h-screen flex-col bg-primary px-4 py-6 text-primary-foreground lg:flex">
          <div className="flex items-center gap-3 border-b border-primary-foreground/15 px-2 pb-5">
            <span className="grid size-11 place-items-center rounded-xl bg-primary-foreground text-primary">
              <ShieldCheck className="size-6" />
            </span>
            <span>
              <strong className="block text-base font-bold">SafeCampus</strong>
              <small className="text-[9px] uppercase tracking-wide text-primary-foreground/65">
                CHMSU Emergency Response
              </small>
            </span>
          </div>
          <p className="px-3 pb-2 pt-6 text-[10px] font-bold uppercase tracking-[0.14em] text-primary-foreground/55">
            Security Response Center
          </p>
          <nav aria-label="Security navigation" className="flex flex-col gap-1">
            {navItems.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors ${activeTab === id ? "bg-primary-foreground text-primary" : "text-primary-foreground/75 hover:bg-primary-foreground/10 hover:text-primary-foreground"}`}
              >
                <Icon className="size-4.5" />
                <span>{label}</span>
                {id === "dashboard" && activeIncidents.length > 0 && (
                  <span className="ml-auto grid size-5 place-items-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                    {activeIncidents.length}
                  </span>
                )}
              </button>
            ))}
          </nav>
          <div className="mt-auto border-t border-primary-foreground/15 pt-4">
            <div className="flex items-center gap-2 px-2 pb-4">
              <span className="size-2 rounded-full bg-chart-5 ring-4 ring-chart-5/15" />
              <span>
                <strong className="block text-xs">System operational</strong>
                <small className="text-[10px] text-primary-foreground/60">
                  All services online
                </small>
              </span>
            </div>
            <div className="flex items-center gap-2 border-t border-primary-foreground/15 px-2 pt-4">
              <span className="grid size-9 place-items-center rounded-full bg-primary-foreground/15 text-xs font-bold">
                {initials(me?.fullName)}
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-xs">
                  {me?.fullName}
                </strong>
                <small className="text-[10px] text-primary-foreground/60">
                  Security Officer
                </small>
              </span>
              <button
                type="button"
                aria-label="Sign out"
                onClick={() => logoutFunc().then(() => router.replace("/"))}
                className="grid size-8 place-items-center rounded-lg hover:bg-primary-foreground/10"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
            <div className="flex min-h-17 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-3 lg:hidden">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
                  <ShieldCheck className="size-5" />
                </span>
                <span className="min-w-0">
                  <strong className="block text-sm">SafeCampus</strong>
                  <small className="block truncate text-[9px] text-muted-foreground">
                    Security Response Center
                  </small>
                </span>
              </div>
              <div className="hidden min-w-0 lg:block">
                <h1 className="truncate text-lg font-bold tracking-tight">
                  {pageDetails[activeTab].title}
                </h1>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {pageDetails[activeTab].subtitle}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  {me?.fullName}
                </span>
                <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {initials(me?.fullName)}
                </span>
                <div ref={notifRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((open) => !open)}
                    aria-label="Notifications"
                    aria-expanded={notifOpen}
                    className="relative grid size-9 place-items-center rounded-lg border border-border bg-card hover:bg-accent"
                  >
                    <Bell className="size-4" />
                    {unreadNotices.length > 0 && (
                      <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[9px] font-bold text-destructive-foreground">
                        {unreadNotices.length > 9 ? "9+" : unreadNotices.length}
                      </span>
                    )}
                  </button>
                  {notifOpen && (
                    <div
                      role="dialog"
                      aria-label="Notifications"
                      className="fixed inset-x-4 top-18 z-50 overflow-hidden rounded-xl border border-border bg-card shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-80"
                    >
                      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                        <div>
                          <strong className="text-sm">Notifications</strong>
                          <span className="ml-2 text-[10px] text-muted-foreground">
                            {unreadNotices.length} unread
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={unreadNotices.length === 0}
                          onClick={() => markRead(notices.map((n) => n.id))}
                          className="text-[11px] font-semibold text-primary disabled:opacity-40"
                        >
                          Mark all read
                        </button>
                      </div>
                      <div className="max-h-96 divide-y divide-border overflow-y-auto">
                        {notices.map((notice) => {
                          const NoticeIcon = notice.icon;
                          const unread = !readIds.includes(notice.id);
                          return (
                            <button
                              key={notice.id}
                              type="button"
                              onClick={() => {
                                markRead([notice.id]);
                                setNotifOpen(false);
                                notice.onOpen();
                              }}
                              className={`flex w-full items-start gap-3 p-3 text-left hover:bg-accent ${unread ? "bg-primary/5" : ""}`}
                            >
                              <span
                                className={`grid size-9 shrink-0 place-items-center rounded-lg ${notice.tone}`}
                              >
                                <NoticeIcon className="size-4" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <strong className="block truncate text-xs">
                                  {notice.title}
                                </strong>
                                <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                                  {notice.description}
                                </span>
                                {notice.time && (
                                  <span className="mt-1 block text-[10px] text-muted-foreground">
                                    {notice.time}
                                  </span>
                                )}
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
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => logoutFunc().then(() => router.replace("/"))}
                  aria-label="Sign out"
                  className="grid size-9 place-items-center rounded-lg border border-border bg-card hover:bg-accent lg:hidden"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
            <nav
              aria-label="Security navigation"
              className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden"
            >
              {navItems.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex min-h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors ${activeTab === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}
                >
                  <Icon className="size-4" />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
          </header>

          <div className="mx-auto max-w-350 p-4 sm:p-6 lg:p-8">
            <div className="mb-5 lg:hidden">
              <PageHeading
                title={pageDetails[activeTab].title}
                subtitle={pageDetails[activeTab].subtitle}
              />
            </div>
            {activeTab === "dashboard"
              ? renderDashboard()
              : activeTab === "assignments"
                ? renderAssignments()
                : renderAnnouncement()}
          </div>
        </div>
      </div>

      {selectedIncident && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-foreground/50"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedIncident(null);
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`Incident details for ${selectedIncident.id}`}
            className="h-full w-full max-w-xl overflow-y-auto border-l border-border bg-card shadow-2xl"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-border bg-card/95 p-4 backdrop-blur sm:p-5">
              <div>
                <span className="text-[10px] text-muted-foreground">
                  Incident details
                </span>
                <h2 className="mt-1 text-lg font-bold">
                  {selectedIncident.id}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedIncident(null)}
                aria-label="Close incident details"
                className="grid size-9 place-items-center rounded-lg bg-muted hover:bg-accent"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="space-y-5 p-4 sm:p-5">
              <section className="flex items-start gap-3">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
                  {selectedIncident.category.includes("Fire") ? (
                    <Flame className="size-6" />
                  ) : selectedIncident.category.includes("Medical") ? (
                    <HeartPulse className="size-6" />
                  ) : (
                    <AlertTriangle className="size-6" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <StatusBadge status={selectedIncident.status} />
                  <h3 className="mt-2 text-xl font-bold">
                    {selectedIncident.category}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Reported {ago(selectedIncident.createdAt)}
                  </p>
                </div>
              </section>
              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Location
                </span>
                <p className="mt-2 flex items-center gap-2 text-sm font-semibold">
                  <MapPin className="size-4 text-primary" />
                  {selectedIncident.location}
                </p>
                <button
                  type="button"
                  onClick={() => viewOnMap(selectedIncident)}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary"
                >
                  View on campus map <ChevronRight className="size-3.5" />
                </button>
                <label className="mt-3 block text-[10px] font-semibold text-muted-foreground">
                  Pin on map
                  <select
                    value={selectedIncident.buildingId ?? ""}
                    onChange={(event) => pinToBuilding(event.target.value)}
                    className="mt-1 min-h-9 w-full rounded-lg border border-input bg-background px-2 text-xs font-normal text-foreground"
                  >
                    <option value="">
                      {guessBuildingId(selectedIncident.location)
                        ? `Not saved (matched building ${guessBuildingId(selectedIncident.location)} from the location text)`
                        : "Not pinned"}
                    </option>
                    {CAMPUS_BUILDINGS.map((building) => (
                      <option key={building.id} value={building.id}>
                        {building.id}. {building.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <section className="space-y-2">
                <h3 className="text-xs font-semibold">Description</h3>
                <p className="text-sm leading-6 text-muted-foreground">
                  {selectedIncident.description}
                </p>
              </section>
              {selectedIncident.photoUrl && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold">Photo from the reporter</h3>
                  <a
                    href={selectedIncident.photoUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={selectedIncident.photoUrl}
                      alt="Photo attached to the report"
                      className="max-h-72 w-full rounded-xl border border-border object-cover"
                    />
                  </a>
                </section>
              )}
              <section className="flex items-center gap-3 rounded-xl border border-border p-4">
                <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {initials(selectedIncident.reporter)}
                </span>
                <span className="min-w-0 flex-1">
                  <small className="block text-[10px] text-muted-foreground">
                    Reported by
                  </small>
                  <strong className="mt-1 block text-sm">
                    {selectedIncident.reporter}
                  </strong>
                  <span className="text-[10px] text-muted-foreground">
                    {selectedIncident.reporterPhone || "No contact number"}
                  </span>
                </span>
                {selectedIncident.reporterPhone && (
                  <a
                    href={`tel:${selectedIncident.reporterPhone}`}
                    aria-label="Call reporter"
                    className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary"
                  >
                    <Phone className="size-4" />
                  </a>
                )}
              </section>
              <section className="space-y-3">
                <h3 className="text-xs font-semibold">Update status</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(["Acknowledged", "Responding", "Resolved"] as const).map(
                    (status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => updateIncidentStatus(status)}
                        className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${selectedIncident.status === status ? "border-primary bg-primary text-primary-foreground" : "border-input hover:bg-accent"}`}
                      >
                        {status === "Resolved" ? (
                          <CheckCircle2 className="size-4" />
                        ) : status === "Acknowledged" ? (
                          <Check className="size-4" />
                        ) : (
                          <Activity className="size-4" />
                        )}
                        {status}
                      </button>
                    ),
                  )}
                </div>
              </section>
              <p className="text-xs text-muted-foreground">
                Assigned responder:{" "}
                <strong className="text-foreground">
                  {selectedIncident.assignedTo?.fullName ?? "Not assigned"}
                </strong>
              </p>
              <button
                type="button"
                disabled={selectedIncident.assignedTo?._id === me?._id}
                onClick={assignToMe}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                <Users className="size-4" />{" "}
                {selectedIncident.assignedTo?._id === me?._id
                  ? "Assigned to you"
                  : "Assign to me"}
              </button>
              <section className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-xs font-semibold">Response updates</h3>
                  <span className="text-[10px] text-muted-foreground">
                    {selectedIncident.updates.length} updates
                  </span>
                </div>
                <div className="space-y-3 border-l border-border pl-4">
                  {selectedIncident.updates.map((update, index) => (
                    <div key={`${update.createdAt}-${index}`}>
                      <strong className="block text-xs">{update.message}</strong>
                      <span className="mt-1 block text-[10px] text-muted-foreground">
                        {ago(update.createdAt)} · {update.author}
                      </span>
                    </div>
                  ))}
                </div>
                <form className="flex gap-2" onSubmit={addResponseUpdate}>
                  <input
                    aria-label="Add a response update"
                    placeholder="Add a response update..."
                    value={responseUpdate}
                    onChange={(event) => setResponseUpdate(event.target.value)}
                    className="min-h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-xs"
                  />
                  <button
                    type="submit"
                    aria-label="Send response update"
                    className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground"
                  >
                    <Send className="size-4" />
                  </button>
                </form>
              </section>
            </div>
          </aside>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-60 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-xl"
        >
          <CheckCircle2 className="size-5 shrink-0 text-chart-5" />
          <span className="flex-1">{toast}</span>
          <button
            type="button"
            onClick={() => setToast("")}
            aria-label="Dismiss notification"
            className="grid size-7 place-items-center rounded-md hover:bg-accent"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </main>
  );
}