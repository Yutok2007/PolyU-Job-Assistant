import { beforeEach, describe, expect, it, vi } from "vitest";
import { POLYU_JOB_LIST_URL, getJobWatchTasks } from "../src/jobWatch/storage";

describe("Job Watch task migration", () => {
  beforeEach(() => {
    vi.stubGlobal("chrome", {
      storage: {
        local: {
          get: vi.fn().mockResolvedValue({
            jobWatchTasksV1: [{
              id: "watch-old",
              name: "Legacy saved search",
              searchUrl: "https://jobboard-sao.polyu.edu.hk/job-posts?id=4173&t=j",
              accountAlias: "",
              frequency: "daily",
              time: "09:00",
              weekday: 1,
              limit: 50,
              catchUpOnStartup: true,
              paused: false,
              createdAt: 1,
              updatedAt: 1,
              lastState: "idle",
            }],
          }),
          set: vi.fn().mockResolvedValue(undefined),
        },
      },
    });
  });

  it("moves legacy URL tasks to the canonical list and adds safe default filters", async () => {
    const [task] = await getJobWatchTasks();
    expect(task.searchUrl).toBe(POLYU_JOB_LIST_URL);
    expect(task.filters).toEqual({
      useProfileCategories: true,
      jobCategories: [],
      includeKeywords: [],
      excludeKeywords: [],
      locations: [],
    });
    expect(chrome.storage.local.set).toHaveBeenCalledWith({
      jobWatchTasksV1: expect.arrayContaining([
        expect.objectContaining({ id: "watch-old", searchUrl: POLYU_JOB_LIST_URL }),
      ]),
    });
  });
});
