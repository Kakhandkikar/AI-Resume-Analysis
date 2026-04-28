const ResumeModel = require('../Models/resume');
const pdfParse = require("pdf-parse");
const fs = require("fs");
const { CohereClient } = require("cohere-ai");

const cohereApiKey = process.env.COHERE_API_KEY || "";
const cohere = cohereApiKey ? new CohereClient({ token: cohereApiKey }) : null;

const tokenize = (text) => (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);

const uniq = (arr) => [...new Set(arr)];

const overlapScore = (resumeTokens, jdTokens) => {
    if (!jdTokens.length) return 0;
    const resumeSet = new Set(resumeTokens);
    const matched = jdTokens.filter((t) => resumeSet.has(t)).length;
    return Math.min(100, Math.round((matched / jdTokens.length) * 100));
};

const computeLocalRoleAnalysis = ({ roleTitle, jobDesc, resumeText }) => {
    const resumeTokens = tokenize(resumeText);
    const jdTokens = uniq(tokenize(jobDesc));

    const segments = {
        skills: jdTokens.filter((t) => ["javascript", "react", "node", "python", "java", "sql", "mongodb", "aws", "docker", "kubernetes", "typescript"].includes(t)),
        experience: jdTokens.filter((t) => ["experience", "years", "senior", "lead", "junior", "project", "delivery", "ownership"].includes(t)),
        tools: jdTokens.filter((t) => ["git", "jira", "figma", "postman", "excel", "tableau", "powerbi", "jenkins", "github"].includes(t)),
        domain: jdTokens.filter((t) => ["finance", "healthcare", "ecommerce", "saas", "retail", "education", "banking", "ai", "ml"].includes(t)),
        education: jdTokens.filter((t) => ["btech", "bachelor", "master", "degree", "certification", "certified"].includes(t))
    };

    const dimension_scores = {
        skills: overlapScore(resumeTokens, segments.skills.length ? segments.skills : jdTokens.slice(0, Math.max(1, Math.floor(jdTokens.length / 4)))),
        experience: overlapScore(resumeTokens, segments.experience.length ? segments.experience : jdTokens.slice(0, Math.max(1, Math.floor(jdTokens.length / 4)))),
        tools: overlapScore(resumeTokens, segments.tools.length ? segments.tools : jdTokens.slice(0, Math.max(1, Math.floor(jdTokens.length / 4)))),
        domain: overlapScore(resumeTokens, segments.domain.length ? segments.domain : jdTokens.slice(0, Math.max(1, Math.floor(jdTokens.length / 4)))),
        education: overlapScore(resumeTokens, segments.education.length ? segments.education : jdTokens.slice(0, Math.max(1, Math.floor(jdTokens.length / 4))))
    };

    const overall_score = Math.round(
        dimension_scores.skills * 0.35 +
        dimension_scores.experience * 0.25 +
        dimension_scores.tools * 0.15 +
        dimension_scores.domain * 0.15 +
        dimension_scores.education * 0.10
    );

    const sortedByNeedle = uniq(jdTokens).slice(0, 12);
    const resumeSet = new Set(resumeTokens);
    const strengths = sortedByNeedle.filter((t) => resumeSet.has(t)).slice(0, 5);
    const gaps = sortedByNeedle.filter((t) => !resumeSet.has(t)).slice(0, 5);

    let recommendation = "Potential fit with some upskilling needed.";
    if (overall_score >= 80) recommendation = "Strong fit. Prioritize for interview.";
    else if (overall_score >= 65) recommendation = "Good fit. Consider technical screening round.";
    else if (overall_score >= 50) recommendation = "Moderate fit. Better as secondary option.";

    return {
        role_title: roleTitle || "Untitled Role",
        job_desc: jobDesc,
        dimension_scores,
        overall_score,
        strengths,
        gaps,
        reasoning: `Match is driven by overlap in role keywords and competency signals. High-impact strengths: ${strengths.join(", ") || "none"}; major gaps: ${gaps.join(", ") || "none"}.`,
        recommendation
    };
};

const parseRoles = (rolesRaw, fallbackJobDesc) => {
    if (rolesRaw) {
        try {
            const parsed = typeof rolesRaw === "string" ? JSON.parse(rolesRaw) : rolesRaw;
            if (Array.isArray(parsed) && parsed.length) {
                return parsed
                    .filter((r) => r && r.job_desc)
                    .map((r, idx) => ({
                        role_title: r.role_title || `Role ${idx + 1}`,
                        job_desc: r.job_desc
                    }));
            }
        } catch (e) {
            console.log("Invalid roles payload, fallback to single JD");
        }
    }
    if (fallbackJobDesc) {
        return [{ role_title: "Applied Role", job_desc: fallbackJobDesc }];
    }
    return [];
};

