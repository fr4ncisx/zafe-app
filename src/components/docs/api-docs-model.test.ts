import { describe, expect, it } from "vitest";
import {
  buildApiRequest,
  buildCurlCommand,
  filterApiEndpoints,
  getInitialRequestBody,
  type EndpointItem,
} from "./api-docs-model";

const imageEndpoint: EndpointItem = {
  path: "/api/uploads/analyze",
  method: "post",
  tag: "Imágenes",
  summary: "Analizar foto",
  description: "",
  parameters: [],
  responses: {},
  requestBody: {
    required: true,
    content: { "image/png": { schema: { type: "string", format: "binary", maxLength: 5 } } },
  },
};

const jsonEndpoint: EndpointItem = {
  path: "/api/posts/{id}",
  method: "patch",
  tag: "Avisos",
  summary: "Actualizar aviso",
  description: "Modifica un aviso",
  parameters: [
    { name: "id", in: "path", required: true },
    { name: "includeResolved", in: "query" },
    { name: "x-delete-token", in: "header" },
  ],
  responses: {},
  requestBody: {
    required: true,
    content: { "application/json": { example: { reason: "RECOVERED" } } },
  },
};

describe("API explorer model", () => {
  it("sends the selected file with its documented media type", () => {
    const file = new File(["image"], "foto.png", { type: "image/png" });
    const result = buildApiRequest(imageEndpoint, {}, "{}", "http://localhost", file);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.message);
    expect(result.request.body).toBe(file);
    expect(result.request.headers).toContainEqual(["content-type", "image/png"]);
    expect(buildCurlCommand(result.request)).toContain("--data-binary '@foto.png'");
  });

  it("requires a compatible file and enforces the documented size", () => {
    expect(buildApiRequest(imageEndpoint, {}, "{}", "http://localhost").ok).toBe(false);
    expect(
      buildApiRequest(imageEndpoint, {}, "{}", "http://localhost", new File(["image"], "x.txt", { type: "text/plain" })).ok,
    ).toBe(false);
    expect(
      buildApiRequest(imageEndpoint, {}, "{}", "http://localhost", new File(["too large"], "x.png", { type: "image/png" })).ok,
    ).toBe(false);
  });

  it("filters endpoints, formats initial JSON body, and builds parameterized JSON requests", () => {
    const filtered = filterApiEndpoints([imageEndpoint, jsonEndpoint], "Avisos", "aviso");
    expect(filtered).toHaveLength(1);
    expect(getInitialRequestBody(jsonEndpoint)).toContain("RECOVERED");

    const built = buildApiRequest(
      jsonEndpoint,
      { id: "123", includeResolved: "1", "x-delete-token": "tok" },
      '{"reason":"RECOVERED"}',
      "http://localhost",
    );
    expect(built.ok).toBe(true);
    if (!built.ok) throw new Error(built.message);
    expect(built.request.url).toBe("http://localhost/api/posts/123?includeResolved=1");
    expect(buildCurlCommand(built.request)).toContain("curl --request PATCH");

    expect(buildApiRequest(jsonEndpoint, {}, "{}", "http://localhost").ok).toBe(false);
  });
});
