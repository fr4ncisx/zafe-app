import { describe, expect, it } from "vitest";
import { buildApiRequest, buildCurlCommand, type EndpointItem } from "./api-docs-model";

const endpoint: EndpointItem = { path: "/api/uploads/analyze", method: "post", tag: "Imágenes", summary: "Analizar foto", description: "", parameters: [], responses: {}, requestBody: { required: true, content: { "image/png": { schema: { type: "string", format: "binary", maxLength: 5 } } } } };

describe("API explorer image requests", () => {
  it("sends the selected file with its documented media type", () => {
    const file = new File(["image"], "foto.png", { type: "image/png" });
    const result = buildApiRequest(endpoint, {}, "{}", "http://localhost", file);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.message);
    expect(result.request.body).toBe(file);
    expect(result.request.headers).toContainEqual(["content-type", "image/png"]);
    expect(buildCurlCommand(result.request)).toContain("--data-binary '@foto.png'");
  });

  it("requires a compatible file and enforces the documented size", () => {
    expect(buildApiRequest(endpoint, {}, "{}", "http://localhost").ok).toBe(false);
    expect(buildApiRequest(endpoint, {}, "{}", "http://localhost", new File(["image"], "x.txt", { type: "text/plain" })).ok).toBe(false);
    expect(buildApiRequest(endpoint, {}, "{}", "http://localhost", new File(["too large"], "x.png", { type: "image/png" })).ok).toBe(false);
  });
});
