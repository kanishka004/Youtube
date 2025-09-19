// yourtube/src/pages/profile/downloads.tsx
import React, { useEffect, useState } from "react";
import axiosInstance from "@/lib/axiosinstance";
import { useUser } from "@/lib/AuthContext";

export default function ProfileDownloads() {
  const { user } = useUser();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!user?._id) {
        setItems([]);
        setLoading(false);
        return;
      }
      try {
        const res = await axiosInstance.get(`/download/user/${user._id}`);
        setItems(res.data || []);
      } catch (err) {
        console.error("fetch downloads error:", err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user?._id]);

  if (loading) return <div className="p-6">Loading downloads…</div>;
  if (!items.length) return <div className="p-6">You have no saved downloads.</div>;

  const backendBase = axiosInstance.defaults.baseURL || process.env.NEXT_PUBLIC_BACKEND_URL || "";

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-2xl font-semibold">Your Downloads</h1>
      <ul className="space-y-4">
        {items.map((d) => (
          <li key={d._id} className="p-4 rounded-xl shadow flex items-center justify-between">
            <div>
              <div className="font-medium">{d.videoId?.videotitle || d.filename || "Untitled"}</div>
              <div className="text-sm text-gray-600">Downloaded: {new Date(d.downloadedAt || d.createdAt).toLocaleString()}</div>
            </div>
            <div className="flex gap-2">
              <a
                className="px-3 py-2 rounded-lg bg-gray-100"
                href={backendBase.replace(/\/$/, "") + "/" + (d.filepath || "")}
                target="_blank"
                rel="noreferrer"
              >
                Open
              </a>
              <a
                className="px-3 py-2 rounded-lg bg-gray-100"
                href={backendBase.replace(/\/$/, "") + "/" + (d.filepath || "")}
                download
              >
                Re-download
              </a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
;