import { networkInterfaces, type NetworkInterfaceInfo } from "node:os";

type NetworkInterfaces = Record<string, NetworkInterfaceInfo[] | undefined>;

const virtualAdapterPattern = /virtual|vmware|vbox|host-only|hyper-v|wsl|docker|rancher|loopback/i;
const wirelessAdapterPattern = /wi-?fi|wireless|wlan/i;
const wiredAdapterPattern = /ethernet|lan/i;

function isPrivateIpv4(address: string) {
  return address.startsWith("10.")
    || address.startsWith("192.168.")
    || /^172\.(1[6-9]|2\d|3[01])\./.test(address);
}

export function getLocalNetworkAddress(interfaces: NetworkInterfaces = networkInterfaces()) {
  const candidates = Object.entries(interfaces)
    .flatMap(([name, values]) => (values ?? []).map((value) => ({ name, value })))
    .filter(({ value }) => value.family === "IPv4" && !value.internal && isPrivateIpv4(value.address))
    .sort(({ name: left }, { name: right }) => {
      const score = (name: string) => Number(virtualAdapterPattern.test(name)) * 3
        - Number(wiredAdapterPattern.test(name))
        - Number(wirelessAdapterPattern.test(name)) * 2;
      const leftScore = score(left);
      const rightScore = score(right);
      return leftScore - rightScore || left.localeCompare(right);
    });

  return candidates.find(({ name }) => !virtualAdapterPattern.test(name))?.value.address ?? candidates[0]?.value.address ?? null;
}

export function getLocalNetworkUrl(port = process.env.PORT ?? "3000") {
  const address = getLocalNetworkAddress();
  return address ? `http://${address}:${port}` : null;
}
