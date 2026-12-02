

export type adminProp = {
    fullName: string;
    role: string;
}

export type usersProp = {
    _id: string;
    email: string;
    fullName: string;
    phoneNumber: number;
    role: string;
    status: "verified" | "unverified";
}