import nodemailer from "nodemailer";
import { Router, type RequestHandler } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { User } from "./models.js";
import { env } from "./config.js";
import { ApiError, hash, token } from "./services/core.js";
declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: string };
    }
  }
}
type SessionScope = "admin" | "customer";
const sessionScope = (req: Parameters<RequestHandler>[0]): SessionScope => {
  // Auth endpoints select their own scope; headers cannot change it.
  if (/^\/api\/v1\/auth\/admin(?:\/|$)/i.test(req.originalUrl)) return "admin";
  if (/^\/api\/v1\/auth\/customer(?:\/|$)/i.test(req.originalUrl)) return "customer";
  return req.get("X-Session-Scope") === "admin" ? "admin" : "customer";
};
const sessionCookie = (scope: SessionScope, kind: "access" | "refresh") => `tfp_${scope}_${kind}`;
const matchesScope = (role: string, scope: SessionScope) => (role === "customer") === (scope === "customer");

const cookie = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/v1/auth",
};
async function issue(res: any, u: any, rememberMe = true) {
  const scope: SessionScope = u.get("role") === "customer" ? "customer" : "admin";
  const refresh = token();
  u.set("refreshHash", hash(refresh));
  await u.save();
  const access = jwt.sign({ role: u.get("role"), tokenVersion: u.get("tokenVersion") ?? 0 }, env.JWT_ACCESS_SECRET, {
    subject: u.id,
    expiresIn: "15m",
    issuer: "thefiringpin",
    audience: scope,
  });
  res.cookie(sessionCookie(scope, "access"), access, {
    ...cookie,
    path: "/api",
    ...(rememberMe ? { maxAge: 15 * 60000 } : {}),
  });
  res.cookie(
    sessionCookie(scope, "refresh"),
    jwt.sign({ nonce: refresh, rememberMe, tokenVersion: u.get("tokenVersion") ?? 0 }, env.JWT_REFRESH_SECRET, {
      subject: u.id,
      expiresIn: rememberMe ? "30d" : "1d",
      issuer: "thefiringpin",
      audience: scope,
    }),
    { ...cookie, ...(rememberMe ? { maxAge: 30 * 86400000 } : {}) },
  );
  res.json({
    data: {
      id: u.id,
      fullName: u.get("fullName"),
      email: u.get("email"),
      phone: u.get("phone"),
      role: u.get("role"),
    },
  });
}
export const optionalAuth: RequestHandler = async (req, _res, next) => {
  const scope = sessionScope(req);
  try {
    const access = req.cookies[sessionCookie(scope, "access")];
    if (access) {
      const claims = jwt.verify(access, env.JWT_ACCESS_SECRET, {
        issuer: "thefiringpin",
        audience: scope,
      }) as jwt.JwtPayload;
      const u = await User.findOne({ _id: claims.sub, isActive: true });
      if (u && matchesScope(u.get("role"), scope) && (claims.tokenVersion ?? 0) === (u.get("tokenVersion") ?? 0))
        req.user = { id: u.id, role: u.get("role") };
    }
    next();
  } catch {
    next();
  }
};
export const requireAuth: RequestHandler = (req, _res, next) =>
  req.user ? next() : next(new ApiError(401, "Please sign in"));
export const roles =
  (...allowed: string[]): RequestHandler =>
  (req, _res, next) =>
    req.user && allowed.includes(req.user.role)
      ? next()
      : next(new ApiError(403, "You do not have permission"));
