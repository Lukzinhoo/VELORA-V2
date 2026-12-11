import styles from "@/components/dashboard/performance.module.css";

export default function DashboardLoading() {
  return (
    <div
      className={styles.loading}
      role="status"
      aria-label="Carregando modulo"
    >
      <div className={styles.heading} />

      <div className={styles.grid}>
        <div className={styles.card} />
        <div className={styles.card} />
        <div className={styles.card} />
      </div>

      <div className={styles.content} />
    </div>
  );
}