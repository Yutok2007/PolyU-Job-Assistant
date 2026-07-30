const POLYU_JOB_BOARD_ORIGIN = "https://jobboard-sao.polyu.edu.hk";

export function polyuApplyByEmailUrl(jobUrl: string): string | undefined {
  try {
    const parsed = new URL(jobUrl, POLYU_JOB_BOARD_ORIGIN);
    const normalizedPath = parsed.pathname.replace(/\/+$/, "");
    const id = parsed.searchParams.get("id");
    if (
      parsed.protocol !== "https:"
      || parsed.origin !== POLYU_JOB_BOARD_ORIGIN
      || normalizedPath !== "/job-posts"
      || !id
      || !/^\d+$/.test(id)
    ) {
      return undefined;
    }
    return `${POLYU_JOB_BOARD_ORIGIN}/job-posts/${id}/apply-by-email`;
  } catch {
    return undefined;
  }
}
