"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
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
  Download,
  Edit3,
  Eye,
  FileBarChart,
  FileText,
  Flame,
  HeartPulse,
  MapPin,
  LogOut,
  Megaphone,
  MoreHorizontal,
  Moon,
  Phone,
  Plus,
  Search,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  Siren,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  adminProp,
  usersProp,
  IncidentProp,
  NotificationProp,
  StatsProp,
} from "@/hooks/types";
import {
  createCategory,
  createUser,
  deleteCategory,
  getAdmin,
  getCategories,
  getIncidents,
  getNotifications,
  getResponders,
  getStats,
  getUsers,
  logoutFunc,
  updateCategory,
  updateIncident,
  updateUser,
} from "@/hooks/action";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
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

const READ_KEY = "safecampus:admin-read-notices";

type AdminPage = "dashboard" | "users" | "categories" | "history" | "reports";
type Status = "Reported" | "Acknowledged" | "Responding" | "Resolved";
type Incident = {
  id: string;
  category: string;
  location: string;
  reporter: string;
  time: string;
  date: string;
  status: Status;
  description: string;
  // extra fields that come from the API
  _id?: string;
  createdAt?: string;
  reporterPhone?: string;
  assignedTo?: { _id: string; fullName: string } | null;
  updates?: { message: string; author: string; createdAt: string }[];
  photoUrl?: string | null;
  buildingId?: number | null;
};
type UserRecord = {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string;
  active: boolean;
};
type Label = "concern" | "accident" | "disaster";

type Category = {
  id: string;
  name: string;
  description: string;
  label: Label;
  active: boolean;
  icon: typeof HeartPulse;
  color: string;
};

type ApiCategory = {
  _id: string;
  categoryName: string;
  description: string;
  label: Label;
  status: "active" | "inactive";
};

const labelStyle: Record<Label, { icon: typeof HeartPulse; color: string }> = {
  concern: { icon: Shield, color: "bg-chart-2/10 text-chart-2" },
  accident: { icon: AlertTriangle, color: "bg-chart-3/10 text-chart-3" },
  disaster: { icon: Activity, color: "bg-chart-5/10 text-chart-5" },
};

const toCategory = (c: ApiCategory): Category => ({
  id: c._id,
  name: c.categoryName,
  description: c.description,
  label: c.label,
  active: c.status === "active",
  ...labelStyle[c.label],
});

const timeAgo = (iso: string) => {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return `${Math.floor(hrs / 24)} d ago`;
};

const formatMs = (ms: number) =>
  ms ? `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s` : "—";

// keeps the existing `incident.time` usage (table, CSV) working
const toIncident = (i: IncidentProp): Incident => ({
  ...i,
  time: timeAgo(i.createdAt),
});

const palette = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--destructive)",
  "var(--chart-5)",
];

const initialIncidents: Incident[] = [
  {
    id: "EMG-2025-1048",
    category: "Fire Incident",
    location: "Science Building, Room 204",
    reporter: "Maria Santos",
    time: "2 min ago",
    date: "2025-05-20",
    status: "Reported",
    description:
      "Smoke coming from the electrical panel at the back of Room 204. Everyone has evacuated. No injuries reported.",
  },
  {
    id: "EMG-2025-1047",
    category: "Medical Emergency",
    location: "University Gymnasium",
    reporter: "John Paul Reyes",
    time: "8 min ago",
    date: "2025-05-20",
    status: "Responding",
    description:
      "A student requested urgent medical assistance near the gymnasium.",
  },
  {
    id: "EMG-2025-1046",
    category: "Security Concern",
    location: "Main Gate",
    reporter: "Angela Cruz",
    time: "21 min ago",
    date: "2025-05-20",
    status: "Acknowledged",
    description: "A suspicious vehicle has been reported near the main gate.",
  },
  {
    id: "EMG-2025-1045",
    category: "Accident",
    location: "Engineering Workshop",
    reporter: "Carlo Mendoza",
    time: "44 min ago",
    date: "2025-05-20",
    status: "Resolved",
    description:
      "Minor workplace accident in the engineering workshop. First aid was provided.",
  },
  {
    id: "EMG-2025-1044",
    category: "Disaster-Related",
    location: "Admin Building",
    reporter: "Lea Villanueva",
    time: "1 hr ago",
    date: "2025-05-19",
    status: "Resolved",
    description:
      "Flooding was reported near the administration building after heavy rain.",
  },
];

const initialUsers: UserRecord[] = [
  {
    id: "USR-00281",
    name: "Maria Santos",
    email: "maria.santos@chmsu.edu.ph",
    role: "Reporter",
    phone: "+63 917 555 0182",
    active: true,
  },
  {
    id: "USR-00118",
    name: "Renato Ramos",
    email: "renato.ramos@chmsu.edu.ph",
    role: "Security",
    phone: "+63 918 441 6021",
    active: true,
  },
  {
    id: "USR-00042",
    name: "Angela Cruz",
    email: "angela.cruz@chmsu.edu.ph",
    role: "Reporter",
    phone: "+63 922 715 8094",
    active: false,
  },
  {
    id: "USR-00007",
    name: "Dr. Antonio Lopez",
    email: "antonio.lopez@chmsu.edu.ph",
    role: "Administrator",
    phone: "+63 917 200 1188",
    active: true,
  },
];

const initialCategories: Category[] = [
  {
    id: "CAT-001",
    name: "Medical Emergency",
    description: "Illness, injury, or urgent medical assistance",
    active: true,
    icon: HeartPulse,
    label: "concern",
    color: "bg-primary/10 text-primary",
  },
  {
    id: "CAT-002",
    name: "Fire Incident",
    description: "Fire, smoke, explosion, or gas leak",
    active: true,
    icon: Flame,
    color: "bg-destructive/10 text-destructive",
    label: "concern",
  },
  {
    id: "CAT-003",
    name: "Accident",
    description: "Vehicle or workplace-related accidents",
    active: true,
    icon: AlertTriangle,
    color: "bg-chart-3/10 text-chart-3",
    label: "concern",
  },
  {
    id: "CAT-004",
    name: "Security Concern",
    description: "Threats, suspicious activity, or violence",
    active: true,
    icon: Shield,
    color: "bg-chart-2/10 text-chart-2",
    label: "concern",
  },
  {
    id: "CAT-005",
    name: "Disaster-Related",
    description: "Typhoon, earthquake, flood, or disaster",
    active: false,
    icon: Activity,
    color: "bg-chart-5/10 text-chart-5",
    label: "concern",
  },
];

const navItems: { key: AdminPage; label: string; icon: typeof BarChart3 }[] = [
  { key: "dashboard", label: "Dashboard", icon: BarChart3 },
  { key: "users", label: "User Management", icon: Users },
  { key: "categories", label: "Emergency Categories", icon: Settings },
  { key: "history", label: "Incident History", icon: Clock3 },
  { key: "reports", label: "Generate Reports", icon: FileBarChart },
];

const monthlyChartData = [
  { month: "Dec", incidents: 42 },
  { month: "Jan", incidents: 58 },
  { month: "Feb", incidents: 46 },
  { month: "Mar", incidents: 72 },
  { month: "Apr", incidents: 65 },
  { month: "May", incidents: 88 },
];

