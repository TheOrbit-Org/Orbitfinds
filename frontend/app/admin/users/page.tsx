"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { discoveryApi } from "@/lib/api";

export default function AdminUsersPage() {
  const { notify } = useAuth();
  const [users, setUsers] = useState<Array<{ userId: string; email?: string; displayName?: string; role: "user" | "admin"; createdAt: string }>>([]);

  async function load() {
    const res = await discoveryApi.adminUsers();
    setUsers(res.items);
  }

  useEffect(() => {
    void load().catch(() => {});
  }, []);

  async function toggleRole(userId: string, currentRole: "user" | "admin") {
    const next = currentRole === "admin" ? "user" : "admin";
    await discoveryApi.adminSetUserRole(userId, next);
    notify(`Updated role for ${userId} to ${next}.`, "success");
    await load();
  }

  return (
    <div>
      <span className="eyebrow">ACCESS CONTROL</span>
      <h1 style={{ margin: "8px 0 14px", fontSize: "26px" }}>User management</h1>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Orbit Subject (sub)</th>
              <th>Email</th>
              <th>Display Name</th>
              <th>Role</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.userId}>
                <td><code>{u.userId}</code></td>
                <td>{u.email || "—"}</td>
                <td>{u.displayName || "—"}</td>
                <td><span className={`badge ${u.role === "admin" ? "badge-approved" : ""}`}>{u.role}</span></td>
                <td>
                  <button type="button" className="button button-outline" style={{ height: "28px", padding: "0 10px", fontSize: "10px" }} onClick={() => void toggleRole(u.userId, u.role)}>
                    {u.role === "admin" ? "Demote to user" : "Promote to admin"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
