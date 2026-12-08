import http from "node:http";

// Styr proxyns manuella läge. Läget gör att OpenPLC:s skrivningar ignoreras så att
// dashboardens manuella utgångar blir kvar.
export function createManualControl(host, port) {
  function call(method, body) {
    return new Promise((resolve, reject) => {
      const req = http.request({ host, port, path: "/manual", method, timeout: 2000 }, (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
          } catch {
            reject(new Error("Proxyn svarade oväntat."));
          }
        });
      });
      req.on("timeout", () => req.destroy(new Error("Proxyn svarade inte.")));
      req.on("error", () => reject(new Error("Proxyn svarade inte.")));
      req.end(body === undefined ? undefined : JSON.stringify(body));
    });
  }
  return {
    async get() {
      try {
        return (await call("GET")).manual === true;
      } catch {
        return false;
      }
    },
    async set(on) {
      return (await call("POST", { on: on === true })).manual === true;
    },
  };
}

// Samma gränssnitt utan proxy, för simuleringen.
export function createLocalManual() {
  let manual = false;
  return {
    async get() {
      return manual;
    },
    async set(on) {
      manual = on === true;
      return manual;
    },
  };
}
