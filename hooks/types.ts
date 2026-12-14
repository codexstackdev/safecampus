export type adminProp = {
  fullName: string;
  role: string;
};

export type usersProp = {
  _id: string;
  fullName: string;
  email: string;
  role: string;
  phoneNumber: number;
  status: boolean;
};

export type IncidentProp = {
  _id: string;
  id: string;
  category: string;
  categoryId: string | null;
  location: string;
  description: string;
  reporter: string;
  reporterPhone: string;
  status: "Reported" | "Acknowledged" | "Responding" | "Resolved";
  assignedTo: { _id: string; fullName: string } | null;
  createdAt: string;
  resolvedAt?: string | null;
  buildingId?: number | null;
  photoUrl?: string | null;
  date: string;
  updates: { message: string; author: string; createdAt: string }[];
};

export type StatsProp = {
  totalUsers: number;
  totalIncidents: number;
  incidentsThisMonth: number;
  avgResponseMs: number;
  resolutionRate: number;
  monthly: { month: string; incidents: number }[];
  categories: { name: string; value: number; share: string }[];
};

export type MeProp = {
  _id: string;
  fullName: string;
  role: "admin" | "reporter" | "security";
  email?: string;
  phoneNumber?: string;
};

export type NotificationProp = {
  _id: string;
  title: string;
  message: string;
  type: "Campus Safety Announcement" | "Emergency Alert" | "Weather Advisory";
  priority: "Normal" | "Urgent" | "Critical";
  audience: ("all" | "students" | "faculty")[];
  status: "draft" | "sent";
  createdBy: string;
  createdAt: string;
};