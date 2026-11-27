import { describe, expect, it } from "vitest";
import { mapRpcError } from "@/lib/quiz-errors";

describe("RPC error mapping", () => {
  it("maps known PostgreSQL domain exceptions to exact HTTP codes without leaking internals", () => {
    expect(mapRpcError("SIDE_LOCKED")).toEqual({
      status: 409,
      code: "SIDE_LOCKED",
      message: "Your side is already locked for this battle.",
    });
    expect(mapRpcError("DAILY_LIMIT_REACHED")).toMatchObject({
      status: 429,
      code: "DAILY_LIMIT_REACHED",
    });
    expect(mapRpcError("postgres raw detail: select * from secret")).toEqual({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "An unexpected competition server error occurred.",
    });
  });
});
