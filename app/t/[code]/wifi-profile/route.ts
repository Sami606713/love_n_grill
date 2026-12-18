import { randomUUID } from "node:crypto";
import { getWifi } from "@/lib/menu";
import { findTable } from "@/lib/tables";

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * iPhone Wi-Fi profile (.mobileconfig). Opening it on iOS shows
 * "Profile downloaded"; after one Install tap the phone joins the guest Wi-Fi
 * and remembers it for future visits.
 */
export async function GET(_request: Request, { params }: RouteContext<"/t/[code]/wifi-profile">) {
  const { code } = await params;
  const [table, wifi] = await Promise.all([findTable(code), getWifi()]);
  if (!table || !wifi) return new Response("Wi-Fi is not set up", { status: 404 });

  const encryption = wifi.security === "nopass" ? "None" : wifi.security === "WEP" ? "WEP" : "WPA";
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>PayloadType</key><string>com.apple.wifi.managed</string>
      <key>PayloadVersion</key><integer>1</integer>
      <key>PayloadIdentifier</key><string>pk.lovengrill.wifi.network</string>
      <key>PayloadUUID</key><string>${randomUUID()}</string>
      <key>PayloadDisplayName</key><string>${xml(wifi.ssid)}</string>
      <key>SSID_STR</key><string>${xml(wifi.ssid)}</string>
      <key>EncryptionType</key><string>${encryption}</string>
      ${encryption === "None" ? "" : `<key>Password</key><string>${xml(wifi.password)}</string>`}
      <key>AutoJoin</key><true/>
      <key>HIDDEN_NETWORK</key><false/>
    </dict>
  </array>
  <key>PayloadDisplayName</key><string>Love n' Grill Wi-Fi</string>
  <key>PayloadDescription</key><string>Joins the guest Wi-Fi at Love n' Grill, Pandak.</string>
  <key>PayloadOrganization</key><string>Love n' Grill</string>
  <key>PayloadIdentifier</key><string>pk.lovengrill.wifi</string>
  <key>PayloadType</key><string>Configuration</string>
  <key>PayloadUUID</key><string>${randomUUID()}</string>
  <key>PayloadVersion</key><integer>1</integer>
  <key>PayloadRemovalDisallowed</key><false/>
</dict>
</plist>`;

  return new Response(body, {
    headers: {
      "Content-Type": "application/x-apple-aspen-config",
      "Content-Disposition": 'attachment; filename="LoveNGrill-WiFi.mobileconfig"',
      "Cache-Control": "no-store",
    },
  });
}
