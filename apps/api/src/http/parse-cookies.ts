import type { TransportCookies } from "@repo/transport/contracts/transport-request";

export const parseCookies = (cookieHeader: string | null): TransportCookies => {
  if (!cookieHeader) {
    return {};
  }

  return cookieHeader
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .reduce<Record<string, string>>((cookies, part) => {
      const separatorIndex = part.indexOf("=");

      if (separatorIndex === -1) {
        return cookies;
      }

      const name = part.slice(0, separatorIndex).trim();
      const value = part.slice(separatorIndex + 1).trim();

      if (name.length === 0) {
        return cookies;
      }

      return {
        ...cookies,
        [name]: value,
      };
    }, {});
};
