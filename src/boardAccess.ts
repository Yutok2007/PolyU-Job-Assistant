export const POLYU_JOB_BOARD_ORIGIN = "https://jobboard-sao.polyu.edu.hk";

export type BoardAccessStatus = "connected" | "login" | "outside";

interface LocationLike {
  protocol: string;
  hostname: string;
  pathname: string;
}

const AUTH_PATHS = [
  /^\/login(?:\/|$)/i,
  /^\/api\/auth\/(?:saml2|signin|callback)(?:\/|$)/i,
];

export function boardAccessStatus(location: LocationLike): BoardAccessStatus {
  if (location.protocol !== "https:" || location.hostname.toLowerCase() !== "jobboard-sao.polyu.edu.hk") {
    return "outside";
  }
  return AUTH_PATHS.some((pattern) => pattern.test(location.pathname)) ? "login" : "connected";
}

export function isPolyUJobBoardUrl(value: string | undefined): boolean {
  if (!value) return false;
  try {
    return boardAccessStatus(new URL(value)) !== "outside";
  } catch {
    return false;
  }
}

export function isPolyUSignInUrl(value: string | undefined): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    if (url.hostname.toLowerCase() === "adfs.polyu.edu.hk") return true;
    return boardAccessStatus(url) === "login";
  } catch {
    return false;
  }
}
