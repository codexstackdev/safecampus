import { connectDB } from "@/lib/connect";
import userModel from "@/models/userSchema";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";



export async function POST(req:NextRequest){
    const { fullName, email, password, phoneNumber } = await req.json()
    try {
        if(!fullName || !email || !password || !phoneNumber) return NextResponse.json({success: false, message: "Invalid parameters"}, {status: 400});
        await connectDB();
        const user = await userModel.findOne({email});
        if(user) return NextResponse.json({success: false, message: "Someone is already using this email"}, {status: 400});
        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = new userModel({fullName, email, password: hashedPassword, phoneNumber});
        await newUser.save();
        return NextResponse.json({success: true, message: "Registered successfully"}, {status: 200})
    } catch (error) {
        const err = error instanceof Error ? error.message : "Server Unreachable";
        return NextResponse.json({success: false, message: err}, {status: 500});
    }
}