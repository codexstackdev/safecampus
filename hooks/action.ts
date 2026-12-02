const handleError = (error: any) => {
  return error instanceof Error ? error.message : "Something went wrong";
};

const headers = {
  "Content-Type": "application/json",
};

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
        body: JSON.stringify({fullName, email, password, phoneNumber})
    });
    const data = await req.json();
    if(!data.success) return { success: false, message: data.message};
    return data;
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}

export async function loginFunc(
  email: string,
  password: string,
) {
  try {
    const req = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers,
        body: JSON.stringify({email, password})
    });
    const data = await req.json();
    if(!data.success) return { success: false, message: data.message};
    return data;
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}
export async function logoutFunc() {
  try {
    const req = await fetch("/api/v1/auth/logout", {
        method: "POST",
        headers,
    });
    const data = await req.json();
    if(!data.success) return { success: false, message: data.message};
    return data;
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}
//end of auth

//admin
export async function getAdmin() {
  try {
    const req = await fetch("/api/v1/admin?type=me", {
        method: "GET",
        headers,
    });
    const data = await req.json();
    if(!data.success) return { success: false, message: data.message};
    return data;
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}

export async function getUsers() {
  try {
    const req = await fetch("/api/v1/admin?type=users", {
        method: "GET",
        headers,
    });
    const data = await req.json();
    if(!data.success) return { success: false, message: data.message};
    return data;
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}
export async function updateUser(
  id: string,
  updates: {
    fullName?: string;
    email?: string;
    role?: string;
    phoneNumber?: string | number;
    status?: boolean;
  },
) {
  try {
    const req = await fetch("/api/v1/admin", {
      method: "POST",
      headers,
      body: JSON.stringify({ id, ...updates }),
    });
    const data = await req.json();
    if (!data.success) return { success: false, message: data.message };
    return data;
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}
//end of admin

//category
export async function getCategories() {
  try {
    const req = await fetch("/api/v1/admin/categories", { method: "GET", headers });
    const data = await req.json();
    if (!data.success) return { success: false, message: data.message };
    return data;
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}

export async function createCategory(category: {
  categoryName: string;
  description: string;
  label: "concern" | "accident" | "disaster";
  status?: "active" | "inactive" | boolean;
}) {
  try {
    const req = await fetch("/api/v1/admin/categories", {
      method: "POST",
      headers,
      body: JSON.stringify(category),
    });
    const data = await req.json();
    if (!data.success) return { success: false, message: data.message };
    return data;
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}

export async function updateCategory(
  id: string,
  updates: {
    categoryName?: string;
    description?: string;
    label?: "concern" | "accident" | "disaster";
    status?: "active" | "inactive" | boolean;
  },
) {
  try {
    const req = await fetch("/api/v1/admin/categories", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ id, ...updates }),
    });
    const data = await req.json();
    if (!data.success) return { success: false, message: data.message };
    return data;
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}

export async function deleteCategory(id: string) {
  try {
    const req = await fetch(`/api/v1/admin/categories?id=${id}`, {
      method: "DELETE",
      headers,
    });
    const data = await req.json();
    if (!data.success) return { success: false, message: data.message };
    return data;
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}
//end of category