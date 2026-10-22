import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App";
import "./styles.css";
import "./guides.css";
import "./pulse.css";
const client = new QueryClient();
try {
  const serialized = document.getElementById("aniworth-data")?.textContent;
  if (serialized)
    for (const [path, data] of Object.entries(JSON.parse(serialized))) {
      if (
        path.includes("/localization") &&
        (data as { status?: string })?.status === "unavailable"
      )
        continue;
      client.setQueryData([path], data);
    }
} catch {
  /* Invalid bootstrap is ignored; normal validated API loading remains available. */
}
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
