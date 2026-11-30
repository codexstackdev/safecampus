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
//end of auth
