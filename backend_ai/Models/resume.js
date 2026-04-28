const mongoose = require('mongoose');

const ResumeSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref:"user",
        required: true
    },
    resume_name:{
        type: String,
        required: true
    },
    resume_text: {
        type: String,
        default: ""
    },
    job_desc:{
        type: String,
        required: true
    },
    score:{
        type: String,
        
    },
    feedback:{
        type: String,
    },
    role_analyses: [
        {
            role_title: { type: String, required: true },
            job_desc: { type: String, required: true },
            dimension_scores: {
                skills: { type: Number, default: 0 },
                experience: { type: Number, default: 0 },
                tools: { type: Number, default: 0 },
                domain: { type: Number, default: 0 },
                education: { type: Number, default: 0 }
            },
            overall_score: { type: Number, default: 0 },
            strengths: [{ type: String }],
            gaps: [{ type: String }],
            reasoning: { type: String, default: "" },
            recommendation: { type: String, default: "" }
        }
    ]
},{timestamps:true});


const resumeModel = mongoose.model("resume",ResumeSchema);
module.exports = resumeModel;