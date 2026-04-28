
import styles from './History.module.css';
import { Skeleton } from '@mui/material';
import WithAuthHOC from '../../utils/HOC/withAuthHOC';
import { useState, useEffect, useContext } from 'react';
import axios from '../../utils/axios';
import { AuthContext } from '../../utils/AuthContext';

const History = () => {
  const [data, setData] = useState([]);
  const [loader, setLoader] = useState(false);

  const { userInfo } = useContext(AuthContext);

  useEffect(() => {

    const fetchUserData = async () => {
      setLoader(true)
      try {
        const resp = await axios.get(`/api/resume/get/${userInfo?._id}`);
        setData(resp.data?.data || []);
      } catch (err) {
        console.log(err);
      } finally {
        setLoader(false);
      }

    }

    fetchUserData()
  }, [])

  return (
    <div className={styles.History}>
      <div className={styles.historyHeader}>
        <h2>Your Assessment History</h2>
        <p>Track previous resume analyses and compare best-fit role recommendations over time.</p>
      </div>
      <div className={styles.HistoryCardBlock}>

        {
          loader && <>

            <Skeleton
              variant="rectangular"
              width={266}
              height={200}
              sx={{ borderRadius: "20px" }}
            />
            <Skeleton
              variant="rectangular"
              width={266}
              height={200}
              sx={{ borderRadius: "20px" }}
            />
            <Skeleton
              variant="rectangular"
              width={266}
              height={200}
              sx={{ borderRadius: "20px" }}
            />
            <Skeleton
              variant="rectangular"
              width={266}
              height={200}
              sx={{ borderRadius: "20px" }}
            />

          </>
        }

        {
          data.map((item) => {
            const bestRole = item.role_analyses?.[0];
            return (
              <div key={item._id} className={styles.HistoryCard}>
                <div className={styles.topMeta}>
                  <div className={styles.cardPercentage}>{bestRole?.overall_score || item.score}%</div>
                  <div className={styles.badge}>{item.role_analyses?.length || 1} Roles</div>
                </div>
                <h3>{bestRole?.role_title || "Applied Role"}</h3>
                <p><b>Resume:</b> {item.resume_name}</p>
                <p className={styles.reasoning}>{bestRole?.reasoning || item.feedback}</p>
                <p><b>Dated:</b> {item.createdAt.slice(0, 10)}</p>
              </div>
            );
          })
        }



      </div>

    </div>
  )
}

export default WithAuthHOC(History)