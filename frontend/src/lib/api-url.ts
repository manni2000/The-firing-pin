export const API_URL = process.env.NODE_ENV === "production"
  ? "https://the-firing-pin-backend.vercel.app/api/v1"
  : "http://localhost:4000/api/v1";
