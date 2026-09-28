import axios from "axios";

const api = axios.create({ baseURL: "/api" });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response && err.response.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(err);
  }
);

// Opens a protected file (payment proof, teacher ID doc, submission file, etc.)
// in a new tab. These endpoints require the admin's Bearer token, which
// window.open()/plain <a href> can't send — that's why "View" used to come
// back with "authentication required". We fetch the file through the same
// authenticated axios instance as a blob, then open a local object URL
// pointing at it instead.
export async function openAuthedFile(url) {
  const res = await api.get(url, { responseType: "blob" });
  const blobUrl = window.URL.createObjectURL(res.data);
  window.open(blobUrl, "_blank");
  // Give the new tab a moment to load the blob before revoking it.
  setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
}

// Downloads a protected file (materials, etc.) with its real name and file
// type intact. Two things matter here:
//  1. res.data from axios with responseType:"blob" is ALREADY a correctly
//     typed Blob (axios reads the response's real Content-Type) — re-wrapping
//     it in `new Blob([res.data])` throws that type away and is what causes
//     downloads to save as a generic/notepad file instead of the real PDF/PPT.
//  2. The filename comes from the server's Content-Disposition header
//     (which now includes the real extension), not from a hand-typed title
//     that has no extension on it.
export async function downloadAuthedFile(url, fallbackName = "download") {
  const res = await api.get(url, { responseType: "blob" });
  const disposition = res.headers["content-disposition"] || "";
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match ? decodeURIComponent(match[1]) : fallbackName;

  const blobUrl = window.URL.createObjectURL(res.data);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
}

export default api;
