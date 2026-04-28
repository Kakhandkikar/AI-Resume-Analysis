import React, { useState, useEffect } from 'react'
import styles from './Admin.module.css';
import { Skeleton } from '@mui/material';
import WithAuthHOC from '../../utils/HOC/withAuthHOC';
import axios from '../../utils/axios';


const Admin = () => {

  const [data, setData] = useState([]);
  const [loader, setLoader] = useState(false);

  useEffect(() => {

    const fetchAllData = async () => {
      setLoader(true);
      try {
        const resp = await axios.get('/api/resume/get');
        setData(resp.data?.data || []);
      } catch (err) {
        console.log(err);
      } finally {
        setLoader(false);
      }
    }

    fetchAllData()
  }, [])

  return (
    <div className={styles.Admin}>
      <div className={styles.adminHeader}>
        <h2>Admin Assessment Overview</h2>
        <p>Review candidate submissions, top-fit role ranking, and score trends in one place.</p>
      </div>
      <div className={styles.AdminBlock}>

        {
          loader && <>
            <Skeleton
              variant="rectangular"
              width={266}
              height={400}
              sx={{ borderRadius: "20px" }}
            />
            <Skeleton
              variant="rectangular"
              width={266}
              height={400}
              sx={{ borderRadius: "20px" }}
            />
            <Skeleton
              variant="rectangular"
              width={266}
              height={400}
              sx={{ borderRadius: "20px" }}
            />
          </>
        }

        {
          data.map((item) => {
            const bestRole = item.role_analyses?.[0];
            return (
              <div key={item._id} className={styles.AdminCard}>
                <div className={styles.scoreChip}>{bestRole?.overall_score || item.score}%</div>
                <h3>{item.user?.name || "Unknown user"}</h3>
                <p><b>Email:</b> {item.user?.email || "N/A"}</p>
                <p><b>Resume:</b> {item.resume_name}</p>
                <p><b>Top Role:</b> {bestRole?.role_title || "Applied Role"}</p>
                <p><b>Role Count:</b> {item.role_analyses?.length || 1}</p>
                <p><b>Date:</b> {item.createdAt?.slice(0, 10)}</p>
              </div>
            );
          })
        }


      </div>
    </div>
  )
}

export default WithAuthHOC(Admin);