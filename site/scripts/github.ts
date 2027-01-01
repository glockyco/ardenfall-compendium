// What `deploy` and `deploy:preview` have in common: GitHub builds and uploads a commit in `.github/workflows/deploy.yml`.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const site = join(import.meta.dirname, "..");

export async function run(...command: string[]) {
  console.warn(`\n> ${command.join(" ")}`);
  const code = await Bun.spawn(command, { cwd: site, stdio: ["inherit", "inherit", "inherit"] })
    .exited;
  if (code !== 0) throw new Error(`${command.join(" ")} failed with exit code ${code}`);
}

export const currentCommit = async () => (await Bun.$`git rev-parse HEAD`.cwd(site).text()).trim();

/** What is not committed yet, or an empty text. The site also uses code of the pipeline, so a change anywhere counts. */
export const uncommitted = () => Bun.$`git status --porcelain`.cwd(site).text();

/** The check in `.github/workflows/ci.yml` that waits for all others. */
const required = "CI Success";

/** Why GitHub wouldn't publish a commit, or an empty text. */
export async function problemOnGitHub(commit: string): Promise<string> {
  const changed = await uncommitted();
  if (changed)
    return `What goes live has to come from a commit. Commit these changes, or deploy from a clean clone:\n${changed}`;
  const pushed = (await Bun.$`git ls-remote origin main`.cwd(site).text()).split("\t")[0];
  if (commit !== pushed)
    return "This commit isn't the newest one of main on GitHub. Push it first.";
  const address = `repos/{owner}/{repo}/commits/${commit}/check-runs?check_name=${encodeURIComponent(required)}`;
  const { check_runs: checks } = (await Bun.$`gh api ${address}`.cwd(site).json()) as {
    check_runs: { status: string; conclusion: string | null; html_url: string }[];
  };
  const [check] = checks;
  if (!check) return `"${required}" hasn't run for ${commit} yet. Wait for it: gh run watch`;
  if (check.status !== "completed")
    return `"${required}" is still running for ${commit}. Wait for it: gh run watch`;
  return check.conclusion === "success"
    ? ""
    : `"${required}" ended with ${check.conclusion} for ${commit}: ${check.html_url}`;
}

/** Lets GitHub build and upload a commit. Returns the checksums of what it uploaded, and where the way back stands. */
export async function publishOnGitHub(target: "site" | "preview", commit: string) {
  const started = await Bun.$`gh workflow run deploy.yml --ref main -f target=${target} -f commit=${commit} 2>&1`.cwd(site).text(); // prettier-ignore
  const [address, id] = /https:\/\/\S+\/actions\/runs\/(\d+)/.exec(started) ?? [];
  if (!address || !id) throw new Error(`GitHub didn't start the deployment:\n${started}`);
  console.warn(`\nGitHub builds and uploads the ${target}: ${address}`);
  await run("gh", "run", "watch", id, "--exit-status", "--compact", "--interval", "15");
  const folder = await mkdtemp(join(tmpdir(), "ardenfall-deploy-"));
  try {
    await run("gh", "run", "download", id, "--name", "hashes", "--dir", folder);
    const hashes = (await Bun.file(join(folder, "hashes.json")).json()) as Record<string, string>;
    return { hashes, wayBack: `The summary of ${address} names it.` };
  } finally {
    await rm(folder, { recursive: true });
  }
}
