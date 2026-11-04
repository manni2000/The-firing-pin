"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from "@tanstack/react-table";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  LayoutDashboard,
  Ticket,
  Users,
  CalendarDays,
  CreditCard,
  ScanLine,
  LogOut,
  ArrowUpRight,
  Plus,
  Search,
  Download,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  X,
  Menu,
  Eye,
  EyeOff,
  Images,
} from "lucide-react";
import { request, money } from "@/lib/api";
import { Fields } from "./fields";
import { displayValue } from '@/lib/date-format';
import { RecordDetail } from "./record-detail";
import { formDefaults, recordFields, resourceLabels, resourceHelp } from '@/lib/resource-forms';
import { ManualBooking } from './manual-booking';
import { useModalFocus } from '@/lib/use-modal-focus';
const navigation = [
  ["/", "Overview", LayoutDashboard],
  ["/bookings", "Bookings", Ticket],
  ["/schedule", "Schedule", CalendarDays],
  ["/customers", "Customers", Users],
  ["/activities", "Gallery", Images],
  ["/payments", "Payments", CreditCard],
] as const;
export function Admin({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: 10000 } },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <AdminShell />
      {children}
    </QueryClientProvider>
  );
}
function AdminShell() {
  const pathname = usePathname();
  const [session, setSession] = useState<any>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const me = useQuery({ queryKey: ["me"], queryFn: () => request("/auth/me") });
  const user = session ?? me.data?.data;
  const client = useQueryClient();
  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (signingIn) return;
    setError("");
    setSigningIn(true);
    try {
      const { data } = await request("/auth/login", {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
      });
      if (data.role === "customer")
        throw new Error("This account does not have staff access");
      setSession(data);
      client.invalidateQueries();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSigningIn(false);
    }
  }
  if (me.isLoading)
    return <div className="login-screen">Connecting to your arena…</div>;
  if (!user || user.role === "customer")
    return (
      <div className="login-screen">
        <form onSubmit={login} className="login-card">
          <div className="brand">
            <Image className="brand-logo-image" src="/images/the-firing-pin-emblem.png" alt="The Firing Pin" width={104} height={78} priority />
          </div>
          <span className="eyebrow">ARENA MANAGEMENT</span>
          <h1>Welcome to the Admin Panel</h1>
          <p>Manage your arena, customers and bookings in one place.</p>
          <label>
            Email
            <input required name="email" type="email" autoComplete="username" placeholder="Your admin email" defaultValue="thefiringpin2026@gmail.com" />
          </label>
          <label htmlFor="admin-password">Password</label>
          <div className="login-password-field">
            <input
              id="admin-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Your admin password"
              defaultValue="sURA2001$"
              minLength={5}
              maxLength={100}
              required
            />
            <button
              type="button"
              className="password-toggle"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              aria-controls="admin-password"
              onClick={() => setShowPassword(value => !value)}
            >
              {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="gold" type="submit" disabled={signingIn}>
            {signingIn ? 'Signing in…' : 'Sign in securely'} <ArrowUpRight size={16} />
          </button>
          <small>
            Sign in with the configured arena administrator account.
          </small>
        </form>
      </div>
    );
  const title = navigation.find(([p]) => p === pathname)?.[1] ?? "Overview";
  return (
    <div className="admin-app">
      {open && <button className="navigation-backdrop" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <aside className={open ? "sidebar open" : "sidebar"}>
        <Link className="brand" href="/">
          <Image className="brand-logo-image" src="/images/the-firing-pin-emblem.png" alt="The Firing Pin" width={104} height={78} priority />
        </Link>
        <span className="eyebrow">ARENA MANAGEMENT</span>
        <nav aria-label="Main navigation">
          {navigation.map(([href, label, Icon]) => (
            <Link
              key={href}
              href={href}
              className={pathname === href ? "active" : ""}
              aria-current={pathname === href ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              <Icon size={17} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-user">
          <span className="avatar">{(user.fullName ?? "A")[0]}</span>
          <div>
            <b>{user.fullName}</b>
            <small>{user.role}</small>
          </div>
          <button
            aria-label="Sign out"
            onClick={async () => {
              await request("/auth/logout", { method: "POST", body: "{}" });
              setSession(null);
              client.clear();
              location.reload();
            }}
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>
      <div className="admin-main">
        <header>
          <div>
            <button
              className="mobile-toggle"
              onClick={() => setOpen(!open)}
              aria-label="Toggle navigation"
              aria-expanded={open}
            >
              <Menu />
            </button>
            <span>
              Workspace / <b>{title}</b>
            </span>
          </div>
          <span className="timezone">Asia/Kolkata · INR</span>
        </header>
        <div className="admin-content">
          <div className="page-title">
            <div>
              <span className="eyebrow">YOUR ARENA, AT A GLANCE</span>
              <h1>
                {title === "Overview"
                  ? "Let’s make every session count."
                  : title}
              </h1>
              <p>
                {title === "Overview"
                  ? "The latest on your bookings, revenue, and upcoming experiences."
                  : "Manage your arena with live database records."}
              </p>
            </div>
            <span className="live-badge">
              <i /> Live workspace
            </span>
          </div>
          {pathname === "/" ? (
            <Dashboard />
          ) : pathname === "/check-in" ? (
            <CheckIn role={user.role} />
          ) : (
            <Resource key={pathname} resource={pathname.split("/")[1]} role={user.role} />
          )}
        </div>
      </div>
    </div>
  );
}
function Dashboard() {
  const q = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => request("/admin/dashboard"),
    refetchInterval: 30000,
  });
  if (q.isPending) return <p className="empty" role="status">Loading dashboard…</p>;
  if (q.isError) return <p className="error">{q.error.message}</p>;
  const d = q.data?.data;
  const total = d?.revenue.reduce((n: number, r: any) => n + r.revenue, 0) ?? 0;
  return (
    <>
      <div className="kpi-grid">
        {[
          [Ticket, "Total bookings", d?.bookings ?? "—"],
          [CreditCard, "Verified revenue", money(total)],
          [Users, "Customers", d?.customers ?? "—"],
          [CalendarDays, "Upcoming bookings", d?.upcomingCount ?? d?.upcoming.length ?? "—"],
        ].map(([Icon, title, value]) => {
          const I = Icon as typeof Ticket;
          return (
            <div className="kpi" key={String(title)}>
              <div>
                <span>{String(title)}</span>
                <I size={17} />
              </div>
              <b>{String(value)}</b>
              <small>From your connected database</small>
            </div>
          );
        })}
      </div>
      <div className="chart-panel">
        <div className="panel-title">
          <h2>Revenue overview</h2>
          <span>Verified payments · INR</span>
        </div>
        <div style={{ height: 260 }}>
          {d?.revenue.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={d.revenue}>
                <defs>
                  <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#d6ad60" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#d6ad60" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#282d35" vertical={false} />
                <XAxis dataKey="_id" stroke="#777e88" fontSize={10} tickFormatter={displayValue} />
                <YAxis stroke="#777e88" fontSize={10} />
                <Tooltip
                  labelFormatter={displayValue}
                  contentStyle={{
                    background: "#15191f",
                    border: "1px solid #333",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#d6ad60"
                  fill="url(#gold)"
                  dot={{ r: 4, fill: '#d6ad60' }}
                  activeDot={{ r: 6 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty">
              <CreditCard />
              <p>No verified revenue yet — {money(0)} collected.</p>
              <p>{d?.bookings ?? 0} booking attempts · {d?.pendingCount ?? 0} awaiting confirmation · {d?.expiredCount ?? 0} expired.</p>
              <small>Revenue appears after payment is verified. Expired and unpaid bookings do not contribute.</small>
            </div>
          )}
        </div>
      </div>
      <div className="chart-panel">
        <div className="panel-title">
          <h2>Latest signups</h2>
          <Link href="/customers">View customers <ArrowUpRight size={14} /></Link>
        </div>
        <p className="summary-caption">Selected guns, participants and final amount from each customer’s latest booking. Open Customers to view full history.</p>
        {d?.recentCustomers?.length ? <DataTable data={d.recentCustomers} resource="customers" /> : <div className="empty"><Users /><p>{q.isLoading ? 'Loading customers…' : 'No customer signups yet.'}</p></div>}
      </div>
      <div className="chart-panel">
        <div className="panel-title">
          <h2>Upcoming bookings</h2>
          <Link href="/bookings">
            View all <ArrowUpRight size={14} />
          </Link>
        </div>
        {d?.upcoming.length ? (
          <DataTable data={d.upcoming} resource="bookings" />
        ) : (
          <div className="empty">
            <CalendarDays />
            <p>No upcoming confirmed bookings.</p>
            <small>Confirmed bookings for today or later (IST) will appear here.</small>
          </div>
        )}
        {!d?.upcoming.length && !!d?.recentBookings?.length && <>
          <div className="panel-title"><h3>Recent booking attempts</h3><span>Latest records, including expired and unpaid bookings</span></div>
          <DataTable data={d.recentBookings} resource="bookings" />
        </>}
      </div>
    </>
  );
}
function Resource({ resource, role }: { resource: string; role: string }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<any>(null);
  const [selected, setSelected] = useState<any>(null);
  const [json, setJson] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [removing, setRemoving] = useState<any>(null);
  const [manual, setManual] = useState(false);
  useModalFocus(!!editing || !!removing, () => { if (!busy) { setEditing(null); setRemoving(null); } });
  const client = useQueryClient();
  const q = useQuery({
    queryKey: [resource, page, search],
    queryFn: () =>
      request(
        `/admin/${resource}?page=${page}&search=${encodeURIComponent(search)}`,
      ),
  });
  const editable =
    [
      "activities",
      "schedule",
      "content",
      "legal",
      "settings",
      "customers",
      "bookings",
    ].includes(resource) && ["superadmin", "manager"].includes(role);
  function edit(row: any) {
    setEditing({ _id: row._id });
    setJson(JSON.stringify(recordFields(resource, row), null, 2));
    setError("");
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const data = JSON.parse(json);
      for (const key of ['weekendPrice', 'shotCount', 'effectiveDate']) if (data[key] === '') data[key] = null;
      const saved = await request(
        "/admin/" + resource + (editing._id ? "/" + editing._id : ""),
        { method: editing._id ? "PUT" : "POST", body: JSON.stringify(data) },
      );
      if (resource === 'schedule' && (saved.data?.bookingEnabled !== data.bookingEnabled || saved.data?.bookingComingSoon !== data.bookingComingSoon)) {
        throw new Error('The booking status was not saved. Restart or update the backend and try again.');
      }
      await client.invalidateQueries({ queryKey: [resource] });
      setEditing(null);
      setNotice('Changes saved successfully.');
      client.invalidateQueries();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (busy) return;
    setBusy(true); setError('');
    try {
      await request(`/admin/${resource}/${removing._id}`, { method: 'DELETE', body: '{}' });
      setRemoving(null);
      setNotice(resource === 'content' ? 'Content deleted.' : resource === 'customers' ? 'Customer access deactivated.' : 'Experience archived. Existing bookings are retained.');
      client.invalidateQueries();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  function exportCsv() {
    const rows = q.data?.data ?? [];
    if (!rows.length) return;
    const keys = Object.keys(rows[0]).filter(
      (k) => !["__v", "passwordHash", "refreshHash"].includes(k),
    );
    const cell = (value: any) =>
      '"' +
      (value == null ? '' : displayValue(value))
        .replaceAll('"', '""')
        .replace(/^[=+\-@]/, "'") +
      '"';
    const csv = [
      keys.map(cell).join(","),
      ...rows.map((r: any) => keys.map((k) => cell(r[k])).join(",")),
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = resource + "-page-" + page + ".csv";
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="chart-panel">
      <p className="resource-help">{resourceHelp[resource]}</p>
      {notice && <p className="success" role="status">{notice}</p>}
      <div className="resource-toolbar">
        <label>
          <Search size={16} />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={
              resource === "bookings" ? "Search booking or guest" : "Search records"
            }
            aria-label="Search records"
          />
        </label>
        <div>
          {!['activities', 'schedule'].includes(resource) && <button onClick={exportCsv} disabled={!q.data?.data?.length}>
            <Download size={14} /> Export page CSV
          </button>}
          {resource === 'bookings' && ['superadmin', 'manager'].includes(role) && <button className="gold" onClick={() => setManual(true)}><Plus size={15} /> Add manual booking</button>}
          {editable && !['bookings', 'activities'].includes(resource) && formDefaults[resource] && (!['schedule', 'settings'].includes(resource) || q.data?.meta?.total === 0) && (
            <button
              className="gold"
              onClick={() => {
                setEditing({});
                setJson(JSON.stringify(recordFields(resource), null, 2));
                setError('');
              }}
            >
              <Plus size={15} /> Add{" "}
              {resourceLabels[resource] ?? 'record'}
            </button>
          )}
        </div>
      </div>
      {q.isLoading ? (
        <p className="empty">Loading records…</p>
      ) : q.isError ? (
        <p className="empty error">{q.error.message}</p>
      ) : (
        <DataTable
          resource={resource}
          data={q.data?.data ?? []}
          onEdit={editable && !["bookings", "payments"].includes(resource) ? edit : undefined}
          onView={!["bookings", "payments"].includes(resource) ? setSelected : undefined}
          onRemove={editable && ['activities', 'customers', 'content'].includes(resource) ? row => { setRemoving(row); setError(''); } : undefined}
        />
      )}
      <div className="pagination">
        <span>
          {q.data?.meta?.total ?? 0} total records · Page {page}
        </span>
        <div>
          <button
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            disabled={page * 25 >= (q.data?.meta?.total ?? 0)}
            onClick={() => setPage((p) => p + 1)}
            aria-label="Next page"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      {selected && (
        <RecordDetail
          resource={resource}
          record={selected}
          role={role}
          onClose={() => setSelected(null)}
        />
      )}
      {manual && <ManualBooking onClose={() => setManual(false)} onSaved={() => { setManual(false); setNotice('Manual booking confirmed and payment recorded.'); client.invalidateQueries(); }} />}
      {removing && <div className="modal-backdrop"><section className="editor" role="dialog" aria-modal="true" aria-label="Confirm action">
        <div className="panel-title"><h2>{resource === 'content' ? 'Delete content?' : resource === 'customers' ? 'Deactivate customer?' : 'Archive experience?'}</h2><button disabled={busy} onClick={() => setRemoving(null)} aria-label="Close confirmation"><X size={16} /></button></div>
        <p>{removing.name ?? removing.fullName ?? removing.title}</p>
        <p>{resource === 'content' ? 'This removes the page or FAQ permanently. This action is recorded in the audit log.' : resource === 'customers' ? 'This customer will no longer be able to sign in. Their bookings and financial history are retained. You can reactivate access using Edit.' : 'This experience will no longer accept new bookings. Existing reservations are retained. You can reactivate it using Edit.'}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="dialog-footer"><button disabled={busy} onClick={() => setRemoving(null)}>Keep record</button><button className="danger" disabled={busy} onClick={remove}>{busy ? 'Saving…' : 'Confirm'}</button></div>
      </section></div>}
      {editing && (
        <div className="modal-backdrop">
          <form className={resource === "schedule" ? "editor schedule-editor" : "editor"} onSubmit={save} role="dialog" aria-modal="true" aria-label="Record editor">
            <div className="panel-title">
              <h2>
                {editing._id ? "Edit" : "Add"} {resourceLabels[resource] ?? resource}
              </h2>
              <button
                type="button"
                aria-label="Close editor"
                disabled={busy}
                onClick={() => setEditing(null)}
              >
                <X />
              </button>
            </div>
            <p>
              Changes are validated before saving and recorded in your audit
              log.
            </p>
            {resource === 'customers' && !editing._id && <p>Creates a customer profile. Customers can use “Forgot password” to set their own sign-in password when email delivery is configured.</p>}
            {resource === 'bookings' && <p>Update guest contact details and staff notes. To change the session, participants or experiences, cancel the reservation and create a new booking.</p>}
            <fieldset className="form-fieldset" disabled={busy}><Fields resource={resource} value={json} onChange={setJson} /></fieldset>
            {error && <p className="error">{error}</p>}
            <div className="dialog-footer"><button type="button" disabled={busy} onClick={() => setEditing(null)}>Cancel</button><button className="gold" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
function DataTable({
  data,
  resource,
  onEdit,
  onView,
  onRemove,
}: {
  data: any[];
  resource: string;
  onEdit?: (row: any) => void;
  onView?: (row: any) => void;
  onRemove?: (row: any) => void;
}) {
  const keys =
    resource === "bookings"
      ? [
          "bookingNumber",
          "guestDetails",
          "activities",
          "date",
          "participantCount",
          "totalAmount",
          "bookingStatus",
          "paymentStatus",
          "checkInStatus",
        ]
      : resource === "activities"
        ? ["name", "basePrice", "durationMinutes", "shotCount", "isActive"]
        : resource === "customers"
          ? ["fullName", "phone", "bookingCount", "activities", "participantCount", "totalAmount", "bookingStatus", "paymentStatus", "isActive"]
          : resource === "payments"
            ? ["providerOrderId", "amount", "provider", "status"]
            : resource === "refunds"
              ? ["bookingId", "amount", "reason", "status"]
              : resource === 'schedule' ? ['bookingEnabled', 'bookingComingSoon', 'closedWeekdays', 'capacity', 'bookingLimit']
              : resource === 'settings' ? ['name', 'contactPerson', 'contact', 'email', 'address']
              : resource === 'content' ? ['title', 'slug', 'kind', 'updatedAt']
              : resource === 'legal' ? ['title', 'slug', 'version', 'effectiveDate']
              : resource === 'audit-logs' ? ['action', 'resourceType', 'resourceId', 'createdAt']
              : Object.keys(data[0] ?? {})
                  .filter(
                    (k) =>
                      !["_id", "__v", "createdAt", "updatedAt"].includes(k),
                  )
                  .slice(0, 6);
  const columns: ColumnDef<any>[] = keys.map((key) => ({
    accessorKey: key,
    header: ({ bookingEnabled: 'Bookings', bookingComingSoon: 'Coming soon', closedWeekdays: 'Booking open days' } as Record<string, string>)[key] ?? (resource === 'activities' ? ({ name: 'Title', basePrice: 'Price (INR)' } as Record<string, string>)[key] : undefined) ?? ({ activities: 'Selected guns', participantCount: 'Participants', totalAmount: resource === 'customers' ? 'Latest final amount' : 'Final amount', bookingCount: 'Bookings' } as Record<string, string>)[key] ?? key
      .replace(/([A-Z])/g, " $1")
      .replace(/^./, (c) => c.toUpperCase()),
    cell: (info) => {
      const v = info.getValue();
      if (resource === 'customers' && info.row.original.bookingStatus === 'no_booking' && ['participantCount', 'totalAmount'].includes(key)) return '—';
      if (key === "bookingEnabled") return <span className="badge">{v === false ? "Closed" : "Open"}</span>;
      if (key === "closedWeekdays") return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].filter((_, index) => !(v as number[] ?? []).includes(index)).join(", ") || "No open days";
      if (v == null) return "—";
      if (key === 'activities') return (v as any[]).length
        ? <span className="selected-guns">{(v as any[]).map((item, index) => <span key={index}>{item.name} × {item.quantity}</span>)}</span>
        : 'No guns selected';
      if (key === "guestDetails")
        return (
          <span>
            {(v as any).fullName}
            <small className="table-email">{(v as any).phone}</small>
          </span>
        );
      if (["basePrice", "totalAmount"].includes(key)) return money(Number(v));
      if (key === "amount") return money(Number(v) / 100);
      if (['openHour', 'closeHour'].includes(key)) return `${String(v).padStart(2, '0')}:00 IST`;
      if (['duration', 'durationMinutes'].includes(key)) return `${v} min`;
      if (key === 'bookingLimit' && Number(v) === 0) return 'No limit';
      if (key.toLowerCase().includes("status"))
        return <span className="badge">{String(v).replaceAll("_", " ")}</span>;
      if (typeof v === "boolean")
        return <span className="badge">{v ? "Active" : "Inactive"}</span>;
      return displayValue(v);
    },
  }));
  if (!["bookings", "payments"].includes(resource) && (onEdit || onView || onRemove))
    columns.push({
      id: "actions",
      header: "Actions",
      cell: (info) => (
        <div className="row-actions">
          {onView && <button onClick={() => onView(info.row.original)}>{['bookings', 'refunds'].includes(resource) ? 'Manage' : 'View'}</button>}
          {onEdit && <button onClick={() => onEdit(info.row.original)}>Edit</button>}
          {onRemove && (['content', 'customers'].includes(resource) || info.row.original.isActive) && <button className="danger" onClick={() => onRemove(info.row.original)}>{resource === 'content' ? 'Delete' : resource === 'customers' ? 'Deactivate' : 'Archive'}</button>}
        </div>
      ),
    });
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });
  if (!data.length)
    return (
      <div className="empty">
        <Ticket />
        <p>No records yet. New activity will appear here.</p>
      </div>
    );
  return (
    <div className="table-scroll" role="region" aria-label={`${resource} table, scroll horizontally for more columns`} tabIndex={0}>
      <table>
        <thead>
          {table.getHeaderGroups().map((g) => (
            <tr key={g.id}>
              {g.headers.map((h) => (
                <th key={h.id} className={h.id === 'actions' ? 'actions-heading' : undefined}>
                  {flexRender(h.column.columnDef.header, h.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((r) => (
            <tr key={r.id}>
              {r.getVisibleCells().map((c) => (
                <td key={c.id}>
                  {flexRender(c.column.columnDef.cell, c.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function CheckIn({ role }: { role: string }) {
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  if (!['superadmin', 'manager', 'staff'].includes(role)) return <div className="chart-panel"><h2>Ticket check-in</h2><p>Your role can view this workspace. Check-in requires staff, manager or superadmin access.</p></div>;
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setResult("");
    try {
      await request("/admin/check-in", {
        method: "POST",
        body: JSON.stringify({
          token: new FormData(e.currentTarget).get("token"),
        }),
      });
      setResult("Ticket verified. Guest checked in successfully.");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <form className="chart-panel check-in" onSubmit={submit}>
      <ScanLine size={45} />
      <h2>Ready to welcome your next guest?</h2>
      <p>Enter the secure token decoded from the guest’s ticket QR code.</p>
      <label>
        Ticket verification token
        <input
          name="token"
          minLength={64}
          maxLength={64}
          required
          placeholder="Paste the 64-character ticket token"
        />
      </label>
      <button className="gold">
        Verify & check in <ShieldCheck size={16} />
      </button>
      {result && <p className="success">{result}</p>}
      {error && <p className="error">{error}</p>}
    </form>
  );
}
