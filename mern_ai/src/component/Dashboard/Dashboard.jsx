
import styles from './Dashboard.module.css'
import Skeleton from '@mui/material/Skeleton';
import WithAuthHOC from '../../utils/HOC/withAuthHOC';
import { useState } from 'react';
import axios from '../../utils/axios';
import { useContext } from 'react';
import { AuthContext } from '../../utils/AuthContext';

const Dashboard = () => {
    const [uploadFiletext, setUploadFileText] = useState("Upload your resume");
    const [loading, setLoading] = useState(false);
    const [resumeFile, setResumeFile] = useState(null);
    const [jobDesc, setJobDesc] = useState("");
    const [rolesInput, setRolesInput] = useState("");

    const [result, setResult] = useState(null);

    const { userInfo } = useContext(AuthContext);

    const dimensions = [
        { key: "skills", label: "Skills" },
        { key: "experience", label: "Experience" },
        { key: "tools", label: "Tools" },
        { key: "domain", label: "Domain" },
        { key: "education", label: "Education" }
    ];

    const handleOnChangeFile = (e) => {
        setResumeFile(e.target.files[0]);
        setUploadFileText(e.target.files[0].name)
    }

    const handleUpload = async () => {
        try {
            if (!resumeFile) {
                alert("Please upload a resume PDF first.");
                return;
            }

            const rolesFromInput = rolesInput
                .split("\n")
                .map((line) => line.trim())
                .filter(Boolean)
                .map((line, idx) => {
                    const [title, ...jdParts] = line.split("|");
                    return {
                        role_title: (title || `Role ${idx + 1}`).trim(),
                        job_desc: jdParts.join("|").trim() || title.trim()
                    };
                })
                .filter((r) => r.job_desc.length > 0);

            if (!jobDesc && !rolesFromInput.length) {
                alert("Please add either one job description or multi-role lines.");
                return;
            }

            const formData = new FormData();
            formData.append("resume", resumeFile);
            formData.append("user", userInfo?._id);
            formData.append("job_desc", jobDesc);
            if (rolesFromInput.length) {
                formData.append("roles", JSON.stringify(rolesFromInput));
            }

            setLoading(true);
            const resp = await axios.post("/api/resume/addResume", formData, {
                headers: { "Content-Type": "multipart/form-data" }
            });
            setResult(resp.data?.data);
        } catch (err) {
            console.log(err);
            alert(err?.response?.data?.message || "Failed to analyze resume");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className={styles.Dashboard}>
            <div className={styles.DashboardLeft}>
                <div className={styles.DashboardHeader}>
                    <div className={styles.DashboardHeaderTitle}>AI Resume Assessor</div>
                    <div className={styles.DashboardHeaderLargeTitle}>Find The Best Role Fit In Seconds</div>
                    <p className={styles.headerSubTitle}>
                        Upload one resume, evaluate against many open roles, and get transparent scoring with actionable reasoning.
                    </p>
                </div>

                <div className={styles.alertInfo}>
                    Upload one resume and match it against many roles at once.
                    <ul className={styles.dashboardInstruction}>
                        <li>Use one line per role in this format: <b>Role Title | Job description...</b></li>
                        <li>You can still paste one direct JD in the single JD box.</li>
                        <li>System returns multi-dimensional scores and ranked role fit.</li>
                    </ul>
                </div>

                <div className={styles.DashboardUploadResume}>
                    <div className={styles.DashboardResumeBlock}>
                        <div className={styles.blockTitle}>Resume PDF</div>
                        <div className={styles.fileName}>{uploadFiletext}</div>
                        <label htmlFor='resume-upload' className={styles.analyzeAIBtn}>{uploadFiletext}</label>
                        <input id='resume-upload' type='file' accept='.pdf' onChange={handleOnChangeFile} />
                    </div>
                </div>

                <div className={styles.jobDescBlock}>
                    <div className={styles.jobDesc}>
                        <div className={styles.inputLabel}>Single Job Description (optional)</div>
                        <textarea value={jobDesc} onChange={(e) => { setJobDesc(e.target.value) }} className={styles.textArea} placeholder='Paste one detailed job description here...' rows={8} cols={50} />
                    </div>
                    <div className={styles.jobDesc}>
                        <div className={styles.inputLabel}>Multiple Roles (recommended)</div>
                        <textarea
                            value={rolesInput}
                            onChange={(e) => setRolesInput(e.target.value)}
                            className={styles.textArea}
                            placeholder='One line per role. Example: Frontend Engineer | React, TypeScript, REST APIs...'
                            rows={8}
                        />
                    </div>
                    <button className={styles.AnalyzeBtn} onClick={handleUpload} disabled={loading}>
                        {loading ? "Analyzing..." : "Analyze Resume"}
                    </button>
                </div>

                {result?.role_analyses?.length > 0 && (
                    <div className={styles.resultsPanel}>
                        <h3 className={styles.resultsTitle}>Ranked Scorecards</h3>
                        <div className={styles.roleGrid}>
                            {result.role_analyses.map((role, index) => (
                                <div className={styles.roleCard} key={`${role.role_title}-${index}`}>
                                    <div className={styles.roleCardTop}>
                                        <div>
                                            <div className={styles.roleRank}>#{index + 1} Best Match</div>
                                            <h4 className={styles.roleTitle}>{role.role_title}</h4>
                                        </div>
                                        <div className={styles.scoreBadge}>{role.overall_score}%</div>
                                    </div>

                                    <p className={styles.reasoning}>{role.reasoning}</p>

                                    <div className={styles.dimensionList}>
                                        {dimensions.map((d) => {
                                            const value = role.dimension_scores?.[d.key] || 0;
                                            return (
                                                <div className={styles.dimensionRow} key={d.key}>
                                                    <div className={styles.dimensionMeta}>
                                                        <span>{d.label}</span>
                                                        <span>{value}%</span>
                                                    </div>
                                                    <div className={styles.progressTrack}>
                                                        <div className={styles.progressFill} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <p><b>Strengths:</b> {(role.strengths || []).join(", ") || "N/A"}</p>
                                    <p><b>Gaps:</b> {(role.gaps || []).join(", ") || "N/A"}</p>
                                    <p><b>Recommendation:</b> {role.recommendation || "N/A"}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <div className={styles.DashboardRight}>
                <div className={styles.DashboardRightTopCard}>
                    <div>Candidate Profile</div>

                    <img className={styles.profileImg} src={userInfo?.photoUrl} alt={userInfo?.name || "profile"} />

                    <h2>{userInfo?.name}</h2>
                    <p>{userInfo?.email}</p>
                </div>


                {
                    result && <div className={styles.DashboardRightTopCard}>
                        <div>Top Match</div>
                        <p><b>Resume:</b> {result.resume_name}</p>
                        <p><b>Top Role:</b> {result.role_analyses?.[0]?.role_title || "N/A"}</p>
                        <h2>{result.role_analyses?.[0]?.overall_score || result.score}%</h2>
                        <p>{result.role_analyses?.[0]?.reasoning || result.feedback}</p>
                        <p><b>Strengths:</b> {(result.role_analyses?.[0]?.strengths || []).join(", ") || "N/A"}</p>
                    </div>
                }

                {
                    loading && <Skeleton variant="rectangular" sx={{ borderRadius: "20px" }} width={280} height={280} />
                }


            </div>

        </div>


    )
}

export default WithAuthHOC(Dashboard)