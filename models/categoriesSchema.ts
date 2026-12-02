import mongoose from "mongoose";


const categoriesSchema = new mongoose.Schema({
    categoryName: {type:String, required: true, trim: true},
    description: {type:String, required: true, trim: true},
    label: {type:String, enum: ['concern', 'accident', 'disaster'], required: true},
    status: {type:String, enum: ['active', 'inactive'], default: 'inactive'},
    createdBy: {type: mongoose.Schema.Types.ObjectId, required: true, ref: 'users'}
}, {timestamps: true});


const categoryModel = mongoose.models.categories || mongoose.model("categories", categoriesSchema);

export default categoryModel;