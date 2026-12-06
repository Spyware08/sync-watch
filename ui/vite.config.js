import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function getLocalSanEntries() {
  const entries = new Set(["DNS:localhost", "IP:127.0.0.1"]);
  const interfaces = os.networkInterfaces();

  Object.values(interfaces).forEach((list) => {
    (list || []).forEach((iface) => {
      if (iface.family === "IPv4" && !iface.internal && iface.address) {
        entries.add(`IP:${iface.address}`);
      }
    });
  });

  return Array.from(entries).sort();
}

function findOpenSslBinary() {
  const candidates = [
    "C:\\Program Files\\Git\\usr\\bin\\openssl.exe",
    "C:\\Program Files (x86)\\Git\\usr\\bin\\openssl.exe",
    "openssl",
  ];

  for (const candidate of candidates) {
    if (candidate === "openssl" || fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function getDevHttpsConfig() {
  const certDir = path.resolve(process.cwd(), ".certs");
  const keyPath = path.join(certDir, "dev-key.pem");
  const certPath = path.join(certDir, "dev-cert.pem");
  const sansPath = path.join(certDir, "dev-sans.txt");
  const confPath = path.join(certDir, "openssl.cnf");

  const sanEntries = getLocalSanEntries();
  const sanSignature = sanEntries.join(",");

  if (
    fs.existsSync(keyPath) &&
    fs.existsSync(certPath) &&
    fs.existsSync(sansPath) &&
    fs.readFileSync(sansPath, "utf8").trim() === sanSignature
  ) {
    return {
      key: fs.readFileSync(keyPath),
      cert: fs.readFileSync(certPath),
    };
  }

  const opensslBin = findOpenSslBinary();
  if (!opensslBin) return undefined;

  try {
    fs.mkdirSync(certDir, { recursive: true });
    const altNamesBlock = sanEntries
      .map((entry, idx) => {
        const [type, value] = entry.split(":");
        return `${type}.${idx + 1} = ${value}`;
      })
      .join("\n");

    const opensslConf = `[req]
default_bits = 2048
prompt = no
default_md = sha256
x509_extensions = v3_req
distinguished_name = dn

[dn]
CN = localhost

[v3_req]
subjectAltName = @alt_names

[alt_names]
${altNamesBlock}
`;

    fs.writeFileSync(confPath, opensslConf, "utf8");

    execFileSync(
      opensslBin,
      [
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-nodes",
        "-days",
        "365",
        "-keyout",
        keyPath,
        "-out",
        certPath,
        "-config",
        confPath,
        "-extensions",
        "v3_req",
      ],
      { stdio: "ignore" }
    );

    fs.writeFileSync(sansPath, sanSignature, "utf8");

    return {
      key: fs.readFileSync(keyPath),
      cert: fs.readFileSync(certPath),
    };
  } catch {
    return undefined;
  }
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const backendTarget = env.VITE_API_URL || "http://127.0.0.1:5000";

  if (command !== "serve") {
    return {
      plugins: [react(), tailwindcss()],
    };
  }

  const httpsConfig = getDevHttpsConfig();

  return {
    plugins: [react(), tailwindcss()],
    server: {
      https: httpsConfig,
      proxy: {
        "/api": {
          target: backendTarget,
          changeOrigin: true,
        },
        "/socket.io": {
          target: backendTarget,
          changeOrigin: true,
          ws: true,
        },
      },
    },
  };
});
