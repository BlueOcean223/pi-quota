/**
 * quota.json: reading sites and providers, and the edits the panel makes.
 */

import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig, parseConfig, readAgentJson, settingsFor, siteUpdate, writeConfigText } from "./config.ts";

describe("parseConfig", () => {
	test("reads sites by host, accepting a URL for the key", () => {
		const config = parseConfig(`{
			// comments and trailing commas, as in models.json
			"sites": { "https://New-API.example.com/v1": { "accessToken": "t" }, "anyrouter.top": { "type": "OFF" }, },
			"providers": { "tw-codex": { "userId": 7 } },
		}`);
		expect(config.sites).toEqual({ "new-api.example.com": { accessToken: "t" }, "anyrouter.top": { type: "off" } });
		expect(config.providers).toEqual({ "tw-codex": { userId: 7 } });
	});

	test("strips an optional leading UTF-8 BOM", () => {
		const config = parseConfig(`\uFEFF{ "sites": { "relay.example.com": { "accessToken": "t" } } }`);
		expect(config.sites).toEqual({ "relay.example.com": { accessToken: "t" } });

		const dir = mkdtempSync(join(tmpdir(), "pi-quota-bom-"));
		const prevAgentDir = process.env.PI_CODING_AGENT_DIR;
		try {
			const quotaPath = join(dir, "quota.json");
			writeFileSync(quotaPath, `\uFEFF{ "sites": { "relay.example.com": { "type": "newapi" } } }`);
			expect(loadConfig(quotaPath)).toEqual({ sites: { "relay.example.com": { type: "newapi" } }, providers: {} });

			process.env.PI_CODING_AGENT_DIR = dir;
			writeFileSync(join(dir, "models.json"), `\uFEFF{ "providers": { "relay": { "baseUrl": "https://relay.example.com" } } }`);
			expect(readAgentJson("models.json")).toEqual({ providers: { relay: { baseUrl: "https://relay.example.com" } } });
		} finally {
			if (prevAgentDir === undefined) delete process.env.PI_CODING_AGENT_DIR;
			else process.env.PI_CODING_AGENT_DIR = prevAgentDir;
			rmSync(dir, { recursive: true, force: true });
		}
	});
});

describe("settingsFor", () => {
	const config = parseConfig(
		JSON.stringify({ sites: { "relay.example.com": { accessToken: "site", userId: 1 } }, providers: { "tw-codex": { userId: 2 } } }),
	);

	test("a provider gets its site's settings with its own on top", () => {
		expect(settingsFor(config, "tw-anthropic", "https://relay.example.com")).toEqual({ accessToken: "site", userId: 1 });
		expect(settingsFor(config, "tw-codex", "https://relay.example.com/v1")).toEqual({ accessToken: "site", userId: 2 });
		expect(settingsFor(config, "deepseek", "https://api.deepseek.com")).toEqual({});
	});
});

describe("siteUpdate", () => {
	test("creates the file's content from nothing", () => {
		const { text, dropsComments } = siteUpdate(undefined, "relay.example.com", { accessToken: "t" }, ["tw-codex"]);
		expect(JSON.parse(text)).toEqual({ sites: { "relay.example.com": { accessToken: "t" } } });
		expect(dropsComments).toBe(false);
	});

	test("merges into the site and takes the same keys out of the row's providers, leaving the rest", () => {
		const before = JSON.stringify({
			$schema: "x",
			sites: { "relay.example.com": { type: "newapi", accessToken: "old" }, "other.example.com": { type: "off" } },
			providers: { "tw-codex": { accessToken: "stale", baseUrl: "https://b" }, "tw-anthropic": { accessToken: "stale" }, deepseek: { type: "off" } },
		});
		const { text } = siteUpdate(before, "Relay.Example.com", { accessToken: "new" }, ["tw-codex", "tw-anthropic"]);
		expect(JSON.parse(text)).toEqual({
			$schema: "x",
			sites: { "relay.example.com": { type: "newapi", accessToken: "new" }, "other.example.com": { type: "off" } },
			providers: { "tw-codex": { baseUrl: "https://b" }, deepseek: { type: "off" } },
		});
	});

	test("says when the rewrite drops comments, but not for a // inside a string", () => {
		expect(siteUpdate('{ "sites": { "a": { "baseUrl": "https://a" } } }', "a", { accessToken: "t" }, []).dropsComments).toBe(false);
		expect(siteUpdate('{\n  // mine\n  "sites": {}\n}', "a", { accessToken: "t" }, []).dropsComments).toBe(true);
	});

	test("refuses a file that does not parse", () => {
		expect(() => siteUpdate("{ nope", "a", { accessToken: "t" }, [])).toThrow();
	});

	test("accepts an existing file with a leading UTF-8 BOM", () => {
		const { text } = siteUpdate('\uFEFF{ "sites": { "a": { "type": "newapi" } } }', "a", { accessToken: "t" }, []);
		expect(JSON.parse(text)).toEqual({ sites: { a: { type: "newapi", accessToken: "t" } } });
	});
});

describe("writeConfigText", () => {
	test("creates missing parent directories and writes owner-only", () => {
		const root = mkdtempSync(join(tmpdir(), "pi-quota-write-"));
		try {
			const nested = join(root, "fresh-agent-dir", "nested", "quota.json");
			writeConfigText('{"sites":{}}\n', nested);
			expect(readFileSync(nested, "utf8")).toBe('{"sites":{}}\n');
			expect(statSync(nested).mode & 0o777).toBe(0o600);
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});
});
