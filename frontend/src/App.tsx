import { useState } from "react";

const API = "http://localhost:4000/api";

interface Balance {
  userId: number;
  name: string;
  netPaise: number;
}

interface Transfer {
  fromUserId: number;
  fromName: string;
  toUserId: number;
  toName: string;
  amountPaise: number;
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [userId, setUserId] = useState<number>(Number(localStorage.getItem("userId") || 1));
  const [mode, setMode] = useState<"login" | "register">("login");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("arvind@test.com");
  const [password, setPassword] = useState("password123");

  const [groupName, setGroupName] = useState("Hostel Dinner");
  const [groupId, setGroupId] = useState("1");
  const [memberId, setMemberId] = useState("2");

  const [description, setDescription] = useState("Dinner");
  const [amountRupees, setAmountRupees] = useState("1000");
  const [paidBy, setPaidBy] = useState("1");
  const [splitIds, setSplitIds] = useState("1,2");

  const [balances, setBalances] = useState<Balance[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [status, setStatus] = useState("");

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    const url = mode === "login" ? `${API}/auth/login` : `${API}/auth/register`;
    const body = mode === "login" ? { email, password } : { name, email, password };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) return setStatus(data.error || "Auth failed");

    if (data.token) {
      localStorage.setItem("token", data.token);
      localStorage.setItem("userId", String(data.user.id));
      setToken(data.token);
      setUserId(data.user.id);
      setPaidBy(String(data.user.id));
      setStatus(`Logged in as ${data.user.name} (ID ${data.user.id})`);
    } else {
      setStatus(`Registered user ID ${data.id}. Now switch to Login.`);
    }
  }

  async function createGroup() {
    const res = await fetch(`${API}/groups`, {
      method: "POST",
      headers,
      body: JSON.stringify({ name: groupName }),
    });
    const data = await res.json();
    if (!res.ok) return setStatus(data.error || "Create group failed");
    setGroupId(String(data.id));
    setStatus(`Created group #${data.id}: ${data.name}`);
  }

  async function addMember() {
    const res = await fetch(`${API}/groups/${groupId}/members`, {
      method: "POST",
      headers,
      body: JSON.stringify({ userId: Number(memberId) }),
    });
    const data = await res.json();
    if (!res.ok) return setStatus(data.error || "Add member failed");
    setStatus(`Added user #${memberId} to group #${groupId}`);
  }

  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    const totalPaise = Math.round(Number(amountRupees) * 100);
    const ids = splitIds
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);

    const baseShare = Math.floor(totalPaise / ids.length);
    const remainder = totalPaise - baseShare * ids.length;
    const splits = ids.map((id, idx) => ({
      userId: id,
      sharePaise: baseShare + (idx === 0 ? remainder : 0),
    }));

    const res = await fetch(`${API}/groups/${groupId}/expenses`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        description,
        amountPaise: totalPaise,
        paidBy: Number(paidBy),
        splits,
      }),
    });
    const data = await res.json();
    if (!res.ok) return setStatus(data.error || "Add expense failed");
    setStatus(`Expense #${data.id} saved`);
    await loadSettlements();
  }

  async function loadSettlements() {
    const res = await fetch(`${API}/groups/${groupId}/settlements`, { headers });
    const data = await res.json();
    if (!res.ok) return setStatus(data.error || "Failed to load settlements");
    setBalances(data.balances || []);
    setTransfers(data.transfers || []);
  }

  return (
    <main style={{ maxWidth: 760, margin: "2rem auto", fontFamily: "sans-serif", padding: "0 1rem" }}>
      <h1>Split Settlement Engine</h1>
      <p style={{ color: "#555" }}>Status: {status || (token ? `Authenticated (User #${userId})` : "Not logged in")}</p>

      <section style={{ border: "1px solid #ddd", padding: 16, marginBottom: 16 }}>
        <h2>1. {mode === "login" ? "Login" : "Register"}</h2>
        <button onClick={() => setMode(mode === "login" ? "register" : "login")} style={{ marginBottom: 12 }}>
          Switch to {mode === "login" ? "Register" : "Login"}
        </button>
        <form onSubmit={handleAuth} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {mode === "register" && (
            <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
          )}
          <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button type="submit">{mode === "login" ? "Login" : "Register"}</button>
        </form>
      </section>

      <section style={{ border: "1px solid #ddd", padding: 16, marginBottom: 16 }}>
        <h2>2. Group & Members</h2>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
          <input value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Group name" />
          <button onClick={createGroup}>Create Group</button>
          <input value={groupId} onChange={(e) => setGroupId(e.target.value)} placeholder="Group ID" style={{ width: 80 }} />
          <button onClick={loadSettlements}>Load Settlements</button>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input value={memberId} onChange={(e) => setMemberId(e.target.value)} placeholder="User ID to add" style={{ width: 120 }} />
          <button onClick={addMember}>Add Member</button>
        </div>
      </section>

      <section style={{ border: "1px solid #ddd", padding: 16, marginBottom: 16 }}>
        <h2>3. Add Expense (Equal Split)</h2>
        <form onSubmit={addExpense} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" required />
          <input value={amountRupees} onChange={(e) => setAmountRupees(e.target.value)} placeholder="Amount (₹)" required style={{ width: 100 }} />
          <input value={paidBy} onChange={(e) => setPaidBy(e.target.value)} placeholder="Paid by ID" required style={{ width: 100 }} />
          <input value={splitIds} onChange={(e) => setSplitIds(e.target.value)} placeholder="Split IDs e.g. 1,2" required style={{ width: 130 }} />
          <button type="submit">Add Expense</button>
        </form>
      </section>

      <section style={{ border: "1px solid #ddd", padding: 16 }}>
        <h2>4. Settlements</h2>
        <h3>Net Balances</h3>
        <ul>
          {balances.map((b) => (
            <li key={b.userId}>
              {b.name}: {(b.netPaise / 100).toFixed(2)} ₹
            </li>
          ))}
        </ul>
        <h3>Simplified Transfers</h3>
        <ul>
          {transfers.map((t, idx) => (
            <li key={idx}>
              {t.fromName} → {t.toName}: ₹{(t.amountPaise / 100).toFixed(2)}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
