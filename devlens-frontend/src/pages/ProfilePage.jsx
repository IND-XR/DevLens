import { useState } from "react";

import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { request } from "../services/api";

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [message, setMessage] = useState("");

  async function saveProfile(event) {
    event.preventDefault();

    const result = await request("/users/profile", {
      method: "PUT",
      body: JSON.stringify({ name }),
    });

    setUser(result.user);
    setMessage("Profile updated");
  }

  return (
    <Layout>
      <div className="mx-auto max-w-xl px-6 py-12">
        <h1 className="text-3xl font-bold">Profile & settings</h1>
        <form onSubmit={saveProfile} className="card mt-8 space-y-4">
          <label className="block text-sm text-zinc-400">
            Name
            <input
              className="field mt-2"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <p className="text-sm text-zinc-500">Email: {user.email}</p>
          <button
            type="submit"
            className="rounded-lg bg-white px-4 py-2 text-black"
          >
            Save changes
          </button>
          {message && (
            <p className="text-sm text-cyan-400">{message}</p>
          )}
        </form>
      </div>
    </Layout>
  );
}
