import React, { useEffect, useState } from "react";
import axiosInstance from "../lib/axiosinstance";

const Admin = () => {
  const [reports, setReports] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadReports = async () => {
    try {
      const response = await axiosInstance.get("/comment/admin/reports");
      setReports(response.data);
    } catch (error) {
      console.error("Load reports error:", error);
      alert("Unable to load reported comments");
    }
  };

  const loadLogs = async () => {
    try {
      const response = await axiosInstance.get("/comment/admin/logs");
      setLogs(response.data);
    } catch (error) {
      console.error("Load logs error:", error);
      alert("Unable to load moderation logs");
    }
  };

  const loadData = async () => {
    setLoading(true);
    await Promise.all([loadReports(), loadLogs()]);
    setLoading(false);
  };

  const updateStatus = async (
    commentId: string,
    reportId: string,
    status: string,
  ) => {
    try {
      await axiosInstance.patch(
        `/comment/admin/reports/${commentId}/${reportId}`,
        { status },
      );

      alert("Report status updated");
      await loadData();
    } catch (error) {
      console.error("Update status error:", error);
      alert("Unable to update report status");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) {
    return <div className="p-8">Loading admin dashboard...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-100 p-6 text-black">
      <h1 className="mb-6 text-3xl font-bold">Admin Dashboard</h1>

      <h2 className="mb-4 text-2xl font-semibold">Pending Reports</h2>

      {reports.length === 0 && <p>No reported comments found.</p>}

      {reports.map((item) =>
        item.reports
          .filter((report: any) => report.reviewStatus === "pending")
          .map((report: any) => (
            <div
              key={report._id}
              className="mb-4 rounded-lg border bg-white p-5 shadow"
            >
              <h3 className="font-semibold">Comment: {item.commentbody}</h3>
              <p>Commented by: {item.userid?.name || "Unknown"}</p>
              <p>Reported by: {report.reportedBy?.name || "Unknown"}</p>
              <p>Reason: {report.reason}</p>
              <p>Details: {report.details || "No details provided"}</p>
              <p>Report date: {new Date(report.reportedAt).toLocaleString()}</p>

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  className="rounded bg-blue-600 px-4 py-2 text-white"
                  onClick={() => updateStatus(item._id, report._id, "reviewed")}
                >
                  Mark Reviewed
                </button>

                <button
                  className="rounded bg-red-600 px-4 py-2 text-white"
                  onClick={() => updateStatus(item._id, report._id, "actioned")}
                >
                  Remove Comment
                </button>

                <button
                  className="rounded bg-gray-600 px-4 py-2 text-white"
                  onClick={() =>
                    updateStatus(item._id, report._id, "dismissed")
                  }
                >
                  Dismiss Report
                </button>
              </div>
            </div>
          )),
      )}

      <hr className="my-8 border-gray-400" />

      <h2 className="mb-4 text-2xl font-semibold">Moderation History</h2>

      {logs.length === 0 && <p>No moderation actions recorded yet.</p>}

      {logs.map((log, index) => (
        <div
          key={`${log.reportId}-${index}`}
          className="mb-3 rounded-lg border bg-white p-4 shadow"
        >
          <p>
            <strong>Comment:</strong> {log.commentbody}
          </p>
          <p>
            <strong>Comment owner:</strong> {log.commentOwner}
          </p>
          <p>
            <strong>Action:</strong> {log.action}
          </p>
          <p>
            <strong>Admin:</strong> {log.admin}
          </p>
          <p>
            <strong>Previous status:</strong> {log.previousStatus}
          </p>
          <p>
            <strong>New status:</strong> {log.newStatus}
          </p>
          <p>
            <strong>Action date:</strong>{" "}
            {new Date(log.actionAt).toLocaleString()}
          </p>
        </div>
      ))}
    </div>
  );
};

export default Admin;
