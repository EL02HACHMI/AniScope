/**
 * AgentRouter only serves requests that identify as one of its supported
 * coding-agent clients. These headers contain no credentials and are only
 * sent when AgentRouter is explicitly configured or detected.
 */
export const agentRouterHeaders: Record<string, string> = {
  "HTTP-Referer": "https://github.com/RooVetGit/Roo-Cline",
  "X-Title": "Roo Code",
  "User-Agent": "RooCode/3.53.0",
  "X-Stainless-OS": "Linux",
  "X-Stainless-Arch": "x64",
  "X-Stainless-Lang": "js",
  "X-Stainless-Runtime": "node",
  "X-Stainless-Runtime-Version": "v22.22.1",
};