export const auth = Router();
auth.use((_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
const credentialLimit = rateLimit({
  windowMs: 15 * 60000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  identifier:'credential-attempt',
  message:{error:{code:'CREDENTIAL_RATE_LIMIT',message:'Too many sign-in attempts. Please wait before trying again.'}},
});
auth.use((req, res, next) =>
  [
    "/login",
    "/register",
    "/forgot-password",
    "/forgot-credentials",
    "/reset-password",
  ].includes(req.path.toLowerCase().replace(/\/+$/,''))
    ? credentialLimit(req, res, next)
    : next(),
);
auth.use('/refresh',rateLimit({identifier:'session-refresh',windowMs:15*60000,limit:120,standardHeaders:'draft-8',legacyHeaders:false,message:{error:{code:'SESSION_RATE_LIMIT',message:'Too many session refreshes. Please wait before trying again.'}}}));
const adminCredentials = z.object({
  email: z.string().trim().pipe(z.email("Enter a valid email address")).transform((s) => s.toLowerCase()),
  password: z.string().min(5, "Password must contain at least 5 characters").max(100),
  rememberMe: z.boolean().default(true),
});
export const customerCredentials = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  phone: z.string().trim().max(30)
    .transform(s => s.replace(/[\s().-]/g, ""))
    .pipe(z.string().regex(/^\+?[0-9]{7,15}$/, "Enter a valid phone number"))
    .transform(s => /^\+91[6-9][0-9]{9}$/.test(s) ? s.slice(3) : s),
  rememberMe: z.boolean().default(true),
});
auth.get("/forgot-credentials", async (req, res) => {
  if (sessionScope(req) !== "customer") throw new ApiError(403, "Use the customer website to recover credentials");
  const phone = customerCredentials.shape.phone.parse(req.query.phone);
  const user = await User.findOne({ phone, role: "customer", isActive: true })
    .select("fullName phone -_id").lean<{ fullName: string; phone: string }>();
  if (!user) throw new ApiError(404, "No active customer account found for this phone number");
  res.json({ data: { fullName: user.fullName, phone: user.phone } });
});
auth.post("/register", async (req, res) => {
  if (sessionScope(req) !== "customer") throw new ApiError(403, "Use the customer website to register");
  const input = customerCredentials.parse(req.body);
  if (await User.exists({ phone: input.phone, role: 'customer' }))
    throw new ApiError(409, "An account with that phone number already exists. Please sign in.");
  const u = await User.create({ fullName: input.fullName, phone: input.phone, role: 'customer' });
  await issue(res, u, input.rememberMe);
});
auth.post("/login", async (req, res) => {
  const adminLogin = req.body?.email !== undefined && req.body?.phone === undefined && req.body?.fullName === undefined;
  if (adminLogin !== (sessionScope(req) === "admin"))
    throw new ApiError(403, "Use the correct sign-in page for this account");
  if (!adminLogin) {
    const input = customerCredentials.parse(req.body);
    const u = await User.findOne({ phone: input.phone, role: 'customer', isActive: true });
    if (!u || u.get('fullName').trim().toLowerCase() !== input.fullName.toLowerCase())
      throw new ApiError(401, "Name or phone number is incorrect");
    return issue(res, u, input.rememberMe);
  }
  const v = adminCredentials.parse(req.body);
  const u = await User.findOne({ email: v.email, role: { $ne: 'customer' }, isActive: true }).select('+passwordHash');
  if (!u || !u.get('passwordHash') || !(await bcrypt.compare(v.password, u.get('passwordHash'))))
    throw new ApiError(401, "Email or password is incorrect");
  await issue(res, u, v.rememberMe);
});
async function refreshUser(refreshCookie: string | undefined, scope: SessionScope) {
  if (!refreshCookie) return null;
  let c: jwt.JwtPayload;
  try {
    c = jwt.verify(refreshCookie, env.JWT_REFRESH_SECRET, {
      issuer: "thefiringpin",
      audience: scope,
    }) as jwt.JwtPayload;
  } catch {
    return null;
  }
  const u = await User.findOneAndUpdate(
    {
      _id: c.sub, isActive: true, role: scope === "customer" ? "customer" : { $ne: "customer" }, refreshHash: hash(c.nonce),
      tokenVersion: (c.tokenVersion ?? 0) === 0 ? { $in: [0, null] } : c.tokenVersion,
    },
    { $unset: { refreshHash: 1 } },
    { new: true },
  );
  return u ? { user: u, rememberMe: c.rememberMe !== false } : null;
}
auth.post("/refresh", async (req, res) => {
  const session = await refreshUser(req.cookies[sessionCookie(sessionScope(req), "refresh")], sessionScope(req));
  if (!session) throw new ApiError(401, "Session expired");
  await issue(res, session.user, session.rememberMe);
});

// A public session probe treats signed-out visitors as a normal state.
auth.get("/session", async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (req.user) {
    const user = await User.findById(req.user.id);
    return res.json({ data: user });
  }
  const session = await refreshUser(req.cookies[sessionCookie(sessionScope(req), "refresh")], sessionScope(req));
  if (session) return issue(res, session.user, session.rememberMe);
  res.clearCookie(sessionCookie(sessionScope(req), "access"), { ...cookie, path: "/api" })
    .clearCookie(sessionCookie(sessionScope(req), "refresh"), cookie)
    .json({ data: null });
});
auth.post("/logout", async (req, res) => {
  const scope = sessionScope(req);
  const refreshCookie = req.cookies[sessionCookie(scope, "refresh")];
  let refreshClaims: jwt.JwtPayload | undefined;
  if (refreshCookie) {
    try {
      refreshClaims = jwt.verify(refreshCookie, env.JWT_REFRESH_SECRET, {
        issuer: "thefiringpin",
        audience: scope,
      }) as jwt.JwtPayload;
    } catch {
      /* Invalid refresh cookies are still cleared below. */
    }
  }
  if (refreshClaims)
    await User.updateOne(
      { _id: refreshClaims.sub, refreshHash: hash(refreshClaims.nonce) },
      { $unset: { refreshHash: 1 } },
    );
  res
    .clearCookie(sessionCookie(sessionScope(req), "access"), { ...cookie, path: "/api" })
    .clearCookie(sessionCookie(sessionScope(req), "refresh"), cookie)
    .json({ data: { success: true } });
});
auth.get("/me", requireAuth, async (req, res) => {
  const u = await User.findById(req.user!.id);
  res.json({ data: u });
});

auth.post("/forgot-password", async (req, res) => {
  const { email } = z.object({ email: z.email() }).parse(req.body);
  const u = await User.findOne({ email: email.toLowerCase(), role: { $ne: "customer" } });
  if (u && env.SMTP_HOST) {
    const raw = token();
    u.set({ resetHash: hash(raw), resetExpires: new Date(Date.now() + 30 * 60000) });
    await u.save();
    const transport = nodemailer.createTransport({
      host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_PORT === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
    });
    await transport.sendMail({
      from: env.EMAIL_FROM, to: email, subject: "Reset your password",
      text: `Reset your password within 30 minutes: ${env.FRONTEND_URL}/reset-password?token=${raw}`,
    });
  }
  res.json({ data: { message: "If the account exists, a reset link will be sent." } });
});
auth.post("/reset-password", async (req, res) => {
  const v = z.object({ token: z.string().length(64), password: z.string().min(5).max(100) }).parse(req.body);
  const u = await User.findOneAndUpdate(
    { role: { $ne: "customer" }, resetHash: hash(v.token), resetExpires: { $gt: new Date() } },
    { $set: { passwordHash: await bcrypt.hash(v.password, 12) }, $inc: { tokenVersion: 1 }, $unset: { resetHash: 1, resetExpires: 1, refreshHash: 1 } },
    { new: true },
  );
  if (!u) throw new ApiError(400, "Reset link is invalid or expired");
  res.json({ data: { success: true } });
});