exports.addResume = async (req, res) => {
    try {
        const { job_desc, user, roles } = req.body;
        if (!req.file) {
            return res.status(400).json({ message: "Resume file is required" });
        }
        if (!user) {
            return res.status(400).json({ message: "User id is required" });
        }

        const parsedRoles = parseRoles(roles, job_desc);
        if (!parsedRoles.length) {
            return res.status(400).json({ message: "At least one role/job description is required" });
        }

        const pdfPath = req.file.path;
        const pdfBuffer = fs.readFileSync(pdfPath);
        const pdfData = await pdfParse(pdfBuffer);
        const resumeText = pdfData.text || "";

        let roleAnalyses = parsedRoles.map((role) =>
            computeLocalRoleAnalysis({
                roleTitle: role.role_title,
                jobDesc: role.job_desc,
                resumeText
            })
        );

        if (cohere) {
            try {
                const aiPrompt = `
Return strict JSON only.
You are a resume assessment assistant.
Given RESUME_TEXT and ROLES, score each role with:
- dimension_scores: skills, experience, tools, domain, education (0-100)
- overall_score (0-100)
- strengths (array, max 5)
- gaps (array, max 5)
- reasoning (short paragraph)
- recommendation (short sentence)

RESUME_TEXT:
${resumeText.slice(0, 12000)}

ROLES:
${JSON.stringify(parsedRoles)}
`;

                const response = await cohere.generate({
                    model: "command",
                    prompt: aiPrompt,
                    max_tokens: 1200,
                    temperature: 0.2
                });

                const modelText = response.generations?.[0]?.text || "";
                const jsonStart = modelText.indexOf("[");
                const jsonEnd = modelText.lastIndexOf("]");
                if (jsonStart !== -1 && jsonEnd !== -1) {
                    const maybeJson = modelText.slice(jsonStart, jsonEnd + 1);
                    const parsed = JSON.parse(maybeJson);
                    if (Array.isArray(parsed) && parsed.length) {
                        roleAnalyses = parsed.map((item, idx) => ({
                            role_title: item.role_title || parsedRoles[idx]?.role_title || `Role ${idx + 1}`,
                            job_desc: parsedRoles[idx]?.job_desc || "",
                            dimension_scores: {
                                skills: Number(item.dimension_scores?.skills || 0),
                                experience: Number(item.dimension_scores?.experience || 0),
                                tools: Number(item.dimension_scores?.tools || 0),
                                domain: Number(item.dimension_scores?.domain || 0),
                                education: Number(item.dimension_scores?.education || 0)
                            },
                            overall_score: Number(item.overall_score || 0),
                            strengths: Array.isArray(item.strengths) ? item.strengths.slice(0, 5) : [],
                            gaps: Array.isArray(item.gaps) ? item.gaps.slice(0, 5) : [],
                            reasoning: item.reasoning || "",
                            recommendation: item.recommendation || ""
                        }));
                    }
                }
            } catch (err) {
                console.log("Cohere scoring failed. Using local fallback.", err.message);
            }
        }

        roleAnalyses.sort((a, b) => b.overall_score - a.overall_score);
        const top = roleAnalyses[0];
        const newResume = new ResumeModel({
            user,
            resume_name: req.file.originalname,
            resume_text: resumeText,
            job_desc: parsedRoles.map((r) => `${r.role_title}: ${r.job_desc}`).join("\n\n"),
            score: String(top?.overall_score || 0),
            feedback: top?.reasoning || "No reasoning generated",
            role_analyses: roleAnalyses
        });

        await newResume.save();
        fs.unlinkSync(pdfPath);
        res.status(200).json({ message: "Assessment complete", data: newResume });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: 'Server error', message: err.message });
    }
}



exports.getAllResumesForUser = async (req, res) => {
    try {
        const { user } = req.params;
        const resumes = await ResumeModel.find({ user })
            .sort({ createdAt: -1 })
            .lean();
        return res.status(200).json({ data: resumes });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'Server error', message: err.message });
    }
}

exports.getResumeForAdmin = async (req, res) => {
    try {
        const resumes = await ResumeModel.find({})
            .populate("user", "name email role")
            .sort({ createdAt: -1 })
            .lean();
        return res.status(200).json({ data: resumes });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'Server error', message: err.message });
    }
}