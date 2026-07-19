import { describe, expect, it } from "vitest";
import { boardAccessStatus, isPolyUJobBoardUrl, isPolyUSignInUrl } from "../src/boardAccess";

describe("PolyU post-login page access", () => {
  it("recognizes an authenticated Job Board page after SSO returns", () => {
    const url = new URL("https://jobboard-sao.polyu.edu.hk/jobs?sort=latest");
    expect(boardAccessStatus(url)).toBe("connected");
    expect(isPolyUJobBoardUrl(url.href)).toBe(true);
  });

  it("keeps login and SAML routes separate from authenticated content", () => {
    expect(boardAccessStatus(new URL("https://jobboard-sao.polyu.edu.hk/login?callbackUrl=/"))).toBe("login");
    expect(boardAccessStatus(new URL("https://jobboard-sao.polyu.edu.hk/api/auth/saml2/sso-redirect"))).toBe("login");
    expect(boardAccessStatus(new URL("https://jobboard-sao.polyu.edu.hk/api/auth/callback/saml2"))).toBe("login");
  });

  it("recognizes the external PolyU sign-in page without injecting into it", () => {
    const signIn = "https://adfs.polyu.edu.hk/adfs/ls/?SAMLRequest=redacted";
    expect(isPolyUSignInUrl(signIn)).toBe(true);
    expect(isPolyUJobBoardUrl(signIn)).toBe(false);
  });

  it("rejects lookalike and insecure hosts", () => {
    expect(boardAccessStatus(new URL("https://jobboard-sao.polyu.edu.hk.example.com/jobs"))).toBe("outside");
    expect(boardAccessStatus(new URL("http://jobboard-sao.polyu.edu.hk/jobs"))).toBe("outside");
  });
});
