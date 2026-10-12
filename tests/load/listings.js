/**
 * Load test for the public surface.
 *
 * Usage:
 *   k6 run tests/load/listings.js
 *   BASE_URL=https://zafe.app k6 run tests/load/listings.js
 *
 * What it measures and why:
 *
 *   - `home` is the page a visitor lands on from a shared link, so it gets most
 *     of the traffic.
 *   - `feed` is the api behind the list and the sitemap.
 *   - `detail` is one notice, taken from the feed so the script does not need a
 *     fixed identifier.
 *   - `contact` receives one unauthenticated contract check during setup. A
 *     visitor without a session must get 401; this script does not load-test
 *     contact decryption or rate limiting without authenticated credentials.
 *
 * Thresholds are the ones from the specification: a cached read answers in under
 * 500 ms at the 95th percentile and errors stay under one percent.
 */
import http from "k6/http";
import { check, group, sleep } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const CONTACT_PROBE_ID = "00000000-0000-4000-8000-000000000000";

export const options = {
  scenarios: {
    browse: {
      executor: "ramping-arrival-rate",
      startRate: 5,
      timeUnit: "1s",
      preAllocatedVUs: 20,
      maxVUs: 60,
      stages: [
        { target: 10, duration: "30s" },
        { target: 25, duration: "1m" },
        { target: 25, duration: "2m" },
        { target: 0, duration: "20s" },
      ],
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{endpoint:home}": ["p(95)<500"],
    "http_req_duration{endpoint:feed}": ["p(95)<500"],
    "http_req_duration{endpoint:detail}": ["p(95)<800"],
    checks: ["rate>0.99"],
  },
};

export function setup() {
  const response = http.get(`${BASE_URL}/api/posts?limit=1`, {
    tags: { endpoint: "feed" },
  });

  if (response.status !== 200) {
    throw new Error(`the feed answered ${response.status}, is the site running?`);
  }

  const body = response.json();
  const item = body.items && body.items[0];

  const contactProbeId = item && item.id ? item.id : CONTACT_PROBE_ID;
  const contact = http.post(`${BASE_URL}/api/contact/${contactProbeId}`, null, {
    tags: { endpoint: "contact" },
    responseCallback: http.expectedStatuses(401),
  });

  if (contact.status !== 401) {
    throw new Error(`unauthenticated contact reveal answered ${contact.status} instead of 401`);
  }

  return {
    listingId: item ? item.id : null,
    listingPath: item ? `/post/${item.id}/${item.title}` : null,
  };
}

export default function browse(data) {
  group("home", () => {
    const response = http.get(`${BASE_URL}/`, { tags: { endpoint: "home" } });

    check(response, {
      "home answers 200": (result) => result.status === 200,
      "home is html": (result) =>
        (result.headers["Content-Type"] || "").includes("text/html"),
      "home sends a policy": (result) =>
        Boolean(result.headers["Content-Security-Policy"]),
    });
  });

  group("feed", () => {
    const response = http.get(`${BASE_URL}/api/posts?limit=20`, {
      tags: { endpoint: "feed" },
    });

    check(response, {
      "feed answers 200": (result) => result.status === 200,
      "feed is json": (result) =>
        (result.headers["Content-Type"] || "").includes("application/json"),
    });

    check(response, {
      "the feed never carries a contact": (result) => !result.body.includes('"contact"'),
    });
  });

  group("sitemap and robots", () => {
    const sitemap = http.get(`${BASE_URL}/sitemap.xml`, { tags: { endpoint: "feed" } });
    const robots = http.get(`${BASE_URL}/robots.txt`, { tags: { endpoint: "feed" } });

    check(sitemap, { "sitemap answers 200": (result) => result.status === 200 });
    check(robots, { "robots answers 200": (result) => result.status === 200 });
  });

  if (data.listingId) {
    group("detail", () => {
      const response = http.get(`${BASE_URL}${data.listingPath}`, {
        tags: { endpoint: "detail" },
      });

      check(response, {
        "detail answers 200": (result) => result.status === 200,
        "detail hides the contact": (result) => !result.body.includes("x-delete-token"),
      });
    });
  }

  sleep(Math.random() * 2);
}
