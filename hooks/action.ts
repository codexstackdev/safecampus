import { getSupabaseBrowser } from "@/lib/supabaseClient";

const handleError = (error: any) => {
  return error instanceof Error ? error.message : "Something went wrong";
};

const headers = {
  "Content-Type": "application/json",
};

async function request(url: string, method: string, body?: unknown) {
  try {
    const req = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await req.json();
    if (!data.success) return { success: false, message: data.message };
    return data;
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}

//auth
export async function registerFunc(
  fullName: string,
  email: string,
  password: string,
  phoneNumber: number,
) {
  try {
    const req = await fetch("/api/v1/auth/register", {
      method: "POST",
      headers,
      body: JSON.stringify({ fullName, email, password, phoneNumber }),
    });
    const data = await req.json();
    if (!data.success) return { success: false, message: data.message };
    return data;
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}

export async function loginFunc(email: string, password: string) {
  try {
    const req = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers,
      body: JSON.stringify({ email, password }),
    });
    const data = await req.json();
    if (!data.success) return { success: false, message: data.message };
    return data;
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}

// keep your own version of this one if your logout route differs
export const logoutFunc = () => request("/api/v1/auth/logout", "POST");
//end of auth

//admin
export const getAdmin = () => request("/api/v1/admin?type=me", "GET");

export const getUsers = () => request("/api/v1/admin?type=users", "GET");

// security users only (for the Assign Responder list)
export const getResponders = () =>
  request("/api/v1/admin?type=users&role=Security", "GET");

export const updateUser = (
  id: string,
  updates: {
    fullName?: string;
    email?: string;
    role?: string;
    phoneNumber?: string | number;
    status?: boolean;
  },
) => request("/api/v1/admin", "POST", { id, ...updates });

export const createUser = (p: {
  fullName: string;
  email: string;
  password: string;
  role: string;
  phoneNumber: string;
}) => request("/api/v1/admin/users", "POST", p);

export const getStats = () => request("/api/v1/admin/stats", "GET");
//end of admin

//categories
export const getCategories = () => request("/api/v1/admin/categories", "GET");

export const createCategory = (category: {
  categoryName: string;
  description: string;
  label: "concern" | "accident" | "disaster";
  status?: "active" | "inactive" | boolean;
}) => request("/api/v1/admin/categories", "POST", category);

export const updateCategory = (
  id: string,
  updates: {
    categoryName?: string;
    description?: string;
    label?: "concern" | "accident" | "disaster";
    status?: "active" | "inactive" | boolean;
  },
) => request("/api/v1/admin/categories", "PATCH", { id, ...updates });

export const deleteCategory = (id: string) =>
  request(`/api/v1/admin/categories?id=${id}`, "DELETE");
//end of categories

//incidents
export const getIncidents = () => request("/api/v1/incidents", "GET");

export const createIncident = (p: {
  categoryId: string;
  location: string;
  description: string;
  buildingId?: number;
  photoPath?: string;
}) => request("/api/v1/incidents", "POST", p);

export const updateIncident = (
  id: string,
  changes: {
    status?: string;
    assignedTo?: string | null;
    update?: string;
    buildingId?: number | null;
  },
) => request("/api/v1/incidents", "PATCH", { id, ...changes });
//end of incidents

//me (any logged-in role)
export const getMe = () => request("/api/v1/me", "GET");

export const updateMe = (phoneNumber: string) =>
  request("/api/v1/me", "PATCH", { phoneNumber });
//end of me

//notifications
export const getNotifications = () => request("/api/v1/notifications", "GET");

export const sendNotification = (p: {
  title: string;
  message: string;
  type: string;
  priority: string;
  audience: string[];
  status?: "draft" | "sent";
}) => request("/api/v1/notifications", "POST", p);
//end of notifications

//photos
export async function uploadIncidentPhoto(file: File) {
  try {
    const signed = await request("/api/v1/uploads", "POST", {
      fileName: file.name,
      contentType: file.type,
      size: file.size,
    });
    if (!signed.success) return signed;

    const { bucket, path, token } = signed.data;
    const { error } = await getSupabaseBrowser()
      .storage.from(bucket)
      .uploadToSignedUrl(path, token, file, { contentType: file.type });
    if (error) return { success: false, message: error.message };

    return { success: true, data: { path } };
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}
//end of photos