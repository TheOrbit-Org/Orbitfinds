"use client";

import { useEffect, useState } from "react";
import { discoveryApi } from "@/lib/api";

export default function AdminAuditLogsPage() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    discoveryApi.adminAuditLogs().then((res) => setItems(res.items)).catch(() => {});
  }, []);

  return (
    <div>
      <span className="eyebrow">SECURITY &amp; GOVERNANCE</span>
      <h1 style={{ margin: "8px 0 14px", fontSize: "26px" }}>Audit logs</h1>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Action</th>
              <th>Actor</th>
              <th>Target</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {items.map((log, idx) => (
              <tr key={idx}>
                <td>{new Date(String(log.createdAt)).toLocaleString()}</td>
                <td><strong>{String(log.action)}</strong></td>
                <td>{String(log.actorEmail || log.actorSub)}</td>
                <td>{String(log.targetType)} · {String(log.targetId)}</td>
                <td><code>{JSON.stringify(log.details || {})}</code></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
