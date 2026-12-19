const defaultApiUrl =
  process.env.NODE_ENV === "development"
    ? "http://localhost:3001"
    : "https://otakuverse-8jej.onrender.com";

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL?.trim() || defaultApiUrl
).replace(/\/+$/, "");