const categoryChartData = [
  { name: "Medical", value: 32, share: "32%", color: "var(--chart-1)" },
  { name: "Security", value: 24, share: "24%", color: "var(--chart-2)" },
  { name: "Accident", value: 20, share: "20%", color: "var(--chart-3)" },
  { name: "Fire", value: 14, share: "14%", color: "var(--destructive)" },
  { name: "Disaster", value: 10, share: "10%", color: "var(--chart-5)" },
];

const reportPreviewChartData = [
  { name: "Medical Emergency", count: 16 },
  { name: "Security Concern", count: 12 },
  { name: "Accident", count: 10 },
  { name: "Fire Incident", count: 7 },
  { name: "Disaster-Related", count: 3 },
];

const statusClasses: Record<Status, string> = {
  Reported: "bg-destructive/10 text-destructive",
  Acknowledged: "bg-chart-3/10 text-chart-3",
  Responding: "bg-primary/10 text-primary",
  Resolved: "bg-chart-5/10 text-chart-5",
};

const statusDotClasses: Record<Status, string> = {
  Reported: "bg-destructive",
  Acknowledged: "bg-chart-3",
  Responding: "bg-primary",
  Resolved: "bg-chart-5",
};

function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold ${statusClasses[status]}`}
    >
      <span className={`size-1.5 rounded-full ${statusDotClasses[status]}`} />
      {status}
    </span>
  );
}

function PageTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
}

function DataTable({
  incidents,
  onOpen,
  categories,
  showDate = false,
}: {
  incidents: Incident[];
  onOpen: (incident: Incident) => void;
  categories: Category[];
  showDate?: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-205 border-collapse text-left text-xs">
          <thead className="bg-muted/60 text-[10px] uppercase tracking-wide text-muted-foreground">
            <tr>
              {showDate && <th className="px-4 py-3 font-semibold">Date</th>}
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
            {incidents.map((incident) => {
              const category =
                categories.find((item) => item.name === incident.category) ??
                initialCategories.find(
                  (item) => item.name === incident.category,
                );
              const Icon = category?.icon ?? Siren;
              return (
                <tr
                  key={incident._id ?? incident.id}
                  className="border-t border-border hover:bg-muted/30"
                >
                  {showDate && (
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {incident.date}
                    </td>
                  )}
                  <td className="whitespace-nowrap px-4 py-3 font-semibold">
                    {incident.id}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className={`grid size-8 place-items-center rounded-lg ${category?.color ?? "bg-primary/10 text-primary"}`}
                      >
                        <Icon className="size-4" />
                      </span>
                      {incident.category}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {incident.location}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                    {incident.reporter}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                    {incident.createdAt
                      ? timeAgo(incident.createdAt)
                      : incident.time}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={incident.status} />
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      aria-label={`View ${incident.id}`}
                      onClick={() => onOpen(incident)}
                      className="grid size-8 place-items-center rounded-lg border border-border text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    >
                      <Eye className="size-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {incidents.length === 0 && (
        <p className="p-8 text-center text-sm text-muted-foreground">
          No incidents match your filters.
        </p>
      )}
    </div>
  );
}

function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-70 grid place-items-center bg-foreground/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-2xl sm:p-6"
      >
        <header className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close dialog"
            className="grid size-9 place-items-center rounded-lg bg-muted text-foreground hover:bg-accent"
          >
            <X className="size-4" />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

export default function Page() {
  const [page, setPage] = useState<AdminPage>("dashboard");
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(
    null,
  );
  const [toast, setToast] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("All roles");
  const [userStatusFilter, setUserStatusFilter] = useState("All statuses");
  const [historySearch, setHistorySearch] = useState("");
  const [historyCategory, setHistoryCategory] = useState("All categories");
  const [historyStatus, setHistoryStatus] = useState("All statuses");
  const [historyStart, setHistoryStart] = useState("");
  const [historyEnd, setHistoryEnd] = useState("");
  const [adminData, setAdminData] = useState<adminProp | null>(null);
  const [userModal, setUserModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userForm, setUserForm] = useState({
    fullName: "",
    email: "",
    role: "Reporter",
    phoneNumber: "",
  });
  const [categoryModal, setCategoryModal] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null,
  );
  const [categoryForm, setCategoryForm] = useState({
    name: "",
    description: "",
    label: "concern" as Label,
    active: true,
  });
  const [deleteCategoryId, setDeleteCategoryId] = useState<string | null>(null);
  const [reportType, setReportType] = useState("Incident Summary Report");
  const [reportStart, setReportStart] = useState("");
  const [reportEnd, setReportEnd] = useState("");
  const [reportCategory, setReportCategory] = useState(
    "All emergency categories",
  );
  const [reportStatus, setReportStatus] = useState("All statuses");
  const [reportGenerated, setReportGenerated] = useState(false);
  const [responseUpdate, setResponseUpdate] = useState("");
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [selectedResponder, setSelectedResponder] = useState(""); // user id
  const [users, setUsers] = useState<usersProp[]>([]);
  const [stats, setStats] = useState<StatsProp | null>(null);
  const [responders, setResponders] = useState<usersProp[]>([]);
  const [nowLabel, setNowLabel] = useState("");
  const [announcements, setAnnouncements] = useState<NotificationProp[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const mapSectionRef = useRef<HTMLElement>(null);
  const [selectedBuildingId, setSelectedBuildingId] = useState<number | null>(
    null,
  );
  const [mapResetKey, setMapResetKey] = useState(0);
  const [focusBuildingId, setFocusBuildingId] = useState<number | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const [mapHighlightId, setMapHighlightId] = useState<string | undefined>();
  const { theme, setTheme } = useTheme();
  const router = useRouter();

  // one-time loads
  useEffect(() => {
    getAdmin().then((data) => setAdminData(data.data));
    getUsers().then((data) => setUsers(data.data));
    getCategories().then((res) => {
      if (res.success) setCategories(res.data.map(toCategory));
    });
    getResponders().then((res) => {
      if (res.success) setResponders(res.data);
    });
  }, []);

  // incidents + stats load now and refresh every 15s (real-time feed)
  useEffect(() => {
    const refresh = () => {
      getIncidents().then((res) => {
        if (!res.success) return;
        const list: Incident[] = res.data.map(toIncident);
        setIncidents(list);
        setSelectedIncident((current) =>
          current
            ? (list.find((i) => i._id === current._id) ?? current)
            : current,
        );
      });
      getStats().then((res) => {
        if (res.success) setStats(res.data);
      });
    };
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, []);

  // header clock (set after mount so server and client markup match)
  useEffect(() => {
    const tick = () =>
      setNowLabel(
        new Date().toLocaleString("en-PH", {
          dateStyle: "full",
          timeStyle: "short",
        }),
      );
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 60000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  // announcements for the notification bell (refresh every 30s) + saved read state
  useEffect(() => {
    const load = () =>
      getNotifications().then((res) => {
        if (res.success) setAnnouncements(res.data);
      });
    load();
    const timer = setInterval(load, 30000);
    const saved = setTimeout(() => {
      try {
        const raw = localStorage.getItem(READ_KEY);
        if (raw) setReadIds(JSON.parse(raw));
      } catch {
        // storage unavailable: everything just shows as unread
      }
    }, 0);
    return () => {
      clearInterval(timer);
      clearTimeout(saved);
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

  const userRows = useMemo(
    () =>
      users.filter((user) => {
        const query = userSearch.toLowerCase();
        const matchesSearch =
          !query ||
          [user.fullName, user.email, user._id, String(user.phoneNumber)].some(
            (value) => value.toLowerCase().includes(query),
          );
        const matchesRole =
          userRoleFilter === "All roles" || user.role === userRoleFilter;
        const matchesStatus =
          userStatusFilter === "All statuses" ||
          (userStatusFilter === "Active" ? user.status : !user.status);
        return matchesSearch && matchesRole && matchesStatus;
      }),
    [users, userSearch, userRoleFilter, userStatusFilter],
  );

  const historyRows = useMemo(
    () =>
      incidents.filter((incident) => {
        const query = historySearch.toLowerCase();
        const matchesSearch =
          !query ||
          [
            incident.id,
            incident.category,
            incident.location,
            incident.reporter,
          ].some((value) => value.toLowerCase().includes(query));
        const matchesCategory =
          historyCategory === "All categories" ||
          incident.category === historyCategory;
        const matchesStatus =
          historyStatus === "All statuses" || incident.status === historyStatus;
        const matchesStart = !historyStart || incident.date >= historyStart;
        const matchesEnd = !historyEnd || incident.date <= historyEnd;
        return (
          matchesSearch &&
          matchesCategory &&
          matchesStatus &&
          matchesStart &&
          matchesEnd
        );
      }),
    [
      incidents,
      historySearch,
      historyCategory,
      historyStatus,
      historyStart,
      historyEnd,
    ],
  );

  const reportRows = useMemo(
    () =>
      incidents.filter((incident) => {
        const matchesCategory =
          reportCategory === "All emergency categories" ||
          incident.category === reportCategory;
        const matchesStatus =
          reportStatus === "All statuses" || incident.status === reportStatus;
        const matchesStart = !reportStart || incident.date >= reportStart;
        const matchesEnd = !reportEnd || incident.date <= reportEnd;
        return matchesCategory && matchesStatus && matchesStart && matchesEnd;
      }),
    [incidents, reportCategory, reportStatus, reportStart, reportEnd],
  );

  // live chart data
  const liveCategoryData = (stats?.categories ?? []).map((c, i) => ({
    ...c,
    color: palette[i % palette.length],
  }));

  const reportChartData = Object.entries(
    reportRows.reduce<Record<string, number>>((acc, incident) => {
      acc[incident.category] = (acc[incident.category] ?? 0) + 1;
      return acc;
    }, {}),
  ).map(([name, count]) => ({ name, count }));

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  };

  // ---- campus map ----
  const activeIncidents = incidents.filter((i) => i.status !== "Resolved");
  // older incidents have no saved building, so try to match their location text
  const mapIncidents = activeIncidents
    .filter((i) => i._id)
    .map((i) => ({
      ...i,
      _id: i._id as string,
      buildingId: i.buildingId ?? guessBuildingId(i.location),
    }));
  const unpinnedCount = mapIncidents.filter((i) => !i.buildingId).length;
  const panelBuildingId = selectedIncident
    ? (selectedIncident.buildingId ?? guessBuildingId(selectedIncident.location))
    : null;

  const openIncidentById = (id: string) => {
    const found = incidents.find((i) => i._id === id);
    if (found) setSelectedIncident(found);
  };

  // "View on campus map": leave the panel, jump to the map, fly to the building
  const viewOnMap = (incident: Incident) => {
    const id = incident.buildingId ?? guessBuildingId(incident.location);
    setPage("dashboard");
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
      150,
    );
  };

  const pinToBuilding = async (value: string) => {
    if (!selectedIncident?._id) return;
    const res = await updateIncident(selectedIncident._id, {
      buildingId: value ? Number(value) : null,
    });
    if (!res.success) return notify(res.message);
    applyIncident(res.data);
    notify(value ? "Incident pinned on the map" : "Map pin removed");
  };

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
    // new reports nobody has acknowledged yet
    ...incidents
      .filter((i) => i.status === "Reported" && i._id)
      .map((i) => ({
        id: `i:${i._id}`,
        title: `New report: ${i.category}`,
        description: `${i.id} · ${i.location}`,
        time: i.createdAt ? timeAgo(i.createdAt) : "",
        icon: Siren,
        tone: "bg-destructive/10 text-destructive",
        onOpen: () => setSelectedIncident(i),
      })),
    // accounts waiting for approval
    ...users
      .filter((u) => !u.status)
      .map((u) => ({
        id: `u:${u._id}`,
        title: "Account awaiting approval",
        description: `${u.fullName} · ${u.role}`,
        time: "",
        icon: UserPlus,
        tone: "bg-chart-3/10 text-chart-3",
        onOpen: () => {
          setPage("users");
          setUserStatusFilter("Inactive");
          setUserSearch(u.fullName);
        },
      })),
    // announcements sent by security/admin
    ...announcements.slice(0, 5).map((a) => ({
      id: `n:${a._id}`,
      title: a.title,
      description: `${a.type} · ${a.createdBy}`,
      time: timeAgo(a.createdAt),
      icon: Megaphone,
      tone: "bg-primary/10 text-primary",
      onOpen: () => {},
    })),
  ];
  const unreadNotices = notices.filter((n) => !readIds.includes(n.id));

  const saveUser = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // add a new user
    if (!editingUserId) {
      const password = String(
        new FormData(e.currentTarget).get("password") ?? "",
      );
      const res = await createUser({ ...userForm, password });
      if (!res.success) return notify(res.message);
      setUsers((current) => [res.data, ...current]);
      setUserModal(false);
      getStats().then((r) => r.success && setStats(r.data));
      return notify("New user added successfully");
    }

    // edit an existing user
    const res = await updateUser(editingUserId, userForm);
    if (!res.success) return notify(res.message);

    setUsers((current) =>
      current.map((u) => (u._id === editingUserId ? res.data : u)),
    );
    setUserModal(false);
    setEditingUserId(null);
    notify("User updated successfully");
  };

  const openUserForm = (user?: UserRecord) => {
    setEditingUserId(user?.id ?? null);
    setUserForm(
      user
        ? {
            fullName: user.name,
            email: user.email,
            role: user.role,
            phoneNumber: user.phone,
          }
        : { fullName: "", email: "", role: "Reporter", phoneNumber: "" },
    );
    setUserModal(true);
  };

  const toggleUserStatus = async (user: usersProp) => {
    const res = await updateUser(user._id, { status: !user.status });
    if (!res.success) return notify(res.message);

    setUsers((current) =>
      current.map((u) => (u._id === user._id ? res.data : u)),
    );
    notify(
      `${user.fullName} account ${user.status ? "deactivated" : "activated"}`,
    );
  };

  const openCategoryForm = (category?: Category) => {
    setEditingCategoryId(category?.id ?? null);
    setCategoryForm(
      category
        ? {
            name: category.name,
            description: category.description,
            label: category.label,
            active: category.active,
          }
        : { name: "", description: "", label: "concern", active: true },
    );
    setCategoryModal(true);
  };

  const saveCategory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = {
      categoryName: categoryForm.name,
      description: categoryForm.description,
      label: categoryForm.label,
      status: categoryForm.active,
    };

    const res = editingCategoryId
      ? await updateCategory(editingCategoryId, payload)
      : await createCategory(payload);
    if (!res.success) return notify(res.message);

    const saved = toCategory(res.data);
    setCategories((current) =>
      editingCategoryId
        ? current.map((c) => (c.id === editingCategoryId ? saved : c))
        : [saved, ...current],
    );
    setCategoryModal(false);
    setEditingCategoryId(null);
    notify(
      editingCategoryId
        ? "Emergency category saved"
        : "Emergency category added",
    );
  };

  const toggleCategoryStatus = async (category: Category) => {
    const res = await updateCategory(category.id, { status: !category.active });
    if (!res.success) return notify(res.message);
    setCategories((current) =>
      current.map((c) => (c.id === category.id ? toCategory(res.data) : c)),
    );
    notify(`${category.name} ${category.active ? "deactivated" : "activated"}`);
  };

  const confirmDeleteCategory = async () => {
    if (!deleteCategoryId) return;
    const res = await deleteCategory(deleteCategoryId);
    if (!res.success) return notify(res.message);
    setCategories((current) =>
      current.filter((c) => c.id !== deleteCategoryId),
    );
    setDeleteCategoryId(null);
    notify("Category deleted");
  };

  // swaps an updated incident (from the API) into the list and the open panel
  const applyIncident = (raw: IncidentProp) => {
    const updated = toIncident(raw);
    setIncidents((current) =>
      current.map((i) => (i._id === updated._id ? updated : i)),
    );
    setSelectedIncident(updated);
  };

  const changeIncidentStatus = async (status: Status) => {
    if (!selectedIncident?._id) return;
    const res = await updateIncident(selectedIncident._id, { status });
    if (!res.success) return notify(res.message);
    applyIncident(res.data);
    getStats().then((r) => r.success && setStats(r.data));
    notify(`Incident marked as ${status}`);
  };

  const addIncidentUpdate = async () => {
    if (!selectedIncident?._id || !responseUpdate.trim()) return;
    const res = await updateIncident(selectedIncident._id, {
      update: responseUpdate,
    });
    if (!res.success) return notify(res.message);
    applyIncident(res.data);
    setResponseUpdate("");
    notify("Response update added");
  };

  const openAssignment = () => {
    setSelectedResponder(selectedIncident?.assignedTo?._id ?? "");
    setAssignmentOpen(true);
  };

  const assignResponder = async () => {
    if (!selectedIncident?._id || !selectedResponder) return;
    const res = await updateIncident(selectedIncident._id, {
      assignedTo: selectedResponder,
    });
    if (!res.success) return notify(res.message);
    applyIncident(res.data);
    setAssignmentOpen(false);
    notify("Responder assigned successfully");
  };

  const downloadCsv = () => {
    const header = [
      "Emergency ID",
      "Category",
      "Location",
      "Reporter",
      "Date",
      "Time",
      "Status",
    ];
    const rows = reportRows.map((incident) => [
      incident.id,
      incident.category,
      incident.location,
      incident.reporter,
      incident.date,
      incident.time,
      incident.status,
    ]);
    const csv = [header, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value).replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "safecampus-incident-report.csv";
    link.click();
    URL.revokeObjectURL(url);
    notify("CSV report downloaded");
  };

  const pageMeta: Record<AdminPage, { title: string; subtitle: string }> = {
    dashboard: {
      title: "Admin Dashboard",
      subtitle: "System performance and campus safety insights",
    },
    users: {
      title: "User Management",
      subtitle: "Manage system users, roles, and account access",
    },
    categories: {
      title: "Emergency Categories",
      subtitle: "Configure report types available to campus users",
    },
    history: {
      title: "Incident History",
      subtitle: "Search and review all recorded emergencies",
    },
    reports: {
      title: "Generate Reports",
      subtitle: "Build and export campus emergency reports",
    },
  };

  const renderDashboard = () => {
    const statCards = [
      {
        label: "Registered Users",
        value: stats?.totalUsers.toLocaleString() ?? "—",
        note: "All accounts",
        icon: Users,
        color: "bg-primary/10 text-primary",
      },
      {
        label: "Total Incidents",
        value: String(stats?.totalIncidents ?? "—"),
        note: `+${stats?.incidentsThisMonth ?? 0} this month`,
        icon: Siren,
        color: "bg-destructive/10 text-destructive",
      },
      {
        label: "Avg. Response Time",
        value: formatMs(stats?.avgResponseMs ?? 0),
        note: "Time to acknowledge",
        icon: Activity,
        color: "bg-chart-3/10 text-chart-3",
      },
      {
        label: "Resolution Rate",
        value: `${stats?.resolutionRate ?? 0}%`,
        note: "Resolved incidents",
        icon: CheckCircle2,
        color: "bg-chart-5/10 text-chart-5",
      },
    ];
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className="size-2 rounded-full bg-chart-5 ring-4 ring-chart-5/10" />{" "}
            Overview
          </div>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <CalendarDays className="size-4" /> {nowLabel}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {statCards.map(({ label, value, note, icon: Icon, color }) => (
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
        <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex min-h-17 items-center justify-between gap-3 border-b border-border px-4 sm:px-5">
              <div>
                <h3 className="text-sm font-bold">Incidents by month</h3>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Emergency reports over the last 6 months
                </p>
              </div>
              <button
                type="button"
                className="grid size-9 place-items-center rounded-lg hover:bg-accent"
                aria-label="Chart options"
              >
                <MoreHorizontal className="size-5" />
              </button>
            </div>
            <div className="h-62.5 w-full px-2 pb-3 pt-5 sm:px-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats?.monthly ?? []}
                  margin={{ top: 8, right: 8, bottom: 0, left: -22 }}
                >
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)" }}
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius)",
                      color: "var(--popover-foreground)",
                    }}
                  />
                  <Bar
                    dataKey="incidents"
                    name="Incidents"
                    fill="var(--chart-1)"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-4">
              <h3 className="text-sm font-bold">Incidents by category</h3>
              <p className="mt-1 text-[10px] text-muted-foreground">
                Distribution of all incidents
              </p>
            </div>
            <div className="flex flex-col items-center gap-5 p-5 sm:flex-row sm:justify-center">
              <div className="relative size-40 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={liveCategoryData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={70}
                      paddingAngle={2}
                      stroke="var(--card)"
                    >
                      {liveCategoryData.map((item) => (
                        <Cell key={item.name} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius)",
                        color: "var(--popover-foreground)",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <strong className="text-2xl">
                    {stats?.totalIncidents ?? 0}
                  </strong>
                  <span className="text-[10px] text-muted-foreground">
                    Total
                  </span>
                </div>
              </div>
              <div className="grid w-full grid-cols-2 gap-x-4 gap-y-2 sm:w-auto sm:grid-cols-1">
                {liveCategoryData.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center gap-2 text-[10px]"
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="flex-1 text-muted-foreground">
                      {item.name}
                    </span>
                    <strong>{item.share}</strong>
                  </div>
                ))}
                {liveCategoryData.length === 0 && (
                  <p className="text-[10px] text-muted-foreground">
                    No incidents yet.
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>
        <section
          ref={mapSectionRef}
          className="overflow-hidden rounded-xl border border-border bg-card"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
            <div>
              <h3 className="text-sm font-bold">Campus map</h3>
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
        <div className="flex items-end justify-between gap-3">
          <PageTitle
            title="Real-time Incident Feed"
            subtitle="Updates automatically as reports come in"
          />
          <button
            type="button"
            onClick={() => setPage("history")}
            className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-primary"
          >
            View all <ChevronRight className="size-4" />
          </button>
        </div>
        <DataTable
          incidents={incidents.slice(0, 4)}
          onOpen={setSelectedIncident}
          categories={categories}
        />
      </div>
    );
  };

  const renderUsers = () => (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageTitle
          title="All users"
          subtitle={`${users.length} registered accounts`}
        />
        <button
          type="button"
          onClick={() => {
            setUserForm({
              fullName: "",
              email: "",
              role: "Reporter",
              phoneNumber: "",
            });
            setEditingUserId(null);
            setUserModal(true);
          }}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <UserPlus className="size-4" /> Add user
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_170px_170px]">
        <label className="flex min-h-10 items-center gap-2 rounded-lg border border-input bg-card px-3 text-muted-foreground">
          <Search className="size-4 shrink-0" />
          <input
            value={userSearch}
            onChange={(event) => setUserSearch(event.target.value)}
            placeholder="Search by name, email, or ID..."
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
        <select
          value={userRoleFilter}
          onChange={(event) => setUserRoleFilter(event.target.value)}
          className="min-h-10 rounded-lg border border-input bg-card px-3 text-sm"
        >
          <option>All roles</option>
          <option>Reporter</option>
          <option>Security</option>
          <option>Administrator</option>
        </select>
        <select
          value={userStatusFilter}
          onChange={(event) => setUserStatusFilter(event.target.value)}
          className="min-h-10 rounded-lg border border-input bg-card px-3 text-sm"
        >
          <option>All statuses</option>
          <option>Active</option>
          <option>Inactive</option>
        </select>
      </div>
      <div className="hidden overflow-hidden rounded-xl border border-border bg-card md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-225 border-collapse text-left text-xs">
            <thead className="bg-muted/60 text-[10px] uppercase tracking-wide text-muted-foreground">
              <tr>
                {[
                  "User ID",
                  "Full Name",
                  "Email",
                  "Role",
                  "Contact Number",
                  "Account Status",
                  "Actions",
                ].map((heading) => (
                  <th key={heading} className="px-4 py-3 font-semibold">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {userRows.map((user) => (
                <tr key={user._id} className="border-t border-border">
                  <td className="px-4 py-3 font-semibold">{user._id}</td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-2">
                      <span className="grid size-8 place-items-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                        {user.fullName
                          .split(" ")
                          .map((part) => part[0])
                          .join("")
                          .slice(0, 2)}
                      </span>
                      <strong>{user.fullName}</strong>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {user.email}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold">
                      {user.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {user.phoneNumber}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1.5 text-[10px] font-semibold ${user.status ? "text-chart-5" : "text-muted-foreground"}`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${user.status ? "bg-chart-5" : "bg-muted-foreground"}`}
                      />
                      {user.status ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        aria-label={`Edit ${user.fullName}`}
                        onClick={() => {
                          setEditingUserId(user._id);
                          setUserForm({
                            fullName: user.fullName,
                            email: user.email,
                            role: user.role,
                            phoneNumber: String(user.phoneNumber),
                          });
                          setUserModal(true);
                        }}
                        className="grid size-8 place-items-center rounded-md border border-border hover:bg-accent"
                      >
                        <Edit3 className="size-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`${user.status ? "Deactivate" : "Activate"} ${user.fullName}`}
                        onClick={() => toggleUserStatus(user)}
                        className="grid size-8 place-items-center rounded-md border border-border hover:bg-accent"
                      >
                        {user.status ? (
                          <Shield className="size-4" />
                        ) : (
                          <Check className="size-4" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {userRows.length === 0 && (
          <p className="p-8 text-center text-sm text-muted-foreground">
            No users match your filters.
          </p>
        )}
      </div>
      <div className="grid gap-3 md:hidden">
        {userRows.map((user) => (
          <article
            key={user._id}
            className="rounded-xl border border-border bg-card p-4"
          >
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                {user.fullName
                  .split(" ")
                  .map((part) => part[0])
                  .join("")
                  .slice(0, 2)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm">{user.fullName}</strong>
                  <span
                    className={`text-[10px] font-semibold ${user.status ? "text-chart-5" : "text-muted-foreground"}`}
                  >
                    {user.status ? "Active" : "Inactive"}
                  </span>
                </div>
                <p className="mt-1 break-all text-xs text-muted-foreground">
                  {user.email}
                </p>
                <p className="mt-2 text-[10px] text-muted-foreground">
                  {user._id} · {user.role} · {user.phoneNumber}
                </p>
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingUserId(user._id);
                  setUserForm({
                    fullName: user.fullName,
                    email: user.email,
                    role: user.role,
                    phoneNumber: String(user.phoneNumber),
                  });
                  setUserModal(true);
                }}
                className="rounded-lg border border-border px-3 py-2 text-xs font-semibold"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => toggleUserStatus(user)}
                className="rounded-lg border border-border px-3 py-2 text-xs font-semibold"
              >
                {user.status ? "Deactivate" : "Activate"}
              </button>
            </div>
          </article>
        ))}
        {userRows.length === 0 && (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            No users match your filters.
          </p>
        )}
      </div>
    </div>
  );

  const renderCategories = () => (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageTitle
          title="Categories"
          subtitle={`${categories.length} emergency types configured`}
        />
        <button
          type="button"
          onClick={() => openCategoryForm()}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="size-4" /> Add category
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {categories.map((category) => {
          const Icon = category.icon;
          return (
            <article
              key={category.id}
              className="rounded-xl border border-border bg-card p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`grid size-10 place-items-center rounded-xl ${category.color}`}
                >
                  <Icon className="size-5" />
                </span>
                <span className="flex gap-1">
                  <button
                    type="button"
                    aria-label={`Edit ${category.name}`}
                    onClick={() => openCategoryForm(category)}
                    className="grid size-8 place-items-center rounded-lg border border-border hover:bg-accent"
                  >
                    <Edit3 className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${category.name}`}
                    onClick={() => setDeleteCategoryId(category.id)}
                    className="grid size-8 place-items-center rounded-lg border border-border text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </span>
              </div>
              <p className="mt-4 text-[10px] font-semibold uppercase text-muted-foreground">
                {category.label}
              </p>
              <h3 className="mt-1 text-sm font-bold">{category.name}</h3>
              <p className="mt-2 min-h-10 text-xs leading-5 text-muted-foreground">
                {category.description}
              </p>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                <span
                  className={`inline-flex items-center gap-1.5 text-[10px] font-semibold ${category.active ? "text-chart-5" : "text-muted-foreground"}`}
                >
                  <span
                    className={`size-1.5 rounded-full ${category.active ? "bg-chart-5" : "bg-muted-foreground"}`}
                  />
                  {category.active ? "Active" : "Inactive"}
                </span>
                <button
                  type="button"
                  onClick={() => toggleCategoryStatus(category)}
                  className="text-[10px] font-semibold text-primary"
                >
                  {category.active ? "Deactivate" : "Activate"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );

  const renderHistory = () => (
    <div className="space-y-5">
      <PageTitle
        title="All incidents"
        subtitle={`${historyRows.length} incidents shown · ${incidents.length} recorded`}
      />
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        <label className="flex min-h-10 items-center gap-2 rounded-lg border border-input bg-card px-3 text-muted-foreground sm:col-span-2 xl:col-span-1">
          <Search className="size-4 shrink-0" />
          <input
            value={historySearch}
            onChange={(event) => setHistorySearch(event.target.value)}
            placeholder="Search ID, location, reporter..."
            className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
        <label className="flex min-h-10 items-center gap-2 rounded-lg border border-input bg-card px-3">
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
          <input
            aria-label="Start date"
            type="date"
            value={historyStart}
            onChange={(event) => setHistoryStart(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-xs outline-none"
          />
        </label>
        <label className="flex min-h-10 items-center gap-2 rounded-lg border border-input bg-card px-3">
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
          <input
            aria-label="End date"
            type="date"
            value={historyEnd}
            onChange={(event) => setHistoryEnd(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-xs outline-none"
          />
        </label>
        <select
          value={historyCategory}
          onChange={(event) => setHistoryCategory(event.target.value)}
          className="min-h-10 rounded-lg border border-input bg-card px-3 text-xs"
        >
          <option>All categories</option>
          {categories.map((category) => (
            <option key={category.id}>{category.name}</option>
          ))}
        </select>
        <select
          value={historyStatus}
          onChange={(event) => setHistoryStatus(event.target.value)}
          className="min-h-10 rounded-lg border border-input bg-card px-3 text-xs"
        >
          <option>All statuses</option>
          {["Reported", "Acknowledged", "Responding", "Resolved"].map(
            (status) => (
              <option key={status}>{status}</option>
            ),
          )}
        </select>
        <button
          type="button"
          onClick={() => {
            setHistorySearch("");
            setHistoryCategory("All categories");
            setHistoryStatus("All statuses");
            setHistoryStart("");
            setHistoryEnd("");
          }}
          className="min-h-10 rounded-lg border border-input bg-card px-3 text-xs font-semibold hover:bg-accent sm:col-span-2 xl:col-span-1"
        >
          Clear filters
        </button>
      </div>
      <DataTable
        incidents={historyRows}
        onOpen={setSelectedIncident}
        categories={categories}
        showDate
      />
    </div>
  );

  const renderReports = () => {
    const resolved = reportRows.filter(
      (incident) => incident.status === "Resolved",
    ).length;
    return (
      <div className="space-y-5">
        <PageTitle
          title="Build a report"
          subtitle="Choose parameters, review the summary, and export your data."
        />
        <div className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
          <section className="rounded-xl border border-border bg-card p-5">
            <div className="mb-5 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <FileBarChart className="size-5" />
              </span>
              <div>
                <h3 className="text-sm font-bold">Report parameters</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Choose the data to include.
                </p>
              </div>
            </div>
            <div className="space-y-4">
              <label className="block space-y-2 text-xs font-semibold">
                Report type
                <select
                  value={reportType}
                  onChange={(event) => {
                    setReportType(event.target.value);
                    setReportGenerated(false);
                  }}
                  className="min-h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                >
                  <option>Incident Summary Report</option>
                  <option>Response Performance Report</option>
                  <option>Category Analysis</option>
                </select>
              </label>
              <label className="block space-y-2 text-xs font-semibold">
                Date range
                <span className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={reportStart}
                    onChange={(event) => {
                      setReportStart(event.target.value);
                      setReportGenerated(false);
                    }}
                    className="min-h-10 min-w-0 rounded-lg border border-input bg-background px-2 text-xs font-normal"
                  />
                  <input
                    type="date"
                    value={reportEnd}
                    onChange={(event) => {
                      setReportEnd(event.target.value);
                      setReportGenerated(false);
                    }}
                    className="min-h-10 min-w-0 rounded-lg border border-input bg-background px-2 text-xs font-normal"
                  />
                </span>
              </label>
              <label className="block space-y-2 text-xs font-semibold">
                Category
                <select
                  value={reportCategory}
                  onChange={(event) => {
                    setReportCategory(event.target.value);
                    setReportGenerated(false);
                  }}
                  className="min-h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                >
                  <option>All emergency categories</option>
                  {categories.map((category) => (
                    <option key={category.id}>{category.name}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-2 text-xs font-semibold">
                Status
                <select
                  value={reportStatus}
                  onChange={(event) => {
                    setReportStatus(event.target.value);
                    setReportGenerated(false);
                  }}
                  className="min-h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                >
                  <option>All statuses</option>
                  {["Reported", "Acknowledged", "Responding", "Resolved"].map(
                    (status) => (
                      <option key={status}>{status}</option>
                    ),
                  )}
                </select>
              </label>
              <button
                type="button"
                onClick={() => setReportGenerated(true)}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <Activity className="size-4" /> Generate preview
              </button>
            </div>
          </section>
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border p-5">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
                  Report preview
                </span>
                <h3 className="mt-1 text-lg font-bold">{reportType}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {reportStart || "Any start date"} –{" "}
                  {reportEnd || "Any end date"} · {reportCategory}
                </p>
              </div>
              <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <FileText className="size-5" />
              </span>
            </div>
            <div className="grid grid-cols-3 divide-x divide-border border-b border-border">
              <div className="p-4">
                <span className="block text-[10px] text-muted-foreground">
                  Total incidents
                </span>
                <strong className="mt-1 block text-xl font-bold">
                  {reportRows.length}
                </strong>
              </div>
              <div className="p-4">
                <span className="block text-[10px] text-muted-foreground">
                  Resolved
                </span>
                <strong className="mt-1 block text-xl font-bold">
                  {resolved}
                </strong>
              </div>
              <div className="p-4">
                <span className="block text-[10px] text-muted-foreground">
                  Resolution rate
                </span>
                <strong className="mt-1 block text-xl font-bold">
                  {reportRows.length
                    ? Math.round((resolved / reportRows.length) * 100)
                    : 0}
                  %
                </strong>
              </div>
            </div>
            <div className="p-5">
              <h4 className="text-sm font-bold">Incidents by category</h4>
              <div className="mt-4 h-57.5 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={reportChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 16, bottom: 4, left: 8 }}
                  >
                    <CartesianGrid stroke="var(--border)" horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={122}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 9, fill: "var(--muted-foreground)" }}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--muted)" }}
                      contentStyle={{
                        backgroundColor: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius)",
                        color: "var(--popover-foreground)",
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="Incidents"
                      radius={[0, 5, 5, 0]}
                      maxBarSize={22}
                    >
                      {reportChartData.map((item, index) => (
                        <Cell
                          key={item.name}
                          fill={palette[index % palette.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 p-4">
              <p className="text-[10px] text-muted-foreground">
                {reportGenerated
                  ? `${reportRows.length} records included in preview`
                  : "Adjust filters and generate a preview."}
              </p>
              <button
                type="button"
                onClick={downloadCsv}
                className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-input bg-card px-3 text-xs font-semibold hover:bg-accent"
              >
                <Download className="size-4" /> Export CSV
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  };

  const pageContent =
    page === "dashboard"
      ? renderDashboard()
      : page === "users"
        ? renderUsers()
        : page === "categories"
          ? renderCategories()
          : page === "history"
            ? renderHistory()
            : renderReports();

  return (
    <main className="min-h-screen bg-muted/40 text-foreground">
      <div className="mx-auto min-h-screen max-w-[1600px] bg-background shadow-xl shadow-foreground/5 lg:grid lg:grid-cols-[252px_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-screen flex-col bg-primary px-4 py-6 text-primary-foreground lg:flex">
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
            Administration Portal
          </p>
          <nav aria-label="Admin navigation" className="flex flex-col gap-1">
            {navItems.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setPage(key)}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors ${page === key ? "bg-primary-foreground text-primary" : "text-primary-foreground/75 hover:bg-primary-foreground/10 hover:text-primary-foreground"}`}
              >
                <Icon className="size-4.5" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="mt-auto border-t border-primary-foreground/15 pt-4">
            <div className="flex items-center gap-2 px-2">
              <span className="size-2 rounded-full bg-chart-5 ring-4 ring-chart-5/15" />
              <span>
                <strong className="block text-xs">System operational</strong>
                <small className="text-[10px] text-primary-foreground/60">
                  All services online
                </small>
              </span>
            </div>
            <div className="mt-4 flex items-center gap-3 rounded-xl bg-primary-foreground/10 p-3">
              <span className="grid size-9 place-items-center rounded-lg bg-primary-foreground/15 text-xs font-bold">
                {adminData?.fullName.slice(0, 2).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-xs">
                  {adminData?.fullName}
                </strong>
                <small className="text-[10px] text-primary-foreground/60">
                  System Administrator
                </small>
              </span>
              <button
                type="button"
                aria-label="Sign out"
                onClick={() => logoutFunc().then(() => router.replace("/"))}
                className="text-primary-foreground/70 hover:text-primary-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        </aside>
        <div className="min-w-0">
          <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
            <div className="flex h-17 items-center justify-between px-4 sm:px-6 lg:h-19 lg:px-8">
              <div className="flex items-center gap-3 lg:hidden">
                <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
                  <ShieldCheck className="size-5" />
                </span>
                <span>
                  <strong className="block text-sm">SafeCampus</strong>
                  <small className="text-[9px] text-muted-foreground">
                    Administration Portal
                  </small>
                </span>
              </div>
              <div className="hidden lg:block">
                <h1 className="text-lg font-bold tracking-tight">
                  {pageMeta[page].title}
                </h1>
                <p className="mt-1 text-xs text-muted-foreground">
                  {pageMeta[page].subtitle}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  {adminData?.fullName}
                </span>
                <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {adminData?.fullName.slice(0, 2).toUpperCase()}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setTheme((theme) => (theme === "light" ? "dark" : "light"))
                  }
                  aria-label="Toggle light and dark theme"
                  className="grid size-9 place-items-center rounded-lg border border-border bg-card hover:bg-accent"
                >
                  {theme === "light" ? (
                    <Moon className="size-4" />
                  ) : (
                    <Sun className="size-4" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Sign out"
                  onClick={() => logoutFunc().then(() => router.replace("/"))}
                  className="grid size-9 place-items-center rounded-lg border border-border bg-card hover:bg-accent lg:hidden"
                >
                  <LogOut className="size-4" />
                </button>
                <div ref={notifRef} className="relative">
                  <button
                    type="button"
                    aria-label="Notifications"
                    aria-expanded={notifOpen}
                    onClick={() => setNotifOpen((open) => !open)}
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
                      className="absolute right-0 top-11 z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-border bg-card shadow-xl"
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
              </div>
            </div>
            <nav
              aria-label="Admin navigation"
              className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden"
            >
              {navItems.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPage(key)}
                  className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${page === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}
                >
                  <Icon className="size-4" />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
          </header>
          <div className="mx-auto max-w-350 p-4 sm:p-6 lg:p-8">
            <div className="mb-5 lg:hidden">
              <PageTitle
                title={pageMeta[page].title}
                subtitle={pageMeta[page].subtitle}
              />
            </div>
            {pageContent}
          </div>
        </div>
      </div>

      {userModal && (
        <Modal
          title={editingUserId ? "Edit User" : "Add New User"}
          close={() => setUserModal(false)}
        >
          <form onSubmit={saveUser} className="space-y-4">
            <label className="block space-y-2 text-xs font-semibold">
              Full name
              <input
                required
                value={userForm.fullName}
                onChange={(event) =>
                  setUserForm((current) => ({
                    ...current,
                    fullName: event.target.value,
                  }))
                }
                placeholder="Enter full name"
                className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
              />
            </label>
            <label className="block space-y-2 text-xs font-semibold">
              Role
              <select
                value={userForm.role}
                onChange={(event) =>
                  setUserForm((current) => ({
                    ...current,
                    role: event.target.value,
                  }))
                }
                className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
              >
                <option>Reporter</option>
                <option>Security</option>
                <option>Administrator</option>
              </select>
            </label>
            <label className="block space-y-2 text-xs font-semibold">
              University email
              <input
                required
                type="email"
                value={userForm.email}
                onChange={(event) =>
                  setUserForm((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                placeholder="name@chmsu.edu.ph"
                className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
              />
            </label>
            {!editingUserId && (
              <label className="block space-y-2 text-xs font-semibold">
                Password
                <input
                  required
                  type="password"
                  name="password"
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
                />
              </label>
            )}
            <label className="block space-y-2 text-xs font-semibold">
              Contact number
              <input
                required
                value={userForm.phoneNumber}
                onChange={(event) =>
                  setUserForm((current) => ({
                    ...current,
                    phoneNumber: event.target.value,
                  }))
                }
                placeholder="+63 9XX XXX XXXX"
                className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
              />
            </label>
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setUserModal(false)}
                className="min-h-10 rounded-lg border border-input px-4 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                {editingUserId ? "Save changes" : "Add user"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {categoryModal && (
        <Modal
          title={
            editingCategoryId
              ? "Edit Emergency Category"
              : "Add Emergency Category"
          }
          close={() => setCategoryModal(false)}
        >
          <form onSubmit={saveCategory} className="space-y-4">
            <label className="block space-y-2 text-xs font-semibold">
              Category name
              <input
                required
                value={categoryForm.name}
                onChange={(event) =>
                  setCategoryForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="Enter category name"
                className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
              />
            </label>
            <label className="block space-y-2 text-xs font-semibold">
              Description
              <textarea
                required
                rows={4}
                value={categoryForm.description}
                onChange={(event) =>
                  setCategoryForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                placeholder="Describe incidents included in this category"
                className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="block space-y-2 text-xs font-semibold">
              Label
              <select
                value={categoryForm.label}
                onChange={(event) =>
                  setCategoryForm((current) => ({
                    ...current,
                    label: event.target.value as Label,
                  }))
                }
                className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal"
              >
                <option value="concern">Concern</option>
                <option value="accident">Accident</option>
                <option value="disaster">Disaster</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={categoryForm.active}
                onChange={(event) =>
                  setCategoryForm((current) => ({
                    ...current,
                    active: event.target.checked,
                  }))
                }
                className="size-4 accent-primary"
              />{" "}
              Active category
            </label>
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setCategoryModal(false)}
                className="min-h-10 rounded-lg border border-input px-4 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                Save Category
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleteCategoryId && (
        <Modal title="Delete category?" close={() => setDeleteCategoryId(null)}>
          <p className="text-sm leading-6 text-muted-foreground">
            This removes the category from the admin list. Continue?
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteCategoryId(null)}
              className="min-h-10 rounded-lg border border-input px-4 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteCategory}
              className="min-h-10 rounded-lg bg-destructive px-4 text-sm font-semibold text-destructive-foreground"
            >
              Delete category
            </button>
          </div>
        </Modal>
      )}

      {selectedIncident && (
        <div
          className="fixed inset-0 z-60 bg-foreground/50"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedIncident(null);
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Incident details"
            className="ml-auto flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-border bg-card shadow-2xl"
          >
            <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-5 py-4">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Incident details
                </span>
                <h2 className="mt-1 text-base font-bold">
                  {selectedIncident.id}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedIncident(null)}
                aria-label="Close details"
                className="grid size-9 place-items-center rounded-lg bg-muted hover:bg-accent"
              >
                <X className="size-4" />
              </button>
            </header>
            <div className="space-y-5 p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-12 place-items-center rounded-xl bg-destructive/10 text-destructive">
                  <Flame className="size-6" />
                </span>
                <div className="min-w-0">
                  <StatusBadge status={selectedIncident.status} />
                  <h3 className="mt-2 text-xl font-bold">
                    {selectedIncident.category}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Reported{" "}
                    {selectedIncident.createdAt
                      ? timeAgo(selectedIncident.createdAt)
                      : selectedIncident.time}
                  </p>
                </div>
              </div>
              <div className="relative h-48 overflow-hidden rounded-xl border border-border">
                <CampusMap3D
                  key={selectedIncident._id ?? selectedIncident.id}
                  incidents={[
                    {
                      ...selectedIncident,
                      _id: selectedIncident._id ?? selectedIncident.id,
                      buildingId: panelBuildingId,
                    },
                  ]}
                  selectedIncidentId={selectedIncident._id ?? selectedIncident.id}
                  selectedBuildingId={panelBuildingId}
                  focusBuildingId={panelBuildingId}
                  focusKey={1}
                />
                {!panelBuildingId && (
                  <span className="pointer-events-none absolute inset-x-3 top-3 z-20 rounded-lg border border-border bg-card/95 px-2.5 py-1.5 text-center text-[10px] text-muted-foreground shadow-sm">
                    No building on the map yet. Choose one under “Pin on map”.
                  </span>
                )}
              </div>
              <section className="border-b border-border pb-4">
                <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Location
                </span>
                <p className="mt-1 text-sm font-semibold">
                  {selectedIncident.location}
                </p>
                <button
                  type="button"
                  onClick={() => viewOnMap(selectedIncident)}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary"
                >
                  <MapPin className="size-3.5" /> View on campus map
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
              </section>
              <section className="border-b border-border pb-4">
                <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Description
                </span>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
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
              <section className="flex items-center gap-3 rounded-xl bg-muted/50 p-3">
                <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
                  {selectedIncident.reporter
                    .split(" ")
                    .map((part) => part[0])
                    .join("")
                    .slice(0, 2)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] text-muted-foreground">
                    Reported by
                  </span>
                  <strong className="mt-0.5 block text-sm">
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
                    className="grid size-9 place-items-center rounded-lg border border-border bg-card text-primary"
                  >
                    <Phone className="size-4" />
                  </a>
                )}
              </section>
              <section>
                <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Update status
                </span>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(["Acknowledged", "Responding", "Resolved"] as Status[]).map(
                    (status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => changeIncidentStatus(status)}
                        className={`min-h-10 rounded-lg border px-2 text-xs font-semibold ${selectedIncident.status === status ? "border-primary bg-primary/5 text-primary" : "border-border hover:bg-accent"}`}
                      >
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
                onClick={openAssignment}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-primary/20 bg-primary/5 text-sm font-semibold text-primary"
              >
                <UserPlus className="size-4" /> Assign Responder
              </button>
              <section>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    Response updates
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {selectedIncident.updates?.length ?? 0} updates
                  </span>
                </div>
                <div className="mt-3 space-y-3">
                  {(selectedIncident.updates ?? []).map((update, index) => (
                    <p
                      key={`${update.createdAt}-${index}`}
                      className="border-l-2 border-primary pl-3 text-xs leading-5"
                    >
                      {update.message} · {update.author} ·{" "}
                      {timeAgo(update.createdAt)}
                    </p>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    value={responseUpdate}
                    onChange={(event) => setResponseUpdate(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addIncidentUpdate();
                      }
                    }}
                    placeholder="Add a response update..."
                    className="min-h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <button
                    type="button"
                    onClick={addIncidentUpdate}
                    aria-label="Send update"
                    className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground"
                  >
                    <Send className="size-4" />
                  </button>
                </div>
              </section>
            </div>
          </aside>
        </div>
      )}

      {assignmentOpen && (
        <Modal title="Assign Responder" close={() => setAssignmentOpen(false)}>
          <p className="mb-4 text-xs text-muted-foreground">
            Select an available responder for {selectedIncident?.id}.
          </p>
          <div className="space-y-2">
            {responders
              .filter((responder) => responder.status)
              .map((responder) => (
                <label
                  key={responder._id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${selectedResponder === responder._id ? "border-primary bg-primary/5" : "border-border"}`}
                >
                  <input
                    type="radio"
                    name="responder"
                    checked={selectedResponder === responder._id}
                    onChange={() => setSelectedResponder(responder._id)}
                    className="accent-primary"
                  />
                  <span className="grid size-9 place-items-center rounded-lg bg-primary/10 text-[10px] font-bold text-primary">
                    {responder.fullName
                      .split(" ")
                      .map((part) => part[0])
                      .join("")
                      .slice(0, 2)}
                  </span>
                  <span>
                    <strong className="block text-sm">
                      {responder.fullName}
                    </strong>
                    <span className="mt-1 block text-[10px] text-muted-foreground">
                      Security · {responder.phoneNumber}
                    </span>
                  </span>
                </label>
              ))}
            {responders.length === 0 && (
              <p className="text-xs text-muted-foreground">
                No security users yet.
              </p>
            )}
          </div>
          <div className="mt-5 flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setAssignmentOpen(false)}
              className="min-h-10 rounded-lg border border-input px-4 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={assignResponder}
              disabled={!selectedResponder}
              className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              Assign Responder
            </button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Currently assigned:{" "}
            {selectedIncident?.assignedTo?.fullName ?? "None"}
          </p>
        </Modal>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-90 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium text-card-foreground shadow-xl"
        >
          <CheckCircle2 className="size-4 text-chart-5" />
          {toast}
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
            className="ml-2 text-muted-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </main>
  );
}