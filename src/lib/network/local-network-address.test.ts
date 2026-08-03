import { describe, expect, it } from "vitest";

import { getLocalNetworkAddress } from "@/lib/network/local-network-address";

describe("getLocalNetworkAddress", () => {
  it("prioriza una interfaz Wi-Fi real frente a adaptadores virtuales", () => {
    expect(getLocalNetworkAddress({
      "Ethernet 14": [{ address: "192.168.56.1", family: "IPv4", internal: false, mac: "", netmask: "", cidr: null }],
      "Wi-Fi 2": [{ address: "192.168.68.51", family: "IPv4", internal: false, mac: "", netmask: "", cidr: null }],
      "VMware Network Adapter VMnet1": [{ address: "192.168.36.1", family: "IPv4", internal: false, mac: "", netmask: "", cidr: null }],
    })).toBe("192.168.68.51");
  });

  it("devuelve null si no hay una dirección privada disponible", () => {
    expect(getLocalNetworkAddress({
      Loopback: [{ address: "127.0.0.1", family: "IPv4", internal: true, mac: "", netmask: "", cidr: null }],
    })).toBeNull();
  });
});
