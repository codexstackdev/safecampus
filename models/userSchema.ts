import mongoose from "mongoose";


const userSchema = new mongoose.Schema({
    fullName: {type:String, required: true, trim: true},
    email: {type:String, required: true, trim: true},
    role: {type:String, enum: ['reporter', 'security', 'admin'], default: 'reporter'},
    status: {type:String, enum: ['verified', 'unverified'], default: "unverified"},
    password: {type:String, required: true, trim:true},
    phoneNumber: {type:Number, required: true}
}, {timestamps: true});

const userModel = mongoose.models.users || mongoose.model("users", userSchema);

export default userModel;